// コネクタで扱うイベント(ルーム)の一覧と、いまの既定のイベント。
import type { Doc, DocStore, Tx } from "./docStore";
import { ToolError } from "./errors";
import { fold } from "./refs";
import { Room } from "./room";

const MAX_EVENTS = 30;

type Entry = { code: string; name: string };
type Registry = { events: Entry[]; current: string };

/** ルームコードか共有 URL から、8 文字のコードを取り出す。 */
export function parseRoomCode(input: string): string | null {
  const text = input.normalize("NFKC").trim();
  const fromUrl = /[?&]room=([^&#\s]+)/.exec(text)?.[1];
  const code = (fromUrl ?? text).replace(/[\s-]+/g, "").toLowerCase();
  return /^[a-z0-9]{8}$/.test(code) ? code : null;
}

const nameOf = (room: Doc) => (typeof room.liveName === "string" && room.liveName.trim()) || "(名前なし)";
const datesOf = (room: Doc) =>
  (Array.isArray(room.days) ? room.days : []).map((day: { date?: string | null }) => day.date).filter((date) => Boolean(date));

export class Events {
  private readonly store: DocStore;
  private readonly home: string;
  private readonly appUrl: string;

  /** home は最初につないだイベント。一覧の置き場所を決めるだけで、一覧から外すこともできる。 */
  constructor(store: DocStore, home: string, appUrl: string) {
    this.store = store;
    this.home = home;
    this.appUrl = appUrl;
  }

  // 控えや下見と同じく rooms に置く(ルールの変更がいらない。room.ts 参照)。
  // 鍵ではなく最初のルームコードで場所を決めるので、鍵を作り直しても一覧は残る。
  private get path() {
    return `rooms/${this.home}--events`;
  }
  private parse(doc: Doc | null): Registry {
    const events = (doc?.events as Entry[] | undefined) ?? [];
    if (events.length === 0) return { events: [{ code: this.home, name: "" }], current: this.home };
    const current = doc?.current as string;
    return { events, current: events.some((entry) => entry.code === current) ? current : events[0].code };
  }
  private save(tx: Tx, { events, current }: Registry) {
    tx.set(this.path, { liveName: "", bands: [], days: [], updatedAt: Date.now(), events, current });
  }

  /** 一覧を、いまのイベント名つきで読む。 */
  private async load() {
    const registry = this.parse(await this.store.get(this.path));
    const rooms = await Promise.all(registry.events.map((entry) => this.store.get(`rooms/${entry.code}`)));
    const items = registry.events.map((entry, index) => {
      const room = rooms[index];
      return { code: entry.code, no: index + 1, name: room ? nameOf(room) : entry.name || "(名前なし)", dates: room ? datesOf(room) : [], missing: !room };
    });
    return { ...registry, items };
  }

  private find(items: Awaited<ReturnType<Events["load"]>>["items"], ref: string) {
    const wanted = ref.trim();
    const number = /^(?:#|No\.?)?(\d{1,2})(?:番目?)?$/i.exec(wanted)?.[1];
    const steps: ((item: (typeof items)[number]) => boolean)[] = [
      (item) => item.name === wanted,
      (item) => fold(item.name) === fold(wanted),
      (item) => item.no === Number(number),
      (item) => item.code === parseRoomCode(wanted),
      (item) => fold(wanted) !== "" && fold(item.name).includes(fold(wanted)),
    ];
    const describe = (list: typeof items) =>
      list.map((item) => `${item.no}. ${item.name}${item.dates.length > 0 ? `(${item.dates[0]})` : ""}`).join("、");
    for (const step of steps) {
      const found = items.filter(step);
      if (found.length === 1) return found[0];
      if (found.length > 1) throw new ToolError(`イベント「${ref}」に当てはまるものが複数あります: ${describe(found)}。番号で指定してください。`);
    }
    throw new ToolError(`イベント「${ref}」は登録されていません。登録済み: ${describe(items)}。新しく使うなら、運営用のルームコードをユーザーに聞いて add_event で追加してください。`);
  }

  /** 操作の対象。指定がなければ既定のイベント。 */
  async room(ref?: string): Promise<Room> {
    if (ref === undefined) return new Room(this.store, this.parse(await this.store.get(this.path)).current, this.appUrl);
    const { items } = await this.load();
    return new Room(this.store, this.find(items, ref).code, this.appUrl);
  }

  async list() {
    const { items, current } = await this.load();
    return {
      events: items.map(({ code, no, name, dates, missing }) => ({
        no, name, dates, current: code === current, ...(missing ? { problem: "データが見つかりません(アプリで削除された可能性)" } : {}),
      })),
    };
  }

  async add(input: string) {
    const code = parseRoomCode(input);
    if (!code) throw new ToolError("ルームコードは英数字 8 文字です(運営用の共有 URL でもかまいません)。");
    return this.store.transaction(async (tx) => {
      const registry = this.parse(await tx.get(this.path));
      const room = await tx.get(`rooms/${code}`);
      if (!room) {
        const viewer = await tx.get(`viewerCodes/${code}`);
        throw new ToolError(viewer
          ? "それは一般閲覧用のコードです。アプリの「QR共有」にある「運営スタッフ用コード」を使ってください。"
          : "そのコードのイベントが見つかりません。コードを確かめてください。");
      }
      const name = nameOf(room);
      const known = registry.events.some((entry) => entry.code === code);
      if (!known && registry.events.length >= MAX_EVENTS) throw new ToolError(`登録できるのは ${MAX_EVENTS} 件までです。使わないものを remove_event で外してください。`);
      const events = known ? registry.events : [...registry.events, { code, name }];
      this.save(tx, { events, current: code });
      return { event: name, dates: datesOf(room), status: known ? "登録済みでした。既定のイベントにしました。" : "追加して、既定のイベントにしました。", total: events.length };
    });
  }

  async switch(ref: string) {
    const target = this.find((await this.load()).items, ref);
    if (target.missing) throw new ToolError(`「${target.name}」のデータが見つかりません。アプリで削除された可能性があります。`);
    await this.update(target.code, (registry) => ({ ...registry, current: target.code }));
    return { event: target.name, dates: target.dates, status: "既定のイベントにしました。" };
  }

  async remove(ref: string) {
    const { items } = await this.load();
    const target = this.find(items, ref);
    const next = await this.update(target.code, ({ events, current }) => {
      const rest = events.filter((entry) => entry.code !== target.code);
      if (rest.length === 0) throw new ToolError("最後の 1 件は外せません。先に別のイベントを追加してください。");
      return { events: rest, current: current === target.code ? rest[0].code : current };
    });
    return {
      removed: target.name,
      current: items.find((item) => item.code === next.current)?.name,
      note: "コネクタの一覧から外しただけで、イベントのデータは消えていません。",
    };
  }

  private update(code: string, change: (registry: Registry) => Registry) {
    return this.store.transaction(async (tx) => {
      const registry = this.parse(await tx.get(this.path));
      if (!registry.events.some((entry) => entry.code === code)) throw new ToolError("一覧が変わりました。もう一度やり直してください。");
      const next = change(registry);
      this.save(tx, next);
      return next;
    });
  }
}
