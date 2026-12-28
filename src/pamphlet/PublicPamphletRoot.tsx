import { useEffect, useMemo, useRef, useState } from "react";
import { PamphletThemeToggle } from "./PamphletThemeToggle";
import { expectedTimeText } from "./expectedTime";
import { ElapsedTime, LiveBadge, LiveSparkles } from "./LiveHighlight";
import { performingSince as getPerformingSince } from "../utils/elapsed";
import { ThemedBackdrop, ThemedDaySection, themedTitleStyle } from "./ThemedPamphlet";
import { resolvePamphletDesign } from "./pamphletDesign";
import { useForcedColorScheme } from "../store/useForcedColorScheme";
import { isDarkShareTheme } from "../utils/shareThemes";
import type { CSSProperties } from "react";
import { useSyncThemeAttribute } from "../hooks/useSyncThemeAttribute";
import { usePamphletCache } from "./usePamphletCache";
import { resolveEffectiveActiveRow, useActiveSlotId } from "./useActiveSlotId";
import { buildPamphletRows } from "./transitionGaps";
import type { PublicBand, PublicDay, PublicSlot } from "./types";
import { usePublicProgress } from "./usePublicProgress";
import { VenueScreen } from "./VenueScreen";
import { PerformerDashboard } from "./PerformerDashboard";
import { AccessibilitySettings } from "../components/AccessibilitySettings";
import { useSyncAccessibility } from "../hooks/useSyncAccessibility";
import {
  forgetRememberedViewerCodeResolution,
  readRememberedViewerCodeResolution,
  resolveViewerCode,
} from "../utils/viewerCodes";
import { isImeComposing } from "../utils/ime";

interface Props {
  circleId: string;
}

type ViewerCodeResolution = {
  viewerCode: string;
  status: "resolving" | "resolved" | "not-found";
  roomId: string | null;
};

// Faint line-art instrument silhouettes, tiled — same technique as
// shareThemes.ts's INSTRUMENTS_WATERMARK (a low-opacity tiled data-URI
// SVG is cheaper and crisper at any zoom than a raster image), but using
// `currentColor` instead of a hardcoded stroke so it reads correctly in
// both light and dark mode: the wrapping element sets `color` from this
// app's own theme tokens, and the browser resolves `currentColor` at
// render time — no separate light/dark SVG needed.
const INSTRUMENTS_BG_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(16,14)"><circle cx="18" cy="50" r="16"/><circle cx="18" cy="27" r="10"/><line x1="18" y1="10" x2="18" y2="-6"/></g><g transform="translate(128,10)"><rect x="4" y="0" width="15" height="24" rx="7"/><path d="M0 18a13 13 0 0 0 26 0"/><line x1="13" y1="31" x2="13" y2="46"/></g><g transform="translate(24,128)"><ellipse cx="28" cy="14" rx="28" ry="9"/><line x1="0" y1="14" x2="0" y2="42"/><line x1="56" y1="14" x2="56" y2="42"/><ellipse cx="28" cy="42" rx="28" ry="9"/></g><g transform="translate(128,140)"><rect x="0" y="0" width="64" height="22"/><line x1="9" y1="0" x2="9" y2="22"/><line x1="18" y1="0" x2="18" y2="15"/><line x1="27" y1="0" x2="27" y2="22"/><line x1="36" y1="0" x2="36" y2="15"/><line x1="45" y1="0" x2="45" y2="22"/><line x1="54" y1="0" x2="54" y2="15"/></g></g></svg>`;
const INSTRUMENTS_BG = `url("data:image/svg+xml,${encodeURIComponent(INSTRUMENTS_BG_SVG)}")`;

function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function normalizePerformerSearch(value: string): string {
  return value.normalize("NFKC").replace(/[\s\u3000]+/g, "").toLocaleLowerCase("ja-JP");
}

// The entire public pamphlet route tree lives in this one directory
// (src/pamphlet/) and imports NOTHING from the admin editor beyond two
// deliberately Firebase-free, editing-free primitives: useThemeStore (via
// PamphletThemeToggle) and useSyncThemeAttribute. No dnd-kit, no
// useAppStore, no CSV/Excel/PDF export code, no drag-and-drop, no room
// password gate — this route is read-only by construction, not just by
// omitted buttons, since none of the code that could mutate anything is
// even imported here. See firestore.rules for the matching server-side
// enforcement (this collection has no client write rule at all).
export function PublicPamphletRoot({ circleId }: Props) {
  useSyncThemeAttribute();
  useSyncAccessibility();
  const [resolution, setResolution] = useState<ViewerCodeResolution>(() => {
    const rememberedRoomId = readRememberedViewerCodeResolution(circleId);
    return {
      viewerCode: circleId,
      status: rememberedRoomId ? "resolved" : "resolving",
      roomId: rememberedRoomId,
    };
  });

  useEffect(() => {
    if (
      resolution.viewerCode === circleId
      && resolution.status === "resolved"
      && resolution.roomId
    ) {
      forgetRememberedViewerCodeResolution(circleId);
      return;
    }

    let active = true;
    const rememberedRoomId = readRememberedViewerCodeResolution(circleId);
    if (rememberedRoomId) {
      forgetRememberedViewerCodeResolution(circleId);
      setResolution({ viewerCode: circleId, status: "resolved", roomId: rememberedRoomId });
      return () => { active = false; };
    }

    setResolution({ viewerCode: circleId, status: "resolving", roomId: null });
    void resolveViewerCode(circleId).then((roomId) => {
      if (!active) return;
      setResolution({
        viewerCode: circleId,
        status: roomId ? "resolved" : "not-found",
        roomId,
      });
    }).catch(() => {
      if (active) setResolution({ viewerCode: circleId, status: "not-found", roomId: null });
    });
    return () => { active = false; };
  }, [circleId]);

  const currentResolution = resolution.viewerCode === circleId ? resolution : null;
  if (currentResolution?.status !== "resolved" || !currentResolution.roomId) {
    return (
      <div className="relative min-h-screen overflow-x-hidden bg-slate-950 pb-8 text-slate-100">
        <PamphletBackground />
        <main className="relative mx-auto max-w-2xl px-4 pt-3">
          <p className="mt-16 text-center text-base text-slate-400">
            {currentResolution?.status === "not-found"
              ? "このパンフレットはまだ公開されていません。"
              : "読み込み中…"}
          </p>
        </main>
      </div>
    );
  }

  return (
    <ResolvedPublicPamphletRoot
      key={currentResolution.roomId}
      circleId={circleId}
      roomId={currentResolution.roomId}
    />
  );
}

function ResolvedPublicPamphletRoot({ circleId, roomId }: Props & { roomId: string }) {
  const { data, state, cachedAt, refreshing, refresh } = usePamphletCache(roomId);
  const activeRow = useActiveSlotId(data);
  const liveProgress = usePublicProgress(roomId);
  // 運営が公開時に選んだデザイン(共有用画像と同じテーマ+レイアウト)。無い/"simple" なら
  // null で、従来のシンプルな表示のまま。
  const design = useMemo(() => resolvePamphletDesign(data?.design), [data?.design]);
  const setForcedScheme = useForcedColorScheme((s) => s.setForced);
  // 検索欄・出演者マイページ・詳細シートなどは slate/ガラス系の配色変数で描かれているので、
  // 選ばれたテーマの明暗に合わせてライト/ダークを上書きし、浮かないようにする。
  const designIsDark = design ? isDarkShareTheme(design.theme) : null;
  useEffect(() => {
    setForcedScheme(designIsDark === null ? null : designIsDark ? "dark" : "light");
    return () => setForcedScheme(null);
  }, [designIsDark, setForcedScheme]);
  const themedButton: CSSProperties | undefined = design
    ? { borderColor: design.theme.cardBorder, color: design.theme.dateColor, background: design.theme.cardBg }
    : undefined;
  const [screenMode, setScreenMode] = useState(() => new URLSearchParams(window.location.search).get("mode") === "screen");
  useEffect(() => {
    const syncModeFromUrl = () => setScreenMode(new URLSearchParams(window.location.search).get("mode") === "screen");
    window.addEventListener("popstate", syncModeFromUrl);
    return () => window.removeEventListener("popstate", syncModeFromUrl);
  }, []);
  const [selectedBand, setSelectedBand] = useState<PublicBand | null>(null);
  const [myPerformerName, setMyPerformerName] = useState<string>(() => new URLSearchParams(window.location.search).get("performer") ?? "");
  const [performerQuery, setPerformerQuery] = useState(() => new URLSearchParams(window.location.search).get("performer") ?? "");
  // The rows for whichever day liveProgress currently points at — the
  // same generated slot/transition-gap ids PamphletDaySection renders,
  // reused (not re-derived) so resolveEffectiveActiveRow can confirm a
  // candidate row genuinely exists before highlighting it. Empty when
  // there's no live progress; resolveEffectiveActiveRow never looks at
  // `rows` in that case (falls straight to the time-based `activeRow`).
  const liveProgressDayRows = useMemo(() => {
    const day = data?.days.find((d) => d.id === liveProgress?.dayId);
    return day ? buildPamphletRows(day) : [];
  }, [data, liveProgress?.dayId]);
  // See resolveEffectiveActiveRow's own doc (useActiveSlotId.ts) for why
  // liveProgress.slotId truthiness alone isn't enough to mean "currently
  // performing" — it has to be reconciled against liveProgress.phase too.
  const effectiveActiveRow = useMemo(
    () => resolveEffectiveActiveRow(liveProgress, liveProgressDayRows, activeRow),
    [liveProgress, liveProgressDayRows, activeRow],
  );
  // Set briefly right after the initial auto-scroll-to-now lands, so the
  // "you are here" row gets a one-time attention pulse on top of its
  // steady "演奏中" highlight — not a permanently-animating element,
  // which would be distracting for anyone lingering on the page.
  const [justAutoFocusedSlotId, setJustAutoFocusedSlotId] = useState<string | null>(null);
  // 演奏中の枠の「開始から○分経過」の起点(当日運営で出演中にした時刻)。
  const performingSince = getPerformingSince(liveProgress);

  const bandsById = useMemo(() => {
    const map = new Map<string, PublicBand>();
    for (const b of data?.bands ?? []) map.set(b.id, b);
    return map;
  }, [data]);

  const performerNames = useMemo(
    () => [...new Set((data?.bands ?? []).flatMap((band) => band.members).map((name) => name.trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "ja")),
    [data],
  );
  const performerMatches = useMemo(() => {
    const query = normalizePerformerSearch(performerQuery);
    if (!query) return [];
    return performerNames.filter((name) => normalizePerformerSearch(name).includes(query)).slice(0, 8);
  }, [performerNames, performerQuery]);
  const myBands = useMemo(
    () => (data?.bands ?? []).filter((band) => band.members.some((name) => name.trim() === myPerformerName)),
    [data, myPerformerName],
  );
  const myBandIds = useMemo(() => new Set(myBands.map((band) => band.id)), [myBands]);

  function choosePerformer(name: string) {
    setMyPerformerName(name);
    setPerformerQuery(name);
    const url = new URL(window.location.href);
    if (name) url.searchParams.set("performer", name);
    else url.searchParams.delete("performer");
    window.history.replaceState(null, "", url.toString());
  }

  // My Timetable: only the rehearsal/performance rows that mention the
  // selected band. This app has no notion of a rehearsal being formally
  // "linked" to a band beyond the label text, so this matches
  // customLabel text against the band name in addition to bandId — a
  // "○○リハーサル" custom slot naming the band by name still shows up.
  const selectedBandNames = myBands.map((band) => band.name);
  const isRelevantSlot = (slot: PublicSlot) => {
    if (!myPerformerName) return true;
    if (slot.bandId && myBandIds.has(slot.bandId)) return true;
    if (selectedBandNames.some((name) => slot.customLabel?.includes(name))) return true;
    return false;
  };

  // Auto-focus the currently-playing band on load — but only ONCE per
  // page load (a ref guard, not a dependency-driven re-trigger), and
  // only when today's device date actually matches one of the event's
  // days: `useActiveSlotId` already only returns non-null when "now" is
  // genuinely inside some slot's time window, but a stale cached
  // pamphlet from a past or future event could otherwise still produce
  // a same-time-of-day coincidence — checking the date explicitly is
  // what makes this "the live event happening today," not "any slot
  // whose HH:MM range happens to contain the current clock time."
  const hasAutoFocusedRef = useRef(false);
  useEffect(() => {
    if (hasAutoFocusedRef.current || !data || !effectiveActiveRow) return;
    const today = todayIso();
    const isEventToday = data.days.some((d) => d.date === today);
    if (!isEventToday) return;
    hasAutoFocusedRef.current = true;
    const el = document.getElementById(`pamphlet-slot-${effectiveActiveRow.id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setJustAutoFocusedSlotId(effectiveActiveRow.id);
    const timer = setTimeout(() => setJustAutoFocusedSlotId(null), 2400);
    return () => clearTimeout(timer);
  }, [data, effectiveActiveRow]);

  if (screenMode && data) return <VenueScreen data={data} progress={liveProgress} circleId={circleId} onExit={() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("mode");
    window.history.replaceState(null, "", url.toString());
    setScreenMode(false);
  }} />;

  return (
    <div
      className="relative min-h-screen overflow-x-hidden bg-slate-950 pb-8 text-slate-100"
      style={design ? { background: "transparent", color: design.theme.bandNameColor } : undefined}
    >
      {design ? <ThemedBackdrop theme={design.theme} mode="page" /> : <PamphletBackground />}

      <header
        className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--glass-border)] bg-slate-900/70 px-4 py-3 backdrop-blur-xl"
        style={design ? { borderColor: design.theme.cardBorder, background: design.theme.cardBg } : undefined}
      >
        <div>
          <h1
            className="text-lg font-bold tracking-tight text-slate-100 md:text-xl"
            style={design ? themedTitleStyle(design.theme, design.layout) : undefined}
          >
            {data?.liveName || "タイムテーブル"}
          </h1>
          {(data?.venue || data?.organizationName) && (
            <p className="mt-0.5 text-sm text-slate-400" style={design ? { color: design.theme.dateColor } : undefined}>
              {[data?.venue, data?.organizationName].filter(Boolean).join(" ／ ")}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {data && <button type="button" onClick={() => {
            const url = new URL(window.location.href);
            url.searchParams.set("mode", "screen");
            window.history.pushState(null, "", url.toString());
            setScreenMode(true);
          }} style={themedButton} className="flex min-h-11 items-center rounded-full border border-[var(--glass-border)] px-3 text-sm font-medium text-slate-300 hover:bg-[var(--glass-card-bg-hover)]">会場表示</button>}
          <AccessibilitySettings />
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            title="最新の公開情報を再取得します"
            style={themedButton}
            className="flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[var(--glass-card-bg)] px-3 text-sm font-medium text-slate-300 backdrop-blur-md hover:bg-[var(--glass-card-bg-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {refreshing ? "更新中…" : "🔄 更新"}
          </button>
          {/* デザイン指定時は配色をテーマに合わせるため、ライト/ダーク切り替えは出さない。 */}
          {!design && <PamphletThemeToggle />}
        </div>
      </header>

      {cachedAt && (
        <p
          className="relative px-4 pt-2 text-right text-xs text-slate-500"
          style={design ? { color: design.theme.footerColor } : undefined}
        >
          最終更新: {new Date(cachedAt).toLocaleString("ja-JP")}
        </p>
      )}

      <main className="relative mx-auto max-w-2xl px-4 pt-3">
        {state === "loading" && (
          <p className="mt-16 text-center text-base text-slate-400">読み込み中…</p>
        )}
        {state === "not-found" && (
          <p className="mt-16 text-center text-base text-slate-400">
            このパンフレットはまだ公開されていません。
          </p>
        )}
        {state === "error" && !data && (
          <p className="mt-16 text-center text-base text-rose-400">
            読み込みに失敗しました。しばらくしてから「🔄 更新」をお試しください。
          </p>
        )}

        {data && (
          <>
            {performerNames.length > 0 && (
              <section className="mt-2 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-card-bg)] p-3 backdrop-blur-md" aria-labelledby="performer-search-title">
                <h2 id="performer-search-title" className="text-sm font-semibold text-slate-200">出演者マイページ</h2>
                <label className="mt-2 block text-xs font-medium text-slate-400" htmlFor="performer-name-search">名前を入力して検索</label>
                <div className="relative mt-1">
                  <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">🔍</span>
                  <input
                    id="performer-name-search"
                    type="search"
                    value={performerQuery}
                    onChange={(event) => {
                      const value = event.target.value;
                      setPerformerQuery(value);
                      if (normalizePerformerSearch(value) !== normalizePerformerSearch(myPerformerName)) setMyPerformerName("");
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" || isImeComposing(event)) return;
                      const exact = performerNames.find((name) => normalizePerformerSearch(name) === normalizePerformerSearch(performerQuery));
                      const candidate = exact ?? (performerMatches.length === 1 ? performerMatches[0] : null);
                      if (candidate) {
                        event.preventDefault();
                        choosePerformer(candidate);
                      }
                    }}
                    placeholder="例：鈴木啓大郎"
                    autoComplete="name"
                    className="min-h-12 w-full rounded-xl border border-slate-600 bg-slate-900 py-2 pl-10 pr-11 text-base text-slate-100 outline-none placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                  />
                  {performerQuery && <button type="button" onClick={() => choosePerformer("")} aria-label="名前の検索をクリア" className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-lg text-slate-500 hover:bg-slate-700 hover:text-slate-200">×</button>}
                </div>

                {performerQuery.trim() && !myPerformerName && (
                  <div className="mt-2" aria-live="polite">
                    {performerMatches.length > 0 ? (
                      <ul className="grid gap-1.5" aria-label="名前の検索候補">
                        {performerMatches.map((name) => (
                          <li key={name}><button type="button" onClick={() => choosePerformer(name)} className="flex min-h-11 w-full items-center justify-between rounded-lg border border-slate-700 bg-slate-900/70 px-3 text-left text-sm font-semibold text-slate-200 hover:border-indigo-500 hover:bg-indigo-950/40"><span>👤 {name}</span><span className="text-xs text-indigo-300">選択 ›</span></button></li>
                        ))}
                      </ul>
                    ) : <p className="rounded-lg border border-dashed border-slate-700 px-3 py-3 text-sm text-slate-400">該当する出演者が見つかりません</p>}
                  </div>
                )}

                <label className="mt-3 flex flex-col gap-1 text-xs font-medium text-slate-400">
                  または一覧から選択
                  <select
                    value={myPerformerName}
                    onChange={(event) => choosePerformer(event.target.value)}
                    className="min-h-11 rounded-lg border border-[var(--glass-border)] bg-[var(--glass-card-bg)] px-3 text-base text-slate-100 outline-none focus:border-indigo-500"
                    aria-label="自分の名前を一覧から選択"
                  >
                    <option value="">自分の名前を選択</option>
                    {performerNames.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
              </section>
            )}

            {myPerformerName && myBands.length > 0 && (
              <PerformerDashboard data={data} performerName={myPerformerName} bands={myBands} progress={liveProgress} />
            )}

            {data.days.map((day) =>
              design ? (
                <ThemedDaySection
                  key={day.id}
                  day={day}
                  bandsById={bandsById}
                  activeRow={effectiveActiveRow}
                  justAutoFocusedSlotId={justAutoFocusedSlotId}
                  isRelevantSlot={isRelevantSlot}
                  showTransitions={!myPerformerName}
                  onSelectBand={setSelectedBand}
                  theme={design.theme}
                  layout={design.layout}
                  performingSince={performingSince}
                />
              ) : (
                <PamphletDaySection
                  key={day.id}
                  day={day}
                  bandsById={bandsById}
                  activeRow={effectiveActiveRow}
                  justAutoFocusedSlotId={justAutoFocusedSlotId}
                  isRelevantSlot={isRelevantSlot}
                  showTransitions={!myPerformerName}
                  onSelectBand={setSelectedBand}
                  performingSince={performingSince}
                />
              ),
            )}
          </>
        )}
      </main>

      {selectedBand && (
        <BandDetailSheet band={selectedBand} onClose={() => setSelectedBand(null)} />
      )}
    </div>
  );
}

// Concert-like dynamic gradient + faint instrument silhouettes — purely
// decorative, `pointer-events-none` and `aria-hidden`, sitting behind
// every other layer (`-z-10`) so it never affects legibility or
// interaction. Uses this app's own theme CSS variables (--indigo-*)
// rather than hardcoded colors, so it automatically matches whichever of
// light/dark/system the visitor has selected (see useSyncThemeAttribute)
// with no separate light/dark branching needed here.
function PamphletBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 15% -10%, var(--indigo-950), transparent), " +
            "radial-gradient(ellipse 60% 40% at 100% 0%, var(--indigo-900), transparent)",
        }}
      />
      <div
        className="absolute inset-0 text-slate-500 opacity-[0.06]"
        style={{ backgroundImage: INSTRUMENTS_BG, backgroundRepeat: "repeat" }}
      />
    </div>
  );
}

function PamphletDaySection({
  day,
  bandsById,
  activeRow,
  justAutoFocusedSlotId,
  isRelevantSlot,
  showTransitions,
  onSelectBand,
  performingSince,
}: {
  day: PublicDay;
  bandsById: Map<string, PublicBand>;
  activeRow: { id: string; kind: "slot" | "transition" } | null;
  justAutoFocusedSlotId: string | null;
  isRelevantSlot: (slot: PublicSlot) => boolean;
  showTransitions: boolean;
  onSelectBand: (band: PublicBand) => void;
  performingSince: number | null;
}) {
  // buildPamphletRows interleaves a synthetic "転換中" row into any real
  // gap between two consecutive slots' recorded times (see
  // transitionGaps.ts — the admin schedule already bakes transition time
  // into that gap, nothing extra to fetch or compute server-side).
  // Filtered AFTER interleaving, not before: isRelevantSlot only ever
  // applies to real `slot` rows, and My Timetable's band filter hides
  // transition rows entirely (showTransitions=false) rather than trying
  // to decide whether a changeover "belongs" to the selected band.
  const rows = buildPamphletRows(day).filter(
    (row) => (row.kind === "slot" ? isRelevantSlot(row.slot) : showTransitions),
  );
  if (rows.length === 0) return null;

  return (
    <section className="mt-5">
      <h2 className="text-base font-semibold tracking-tight text-slate-200">
        {day.label}
        {day.date && <span className="ml-2 text-sm font-normal text-slate-500">{day.date}</span>}
      </h2>
      <ul className="mt-2 space-y-2.5">
        {rows.map((row) =>
          row.kind === "transition" ? (
            <TransitionRow
              key={row.gap.id}
              gap={row.gap}
              isActive={activeRow?.id === row.gap.id}
            />
          ) : (
            <SlotRow
              key={row.slot.id}
              slot={row.slot}
              band={row.slot.bandId ? bandsById.get(row.slot.bandId) : undefined}
              isActive={activeRow?.id === row.slot.id}
              isJustFocused={justAutoFocusedSlotId === row.slot.id}
              onSelectBand={onSelectBand}
              performingSince={activeRow?.id === row.slot.id ? performingSince : null}
            />
          ),
        )}
      </ul>
    </section>
  );
}

function SlotRow({
  slot,
  band,
  isActive,
  isJustFocused,
  onSelectBand,
  performingSince,
}: {
  slot: PublicSlot;
  band: PublicBand | undefined;
  isActive: boolean;
  isJustFocused: boolean;
  onSelectBand: (band: PublicBand) => void;
  performingSince: number | null;
}) {
  const label = band?.name ?? slot.customLabel ?? "（未定）";
  const activeStatus = band
    ? "演奏中！"
    : /リハーサル|リハ/.test(slot.customLabel ?? "")
      ? "リハーサル中！"
      : /休憩|ブレイク/.test(slot.customLabel ?? "")
        ? "休憩中！"
        : /転換/.test(slot.customLabel ?? "")
          ? "転換中！"
          : `${slot.customLabel ?? "イベント"}中！`;
  // 演奏中(バンドの枠が進行中)だけ豪華なハイライト。リハーサル・休憩などは従来の静止した強調。
  const isLive = isActive && Boolean(band);
  return (
    <li>
      <button
        id={`pamphlet-slot-${slot.id}`}
        type="button"
        disabled={!band}
        onClick={() => band && onSelectBand(band)}
        className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left backdrop-blur-md transition ${
          isLive
            ? "pamphlet-live-row border-transparent"
            : isActive
              ? "border-indigo-400/60 bg-indigo-500/15 ring-2 ring-indigo-400/50"
              : "border-[var(--glass-border)] bg-[var(--glass-card-bg)]"
        } ${band ? "hover:bg-[var(--glass-card-bg-hover)]" : "cursor-default"} ${
          isJustFocused ? "pamphlet-auto-focus-pulse" : ""
        }`}
      >
        {/* 時刻は「見込み」(当日の時刻補正を反映した現時点の開始–終了)として小さく添える。
            元の予定は運営画面だけに出す。進行中の枠は「▶ 演奏中！」などの表示でわかる。 */}
        {isLive && <LiveSparkles />}
        <span className="min-w-0">
          <span className={`block text-slate-100 ${isLive ? "text-lg font-black" : "text-base font-semibold"}`}>
            {isLive ? (
              <LiveBadge label={activeStatus} />
            ) : (
              isActive && <span className="mr-1.5 text-indigo-300">▶ {activeStatus}</span>
            )}
            {label}
          </span>
          {(expectedTimeText(slot) || (isLive && performingSince !== null)) && (
            <span className="mt-0.5 block font-mono text-xs font-semibold text-slate-400">
              {expectedTimeText(slot) && (
                <>
                  <span className="mr-1 font-sans text-[10px] text-slate-500">見込み</span>
                  {expectedTimeText(slot)}
                </>
              )}
              <ElapsedTime
                since={isLive ? performingSince : null}
                className={`font-sans text-xs font-black text-amber-300 ${expectedTimeText(slot) ? "ml-2.5" : ""}`}
              />
            </span>
          )}
        </span>
        {band && <span className="text-sm text-indigo-300">詳細 ›</span>}
      </button>
    </li>
  );
}

// A "転換中" (mid-transition) row for the gap between two performances —
// dashed border and no click action (there's no band/detail behind it)
// deliberately distinguishes it from a real performance/custom slot at a
// glance, while still using the identical id pattern
// (`pamphlet-slot-<id>`) and highlight/pulse treatment as a real row, so
// the same auto-scroll-on-load effect in PublicPamphletRoot works on it
// with no special-casing needed there.
function TransitionRow({
  gap,
  isActive,
}: {
  gap: { id: string; startTime: string; endTime: string };
  isActive: boolean;
}) {
  return (
    <li>
      <div
        id={`pamphlet-slot-${gap.id}`}
        className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border border-dashed px-4 py-3 text-left backdrop-blur-md transition ${
          isActive
            ? "border-amber-400/60 bg-amber-500/15 ring-2 ring-amber-400/50"
            : "border-[var(--glass-border)] bg-transparent"
        }`}
      >
        <span className="block text-sm font-semibold text-slate-300">
          {isActive && <span className="mr-1.5 text-amber-300">▶ 転換中！</span>}
          転換
        </span>
      </div>
    </li>
  );
}

function BandDetailSheet({ band, onClose }: { band: PublicBand; onClose: () => void }) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isImeComposing(e)) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="flex min-h-full items-center justify-center p-4">
        <div
          className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--glass-border)] bg-slate-900/90 p-5 shadow-2xl backdrop-blur-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight text-slate-100">{band.name}</h2>
            <button
              type="button"
              onClick={onClose}
              title="閉じる"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl leading-none text-slate-500 hover:bg-slate-800 hover:text-slate-300"
            >
              ×
            </button>
          </div>

          <h3 className="mt-4 text-sm font-semibold text-slate-400">メンバー</h3>
          {band.memberDetails && band.memberDetails.length > 0 ? (
            <ul className="mt-1 space-y-1">
              {band.memberDetails.map((m, i) => (
                <li key={i} className="text-base text-slate-200">
                  {m.name}
                  {(m.grade || m.part) && (
                    <span className="ml-1.5 text-sm text-slate-500">
                      {[m.grade, m.part].filter(Boolean).join(" / ")}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : band.members.length > 0 ? (
            <p className="mt-1 text-base text-slate-200">{band.members.join("、")}</p>
          ) : (
            <p className="mt-1 text-sm text-slate-500">メンバー情報はありません</p>
          )}

          <h3 className="mt-4 text-sm font-semibold text-slate-400">セットリスト</h3>
          {band.setlist.length > 0 ? (
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              {band.setlist.map((song, i) => (
                <li key={i} className="text-base text-slate-200">
                  {song}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-1 text-sm text-slate-500">セットリスト情報はありません</p>
          )}
        </div>
      </div>
    </div>
  );
}
