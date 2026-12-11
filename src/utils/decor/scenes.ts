// 各テーマの背景イラスト一式(上の飾り・下の情景・左右のモチーフ・全体の模様)。
// Christmas / Stage と同じ考え方: 上下に余白(inset)を足して、カードや文字とは重ならない位置に描く。
// サイズ・位置は基準幅(ARTWORK_BASE_WIDTH)のときのpx。
import { ginkgoSvg, GINKGO_ASPECT, toUri, type ArtworkLayer } from "../shareArtwork";
import * as T from "./tiles";
import * as N from "./itemsNature";
import * as M from "./itemsMisc";
import * as W from "./watermarks";
import type { Motif } from "./itemsNature";

export type ThemeDecor = {
  artwork: ArtworkLayer[];
  artworkBottomInset: number;
  artworkTopInset: (scale: number) => number;
  watermarkPattern?: string;
};

/** 左右の端からの位置 x(px)、高さ h(px)、下端 b(px)。 */
type Placed = { motif: Motif; h: number; x: number; b?: number; rotate?: number };

type SceneSpec = {
  top: string;
  topH?: number;
  back?: string;
  backH?: number;
  front?: string;
  frontH?: number;
  left: Placed[];
  right: Placed[];
  watermark?: string;
  bottomInset?: number;
  topInset?: number;
};

function place(p: Placed, side: "left" | "right"): ArtworkLayer {
  return {
    uri: toUri(p.motif.svg),
    bottom: p.b ?? 34,
    [side]: p.x,
    width: Math.round(p.h * p.motif.aspect),
    height: p.h,
    rotate: p.rotate,
  };
}

function scene(s: SceneSpec): ThemeDecor {
  const layers: ArtworkLayer[] = [{ uri: toUri(s.top), top: 0, left: 0, right: 0, height: s.topH ?? 120, repeatX: true }];
  if (s.back) layers.push({ uri: toUri(s.back), bottom: 0, left: 0, right: 0, height: s.backH ?? 180, repeatX: true });
  for (const p of s.left) layers.push(place(p, "left"));
  for (const p of s.right) layers.push(place(p, "right"));
  if (s.front) layers.push({ uri: toUri(s.front), bottom: 0, left: 0, right: 0, height: s.frontH ?? 80, repeatX: true });
  const topInset = s.topInset ?? 62;
  return {
    artwork: layers,
    artworkBottomInset: s.bottomInset ?? 300,
    artworkTopInset: (scale) => Math.max(0, topInset * scale),
    ...(s.watermark ? { watermarkPattern: s.watermark } : {}),
  };
}

const ginkgo = (fill: string, vein: string): Motif => ({ svg: ginkgoSvg(fill, vein), aspect: GINKGO_ASPECT });

export const THEME_DECOR = {
  rock: scene({
    top: T.lightsTile(["#f0abfc", "#67e8f9", "#a78bfa", "#f472b6"], "#312e81", 0.4),
    back: T.crowdTile("#05040f", "#6366f1"),
    backH: 170,
    left: [
      { motif: M.guitar("#d946ef", "#fae8ff"), h: 310, x: 40, rotate: -14 },
      { motif: M.bolt("#fde047", "#a16207"), h: 130, x: 210, b: 150, rotate: 10 },
    ],
    right: [
      { motif: M.amp("#1e1b4b", "#312e81", "#a5b4fc"), h: 230, x: 40 },
      { motif: M.bolt("#67e8f9", "#0e7490"), h: 110, x: 290, b: 170, rotate: -12 },
    ],
    watermark: W.boltsWm("#a5b4fc", 0.16),
  }),
  chic: scene({
    top: T.lightsTile(["#fde68a", "#fcd34d", "#fef3c7"], "#5b3a29", 0.45),
    back: T.hillsTile("#d8c3a5", "#e9dcc9"),
    backH: 150,
    left: [
      { motif: M.pottedPlant(), h: 260, x: 40 },
      { motif: M.coffeeCup(), h: 130, x: 250 },
    ],
    right: [
      { motif: M.coffeeCup(), h: 150, x: 230 },
      { motif: M.pottedPlant(), h: 230, x: 40 },
    ],
    front: T.groundTile("#f3ead9", "#c8ad8a"),
    watermark: W.dotsWm("#a47148", 0.14),
  }),
  spring: scene({
    top: T.blossomBranchTile(),
    topH: 110,
    back: T.hillsTile("#bbf7d0", "#86efac"),
    left: [
      { motif: N.sakuraTree(), h: 300, x: 20 },
      { motif: N.tulip("#f43f5e"), h: 120, x: 250 },
      { motif: N.tulip("#facc15"), h: 100, x: 300 },
    ],
    right: [
      { motif: N.sakuraTree(), h: 280, x: 30 },
      { motif: N.tulip("#ec4899"), h: 110, x: 270 },
      { motif: N.tulip("#a855f7"), h: 96, x: 320 },
    ],
    front: T.grassTile("#4ade80", "#22c55e"),
    watermark: W.petalsWm(["#f472b6", "#f9a8d4"], 0.4),
  }),
  rainy: scene({
    top: T.cloudsTile("#94a3b8", "#64748b"),
    topH: 110,
    back: T.hillsTile("#a5b4fc", "#c7d2fe"),
    left: [
      { motif: N.hydrangea(["#818cf8", "#a78bfa", "#60a5fa"]), h: 200, x: 30 },
      { motif: N.umbrella("#7c3aed", "#c4b5fd"), h: 200, x: 230, b: 60, rotate: -12 },
    ],
    right: [
      { motif: N.hydrangea(["#c084fc", "#f0abfc", "#a78bfa"]), h: 210, x: 30 },
      { motif: N.umbrella("#2563eb", "#93c5fd"), h: 180, x: 250, b: 70, rotate: 14 },
    ],
    front: T.groundTile("#e0e7ff", "#818cf8"),
    watermark: W.raindropsWm("#4f46e5", 0.2),
  }),
  summer: scene({
    top: T.buntingTile(["#facc15", "#f8fafc", "#f97316", "#22c55e", "#ef4444"], "#f8fafc"),
    back: T.wavesTile(),
    backH: 190,
    left: [
      { motif: N.palmTree(), h: 330, x: 0 },
      { motif: N.sunflower(), h: 220, x: 250 },
    ],
    right: [
      { motif: N.sunflower(), h: 250, x: 40 },
      { motif: N.palmTree(), h: 300, x: 160 },
    ],
    watermark: W.bubblesWm("#ffffff", 0.22),
  }),
  autumn: scene({
    top: T.hangingTile(
      (x, y, i) =>
        `<g transform="translate(${x} ${y + 16}) rotate(${(i % 2 ? 1 : -1) * 18})"><path d="M0 -16 C14 -8 14 8 0 18 C-14 8 -14 -8 0 -16 Z" fill="${["#ea580c", "#facc15", "#dc2626"][i % 3]}"/></g>`,
      "#a16207",
    ),
    topH: 130,
    back: T.hillsTile("#7c2d12", "#9a3412", "#fdba74"),
    left: [
      { motif: N.mapleLeaf("#dc2626", "#7f1d1d"), h: 170, x: 30, rotate: -18 },
      { motif: ginkgo("#facc15", "#a16207"), h: 130, x: 210, b: 60, rotate: 16 },
      { motif: N.mapleLeaf("#f97316", "#9a3412"), h: 110, x: 330, b: 50, rotate: 24 },
    ],
    right: [
      { motif: N.mapleLeaf("#ea580c", "#7c2d12"), h: 180, x: 30, rotate: 14 },
      { motif: ginkgo("#fde047", "#a16207"), h: 120, x: 230, b: 56, rotate: -20 },
    ],
    watermark: W.leavesWm(["#fb923c", "#facc15", "#dc2626"], 0.18),
  }),
  halloween: scene({
    top: T.buntingTile(["#f97316", "#7e22ce", "#18181b"], "#fed7aa"),
    back: T.hillsTile("#0f0520", "#1e0b38"),
    left: [
      { motif: N.ghost(), h: 190, x: 40, b: 90, rotate: -8 },
      { motif: N.pumpkin(), h: 150, x: 200 },
    ],
    right: [
      { motif: N.moon("#fde68a"), h: 150, x: 260, b: 150 },
      { motif: N.pumpkin(), h: 190, x: 30 },
    ],
    front: T.groundTile("#1a0b2e", "#7e22ce"),
    watermark: W.batsWm("#c4b5fd", 0.18),
  }),
  schoolfest: scene({
    top: T.buntingTile(["#2563eb", "#ffffff", "#16a34a", "#9333ea", "#0ea5e9"], "#ffffff"),
    back: T.hillsTile("#fdba74", "#fed7aa"),
    backH: 150,
    left: [
      { motif: M.balloons(["#2563eb", "#16a34a", "#a855f7"]), h: 290, x: 30 },
      { motif: M.star("#fde047", "#ca8a04"), h: 110, x: 240, b: 120, rotate: -12 },
    ],
    right: [
      { motif: M.balloons(["#ec4899", "#0ea5e9", "#facc15"]), h: 300, x: 30 },
      { motif: M.star("#ffffff", "#f97316"), h: 90, x: 260, b: 150, rotate: 16 },
    ],
    watermark: W.confettiWm(["#ffffff", "#2563eb", "#fde047", "#16a34a"], 0.35),
  }),
  winter: scene({
    top: T.iciclesTile(),
    topH: 110,
    back: T.hillsTile("#bae6fd", "#e0f2fe"),
    left: [
      { motif: N.snowyPine(), h: 280, x: 30 },
      { motif: N.snowyPine(), h: 190, x: 190 },
    ],
    right: [
      { motif: N.snowman(), h: 240, x: 40 },
      { motif: N.snowyPine(), h: 220, x: 250 },
    ],
    front: T.groundTile("#ffffff", "#bae6fd"),
    watermark: W.snowflakesWm("#0284c7", 0.16),
  }),
  graduation: scene({
    top: T.hangingTile(
      (x, y, i) =>
        `<polygon transform="translate(${x} ${y + 12}) scale(${i % 2 ? 0.8 : 1.1})" points="0,-14 4,-5 14,-5 6,2 9,13 0,7 -9,13 -6,2 -14,-5 -4,-5" fill="#fde68a" stroke="#b45309" stroke-width="1.5"/>`,
      "#fde68a",
    ),
    topH: 130,
    back: T.hillsTile("#1e3a5f", "#24476f"),
    backH: 160,
    left: [
      { motif: N.sakuraTree(), h: 280, x: 20 },
      { motif: M.mortarboard(), h: 110, x: 240, b: 60, rotate: -10 },
    ],
    right: [
      { motif: M.bouquet(), h: 250, x: 40, rotate: 8 },
      { motif: M.diploma(), h: 80, x: 230, b: 50, rotate: -8 },
    ],
    watermark: W.starsWm("#fde68a", 0.2),
  }),
  metal: scene({
    top: T.chainTile("#a1a1aa", "#27272a"),
    topH: 80,
    topInset: 40,
    back: T.flamesTile(),
    backH: 200,
    left: [
      { motif: M.flyingV("#b91c1c"), h: 320, x: 40, rotate: -16 },
    ],
    right: [
      { motif: M.amp("#18181b", "#27272a", "#dc2626"), h: 240, x: 40 },
      { motif: M.amp("#18181b", "#27272a", "#dc2626"), h: 170, x: 230 },
    ],
    watermark: W.sparksWm("#f87171", 0.16),
  }),
  pop: scene({
    top: T.buntingTile(["#f472b6", "#60a5fa", "#facc15", "#a78bfa", "#34d399"], "#a855f7"),
    back: T.puffyCloudsTile("#ffffff", "#f5f3ff"),
    backH: 170,
    left: [
      { motif: M.balloons(["#f472b6", "#60a5fa", "#facc15"]), h: 300, x: 30 },
      { motif: M.star("#facc15", "#db2777"), h: 100, x: 250, b: 140, rotate: 14 },
    ],
    right: [
      { motif: M.notes("#a855f7"), h: 150, x: 270, b: 120, rotate: -10 },
      { motif: M.balloons(["#a78bfa", "#34d399", "#fb7185"]), h: 290, x: 30 },
    ],
    watermark: W.heartsWm(["#f472b6", "#a78bfa", "#60a5fa"], 0.3),
  }),
  jazz: scene({
    top: T.lightsTile(["#fbbf24", "#fcd34d", "#f59e0b"], "#3f2d1a", 0.35),
    back: T.pianoTile("#f5efe3", "#111111", "#6b5a45"),
    backH: 120,
    bottomInset: 280,
    left: [
      { motif: M.saxophone("#d4a24c", "#5c4020"), h: 280, x: 40, b: 90, rotate: -8 },
    ],
    right: [
      { motif: M.vintageMic("#c9a876", "#2a1f14"), h: 280, x: 60, b: 90 },
      { motif: M.notes("#c9a876"), h: 120, x: 230, b: 180, rotate: 12 },
    ],
    watermark: W.notesWm("#c9a876", 0.14),
  }),
  instruments: scene({
    top: T.staffTile("#71717a", "#fbbf24"),
    topH: 100,
    back: T.pianoTile("#e4e4e7", "#18181b", "#52525b"),
    backH: 110,
    bottomInset: 300,
    left: [
      { motif: M.guitar("#fbbf24", "#fef3c7"), h: 300, x: 40, b: 80, rotate: -12 },
      { motif: M.notes("#fbbf24"), h: 110, x: 230, b: 190 },
    ],
    right: [
      { motif: M.drumKit("#b45309", "#fef3c7", "#fcd34d"), h: 200, x: 40, b: 90 },
    ],
  }),
} satisfies Record<string, ThemeDecor>;
