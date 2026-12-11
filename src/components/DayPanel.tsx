import { Fragment, useState } from "react";
import { useDndContext, useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import {
  getConcentrationWarningDetails,
  getGearConflictSlotIds,
  getMemberConflictDetails,
  useAppStore,
} from "../store/useAppStore";
import { useToastStore } from "../store/useToastStore";
import { getDeadlineStatus } from "../utils/dayDeadline";
import { useDismissibleDetails } from "../hooks/useDismissibleDetails";
import { SlotCard } from "./SlotCard";
import { SharePreviewModal } from "./SharePreviewModal";
import { SetlistExportModal } from "./SetlistExportModal";
import { ChangeoverBar } from "./ChangeoverBar";
import { ClosingCandidatesModal } from "./ClosingCandidatesModal";
import { computeChangeovers } from "../utils/changeoverInfo";
import type { TimetableDay } from "../types";
import { isHiddenBlock } from "../utils/slotKinds";
import { isImeComposing } from "../utils/ime";

// Strips the "HH:MM-HH:MM  " prefix handleCopyText below writes onto every
// line, and drops a leading line that's just the day's own label — so
// pasting back either the *exact* text "コピー" produced (reordered in a
// text editor) or a plain hand-typed list of band names both work the same
// way for reorderDayBandsByNames.
function parseBandNamesFromPastedText(dayLabel: string, text: string): string[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const withoutHeader = lines[0] === dayLabel ? lines.slice(1) : lines;
  return withoutHeader.map((line) =>
    line.replace(/^\d{1,2}:\d{2}-\d{1,2}:\d{2}\s+/, "").trim(),
  );
}

const CUSTOM_PRESETS = [
  { label: "休憩", minutes: 10 },
  { label: "集合", minutes: 15 },
  { label: "リハーサル", minutes: 20 },
];

type Props = { day: TimetableDay; daysCount: number };

// One day's whole timetable UI — label/date, settings, slot-add controls,
// and the slot list itself. Rendered side by side per day (see Timetable).
// The slot list is a single scrollable column — multi-column experiments
// here (unbounded columns sized from a runtime height measurement, then a
// fixed two-column split) both made drag-and-drop reordering less direct
// than a plain top-to-bottom list, so this reverts to that simpler shape.
export function DayPanel({ day, daysCount }: Props) {
  const settingsDetailsRef = useDismissibleDetails();
  const bands = useAppStore((s) => s.bands);
  const days = useAppStore((s) => s.days);
  const renameDay = useAppStore((s) => s.renameDay);
  const updateDayDate = useAppStore((s) => s.updateDayDate);
  const removeDay = useAppStore((s) => s.removeDay);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const addSlot = useAppStore((s) => s.addSlot);
  const addSlots = useAppStore((s) => s.addSlots);
  const addCustomSlot = useAppStore((s) => s.addCustomSlot);
  const addStandardShowFlowEvents = useAppStore((s) => s.addStandardShowFlowEvents);
  const reorderDayBandsByNames = useAppStore((s) => s.reorderDayBandsByNames);
  const showToast = useToastStore((s) => s.show);
  const [bulkCount, setBulkCount] = useState(5);
  const [showSharePreview, setShowSharePreview] = useState(false);
  const [showSetlistExport, setShowSetlistExport] = useState(false);
  const [showClosingCandidates, setShowClosingCandidates] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customMinutes, setCustomMinutes] = useState(10);
  // The slot list's whole area is also a drop target (`day:<id>`, handled in
  // App.tsx's handleDragEnd) so a row dragged from another day can land on a
  // day with no rows to hover, or in the empty space under the last one.
  // Only lit up for a slot drag — an unplaced-band drag over this area has
  // no meaning here (those drop onto a specific slot), so highlighting it
  // would promise something the drop doesn't do.
  const { setNodeRef: setDayDropRef, isOver: isOverDayArea } = useDroppable({ id: `day:${day.id}` });
  const { active: activeDrag } = useDndContext();
  const showDayDropHighlight = isOverDayArea && activeDrag?.data.current?.type === "slot";

  const slots = day.slots;
  const settings = day.settings;
  const bandMap = new Map(bands.map((b) => [b.id, b]));
  const conflictDetails = getMemberConflictDetails(day, bands);
  const changeovers = computeChangeovers(day, bands);
  const gearConflicts = getGearConflictSlotIds(day, bands);
  const concentrationDetails = getConcentrationWarningDetails(day, bands, days);
  const deadlineStatus = getDeadlineStatus(day);

  const handleAddCustomNamed = () => {
    const label = customName.trim();
    if (!label) return;
    addCustomSlot(day.id, label, customMinutes);
    setCustomName("");
  };

  const handleCopyText = async () => {
    const lines = slots.filter((slot) => !isHiddenBlock(slot)).map((slot) => {
      const label = slot.bandId
        ? (bandMap.get(slot.bandId)?.name ?? "(未定)")
        : (slot.customLabel ?? "(未定)");
      return `${slot.startTime}-${slot.endTime}  ${label}`;
    });
    await navigator.clipboard.writeText([day.label, ...lines].join("\n"));
  };

  const handlePasteReorder = async () => {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      showToast(
        "クリップボードを読み取れませんでした。ブラウザの権限設定を確認してください",
        "error",
      );
      return;
    }
    const names = parseBandNamesFromPastedText(day.label, text);
    const placedBandNames = new Set(
      slots
        .filter((s) => s.bandId !== null)
        .map((s) => bandMap.get(s.bandId!)?.name)
        .filter((name): name is string => !!name),
    );
    const matchedCount = names.filter((n) => placedBandNames.has(n.trim())).length;
    if (matchedCount === 0) {
      showToast(
        "この日に配置されているバンド名と一致する行が見つかりませんでした",
        "error",
      );
      return;
    }
    reorderDayBandsByNames(day.id, names);
    const skipped = names.length - matchedCount;
    showToast(
      `${matchedCount}件を並び替えました${skipped > 0 ? `（${skipped}件は一致せずスキップ）` : ""}`,
      "success",
    );
  };

  return (
    <div className="flex h-[75vh] flex-col gap-1.5 overflow-hidden rounded-lg border border-slate-700 bg-slate-900/40 p-2 shadow-[0_4px_12px_rgba(0,0,0,0.06)] md:h-auto md:min-h-0">
      <div className="flex shrink-0 items-center gap-1.5">
        <input
          value={day.label}
          onChange={(e) => renameDay(day.id, e.target.value)}
          className="w-14 bg-transparent text-sm font-semibold text-indigo-300 outline-none"
        />
        <input
          type="date"
          value={day.date ?? ""}
          onChange={(e) => updateDayDate(day.id, e.target.value || null)}
          onClick={(e) => {
            // Native <input type="date"> only reliably opens its calendar
            // when the tiny built-in icon is clicked precisely. Calling
            // showPicker() on any click turns the whole (now much larger)
            // field into one big "open calendar" button.
            e.currentTarget.showPicker?.();
          }}
          title="クリックして日付を変更"
          className="min-h-11 w-36 cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-sm text-slate-200 outline-none transition-colors hover:border-indigo-500 hover:bg-slate-700 md:min-h-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:scale-125"
        />
        {daysCount > 1 && (
          <button
            onClick={() => removeDay(day.id)}
            className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center text-base text-slate-500 hover:text-rose-400 md:h-auto md:w-auto md:text-xs"
            title="この日を削除"
          >
            ×
          </button>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-end gap-1.5 rounded border border-slate-700 bg-slate-900 p-1.5 text-xs">
        <label className="flex flex-col gap-0.5 text-slate-400">
          開始
          <input
            type="time"
            value={settings.startTime}
            onChange={(e) =>
              updateSettings(day.id, { startTime: e.target.value })
            }
            className="min-h-11 w-24 rounded border border-slate-600 bg-slate-800 px-1 py-0.5 text-slate-100 md:min-h-0"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-slate-400">
          演奏(分)
          <input
            type="number"
            step="any"
            min={1}
            value={settings.performanceMinutes}
            onChange={(e) =>
              updateSettings(day.id, {
                performanceMinutes: Number(e.target.value),
              })
            }
            className="min-h-11 w-14 rounded border border-slate-600 bg-slate-800 px-1 py-0.5 text-slate-100 md:min-h-0"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-slate-400">
          転換(分)
          <input
            type="number"
            step="any"
            min={0}
            value={settings.transitionMinutes}
            onChange={(e) =>
              updateSettings(day.id, {
                transitionMinutes: Number(e.target.value),
              })
            }
            className="min-h-11 w-14 rounded border border-slate-600 bg-slate-800 px-1 py-0.5 text-slate-100 md:min-h-0"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-slate-400" title="この時刻より後に終わる配置は自動配置が許可しません（早く終わる分には構いません）">
          締切
          <input
            type="time"
            value={settings.deadline ?? ""}
            onChange={(e) => updateSettings(day.id, { deadline: e.target.value || undefined })}
            className="min-h-11 w-24 rounded border border-slate-600 bg-slate-800 px-1 py-0.5 text-slate-100 md:min-h-0"
          />
        </label>
        {settings.deadline && (
          <label className="flex flex-col gap-0.5 text-slate-400">
            締切の基準
            <select
              value={settings.deadlineBasis ?? "lastBand"}
              onChange={(e) =>
                updateSettings(day.id, { deadlineBasis: e.target.value as "lastBand" | "final" })
              }
              className="min-h-11 rounded border border-slate-600 bg-slate-800 px-1 py-0.5 text-slate-100 md:min-h-0"
            >
              <option value="lastBand">最後の演奏の終了</option>
              <option value="final">撤収など含む全体の終了</option>
            </select>
          </label>
        )}
        {deadlineStatus && deadlineStatus.overBy > 0 && (
          <span className="self-center font-medium text-rose-400">
            ⚠ 締切を{deadlineStatus.overBy}分超過
          </span>
        )}
      </div>

      <div className="relative flex shrink-0 flex-wrap items-center gap-1 text-xs">
        <button
          onClick={() => addSlot(day.id)}
          className="min-h-11 rounded bg-indigo-600 px-2 text-white hover:bg-indigo-500 md:min-h-0 md:py-1"
        >
          + 演奏枠
        </button>
        <div className="flex items-center overflow-hidden rounded border border-indigo-600">
          <input
            type="number"
            min={1}
            max={99}
            value={bulkCount}
            onChange={(e) => setBulkCount(Number(e.target.value))}
            aria-label={`${day.label}に一括追加する演奏枠数`}
            className="min-h-11 w-9 bg-slate-800 px-1 text-center text-slate-100 outline-none md:min-h-0 md:py-1"
          />
          <button
            onClick={() => addSlots(day.id, bulkCount)}
            className="min-h-11 bg-indigo-600 px-2 text-white hover:bg-indigo-500 md:min-h-0 md:py-1"
          >
            一括追加
          </button>
        </div>
        {CUSTOM_PRESETS.map((preset) => (
          <button
            key={preset.label}
            onClick={() => addCustomSlot(day.id, preset.label, preset.minutes)}
            className="custom-slot-preset min-h-11 rounded border px-2 md:min-h-0 md:py-1"
          >
            +{preset.label}
          </button>
        ))}
        <button
          onClick={() => addCustomSlot(day.id, "余白", 5, true)}
          title="休憩とは別に、タイムテーブル画像・コピー・公開パンフレットには表示されない余白の行（5分）を足します。時刻だけが後ろにずれます"
          className="min-h-11 rounded border border-sky-700 px-2 text-sky-300 hover:bg-sky-950/40 md:min-h-0 md:py-1"
        >
          +余白（非表示）
        </button>
        <button
          onClick={() => setShowClosingCandidates(true)}
          title="日時指定などの絶対ハード制約を満たして、この日のトリ（最終枠）に置けるバンドの一覧。メンバーとセットリストも見られます"
          className="min-h-11 rounded border border-amber-700 px-2 text-amber-300 hover:bg-amber-950/40 md:min-h-0 md:py-1"
        >
          🏆 トリ候補
        </button>
        <details ref={settingsDetailsRef} className="group relative ml-auto shrink-0">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg border border-indigo-500 bg-indigo-950/50 px-3 font-semibold text-indigo-300 shadow-sm hover:bg-indigo-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 md:min-h-0 md:py-1.5" aria-label={`${day.label}の設定と出力メニュー`}>
            <span aria-hidden="true">⚙️</span>
            <span>設定</span>
            <span className="text-slate-500">/</span>
            <span aria-hidden="true">⬇️</span>
            <span>出力</span>
            <span aria-hidden="true" className="ml-0.5 text-[9px] transition-transform group-open:rotate-180">▼</span>
          </summary>
          <div className="absolute right-0 top-full z-30 mt-1 grid w-72 gap-2 rounded-lg border border-slate-700 bg-slate-900 p-2 shadow-xl">
            <div className="grid grid-cols-2 gap-1.5">
              <button onClick={handleCopyText} className="rounded border border-slate-600 px-2 py-2 text-slate-200 hover:bg-slate-700">📋 コピー</button>
              <button onClick={handlePasteReorder} className="rounded border border-slate-600 px-2 py-2 text-slate-200 hover:bg-slate-700">↕️ 貼付で並び替え</button>
              <button onClick={() => setShowSharePreview(true)} className="rounded border border-indigo-600 bg-indigo-950/40 px-2 py-2 text-indigo-300 hover:bg-indigo-900/50">🎨 共有用画像</button>
              <button onClick={() => setShowSetlistExport(true)} className="rounded border border-emerald-600 bg-emerald-950/40 px-2 py-2 text-emerald-300 hover:bg-emerald-900/50">📋 セットリスト</button>
            </div>
            <div className="border-t border-slate-700 pt-2">
              <button
                onClick={() => addStandardShowFlowEvents(day.id)}
                title="開演前：幹部集合(10分)→出演者集合(5分)→リハーサル(10分)→諸注意(5分)、終演後：写真撮影(5分)→完全撤収(60分) を自動で追加します"
                className="min-h-11 w-full rounded border border-violet-600 bg-violet-950/40 px-2 py-2 text-violet-300 hover:bg-violet-900/50 md:min-h-0 md:py-1.5"
              >
                🎬 開演前後の定型イベントを自動追加
              </button>
            </div>
            <div className="border-t border-slate-700 pt-2">
              <p className="mb-1 text-[10px] font-semibold text-slate-400">任意イベントを追加</p>
              <div className="flex items-center gap-1.5">
                <input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !isImeComposing(e)) handleAddCustomNamed(); }}
                  placeholder="例：準備、写真撮影"
                  aria-label={`${day.label}に追加する任意の非演奏枠の名前`}
                  className="min-h-11 min-w-0 flex-1 rounded border border-slate-600 bg-slate-800 px-2 text-slate-100 outline-none placeholder:text-slate-500 focus:border-indigo-500 md:min-h-0 md:py-1.5"
                />
                <input
                  type="number"
                  step="any"
                  min={1}
                  max={999}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(Number(e.target.value))}
                  aria-label={`${day.label}に追加する任意の非演奏枠の所要時間（分）`}
                  className="min-h-11 w-14 rounded border border-slate-600 bg-slate-800 px-1 text-center text-slate-100 outline-none md:min-h-0 md:py-1.5"
                />
                <button onClick={handleAddCustomNamed} disabled={!customName.trim()} className="min-h-11 rounded bg-slate-600 px-2 font-medium text-white hover:bg-slate-500 disabled:opacity-40 md:min-h-0 md:py-1.5">追加</button>
              </div>
            </div>
          </div>
        </details>
      </div>

      <div
        ref={setDayDropRef}
        className={`min-h-0 flex-1 rounded-lg bg-slate-900 p-1.5 ${
          showDayDropHighlight ? "ring-2 ring-inset ring-indigo-400/70" : ""
        }`}
      >
        {slots.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-700 p-3 text-center text-xs text-slate-500">
            上のボタンで枠を作成してください
          </p>
        ) : (
          <SortableContext
            items={slots.map((s) => s.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="flex h-full flex-col gap-1.5 overflow-y-auto pr-1">
              {(() => {
                // Performance order only counts slots that actually have a
                // band (breaks/custom slots and empty slots don't get a
                // number), recomputed fresh from the current slot order on
                // every render, so reordering or dropping a band in always
                // keeps the numbering correct automatically.
                let order = 0;
                return slots.map((slot, i) => {
                  const band = slot.bandId ? bandMap.get(slot.bandId) : undefined;
                  if (band) order++;
                  const changeover = changeovers.get(slot.id);
                  return (
                    <Fragment key={slot.id}>
                      {changeover && <ChangeoverBar dayId={day.id} info={changeover} />}
                      <SlotCard
                        dayId={day.id}
                        slot={slot}
                        band={band}
                        index={i}
                        total={slots.length}
                        conflicts={conflictDetails.get(slot.id) ?? []}
                        gearConflict={gearConflicts.has(slot.id)}
                        concentrationEntries={concentrationDetails.get(slot.id) ?? []}
                        performanceOrder={band ? order : null}
                      />
                    </Fragment>
                  );
                });
              })()}
            </div>
          </SortableContext>
        )}
      </div>

      {showSharePreview && (
        <SharePreviewModal day={day} onClose={() => setShowSharePreview(false)} />
      )}
      {showClosingCandidates && (
        <ClosingCandidatesModal day={day} onClose={() => setShowClosingCandidates(false)} />
      )}
      {showSetlistExport && (
        <SetlistExportModal day={day} onClose={() => setShowSetlistExport(false)} />
      )}
    </div>
  );
}
