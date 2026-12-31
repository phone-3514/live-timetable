// 時間割の編集。どれもアプリのストアの操作をそのまま呼ぶ。
import type { TimetableSettings } from "../../src/types";
import { useAppStore } from "../../src/store/useAppStore";
import { validateBandSwap } from "../../src/utils/bandSwap";
import { explainBlockers } from "../../src/utils/closingCandidates";
import { canPlaceBandInSlot } from "../../src/utils/scheduleEligibility";
import { ToolError } from "./errors";
import { findBand, findDay, findSlot, slotName, type Located } from "./refs";
import type { Live } from "./state";
import { around, daySummary, dayView } from "./views";

const dayById = (live: Live, id: string) => live.s().days.find((day) => day.id === id)!;

export function placeBand(live: Live, input: { band: string; slot?: string; day?: string }) {
  const state = live.s();
  const band = findBand(state, input.band);
  let target: Located;
  if (input.slot) {
    target = findSlot(state, input.slot, input.day);
  } else {
    const day = findDay(state, input.day);
    const index = day.slots.findIndex(
      (slot) => !slot.bandId && slot.customLabel === null && canPlaceBandInSlot(band, day, slot, state.venueHours),
    );
    if (index < 0) {
      const empty = day.slots.some((slot) => !slot.bandId && slot.customLabel === null);
      throw new ToolError(
        empty
          ? `${day.label}の空き枠はどれも「${band.name}」の日時の条件に合いません。`
          : `${day.label}に空き枠がありません。add_slots で枠を足すか、slot で入れる位置を指定してください。`,
      );
    }
    target = { day, slot: day.slots[index], index };
  }
  const { day, slot } = target;
  if (slot.bandId === band.id) throw new ToolError(`「${band.name}」はすでにその枠にいます。`);
  if (slot.customLabel !== null) {
    throw new ToolError(`「${slot.customLabel}」の枠にはバンドを入れられません。出演枠を指定してください。`);
  }
  if (!canPlaceBandInSlot(band, day, slot, state.venueHours)) {
    const why = explainBlockers(band, day, slot, state.venueHours).join("、");
    throw new ToolError(`「${band.name}」は ${day.label} ${slot.startTime} に入れられません: ${why || "日時の条件に合いません"}`);
  }
  const occupied = slot.bandId !== null;
  if (occupied) live.app().insertBandAtSlot(band.id, slot.id);
  else live.app().assignBandToSlot(band.id, slot.id);
  const placed = live.s().days.flatMap((item) => item.slots).find((item) => item.bandId === band.id)!;
  return {
    placed: band.name,
    ...(occupied ? { note: `「${slotName(slot, state.bands)}」以降を後ろへずらして入れました。` } : {}),
    ...around(live.s(), placed.id),
  };
}

export function unplaceBand(live: Live, ref: string) {
  const band = findBand(live.s(), ref);
  const slots = live.s().days.flatMap((day) => day.slots).filter((slot) => slot.bandId === band.id);
  if (slots.length === 0) throw new ToolError(`「${band.name}」は配置されていません。`);
  for (const slot of slots) live.app().unassignSlot(slot.id);
  return { unplaced: band.name, note: "枠は空き枠として残しています。" };
}

export function swapBands(live: Live, first: string, second: string) {
  const state = live.s();
  const slotOf = (ref: string) => {
    const band = findBand(state, ref);
    const slot = state.days.flatMap((day) => day.slots).find((item) => item.bandId === band.id);
    if (!slot) throw new ToolError(`「${band.name}」は配置されていません。place_band を使ってください。`);
    return { band, slot };
  };
  const a = slotOf(first);
  const b = slotOf(second);
  const check = validateBandSwap(state.days, state.bands, state.venueHours, a.slot.id, b.slot.id);
  if (!check.canSwap) throw new ToolError(`入れ替えられません: ${check.blockingReasons.join("、")}`);
  live.app().swapSlotBands(a.slot.id, b.slot.id);
  return {
    swapped: [`${a.band.name} → ${b.slot.startTime}`, `${b.band.name} → ${a.slot.startTime}`],
    ...(check.warnings.length > 0 ? { notes: check.warnings } : {}),
  };
}

export function moveSlot(live: Live, input: { slot: string; day?: string; to_day?: string; position: number }) {
  const state = live.s();
  const source = findSlot(state, input.slot, input.day);
  const target = input.to_day ? findDay(state, input.to_day) : source.day;
  const name = slotName(source.slot, state.bands);
  if (target.id === source.day.id) {
    const to = Math.min(input.position, target.slots.length) - 1;
    const result = live.app().reorderSlots(source.slot.id, target.slots[to].id);
    if (result.status === "blocked") {
      throw new ToolError(`動かすと日時の条件に合わなくなるバンドがあります: ${result.bandNames.join("、")}`);
    }
  } else if (live.app().moveSlotToDay(source.slot.id, target.id, input.position - 1) === "blocked") {
    throw new ToolError(`「${name}」はその位置だと日時の条件に合いません。`);
  }
  return { moved: name, ...around(live.s(), source.slot.id) };
}

export function reorderDay(live: Live, dayRef: string | undefined, names: string[]) {
  const state = live.s();
  const day = findDay(state, dayRef);
  const onDay = new Set(day.slots.map((slot) => slot.bandId));
  const ordered = names.map((ref) => findBand({ ...state, bands: state.bands.filter((band) => onDay.has(band.id)) }, ref).name);
  live.app().reorderDayBandsByNames(day.id, ordered);
  return dayView(dayById(live, day.id), live.s().bands);
}

export type AddSlotsInput = { day?: string; count?: number; label?: string; minutes?: number; hidden?: boolean; position?: number };

export function addSlots(live: Live, input: AddSlotsInput) {
  const day = findDay(live.s(), input.day);
  const before = day.slots.length;
  if (input.label !== undefined) live.app().addCustomSlot(day.id, input.label, input.minutes ?? 10, input.hidden);
  else live.app().addSlots(day.id, input.count ?? 1);
  if (input.position !== undefined && input.position <= before) {
    // 末尾に足したものを、指定の位置へ順に動かす。
    const added = dayById(live, day.id).slots.slice(before);
    for (const [offset, slot] of added.entries()) {
      const over = dayById(live, day.id).slots[input.position - 1 + offset];
      const result = live.app().reorderSlots(slot.id, over.id);
      if (result.status === "blocked") {
        throw new ToolError(`その位置に入れると日時の条件に合わなくなるバンドがあります: ${result.bandNames.join("、")}`);
      }
    }
  }
  return dayView(dayById(live, day.id), live.s().bands);
}

export function addShowFlow(live: Live, dayRef?: string) {
  const day = findDay(live.s(), dayRef);
  live.app().addStandardShowFlowEvents(day.id);
  return dayView(dayById(live, day.id), live.s().bands);
}

export type UpdateSlotInput = {
  slot: string; day?: string; label?: string; minutes?: number; hidden?: boolean; start_time?: string | null;
};

export function updateSlot(live: Live, input: UpdateSlotInput) {
  const { day, slot } = findSlot(live.s(), input.slot, input.day);
  const eventOnly = input.label !== undefined || input.minutes !== undefined || input.hidden !== undefined;
  if (eventOnly && slot.customLabel === null) {
    throw new ToolError("名前・長さを変えられるのは休憩などの枠だけです。バンドの演奏時間は update_band で変えます。");
  }
  live.app().updateSlotContent(day.id, slot.id, {
    ...(input.label !== undefined ? { customLabel: input.label } : {}),
    ...(input.minutes !== undefined ? { customDurationMinutes: input.minutes } : {}),
    ...(input.hidden !== undefined ? { hidden: input.hidden } : {}),
    ...(input.start_time !== undefined ? { startTimeOverride: input.start_time } : {}),
  });
  return around(live.s(), slot.id);
}

export function removeSlot(live: Live, ref: string, dayRef?: string) {
  const state = live.s();
  const { day, slot } = findSlot(state, ref, dayRef);
  const name = slotName(slot, state.bands);
  live.app().removeSlot(day.id, slot.id);
  return {
    removed: `${day.label} ${slot.startTime} ${name}`,
    ...(slot.bandId ? { note: `「${name}」は未配置に戻りました。` } : {}),
    day: daySummary(dayById(live, day.id)),
  };
}

export type DayInput = {
  label?: string; date?: string | null; start_time?: string; performance_minutes?: number; changeover_minutes?: number;
  deadline?: string | null; deadline_basis?: "lastBand" | "final";
};

function applyDay(live: Live, dayId: string, input: DayInput) {
  if (input.label !== undefined) live.app().renameDay(dayId, input.label);
  if (input.date !== undefined) live.app().updateDayDate(dayId, input.date);
  const settings: Partial<TimetableSettings> = {
    ...(input.start_time !== undefined ? { startTime: input.start_time } : {}),
    ...(input.performance_minutes !== undefined ? { performanceMinutes: input.performance_minutes } : {}),
    ...(input.changeover_minutes !== undefined ? { transitionMinutes: input.changeover_minutes } : {}),
    ...(input.deadline !== undefined ? { deadline: input.deadline ?? undefined } : {}),
    ...(input.deadline_basis !== undefined ? { deadlineBasis: input.deadline_basis } : {}),
  };
  if (Object.keys(settings).length > 0) live.app().updateSettings(dayId, settings);
}

/** 日付を変えると、希望日に合わなくなったバンドはアプリ側で自動的に未配置へ戻る。それを知らせる。 */
function reportUnplaced(live: Live, run: () => string) {
  const placed = () => new Set(live.s().days.flatMap((day) => day.slots.flatMap((slot) => slot.bandId ?? [])));
  const before = placed();
  const dayId = run();
  const after = placed();
  const lost = live.s().bands.filter((band) => before.has(band.id) && !after.has(band.id)).map((band) => band.name);
  return {
    day: daySummary(dayById(live, dayId)),
    ...(lost.length > 0 ? { returned_to_unplaced: lost } : {}),
  };
}

export const addDay = (live: Live, input: DayInput) =>
  reportUnplaced(live, () => {
    live.app().addDay();
    const { id } = live.s().days.at(-1)!;
    applyDay(live, id, input);
    return id;
  });

export const updateDay = (live: Live, ref: string | undefined, input: DayInput) =>
  reportUnplaced(live, () => {
    const { id } = findDay(live.s(), ref);
    applyDay(live, id, input);
    return id;
  });

export function removeDay(live: Live, ref: string) {
  const state = live.s();
  const day = findDay(state, ref);
  if (state.days.length === 1) throw new ToolError("最後の 1 日は削除できません。");
  const bands = day.slots.filter((slot) => slot.bandId).map((slot) => slotName(slot, state.bands));
  live.app().removeDay(day.id);
  if (state.progress.dayId === day.id) {
    live.progress().setProgress({ dayId: null, slotId: null, phase: "standby" }, "Claude", "進行中の日を削除");
  }
  return { will_remove: day.label, slots: day.slots.length, bands_returned_to_unplaced: bands };
}

export function resetTimetable(live: Live, mode: "unplace_all_bands" | "delete_all_slots") {
  const slots = live.s().days.flatMap((day) => day.slots);
  if (mode === "delete_all_slots") live.app().clearAllSlots();
  else live.app().resetAllPlacements();
  return {
    will_do: mode === "delete_all_slots" ? "全日程の枠をすべて削除" : "全バンドを未配置に戻す(枠は残す)",
    slots: slots.length,
    bands: slots.filter((slot) => slot.bandId).length,
  };
}

export function autoSchedule(live: Live, pattern?: ReturnType<typeof useAppStore.getState>["ratingPattern"]) {
  const placedBefore = new Set(live.s().days.flatMap((day) => day.slots.flatMap((slot) => slot.bandId ?? [])));
  if (live.s().bands.every((band) => placedBefore.has(band.id))) {
    throw new ToolError("未配置のバンドがありません。並べ直すなら、先に reset_timetable で未配置に戻してください。");
  }
  if (pattern) live.app().setRatingPattern(pattern);
  live.app().autoScheduleAllDays();
  const state = live.s();
  const placed = new Set(state.days.flatMap((day) => day.slots.flatMap((slot) => slot.bandId ?? [])));
  return {
    newly_placed: state.bands.filter((band) => placed.has(band.id) && !placedBefore.has(band.id)).length,
    still_unplaced: state.bands.filter((band) => !placed.has(band.id)).map((band) => band.name),
    message: live.toast(),
    days: state.days.map((day) => ({
      day: day.label,
      slots: day.slots.map((slot) => `${slot.startTime}-${slot.endTime} ${slotName(slot, state.bands)}`),
    })),
  };
}

