// アプリ本体のストアを、画面なしで動かす。ルームの文書をストアへ流し込み、アプリと同じ操作を
// 呼び、結果を取り出す。ストアはプロセスに 1 つしかないので、この間に await を挟まないこと
// (同時に来た別のリクエストの状態と混ざる)。
import { useAppStore } from "../../src/store/useAppStore";
import { useApplicationStore } from "../../src/store/useApplicationStore";
import { getStageProgress, useProgressStore, type StageProgress } from "../../src/store/useProgressStore";
import { DEFAULT_SIMULATOR_SETTINGS, useSimulatorStore } from "../../src/store/useSimulatorStore";
import { useToastStore } from "../../src/store/useToastStore";
import { DEFAULT_RATING_PATTERN } from "../../src/utils/autoScheduleSolver";
import { DEFAULT_VENUE_HOURS, type VenueHours } from "../../src/utils/parseBands";
import type { Application, Band, TimetableDay } from "../../src/types";
import type { Doc } from "./docStore";

export type RoomState = {
  liveName: string;
  venue: string;
  organizationName: string;
  venueHours: VenueHours;
  bands: Band[];
  days: TimetableDay[];
  applications: Application[];
  progress: StageProgress;
};

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const text = (value: unknown): string => (typeof value === "string" ? value : "");

function load(room: Doc) {
  const source = structuredClone(room);
  useToastStore.setState({ message: null });
  useSimulatorStore.setState({ settings: DEFAULT_SIMULATOR_SETTINGS });
  useAppStore.setState({
    // 古い版で保存されたバンドには、後から増えた項目が無いことがある。
    bands: list<Band>(source.bands).map((band) => ({
      ...band,
      members: band.members ?? [],
      setlist: band.setlist ?? [],
      gearTags: band.gearTags ?? [],
      allowedDayIds: band.allowedDayIds ?? [],
      desiredTime: band.desiredTime ?? "",
      ngTime: band.ngTime ?? "",
    })),
    days: list<TimetableDay>(source.days),
    eventInfo: {
      liveName: text(source.liveName),
      venue: text(source.venue),
      organizationName: text(source.organizationName),
    },
    venueHours: (source.venueHours as VenueHours | undefined) ?? DEFAULT_VENUE_HOURS,
    lastDeleted: null,
    ratingPattern: DEFAULT_RATING_PATTERN,
  });
  useApplicationStore.setState({
    applications: list<Application>(source.applications),
    pendingReasonNotes: [],
    memberReasonNotes: [],
    rejectedApplications: [],
  });
  useProgressStore.setState({ logs: [] });
  useProgressStore.getState().hydrateProgress((source.progress as StageProgress | undefined) ?? null);
}

function take(): RoomState {
  const app = useAppStore.getState();
  return {
    ...app.eventInfo,
    venueHours: app.venueHours,
    bands: app.bands,
    days: app.days,
    applications: useApplicationStore.getState().applications,
    progress: getStageProgress(),
  };
}

const app = () => useAppStore.getState();
const applications = () => useApplicationStore.getState();
const progress = () => useProgressStore.getState();

/** 操作の中から使う、アプリのストアへの入口。s() は常に最新の状態を返す。 */
export const live = { app, applications, progress, s: take, toast: () => useToastStore.getState().message };
export type Live = typeof live;

/** ルームの状態を読むだけの処理。 */
export function inspect<T>(room: Doc, fn: (live: Live) => T): T {
  load(room);
  return fn(live);
}

/** 操作を実行して、前後の状態と結果を返す。 */
export function simulate<T>(room: Doc, fn: (live: Live) => T): { before: RoomState; after: RoomState; result: T } {
  load(room);
  const before = take();
  const result = fn(live);
  return { before, after: take(), result };
}

/** undefined と「無い」を区別せずに比べる。 */
export const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
