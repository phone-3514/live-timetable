// 「バンド名」「2日目」「14:20 の枠」のような指定から、実際の対象を探す。
import type { Application, Band, TimetableDay, TimetableSlot } from "../../src/types";
import { normalizeMemberName } from "../../src/utils/normalizeMemberName";
import { ToolError } from "./errors";
import type { RoomState } from "./state";

/** 表示用の短い ID。UUID の先頭 8 文字で、指定するときもこの長さで受け付ける。 */
export const short = (id: string) => (/^[0-9a-f]{8}-/.test(id) ? id.slice(0, 8) : id);
export const fold = (value: string) => value.normalize("NFKC").toLowerCase().replace(/\s+/g, "");

export function pick<T extends { id: string }>(items: T[], ref: string, name: (item: T) => string, kind: string, hint: string): T {
  const wanted = ref.trim();
  const steps: ((item: T) => boolean)[] = [
    (item) => item.id === wanted,
    (item) => short(item.id) === wanted,
    (item) => name(item).trim() === wanted,
    (item) => fold(name(item)) === fold(wanted),
    (item) => fold(wanted) !== "" && fold(name(item)).includes(fold(wanted)),
  ];
  for (const step of steps) {
    const found = items.filter(step);
    if (found.length === 1) return found[0];
    if (found.length > 1) {
      const names = found.slice(0, 10).map((item) => `${name(item)}(id: ${short(item.id)})`).join("、");
      throw new ToolError(`${kind}「${ref}」に当てはまるものが複数あります: ${names}。ID で指定してください。`);
    }
  }
  throw new ToolError(`${kind}「${ref}」が見つかりません。${hint}`);
}

export const findBand = (state: RoomState, ref: string): Band =>
  pick(state.bands, ref, (band) => band.name, "バンド", "list_bands で確かめてください。");

export const findApplication = (state: RoomState, ref: string): Application =>
  pick(state.applications, ref, (item) => item.bandName, "申請", "list_applications で確かめてください。");

export const pad2 = (n: number) => String(n).padStart(2, "0");
// プロセスの時間帯は build.mjs の先頭で日本時間に固定している。
export const todayDate = (now = new Date()) => `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
export const clock = (now = new Date()) => `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

/** 日の指定: ID・日付・ラベル・「1」「2日目」・today。省くと、進行中の日 → 今日 → 1 日だけならその日。 */
export function findDay(state: RoomState, ref?: string): TimetableDay {
  const { days, progress } = state;
  if (days.length === 0) throw new ToolError("日程がまだありません。");
  if (!ref) {
    const auto =
      (progress.slotId ? days.find((day) => day.id === progress.dayId) : undefined) ??
      days.find((day) => day.date === todayDate()) ??
      (days.length === 1 ? days[0] : undefined);
    if (auto) return auto;
    throw new ToolError(`どの日かを day で指定してください: ${days.map((day) => day.label).join("、")}`);
  }
  const wanted = ref.trim() === "today" || ref.trim() === "今日" ? todayDate() : ref.trim();
  const exact = days.find((day) => day.date === wanted || day.label === wanted);
  if (exact) return exact;
  const index = /^(\d{1,2})(?:日目)?$/.exec(wanted);
  if (index && days[Number(index[1]) - 1]) return days[Number(index[1]) - 1];
  return pick(days, wanted, (day) => day.label, "日程", `ある日程: ${days.map((day) => day.label).join("、")}`);
}

export function slotName(slot: TimetableSlot | undefined, bands: Band[]): string {
  if (!slot) return "—";
  return bands.find((band) => band.id === slot.bandId)?.name ?? slot.customLabel ?? "空き枠";
}

export type Located = { day: TimetableDay; slot: TimetableSlot; index: number };

/** 枠の指定: ID・開始時刻(14:20)・バンド名・枠の名前(休憩など)・「3番目」。 */
export function findSlot(state: RoomState, ref: string, dayRef?: string): Located {
  const wanted = ref.trim();
  const scope = dayRef ? [findDay(state, dayRef)] : state.days;
  const all: Located[] = scope.flatMap((day) => day.slots.map((slot, index) => ({ day, slot, index })));
  const byId = all.filter(({ slot }) => slot.id === wanted || short(slot.id) === wanted);
  if (byId.length === 1) return byId[0];

  const position = /^(?:#|No\.?)?(\d{1,3})(?:番目|枠目)?$/i.exec(wanted);
  if (position) {
    const day = findDay(state, dayRef);
    const slot = day.slots[Number(position[1]) - 1];
    if (slot) return { day, slot, index: Number(position[1]) - 1 };
    throw new ToolError(`${day.label}に ${wanted} の枠はありません(全 ${day.slots.length} 枠)。`);
  }
  const time = /^(\d{1,2}):(\d{2})$/.exec(wanted);
  const matches = time
    ? all.filter(({ slot }) => slot.startTime === `${pad2(Number(time[1]))}:${time[2]}`)
    : [
        all.filter(({ slot }) => slotName(slot, state.bands) === wanted),
        all.filter(({ slot }) => fold(slotName(slot, state.bands)) === fold(wanted)),
        all.filter(({ slot }) => fold(slotName(slot, state.bands)).includes(fold(wanted))),
      ].find((found) => found.length > 0) ?? [];
  if (matches.length === 1) return matches[0];
  if (matches.length === 0) throw new ToolError(`枠「${ref}」が見つかりません。get_timetable で確かめてください。`);
  const names = matches
    .slice(0, 10)
    .map(({ day, slot }) => `${day.label} ${slot.startTime} ${slotName(slot, state.bands)}(id: ${short(slot.id)})`)
    .join("、");
  throw new ToolError(`枠「${ref}」に当てはまるものが複数あります: ${names}。ID で指定してください。`);
}

/** メンバー名の一致。表記ゆれ(空白・全角半角)はアプリと同じ基準でそろえる。 */
export const memberMatches = (name: string, query: string) => {
  const target = normalizeMemberName(name);
  return target !== "" && target.includes(normalizeMemberName(query));
};
