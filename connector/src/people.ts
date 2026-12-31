// バンド・申請・メンバーの編集。
import type { Band, BandMemberDetail } from "../../src/types";
import { listMemberFrameDetails } from "../../src/store/useApplicationStore";
import { normalizeMemberName } from "../../src/utils/normalizeMemberName";
import { splitSetlistEntry } from "../../src/utils/parseApplications";
import { parseChatExportFile } from "../../src/utils/parseChatExportFile";
import { ToolError } from "./errors";
import { findApplication, findBand, findDay, fold, memberMatches, short } from "./refs";
import type { Live, RoomState } from "./state";
import { applicationView, bandView } from "./views";

export type MemberInput = string | { name: string; part?: string; grade?: string };
export type BandInput = {
  name?: string; members?: MemberInput[]; setlist?: string[]; duration_minutes?: number | null; changeover_minutes?: number | null;
  desired_time?: string; ng_time?: string; sync?: boolean; keyboard?: boolean; gear_tags?: string[]; rating?: number;
  reason_note?: string; allowed_days?: string[];
};

const linkedTo = (state: RoomState, bandId: string) => state.applications.find((item) => item.linkedBandId === bandId);

/** 名前だけ渡されたメンバーは、いまのパートと学年を引き継ぐ。 */
function memberDetails(input: MemberInput[], current: BandMemberDetail[]): BandMemberDetail[] {
  const known = new Map(current.map((member) => [normalizeMemberName(member.name), member]));
  return input.map((item) => {
    const given = typeof item === "string" ? { name: item } : item;
    const old = known.get(normalizeMemberName(given.name));
    return { name: given.name.trim(), part: given.part ?? old?.part ?? "", grade: given.grade ?? old?.grade ?? "" };
  });
}

function applyBand(live: Live, id: string, input: BandInput) {
  const band = live.s().bands.find((item) => item.id === id)!;
  const linked = linkedTo(live.s(), id);
  const details: BandMemberDetail[] = band.memberDetails?.length
    ? band.memberDetails
    : (linked?.members.map(({ name, grade, part }) => ({ name, grade, part })) ??
      band.members.map((name) => ({ name, grade: "", part: "" })));
  const members = input.members ? memberDetails(input.members, details) : undefined;
  const patch: Partial<Band> = {
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(members ? { memberDetails: members, members: members.map((member) => member.name) } : {}),
    ...(input.setlist !== undefined ? { setlist: input.setlist } : {}),
    ...(input.duration_minutes !== undefined ? { durationMinutes: input.duration_minutes ?? undefined } : {}),
    ...(input.changeover_minutes !== undefined ? { customTransitionMinutes: input.changeover_minutes ?? undefined } : {}),
    ...(input.sync !== undefined ? { hasSync: input.sync } : {}),
    ...(input.keyboard !== undefined ? { hasKeyboard: input.keyboard } : {}),
    ...(input.gear_tags !== undefined ? { gearTags: input.gear_tags } : {}),
    ...(input.rating !== undefined ? { liveCompositionRating: input.rating } : {}),
    ...(input.ng_time !== undefined ? { ngTime: input.ng_time.trim() } : {}),
  };
  if (Object.keys(patch).length > 0) live.app().updateBand(id, patch);

  // 申請から作られたバンドは、申請側の控えも同じ内容にそろえる(アプリの編集画面と同じ)。
  if (linked && (input.name !== undefined || members || input.setlist || input.sync !== undefined)) {
    const next = live.s().bands.find((item) => item.id === id)!;
    const ordinals = new Map(linked.members.map((member) => [normalizeMemberName(member.name), member.frameOrdinal]));
    live.applications().syncApplicationFromBand(linked.id, {
      bandName: next.name,
      members: members
        ? members.map((member) => ({ ...member, frameOrdinal: ordinals.get(normalizeMemberName(member.name)) ?? null }))
        : linked.members,
      setlist: input.setlist ? input.setlist.map(splitSetlistEntry) : linked.setlist,
      hasSync: next.hasSync,
    });
  }
  if (input.desired_time !== undefined) {
    const desired = input.desired_time.trim();
    if (linked) live.applications().updateApplicationDesiredDateTime(linked.id, desired);
    else live.app().updateBand(id, { desiredTime: desired });
  }
  if (input.reason_note !== undefined) {
    if (linked) live.applications().updateApplicationTimeReasonNote(linked.id, input.reason_note);
    else live.app().updateBand(id, { timeReasonNote: input.reason_note.trim() });
  }
  if (input.allowed_days !== undefined) {
    const state = live.s();
    const wanted = new Set(input.allowed_days.map((ref) => findDay(state, ref).id));
    if (wanted.size === 0) throw new ToolError("allowed_days には 1 日以上を指定してください(制限なしなら全日程)。");
    // toggleBandDay は制限なし([])を「全日程にチェック」として扱うので、足す日を先に切り替える。
    const isAllowed = (dayId: string) => {
      const { allowedDayIds } = live.s().bands.find((item) => item.id === id)!;
      return allowedDayIds.length === 0 || allowedDayIds.includes(dayId);
    };
    for (const day of state.days) if (wanted.has(day.id) && !isAllowed(day.id)) live.app().toggleBandDay(id, day.id);
    for (const day of state.days) if (!wanted.has(day.id) && isAllowed(day.id)) live.app().toggleBandDay(id, day.id);
  }
}

const placedDay = (state: RoomState, id: string) => state.days.find((day) => day.slots.some((slot) => slot.bandId === id));

export function addBand(live: Live, input: BandInput & { name: string }) {
  if (live.s().bands.some((band) => fold(band.name) === fold(input.name))) {
    throw new ToolError(`「${input.name}」という名前のバンドはすでにあります。`);
  }
  const id = crypto.randomUUID();
  live.app().addBands([
    {
      id, name: input.name.trim(), members: [], setlist: [], desiredTime: "", ngTime: "", allowedDayIds: [],
      hasSync: false, hasKeyboard: false, gearTags: [], raw: "",
    },
  ]);
  applyBand(live, id, input);
  return { added: bandView(live.s(), live.s().bands.find((band) => band.id === id)!, true) };
}

export function updateBand(live: Live, ref: string, input: BandInput) {
  const { id } = findBand(live.s(), ref);
  const before = placedDay(live.s(), id);
  applyBand(live, id, input);
  const state = live.s();
  return {
    band: bandView(state, state.bands.find((band) => band.id === id)!, true),
    ...(before && !placedDay(state, id) ? { note: `${before.label}に出られなくなったため、未配置に戻りました。` } : {}),
  };
}

export function deleteBands(live: Live, refs: string[]) {
  const state = live.s();
  const bands = refs.map((ref) => findBand(state, ref));
  const linked = bands.flatMap((band) => linkedTo(state, band.id) ?? []);
  // 申請から作られたバンドは「承認を取り消す」ことで消す。そうしないと申請が承認済みのまま残る。
  for (const item of linked) live.applications().unapproveApplication(item.id);
  live.app().deleteBands(bands.map((band) => band.id));
  return {
    will_delete: bands.map((band) => bandView(state, band, false)),
    ...(linked.length > 0 ? { applications_returned_to_pending: linked.map((item) => item.bandName) } : {}),
  };
}

export function importApplications(live: Live, source: string) {
  const { applications, messageCount, noiseFilteredCount } = parseChatExportFile(source, "paste.txt");
  if (applications.length === 0) throw new ToolError("申請を 1 件も読み取れませんでした。「バンド名」の行があるかを確かめてください。");
  const known = new Set(live.s().applications.map((item) => item.id));
  const added = live.applications().addApplications(applications);
  const state = live.s();
  return {
    added,
    duplicates_skipped: applications.length - added,
    messages_read: messageCount,
    noise_skipped: noiseFilteredCount,
    applications: state.applications.filter((item) => !known.has(item.id)).map((item) => {
      const { raw: _raw, ...view } = applicationView(state, item, true) as Record<string, unknown>;
      return view;
    }),
  };
}

export function setApproval(live: Live, refs: string[] | "all_pending", approved: boolean) {
  const state = live.s();
  if (refs === "all_pending") {
    if (!approved) throw new ToolError("all_pending は承認にだけ使えます。");
    const names = state.applications.filter((item) => !item.approved).map((item) => item.bandName);
    live.applications().approveAllPending();
    return { approved: names };
  }
  const items = refs.map((ref) => findApplication(state, ref));
  for (const item of items) {
    if (approved) live.applications().approveApplication(item.id);
    else live.applications().unapproveApplication(item.id);
  }
  return approved
    ? { approved: items.map((item) => item.bandName), note: "タイムテーブルの未配置バンドに入りました。" }
    : { returned_to_pending: items.map((item) => item.bandName), note: "承認で作られたバンドは、配置ごと取り除かれました。" };
}

export type ApplicationInput = {
  applicant?: string; band_name?: string; duration_minutes?: number | null; sync?: boolean; members?: MemberInput[];
  setlist?: string[]; desired?: string; reason_note?: string;
};

export function updateApplication(live: Live, ref: string, input: ApplicationInput) {
  const item = findApplication(live.s(), ref);
  const ordinals = new Map(item.members.map((member) => [normalizeMemberName(member.name), member.frameOrdinal]));
  live.applications().updateApplication(item.id, {
    applicantName: input.applicant ?? item.applicantName,
    bandName: input.band_name ?? item.bandName,
    durationMinutes: input.duration_minutes === undefined ? item.durationMinutes : input.duration_minutes,
    hasSync: input.sync ?? item.hasSync,
    members: input.members
      ? memberDetails(input.members, item.members).map((member) => ({
          ...member,
          frameOrdinal: ordinals.get(normalizeMemberName(member.name)) ?? null,
        }))
      : item.members,
    setlist: input.setlist ? input.setlist.map(splitSetlistEntry) : item.setlist,
    desiredDateTime: input.desired ?? item.desiredDateTime,
    timeReasonNote: input.reason_note ?? item.timeReasonNote ?? "",
  });
  const state = live.s();
  const { raw: _raw, ...view } = applicationView(state, state.applications.find((other) => other.id === item.id)!, true) as Record<string, unknown>;
  return { application: view };
}

export function deleteApplications(live: Live, refs: string[]) {
  const state = live.s();
  const items = refs.map((ref) => findApplication(state, ref));
  for (const item of items) live.applications().removeApplication(item.id);
  return {
    will_delete: items.map((item) => ({ id: short(item.id), band: item.bandName, applicant: item.applicantName, approved: item.approved })),
    note: "承認済みの申請は、作られたバンドと配置も消えます。アプリの「却下済み」一覧には入りません。",
  };
}

export function renameMember(live: Live, from: string, to: string) {
  const key = normalizeMemberName(from);
  const count = (state: RoomState) => ({
    bands: state.bands.filter((band) => band.members.some((name) => normalizeMemberName(name) === key)).length,
    applications: state.applications.filter((item) => item.members.some((m) => normalizeMemberName(m.name) === key)).length,
  });
  const affected = count(live.s());
  if (!key || affected.bands + affected.applications === 0) {
    throw new ToolError(`「${from}」というメンバーは見つかりません。find_member で表記を確かめてください。`);
  }
  live.applications().mergeMemberName(from, to.trim());
  return { renamed: `${from} → ${to.trim()}`, ...affected };
}

export function findMember(state: RoomState, query: string) {
  const people = new Map<string, { name: string; bands: object[]; pending_applications: string[] }>();
  const entry = (name: string) => {
    const key = normalizeMemberName(name);
    const found = people.get(key) ?? { name, bands: [], pending_applications: [] };
    people.set(key, found);
    return found;
  };
  for (const band of state.bands) {
    for (const name of new Set(band.members.filter((item) => memberMatches(item, query)))) {
      const { placed } = bandView(state, band, false);
      const part = band.memberDetails?.find((item) => item.name === name)?.part;
      entry(name).bands.push({ band: band.name, ...(part ? { part } : {}), placed: placed ?? "未配置" });
    }
  }
  for (const item of state.applications) {
    if (item.approved) continue;
    for (const detail of listMemberFrameDetails([item], item)) {
      if (memberMatches(detail.name, query)) entry(detail.name).pending_applications.push(item.bandName);
    }
  }
  if (people.size === 0) throw new ToolError(`「${query}」に当てはまるメンバーが見つかりません。`);
  return { members: [...people.values()] };
}
