// 当日運営。StageControlPanel.tsx のボタンと同じ手順で、進行位置と以降の時刻を動かす。
import type { StagePhase } from "../../src/store/useProgressStore";
import type { TimetableSlot } from "../../src/types";
import { alignTimeToReference } from "../../src/utils/scheduleTimes";
import { computeAutoProgress } from "../../src/utils/autoProgress";
import { timeToMinutes } from "../../src/utils/time";
import { ToolError } from "./errors";
import { clock, findDay, findSlot, type Located } from "./refs";
import type { Live } from "./state";
import { progressView } from "./views";

const ACTOR = "Claude";
const phaseFor = (slot: TimetableSlot): StagePhase => (slot.bandId ? "performing" : "break");
/** 予定の時刻から今までのずれ(分)。日付をまたぐ場合も近いほうで数える。 */
const offsetFromNow = (time: string) => {
  const scheduled = timeToMinutes(time);
  return alignTimeToReference(clock(), scheduled) - scheduled;
};

function currentSlot(live: Live): Located | null {
  const state = live.s();
  const { dayId, slotId } = state.progress;
  const day = state.days.find((item) => item.id === dayId);
  const index = day?.slots.findIndex((slot) => slot.id === slotId) ?? -1;
  return day && index >= 0 ? { day, slot: day.slots[index], index } : null;
}

function requireCurrent(live: Live): Located {
  const current = currentSlot(live);
  if (!current) throw new ToolError("まだ進行していません。start_performance で始めてください。");
  return current;
}

function setPosition(live: Live, at: Located, phase: StagePhase, action: string) {
  live.progress().setProgress({ dayId: at.day.id, slotId: at.slot.id, phase }, ACTOR, action);
}

export function startPerformance(live: Live, ref?: string, dayRef?: string) {
  const state = live.s();
  const current = currentSlot(live);
  let target: Located;
  if (ref) {
    target = findSlot(state, ref, dayRef ?? (state.progress.slotId ? state.progress.dayId ?? undefined : undefined));
  } else if (!current || (dayRef && findDay(state, dayRef).id !== current.day.id)) {
    const day = findDay(state, dayRef);
    if (!day.slots[0]) throw new ToolError(`${day.label}に枠がありません。`);
    target = { day, slot: day.slots[0], index: 0 };
  } else if (state.progress.phase === "standby") {
    target = current;
  } else {
    if (state.progress.phase === "performing") {
      throw new ToolError("まだ出演中です。終わったなら end_performance を、続けて別の枠を始めるなら slot を指定してください。");
    }
    const slot = current.day.slots[current.index + 1];
    if (!slot) throw new ToolError("最後の枠なので、次の出演はありません。");
    target = { day: current.day, slot, index: current.index + 1 };
  }
  const shift = offsetFromNow(target.slot.startTime);
  if (Math.abs(shift) > 180) {
    throw new ToolError(
      `${target.day.label} ${target.slot.startTime} の枠は今(${clock()})から 3 時間以上離れているので、時刻を動かしませんでした。` +
        "日や枠が合っているかを確かめてください。時刻を変えずに位置だけ動かすなら set_stage_position を使います。",
    );
  }
  live.app().adjustScheduleFrom(target.day.id, target.slot.id, shift);
  setPosition(live, target, phaseFor(target.slot), "現在時刻に合わせて開始");
  return { shifted_minutes: shift, progress: progressView(live.s()) };
}

export function endPerformance(live: Live) {
  const current = requireCurrent(live);
  const { phase } = live.s().progress;
  if (phase !== "performing" && phase !== "break") throw new ToolError("いまは出演中・休憩中ではありません。");
  const next = current.day.slots[current.index + 1];
  const shift = next ? offsetFromNow(current.slot.endTime) : 0;
  if (Math.abs(shift) > 180) {
    throw new ToolError(`終了予定 ${current.slot.endTime} が今から 3 時間以上離れているので、変更しませんでした。`);
  }
  if (next) live.app().adjustScheduleFrom(current.day.id, next.id, shift);
  setPosition(live, current, "transition", "出演終了・転換開始");
  return { shifted_minutes: shift, progress: progressView(live.s()) };
}

export type PositionInput = {
  action: "jump" | "sync_to_clock" | "finish" | "stop";
  slot?: string;
  day?: string;
  phase?: StagePhase;
};

/** 時刻は変えずに、進行位置だけを動かす。 */
export function setStagePosition(live: Live, input: PositionInput) {
  const state = live.s();
  if (input.action === "stop") {
    const dayId = state.progress.dayId ?? findDay(state, input.day).id;
    live.progress().setProgress({ dayId, slotId: null, phase: "standby" }, ACTOR, "進行モードを停止");
  } else if (input.action === "finish") {
    setPosition(live, requireCurrent(live), "finished", "終演");
  } else if (input.action === "sync_to_clock") {
    const day = findDay(state, input.day);
    const first = day.slots[0];
    if (!first) throw new ToolError(`${day.label}に枠がありません。`);
    const { target } = computeAutoProgress(day.slots, first.id, "standby", new Date());
    const index = day.slots.findIndex((slot) => slot.id === target?.slotId);
    if (!target) throw new ToolError(`${day.label}はまだ始まっていません(開始 ${first.startTime})。`);
    setPosition(live, { day, slot: day.slots[index], index }, target.phase, "現在時刻へ同期");
  } else {
    if (!input.slot) throw new ToolError("移動先の枠を slot で指定してください。");
    const target = findSlot(state, input.slot, input.day);
    setPosition(live, target, input.phase ?? phaseFor(target.slot), "進行位置を変更");
  }
  return { progress: progressView(live.s()) };
}

/** 押し・巻き。minutes が null なら定刻へ戻す。 */
export function shiftSchedule(live: Live, minutes: number | null, from?: string, dayRef?: string) {
  const state = live.s();
  let target = from ? findSlot(state, from, dayRef) : currentSlot(live);
  if (!target) {
    const day = findDay(state, dayRef);
    if (!day.slots[0]) throw new ToolError(`${day.label}に枠がありません。`);
    target = { day, slot: day.slots[0], index: 0 };
  }
  if (minutes === null) live.app().resetScheduleFrom(target.day.id, target.slot.id);
  else live.app().adjustScheduleFrom(target.day.id, target.slot.id, minutes);
  const day = live.s().days.find((item) => item.id === target.day.id)!;
  const names = new Map(live.s().bands.map((band) => [band.id, band.name]));
  return {
    day: day.label,
    from: names.get(target.slot.bandId ?? "") ?? target.slot.customLabel ?? "空き枠",
    times: day.slots
      .slice(target.index)
      .map((slot) => `${slot.startTime}-${slot.endTime} ${names.get(slot.bandId ?? "") ?? slot.customLabel ?? "空き枠"}`),
  };
}
