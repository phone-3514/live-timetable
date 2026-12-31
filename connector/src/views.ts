// 読み取りの結果を、Claude が読みやすい形に整える。
import { getPlacedBandIds, UNRESOLVED_DAY_ID } from "../../src/store/useAppStore";
import { computeMemberFrameCounts, listSingleSlotMemberNames, computeHighParticipation } from "../../src/store/useApplicationStore";
import type { StagePhase } from "../../src/store/useProgressStore";
import type { Application, Band, TimetableDay, TimetableSlot } from "../../src/types";
import { getLiveCompositionRating } from "../../src/utils/liveCompositionRating";
import { clock, findSlot, short, slotName, todayDate } from "./refs";
import type { RoomState } from "./state";

export const PHASE_LABEL: Record<StagePhase, string> = {
  standby: "待機中",
  performing: "出演中",
  transition: "転換中",
  break: "休憩・イベント中",
  finished: "終演",
};

const trimmed = (value: string | undefined) => value?.trim() || undefined;

export function slotView(slot: TimetableSlot, index: number, bands: Band[]) {
  return {
    no: index + 1,
    id: short(slot.id),
    time: `${slot.startTime}-${slot.endTime}`,
    name: slotName(slot, bands),
    kind: slot.bandId ? "band" : slot.customLabel === null ? "empty" : slot.hidden ? "margin" : "event",
    ...(slot.delayMinutes ? { delay_minutes: slot.delayMinutes } : {}),
  };
}

export function dayView(day: TimetableDay, bands: Band[], members = false) {
  const byId = new Map(bands.map((band) => [band.id, band]));
  return {
    ...daySummary(day),
    slots: day.slots.map((slot, index) => ({
      ...slotView(slot, index, bands),
      ...(members && slot.bandId ? { members: byId.get(slot.bandId)?.members } : {}),
    })),
  };
}

export function daySummary(day: TimetableDay) {
  const { settings, slots } = day;
  return {
    id: short(day.id),
    label: day.label,
    date: day.date,
    start: settings.startTime,
    end: slots.at(-1)?.endTime ?? null,
    default_performance_minutes: settings.performanceMinutes,
    default_changeover_minutes: settings.transitionMinutes,
    ...(settings.deadline ? { deadline: settings.deadline, deadline_basis: settings.deadlineBasis ?? "lastBand" } : {}),
    bands: slots.filter((slot) => slot.bandId).length,
    empty_slots: slots.filter((slot) => !slot.bandId && slot.customLabel === null).length,
  };
}

export function progressView({ progress, days, bands }: RoomState) {
  const day = days.find((item) => item.id === progress.dayId);
  const index = day?.slots.findIndex((slot) => slot.id === progress.slotId) ?? -1;
  if (!day || index < 0) return { now: clock(), phase: "進行していません" };
  const current = day.slots[index];
  const next = day.slots[index + 1];
  return {
    now: clock(),
    day: day.label,
    phase: PHASE_LABEL[progress.phase],
    current: slotView(current, index, bands),
    ...(next ? { next: slotView(next, index + 1, bands) } : {}),
    ...(progress.phase === "performing" && progress.updatedAt
      ? { elapsed_minutes: Math.max(0, Math.floor((Date.now() - progress.updatedAt) / 60_000)) }
      : {}),
    expected_end_of_day: day.slots.at(-1)?.endTime,
    updated_by: progress.updatedBy,
  };
}

function placement(state: RoomState, bandId: string) {
  for (const day of state.days) {
    const slot = day.slots.find((item) => item.bandId === bandId);
    if (slot) return { day: day.label, time: `${slot.startTime}-${slot.endTime}`, slot_id: short(slot.id) };
  }
  return null;
}

export function allowedDays(state: RoomState, band: Band): string[] | string {
  if (band.allowedDayIds.length === 0) return "すべての日";
  if (band.allowedDayIds.includes(UNRESOLVED_DAY_ID)) return "希望日に合う日程がありません";
  return state.days.filter((day) => band.allowedDayIds.includes(day.id)).map((day) => day.label);
}

export function bandView(state: RoomState, band: Band, detail: boolean) {
  const base = {
    id: short(band.id),
    name: band.name,
    members: band.members,
    placed: placement(state, band.id),
    duration_minutes: band.durationMinutes ?? "日の既定",
    ...(trimmed(band.desiredTime) ? { desired_time: band.desiredTime } : {}),
    ...(trimmed(band.ngTime) ? { ng_time: band.ngTime } : {}),
    ...(band.hasSync ? { sync: true } : {}),
    ...(band.hasKeyboard ? { keyboard: true } : {}),
  };
  if (!detail) return base;
  const application = state.applications.find((item) => item.linkedBandId === band.id);
  return {
    ...base,
    member_details: band.memberDetails?.length ? band.memberDetails : undefined,
    setlist: band.setlist,
    allowed_days: allowedDays(state, band),
    changeover_minutes: band.customTransitionMinutes ?? "日の既定",
    gear_tags: band.gearTags,
    rating: getLiveCompositionRating(band),
    reason_note: trimmed(band.timeReasonNote),
    parse_warning: band.parseWarning,
    application: application ? { id: short(application.id), applicant: application.applicantName } : undefined,
  };
}

export function applicationView(state: RoomState, item: Application, detail: boolean) {
  const counts = computeMemberFrameCounts(state.applications);
  const single = listSingleSlotMemberNames(item, counts);
  const heavy = computeHighParticipation(item).highCount;
  const base = {
    id: short(item.id),
    band: item.bandName,
    applicant: item.applicantName,
    applied_at: item.applicationDateTime,
    approved: item.approved,
    duration_minutes: item.durationMinutes,
    ...(trimmed(item.desiredDateTime) ? { desired: item.desiredDateTime } : {}),
    ...(trimmed(item.timeReasonNote) ? { reason_note: item.timeReasonNote } : {}),
    ...(single.length > 0 ? { members_only_in_this_band: single } : {}),
    ...(heavy > 0 ? { members_over_two_slots: heavy } : {}),
    ...(item.parseWarning ? { parse_warning: item.parseWarning } : {}),
  };
  if (!detail) return base;
  return { ...base, members: item.members, setlist: item.setlist, sync: item.hasSync, raw: item.raw };
}

export function overview(state: RoomState) {
  const placed = getPlacedBandIds(state.days);
  const unplaced = state.bands.filter((band) => !placed.has(band.id));
  return {
    today: todayDate(),
    now: clock(),
    live_name: state.liveName,
    venue: state.venue,
    organization: state.organizationName,
    venue_hours: `${state.venueHours.openTime}-${state.venueHours.closeTime}`,
    days: state.days.map(daySummary),
    progress: progressView(state),
    bands: { total: state.bands.length, unplaced: unplaced.map((band) => band.name) },
    applications: {
      total: state.applications.length,
      pending: state.applications.filter((item) => !item.approved).length,
    },
  };
}

/** 変更後の枠の見え方。前後 1 枠ずつを添えて、並びが分かるようにする。 */
export function around(state: RoomState, slotId: string) {
  const { day, index } = findSlot(state, slotId);
  const from = Math.max(0, index - 1);
  return {
    day: day.label,
    slots: day.slots.slice(from, index + 2).map((slot, offset) => slotView(slot, from + offset, state.bands)),
    day_end: day.slots.at(-1)?.endTime,
  };
}

