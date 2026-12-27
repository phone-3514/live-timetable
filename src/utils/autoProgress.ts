// 当日運営の「オート進行」: 各枠の見込み時刻(startTime/endTime。押しの補正で更新される)と
// 時計を比べて、進行位置をどこへ進めるべきかを決める。時刻そのものは動かさない
// (押しの補正は従来どおり手動の操作で行い、オートはその更新後の時刻に従う)。
import type { TimetableSlot } from "../types";
import type { StagePhase } from "../store/useProgressStore";
import { alignTimeToReference } from "./scheduleTimes";
import { timeToMinutes } from "./time";

export type AutoProgressResult = {
  /** 進めるべき位置。今のままでよいときは null。 */
  target: { slotId: string; phase: StagePhase } | null;
  /** 次に自動で切り替わる時刻と、そのときの切り替え内容(表示用)。もう切り替えがなければ null。 */
  upcoming: { at: string; phase: StagePhase; slotId: string } | null;
};

const phaseFor = (slot: TimetableSlot): StagePhase => (slot.bandId ? "performing" : "break");

/** 日をまたぐ並びでも順に増えていく分単位の開始・終了。 */
function slotRanges(slots: TimetableSlot[]) {
  let previousStart = slots.length > 0 ? timeToMinutes(slots[0].startTime) : 0;
  return slots.map((slot) => {
    const start = alignTimeToReference(slot.startTime, previousStart);
    const end = alignTimeToReference(slot.endTime, start);
    previousStart = start;
    return { start, end: end < start ? start : end };
  });
}

export function computeAutoProgress(
  slots: TimetableSlot[],
  slotId: string | null,
  phase: StagePhase,
  now: Date,
): AutoProgressResult {
  const none: AutoProgressResult = { target: null, upcoming: null };
  if (slots.length === 0 || phase === "finished") return none;
  // 進行を始めていない(位置なし)ときは、最初の枠の開始前として扱う。
  let index = slotId ? slots.findIndex((slot) => slot.id === slotId) : 0;
  let current: StagePhase = slotId ? phase : "standby";
  if (index < 0) return none;

  const ranges = slotRanges(slots);
  const clock = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
  const nowMinutes = alignTimeToReference(clock, ranges[index].start);

  let changed = false;
  let upcoming: AutoProgressResult["upcoming"] = null;
  // 長く止めていた後にオンにしても、一度で今の位置まで追いつく。
  for (let guard = 0; guard < slots.length * 3 + 3; guard++) {
    const slot = slots[index];
    const range = ranges[index];
    const nextIndex = index + 1;
    const nextSlot = slots[nextIndex];
    const nextRange = ranges[nextIndex];

    if (current === "standby") {
      if (nowMinutes >= range.start) {
        current = phaseFor(slot);
        changed = true;
        continue;
      }
      upcoming = { at: slot.startTime, phase: phaseFor(slot), slotId: slot.id };
      break;
    }

    if (current === "transition") {
      if (!nextSlot || !nextRange) {
        current = "finished";
        changed = true;
        break;
      }
      if (nowMinutes >= nextRange.start) {
        index = nextIndex;
        current = phaseFor(nextSlot);
        changed = true;
        continue;
      }
      upcoming = { at: nextSlot.startTime, phase: phaseFor(nextSlot), slotId: nextSlot.id };
      break;
    }

    // 出演中・休憩などの枠の途中
    if (nowMinutes >= range.end) {
      if (!nextSlot || !nextRange) {
        current = "finished";
        changed = true;
        break;
      }
      if (nextRange.start > range.end) {
        current = "transition";
      } else {
        index = nextIndex;
        current = phaseFor(nextSlot);
      }
      changed = true;
      continue;
    }
    if (!nextSlot || !nextRange) upcoming = { at: slot.endTime, phase: "finished", slotId: slot.id };
    else if (nextRange.start > range.end) upcoming = { at: slot.endTime, phase: "transition", slotId: slot.id };
    else upcoming = { at: slot.endTime, phase: phaseFor(nextSlot), slotId: nextSlot.id };
    break;
  }

  return {
    target: changed ? { slotId: slots[index].id, phase: current } : null,
    upcoming: current === "finished" ? null : upcoming,
  };
}
