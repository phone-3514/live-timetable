import assert from "node:assert/strict";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { recomputeTimes } from "../../src/utils/scheduleTimes";
import type { Band, TimetableDay, TimetableSlot } from "../../src/types";
import type { Doc, DocStore } from "../src/docStore";
import { createEndpoint } from "../src/http";
import { clock, todayDate } from "../src/refs";

export const CODE = "testroom";
export const SECRET = "s".repeat(40);

/** firestore.rules と同じ条件。外れた書き込みは本番で拒否されるので、テストでも失敗させる。 */
function checkRules(path: string, data: Doc) {
  const [collection] = path.split("/");
  const keys = Object.keys(data);
  const only = (allowed: string[]) => assert.deepEqual(keys.filter((key) => !allowed.includes(key)), [], path);
  if (collection === "rooms") {
    for (const key of ["liveName", "bands", "days", "updatedAt"]) assert.ok(keys.includes(key), `${path} ${key}`);
    assert.equal(typeof data.liveName, "string");
    assert.ok((data.bands as unknown[]).length < 300 && (data.days as unknown[]).length < 20);
    assert.ok(Number.isInteger(data.updatedAt));
    if ("applications" in data) assert.ok(Array.isArray(data.applications));
  } else if (collection === "publicProgress") {
    only(["dayId", "slotId", "phase", "updatedAt", "updatedBy"]);
    assert.ok(Number.isInteger(data.updatedAt));
    assert.equal(typeof data.updatedBy, "string");
  } else if (collection === "publicPamphlets") {
    only(["liveName", "venue", "organizationName", "bands", "days", "publishedAt", "design"]);
    assert.ok(Number.isInteger(data.publishedAt));
    if ("design" in data) assert.deepEqual(Object.keys(data.design as object).sort(), ["layoutId", "themeId"]);
  } else if (collection === "viewerCodes") only(["organizerRoomId"]);
  else if (collection === "roomViewerCodes") only(["viewerCode"]);
  else assert.fail(`rules deny ${path}`);
  // Firestore は配列の中に直接配列を置けない。
  const walk = (value: unknown, inArray: boolean) => {
    if (Array.isArray(value)) {
      assert.ok(!inArray, `nested array in ${path}`);
      value.forEach((item) => walk(item, true));
    } else if (value && typeof value === "object") Object.values(value).forEach((item) => walk(item, false));
  };
  walk(data, false);
}

export class MemoryStore implements DocStore {
  docs = new Map<string, string>();
  constructor(initial: Record<string, Doc>) {
    for (const [path, data] of Object.entries(initial)) this.docs.set(path, JSON.stringify(data));
  }
  read(path: string) {
    const found = this.docs.get(path);
    return found ? (JSON.parse(found) as any) : null;
  }
  async get(path: string) {
    return this.read(path) as Doc | null;
  }
  async transaction<T>(fn: Parameters<DocStore["transaction"]>[0]): Promise<T> {
    const writes: [string, string][] = [];
    const result = await fn({
      get: async (path) => {
        assert.equal(writes.length, 0, "Firestore transactions must read before writing");
        return this.read(path);
      },
      set: (path, data) => {
        checkRules(path, data);
        writes.push([path, JSON.stringify(data)]);
      },
    });
    for (const [path, data] of writes) this.docs.set(path, data);
    return result as T;
  }
  get room() {
    return this.read(`rooms/${CODE}`);
  }
}

const uuid = (kind: string, n: number) => `${kind}${String(n).padStart(8 - kind.length, "0")}-0000-4000-8000-000000000000`;
export const band = (n: number, name: string, members: string[], extra: Partial<Band> = {}): Band => ({
  id: uuid("ba", n), name, members, setlist: [`曲${n}/歌手${n}`], desiredTime: "", ngTime: "", allowedDayIds: [],
  hasSync: false, hasKeyboard: false, gearTags: [], raw: "", ...extra,
});
export const slot = (n: number, bandId: string | null, label: string | null = null, minutes: number | null = null): TimetableSlot => ({
  id: uuid("5a", n), bandId, customLabel: label, customDurationMinutes: minutes, startTime: "", endTime: "",
});
export function day(n: number, date: string | null, startTime: string, slots: TimetableSlot[], bands: Band[]): TimetableDay {
  const settings = { startTime, performanceMinutes: 20, transitionMinutes: 10 };
  return { id: uuid("da", n), label: `${n}日目`, date, settings, slots: recomputeTimes(slots, settings, bands) };
}

/** 今から offset 分後の HH:MM。 */
export const fromNow = (offset: number) => clock(new Date(Date.now() + offset * 60_000));

/** 1 日目は今日で、いま始まるところ。A(20分) → 転換10分 → B → 休憩 → C → 空き枠。 */
export function sampleRoom(startOffset = 0): Doc {
  const bands = [
    band(1, "アルファ", ["山田太郎", "佐藤花子"]),
    band(2, "ブラボー", ["鈴木一郎"]),
    band(3, "チャーリー", ["高橋次郎"]),
    band(4, "デルタ", ["山田 太郎", "伊藤三郎"]),
  ];
  const slots = [slot(1, bands[0].id), slot(2, bands[1].id), slot(3, null, "休憩", 30), slot(4, bands[2].id), slot(5, null)];
  return {
    liveName: "テストライブ", venue: "ホール", organizationName: "部",
    venueHours: { openTime: "00:00", closeTime: "23:59" },
    bands,
    days: [day(1, todayDate(), fromNow(startOffset), slots, bands), day(2, "2030-03-14", "10:00", [slot(6, null), slot(7, null)], bands)],
    applications: [],
    progress: { dayId: null, slotId: null, phase: "standby", updatedAt: 0, updatedBy: "" },
    paConfig: { links: [{ bandId: "x", url: "https://example.com" }], updatedAt: 1 },
    updatedAt: 1000,
  };
}

/** 本物の MCP クライアントで、HTTP の入口からつなぐ。 */
export async function connect(store: DocStore, secret = SECRET) {
  const endpoint = createEndpoint({ store, roomCode: CODE, secret: SECRET, appUrl: "https://app.example/" });
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`https://connector.example/mcp/${secret}`), {
      fetch: (url, init) => endpoint(new Request(url, init)),
    }),
  );
  const raw = async (name: string, args: object = {}) => {
    const result = (await client.callTool({ name, arguments: args as Record<string, unknown> })) as any;
    return { error: Boolean(result.isError), text: result.content[0].text as string };
  };
  return {
    client,
    ok: async (name: string, args: object = {}) => {
      const { error, text } = await raw(name, args);
      assert.ok(!error, `${name}: ${text}`);
      return JSON.parse(text);
    },
    fail: async (name: string, args: object, pattern: RegExp) => {
      const { error, text } = await raw(name, args);
      assert.ok(error, `${name} should fail: ${text}`);
      assert.match(text, pattern);
    },
  };
}
export async function setup(room: Doc = sampleRoom(), extra: Record<string, Doc> = {}) {
  const store = new MemoryStore({ [`rooms/${CODE}`]: room, ...extra });
  return { store, ...(await connect(store)) };
}
export const slotNames = (store: MemoryStore, dayIndex = 0): string[] => {
  const { days, bands } = store.room;
  return days[dayIndex].slots.map(
    (item: TimetableSlot) => bands.find((one: Band) => one.id === item.bandId)?.name ?? item.customLabel ?? "空き",
  );
};
