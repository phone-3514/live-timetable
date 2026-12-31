// 1 つのルームに対する読み取り・変更・下見(提案)・取り消し。
import { randomBytes } from "node:crypto";
import { buildPublicPamphletDoc } from "../../src/pamphlet/buildPublicPamphletDoc";
import type { PublicPamphletDesign } from "../../src/pamphlet/types";
import type { Doc, DocStore, Tx } from "./docStore";
import { ToolError } from "./errors";
import { inspect, sameJson, simulate, type Live, type RoomState } from "./state";
import { newWarnings } from "./warnings";

/** 取り消せる変更の数。 */
const UNDO_DEPTH = 10;

export type UndoEntry = { seq: number; label: string; at: number; updatedAt: number };
type Proposal = {
  id: string;
  label: string;
  at: number;
  baseUpdatedAt: number;
  publishDesign?: PublicPamphletDesign | null;
  publish?: boolean;
};

export class Room {
  private readonly store: DocStore;
  readonly code: string;
  private readonly appUrl: string;
  /** 最後に読み書きした時点のイベント名。どのイベントの結果かを伝えるために使う。 */
  name: string | null = null;

  constructor(store: DocStore, code: string, appUrl: string) {
    this.store = store;
    this.code = code;
    this.appUrl = appUrl;
  }

  private get path() {
    return `rooms/${this.code}`;
  }
  private get pamphletPath() {
    return `publicPamphlets/${this.code}`;
  }
  // 取り消し用の控えと下見の結果も rooms に置く(文書の形が同じで、いまのルールのまま書ける)。
  // ルームコードは英数字 8 文字だけなので、アプリの参加画面からここへ入ることはない。
  private undoPath(seq: number) {
    return `rooms/${this.code}--undo-${seq % UNDO_DEPTH}`;
  }
  private get proposalPath() {
    return `rooms/${this.code}--proposal`;
  }

  private require(room: Doc | null): Doc {
    if (!room) throw new ToolError("ルームが見つかりません。アプリで削除された可能性があります。list_events で確かめてください。");
    this.setName(room.liveName);
    return room;
  }

  private setName(liveName: unknown) {
    this.name = (typeof liveName === "string" && liveName.trim()) || "(名前なし)";
  }

  async read<T>(fn: (live: Live, room: Doc, published: Doc | null) => T): Promise<T> {
    const [room, pamphlet] = await Promise.all([this.store.get(this.path), this.store.get(this.pamphletPath)]);
    return inspect(this.require(room), (live) => fn(live, room!, pamphlet));
  }

  /** 新しい状態を書き込む。直前の状態を控え、公開中のパンフレットと進行表示もそろえる。 */
  private commit(tx: Tx, room: Doc, pamphlet: Doc | null, before: RoomState, after: RoomState, label: string) {
    const updatedAt = Math.max(Date.now(), Number(room.updatedAt ?? 0) + 1);
    const { connectorUndo, ...plain } = room;
    const stack = (connectorUndo as UndoEntry[] | undefined) ?? [];
    const seq = (stack.at(-1)?.seq ?? 0) + 1;
    tx.set(this.undoPath(seq), { ...plain, undoSeq: seq });
    const entry: UndoEntry = { seq, label, at: Date.now(), updatedAt };
    this.write(tx, room, pamphlet, before, after, updatedAt, [...stack, entry].slice(-UNDO_DEPTH));
  }

  private write(
    tx: Tx, room: Doc, pamphlet: Doc | null, before: RoomState, after: RoomState, updatedAt: number, stack: UndoEntry[],
  ) {
    tx.set(this.path, { ...room, ...after, updatedAt, connectorUndo: stack });
    this.setName(after.liveName);
    if (!sameJson(before.progress, after.progress)) tx.set(`publicProgress/${this.code}`, { ...after.progress });
    // アプリと同じく、公開したあとの変更は公開ページにも自動で反映する(デザインはそのまま)。
    if (pamphlet) tx.set(this.pamphletPath, { ...pamphlet, ...buildPublicPamphletDoc(after, after.bands, after.days) });
  }

  /** すぐに反映する変更。 */
  mutate<T extends object>(label: string, fn: (live: Live) => T): Promise<T & { changed: boolean }> {
    return this.store.transaction(async (tx) => {
      const room = this.require(await tx.get(this.path));
      const pamphlet = await tx.get(this.pamphletPath);
      const { before, after, result } = simulate(room, fn);
      if (sameJson(before, after)) return { ...result, changed: false };
      this.commit(tx, room, pamphlet, before, after, label);
      const warnings = newWarnings(before, after);
      return { ...result, changed: true, ...(warnings.length > 0 ? { new_warnings: warnings } : {}) };
    });
  }

  /** 大きな変更: 反映せずに結果だけ計算して預かる。confirm で、下見したものをそのまま反映する。 */
  propose<T extends object>(label: string, fn: (live: Live) => T, publish?: { design: PublicPamphletDesign | null }) {
    return this.store.transaction(async (tx) => {
      const room = this.require(await tx.get(this.path));
      const { before, after, result } = simulate(room, fn);
      if (!publish && sameJson(before, after)) return { ...result, changed: false };
      const { connectorUndo: _undo, ...plain } = room;
      const proposal: Proposal = {
        id: randomBytes(4).toString("hex"),
        label,
        at: Date.now(),
        baseUpdatedAt: Number(room.updatedAt ?? 0),
        ...(publish ? { publish: true, publishDesign: publish.design } : {}),
      };
      tx.set(this.proposalPath, { ...plain, ...after, updatedAt: Date.now(), proposal });
      const warnings = newWarnings(before, after);
      return {
        status: "まだ反映していません。内容をユーザーに見せて、よければ confirm_change を呼んでください。",
        proposal_id: proposal.id,
        ...result,
        ...(warnings.length > 0 ? { new_warnings: warnings } : {}),
      };
    });
  }

  async confirm(id: string): Promise<object> {
    const existingCode = await this.store.get(`roomViewerCodes/${this.code}`);
    return this.store.transaction(async (tx) => {
      const room = this.require(await tx.get(this.path));
      const pamphlet = await tx.get(this.pamphletPath);
      const saved = await tx.get(this.proposalPath);
      const proposal = saved?.proposal as Proposal | undefined;
      if (!saved || proposal?.id !== id) {
        throw new ToolError("その下見は見つかりません。後から別の下見をすると前のものは無効になります。もう一度下見してください。");
      }
      if (proposal.baseUpdatedAt !== Number(room.updatedAt ?? 0)) {
        throw new ToolError("下見のあとにデータが変わったため、反映しませんでした。もう一度下見してください。");
      }
      if (proposal.publish) {
        const code = await this.viewerCode(tx, existingCode);
        const before = inspect(room, (live) => live.s());
        tx.set(this.pamphletPath, {
          ...pamphlet,
          ...buildPublicPamphletDoc(before, before.bands, before.days, proposal.publishDesign),
        });
        code.write();
        return { done: proposal.label, url: `${this.appUrl}${code.value}/public` };
      }
      const before = inspect(room, (live) => live.s());
      const after = inspect(saved, (live) => live.s());
      this.commit(tx, room, pamphlet, before, after, proposal.label);
      return { done: proposal.label, undo: "undo_last_change で元に戻せます。" };
    });
  }

  /** 公開ページのコード(アプリの ensureViewerCode と同じ決め方)。 */
  private async viewerCode(tx: Tx, existing: Doc | null) {
    const saved = existing?.viewerCode;
    if (typeof saved === "string" && /^[a-z0-9]{8}$/.test(saved) && saved !== this.code) {
      return { value: saved, write: () => {} };
    }
    const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
    for (let offset = 1; offset < alphabet.length; offset++) {
      const value = [...this.code].map((c) => alphabet[(alphabet.indexOf(c) + offset) % alphabet.length]).join("");
      const mapped = (await tx.get(`viewerCodes/${value}`))?.organizerRoomId;
      if ((mapped !== undefined && mapped !== this.code) || (await tx.get(`rooms/${value}`))) continue;
      return {
        value,
        write: () => {
          tx.set(`viewerCodes/${value}`, { organizerRoomId: this.code });
          tx.set(`roomViewerCodes/${this.code}`, { viewerCode: value });
        },
      };
    }
    throw new ToolError("公開ページのコードを用意できませんでした。アプリの画面から公開してください。");
  }

  async publicUrl(): Promise<string | null> {
    const code = (await this.store.get(`roomViewerCodes/${this.code}`))?.viewerCode;
    return typeof code === "string" ? `${this.appUrl}${code}/public` : null;
  }

  undo(force: boolean): Promise<object> {
    return this.store.transaction(async (tx) => {
      const room = this.require(await tx.get(this.path));
      const stack = (room.connectorUndo as UndoEntry[] | undefined) ?? [];
      const last = stack.at(-1);
      if (!last) throw new ToolError("元に戻せる変更がありません(コネクタからの変更だけが対象です)。");
      const pamphlet = await tx.get(this.pamphletPath);
      const saved = await tx.get(this.undoPath(last.seq));
      if (saved?.undoSeq !== last.seq) throw new ToolError("元に戻すための控えが見つかりません。");
      if (room.updatedAt !== last.updatedAt && !force) {
        throw new ToolError(
          `「${last.label}」のあとに、アプリ側でも変更されています。元に戻すとその変更も消えます。ユーザーに確認し、それでも戻すなら force=true を付けてください。`,
        );
      }
      const before = inspect(room, (live) => live.s());
      const after = inspect(saved, (live) => live.s());
      const updatedAt = Math.max(Date.now(), Number(room.updatedAt ?? 0) + 1);
      // 1 つ前の変更の直後の状態に戻ったのなら、続けてさらに戻せるようにする。
      const rest = stack.slice(0, -1).map((entry, index, all) =>
        index === all.length - 1 && entry.updatedAt === saved.updatedAt ? { ...entry, updatedAt } : entry,
      );
      this.write(tx, room, pamphlet, before, after, updatedAt, rest);
      return { undone: last.label, remaining: rest.map((entry) => entry.label).reverse() };
    });
  }
}
