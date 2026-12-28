import type { StageProgress } from "../store/useProgressStore";

// 進行状況が「出演中」になった時刻(updatedAt)からの経過時間。
// 何時間も前の値(進行を止め忘れたなど)は表示しない。
const MAX_ELAPSED_MS = 6 * 60 * 60 * 1000;

/** その枠が今「出演中」なら、出演を始めた時刻(ミリ秒)。違えば null。 */
export function performingSince(
  progress: Pick<StageProgress, "slotId" | "phase" | "updatedAt"> | null | undefined,
  slotId?: string | null,
): number | null {
  if (!progress || progress.phase !== "performing" || !progress.slotId || !progress.updatedAt) return null;
  if (slotId !== undefined && progress.slotId !== slotId) return null;
  return progress.updatedAt;
}

/** 「12:34」「1:02:03」(開始からの経過、秒まで)。表示しないほうがよい値なら null。 */
export function formatElapsed(since: number | null, now: number): string | null {
  if (since === null) return null;
  const ms = Math.max(0, now - since);
  if (ms > MAX_ELAPSED_MS) return null;
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
