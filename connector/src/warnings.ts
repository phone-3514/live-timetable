// 時間割の問題点。アプリの警告表示と同じ判定を使う。
import {
  computeConcentrationSummary, computeGearConflictDetails, formatConcentrationMessage, getMemberConflictDetails,
} from "../../src/store/useAppStore";
import { getDeadlineStatus } from "../../src/utils/dayDeadline";
import { findPlacementViolations } from "../../src/utils/placementViolations";
import type { RoomState } from "./state";

export type Warnings = {
  time_violations: string[];
  tight_times: string[];
  member_conflicts: string[];
  gear_conflicts: string[];
  concentration: string[];
  deadline: string[];
};

export function collectWarnings({ days, bands, venueHours }: Pick<RoomState, "days" | "bands" | "venueHours">): Warnings {
  const names = new Map(bands.map((band) => [band.id, band.name]));
  const placement = findPlacementViolations(days, bands, venueHours);
  const describe = (severity: "violation" | "tight") =>
    placement
      .filter((item) => item.severity === severity)
      .map((item) => `${item.dayLabel} ${item.startTime} ${item.bandName}: ${item.reasons.join("、")}`);
  const conflicts: string[] = [];
  for (const day of days) {
    const details = getMemberConflictDetails(day, bands);
    for (const slot of day.slots) {
      for (const { memberName, reason } of details.get(slot.id) ?? []) {
        const why = reason === "same-band" ? "同じバンドが 2 回入っています" : "次の出番までの間隔が短すぎます";
        conflicts.push(`${day.label} ${slot.startTime} ${names.get(slot.bandId ?? "") ?? ""}: ${memberName} — ${why}`);
      }
    }
  }
  return {
    time_violations: describe("violation"),
    tight_times: describe("tight"),
    member_conflicts: conflicts,
    gear_conflicts: computeGearConflictDetails(days, bands).map(
      (item) => `${item.dayLabel} ${item.bandAName} → ${item.bandBName}: ${item.sharedTags.join("・")}(間隔 ${item.transitionMinutes} 分)`,
    ),
    concentration: computeConcentrationSummary(days, bands).map(
      (item) =>
        `${item.memberName}: ${formatConcentrationMessage(item.totalSlots, item.maxBlockSlots, item.level, item.blockTimeRange, item.dayLabel)}`,
    ),
    deadline: days.flatMap((day) => {
      const status = getDeadlineStatus(day);
      return status && status.overBy > 0 ? [`${day.label}: 締切を ${Math.ceil(status.overBy)} 分超えています`] : [];
    }),
  };
}

/** 変更によって新しく生じた、重い問題だけ。時刻がずれただけの同じ問題は数えない。 */
export function newWarnings(before: RoomState, after: RoomState): string[] {
  if (before.days === after.days && before.bands === after.bands) return [];
  const important = (state: RoomState) => {
    const all = collectWarnings(state);
    return [...all.time_violations, ...all.member_conflicts, ...all.gear_conflicts, ...all.deadline];
  };
  const key = (message: string) => message.replace(/\d+:\d+ |\d+ 分/g, "");
  const known = new Set(important(before).map(key));
  return important(after).filter((message) => !known.has(key(message)));
}
