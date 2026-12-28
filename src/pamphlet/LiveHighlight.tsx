import { useEffect, useState, type CSSProperties } from "react";
import { formatElapsed } from "../utils/elapsed";

// 「演奏中！」の枠を豪華に見せる部品。見た目の動き(光の帯・脈打つ発光・イコライザ・
// きらめき)は index.css の .pamphlet-live-* にまとめてあり、「モーション軽減」
// (data-reduce-motion / prefers-reduced-motion)では止まって、リング・グラデーション・
// バッジの静止した見た目だけが残る。転換中・休憩中などの強調は従来どおり静止のまま。

/** 「♪ 演奏中！」のバッジ(イコライザ付き)。色は style で上書きできる(デザイン指定時はテーマの番号バッジ色)。 */
export function LiveBadge({ label, style }: { label: string; style?: CSSProperties }) {
  return (
    <span className="pamphlet-live-badge" style={style}>
      <span className="pamphlet-eq" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {label}
    </span>
  );
}

/** 枠の中できらめく星(装飾)。親が .pamphlet-live-row(position:relative)であること。 */
export function LiveSparkles() {
  return (
    <>
      <span className="pamphlet-sparkle pamphlet-sparkle-a" aria-hidden="true">
        ✦
      </span>
      <span className="pamphlet-sparkle pamphlet-sparkle-b" aria-hidden="true">
        ✧
      </span>
      <span className="pamphlet-sparkle pamphlet-sparkle-c" aria-hidden="true">
        ✦
      </span>
    </>
  );
}

/**
 * 「⏱ 12:34 経過」(出演を始めてからの経過、秒まで)。since が無ければ何も出さない。
 * 経過秒がちょうど切り替わる瞬間に合わせて再描画するので、時計と同じリズムで1秒ずつ進む。
 */
export function ElapsedTime({ since: rawSince, className = "", style }: { since: number | null; className?: string; style?: CSSProperties }) {
  // 開始時刻を秒に切り捨てて、経過秒の切り替わりを端末の時計の秒の切り替わりに揃える。
  const since = rawSince === null ? null : Math.floor(rawSince / 1000) * 1000;
  const now = useElapsedTick(since);
  const text = formatElapsed(since, now);
  if (!text) return null;
  return (
    <span className={className} style={{ fontVariantNumeric: "tabular-nums", ...style }} role="timer" aria-live="off">
      <span aria-hidden="true">⏱ </span>
      {text} 経過
    </span>
  );
}

function useElapsedTick(since: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (since === null) return;
    let timer = 0;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      // 次に経過秒が変わる瞬間(since から数えて次の1秒の境目)まで待つ。
      const elapsed = Math.max(0, current - since);
      timer = window.setTimeout(tick, 1000 - (elapsed % 1000) + 5);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [since]);
  return now;
}
