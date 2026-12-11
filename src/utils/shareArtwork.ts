// 共有画像の背景に敷く、大きなイラスト(マイク・銀杏の葉・五線譜など)。
// どれもコードで描いたSVGで、画像ファイルは使わない。キャンバスの高さはバンド数で変わるため、
// 位置は上下左右の端からのpx指定にしてある。内容(カード・文字)より後ろに描かれる。

export type ArtworkLayer = {
  /** data URI にしたSVG(artworkLayer() で作る)。 */
  uri: string;
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
  width?: number;
  height: number;
  opacity?: number;
  /** 度。時計回りが正。 */
  rotate?: number;
  /** true のとき、左右いっぱいに横方向へ繰り返して敷く(波・五線譜などの帯用)。 */
  repeatX?: boolean;
};

export const toUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const NAVY = "#12356b";
const ORANGE = "#f4734f";

// ---- マイク(ダイナミックマイク+音のしぶき+ケーブル)。欠けないよう全体をviewBoxに収める ----
const MIC_VIEWBOX = { w: 400, h: 660 };
const MIC_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -10 ${MIC_VIEWBOX.w} ${MIC_VIEWBOX.h}">
<g fill="${NAVY}">
<circle cx="200" cy="125" r="102"/>
<rect x="116" y="204" width="168" height="34" rx="14"/>
<path d="M126 232 L274 232 L246 478 Q243 504 217 504 L183 504 Q157 504 154 478 Z"/>
</g>
<g fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="5" stroke-linecap="round">
<path d="M112 84 Q200 114 288 84"/><path d="M99 128 H301"/><path d="M112 172 Q200 142 288 172"/>
<path d="M200 28 V224"/><path d="M148 38 Q128 126 148 214"/><path d="M252 38 Q272 126 252 214"/>
</g>
<path d="M200 504 C232 566 118 570 170 636" fill="none" stroke="${NAVY}" stroke-width="13" stroke-linecap="round"/>
<g stroke="${ORANGE}" stroke-width="15" stroke-linecap="round">
<path d="M70 58 L28 26"/><path d="M48 112 L0 106"/><path d="M72 166 L30 196"/>
</g>
</svg>`;
const MIC_ASPECT = MIC_VIEWBOX.w / MIC_VIEWBOX.h;

// ---- 銀杏の葉(扇形・中央の切れ込み・縁のぎざぎざ・放射状の葉脈) ----
const GINKGO_VIEWBOX = { x: -112, y: -116, w: 224, h: 150 };
export const GINKGO_ASPECT = GINKGO_VIEWBOX.w / GINKGO_VIEWBOX.h;
export function ginkgoSvg(fill: string, vein: string): string {
  const polar = (angleDeg: number, r: number) => {
    const a = (angleDeg * Math.PI) / 180;
    return `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`;
  };
  const edge: string[] = [];
  for (let a = -84; a <= 84; a += 6) {
    const d = Math.abs(a);
    let r = 104 - (Math.round(d / 6) % 2 === 0 ? 0 : 5); // 縁を少し波打たせる
    if (d < 12) r -= (12 - d) * 4.2; // 中央の切れ込み
    edge.push(polar(a, r));
  }
  const veins = [-62, -34, -14, 14, 34, 62].map((a) => `<path d="M0 4 L${polar(a, 88)}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${GINKGO_VIEWBOX.x} ${GINKGO_VIEWBOX.y} ${GINKGO_VIEWBOX.w} ${GINKGO_VIEWBOX.h}">
<path d="M0 32 L0 6" stroke="${vein}" stroke-width="6" stroke-linecap="round"/>
<path d="M0 4 L${edge.join(" L")} Z" fill="${fill}" stroke="${fill}" stroke-width="6" stroke-linejoin="round"/>
<g stroke="${vein}" stroke-opacity="0.5" stroke-width="2.4" fill="none" stroke-linecap="round">${veins}</g>
</svg>`;
}
const leaf = (height: number) => ({ height, width: Math.round(height * GINKGO_ASPECT) });

// ---- 波打つ紺の帯+五線譜+音符(横に繰り返しても継ぎ目が出ない) ----
const STAFF_Y = [150, 166, 182, 198, 214];
const WAVE_TILE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 300" preserveAspectRatio="none">
<path d="M0 112 C200 42 400 42 600 112 S1000 182 1200 112 V300 H0 Z" fill="${NAVY}"/>
<g fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2.4">
${STAFF_Y.map((y) => `<path d="M0 ${y} C200 ${y - 70} 400 ${y - 70} 600 ${y} S1000 ${y + 70} 1200 ${y}"/>`).join("\n")}
</g>
<g fill="#ffffff">
<g transform="translate(250 138)"><ellipse cx="0" cy="40" rx="15" ry="11" transform="rotate(-22 0 40)"/><rect x="11" y="-34" width="4" height="74"/><path d="M15 -34 C32 -22 34 -4 28 8 C28 -8 22 -14 15 -18 Z"/></g>
<g transform="translate(560 118)"><ellipse cx="0" cy="58" rx="15" ry="11" transform="rotate(-22 0 58)"/><ellipse cx="52" cy="50" rx="15" ry="11" transform="rotate(-22 52 50)"/><rect x="11" y="-14" width="4" height="72"/><rect x="63" y="-22" width="4" height="72"/><path d="M11 -14 L67 -24 L67 -8 L11 2 Z"/></g>
<g transform="translate(930 150)"><ellipse cx="0" cy="40" rx="15" ry="11" transform="rotate(-22 0 40)"/><rect x="11" y="-34" width="4" height="74"/><path d="M15 -34 C32 -22 34 -4 28 8 C28 -8 22 -14 15 -18 Z"/></g>
</g>
</svg>`;

// ================= Christmas =================
// ---- ライトを巻いた松のガーランド(横に繰り返しても継ぎ目が出ない) ----
const XMAS_LIGHT_COLORS = ["#ef4444", "#fde047", "#60a5fa", "#f97316", "#4ade80"];
const GARLAND_TILE_SVG = (() => {
  const P0 = [0, 12];
  const P1 = [200, 100];
  const P2 = [400, 12];
  const at = (t: number) => [
    (1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0],
    (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1],
  ];
  const lights = [0.1, 0.26, 0.42, 0.58, 0.74, 0.9]
    .map((t, i) => {
      const [x, y] = at(t);
      const c = XMAS_LIGHT_COLORS[i % XMAS_LIGHT_COLORS.length];
      return `<circle cx="${x.toFixed(1)}" cy="${(y + 12).toFixed(1)}" r="17" fill="${c}" fill-opacity="0.28"/><rect x="${(x - 3).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="6" height="6" fill="#14532d"/><ellipse cx="${x.toFixed(1)}" cy="${(y + 14).toFixed(1)}" rx="7" ry="9" fill="${c}"/><ellipse cx="${(x - 2).toFixed(1)}" cy="${(y + 11).toFixed(1)}" rx="2" ry="3" fill="#ffffff" fill-opacity="0.75"/>`;
    })
    .join("");
  const [bx, by] = at(0.5);
  const berries = `<g transform="translate(${bx.toFixed(1)} ${(by - 2).toFixed(1)})"><path d="M-6 0 Q-26 -16 -34 2 Q-16 8 -6 0Z M6 0 Q26 -16 34 2 Q16 8 6 0Z" fill="#15803d" stroke="#052e16" stroke-width="2"/><circle cx="-5" cy="2" r="7" fill="#dc2626"/><circle cx="6" cy="2" r="7" fill="#dc2626"/><circle cx="0" cy="-5" r="7" fill="#ef4444"/><circle cx="-7" cy="0" r="2" fill="#fff" fill-opacity="0.8"/></g>`;
  const curve = `M${P0[0]} ${P0[1]} Q${P1[0]} ${P1[1]} ${P2[0]} ${P2[1]}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 130">
<path d="${curve}" fill="none" stroke="#052e16" stroke-width="20" stroke-linecap="round"/>
<path d="${curve}" fill="none" stroke="#15803d" stroke-width="15" stroke-linecap="round"/>
<path d="${curve}" fill="none" stroke="#4ade80" stroke-width="7" stroke-dasharray="2 8" stroke-linecap="round"/>
${lights}${berries}
</svg>`;
})();

// ---- 雪の丘(奥と手前。横に繰り返せる) ----
const SNOW_BACK_TILE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 200" preserveAspectRatio="none">
<path d="M0 60 C100 28 200 28 300 60 S500 92 600 60 V200 H0 Z" fill="#bcd7f2"/>
<path d="M0 86 C120 56 180 56 300 86 S480 116 600 86 V200 H0 Z" fill="#e8f1fb"/>
<g fill="#ffffff" fill-opacity="0.9"><circle cx="90" cy="120" r="3"/><circle cx="240" cy="140" r="2.5"/><circle cx="420" cy="132" r="3"/><circle cx="530" cy="150" r="2"/></g>
</svg>`;
const SNOW_FRONT_TILE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 100" preserveAspectRatio="none">
<path d="M0 44 C100 18 200 18 300 44 S500 70 600 44 V100 H0 Z" fill="#ffffff"/>
<path d="M0 44 C100 18 200 18 300 44 S500 70 600 44" fill="none" stroke="#bcd7f2" stroke-width="3"/>
</svg>`;

// ---- 飾り付きのクリスマスツリー ----
const starPoints = (cx: number, cy: number, R: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? R : r;
    return `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
function treeSvg(): string {
  const tier = (apexY: number, baseY: number, hw: number) => {
    const cx = 100;
    const f = 0.42;
    const sy = apexY + (baseY - apexY) * f;
    const sw = hw * f;
    return `<polygon points="${cx},${apexY} ${cx + hw},${baseY} ${cx - hw},${baseY}" fill="#1f9d55" stroke="#052e16" stroke-width="4" stroke-linejoin="round"/>
<polygon points="${cx},${apexY} ${cx + sw},${sy} ${cx + sw * 0.5},${sy - 6} ${cx},${sy + 6} ${cx - sw * 0.5},${sy - 6} ${cx - sw},${sy}" fill="#ffffff" stroke="#bcd7f2" stroke-width="2" stroke-linejoin="round"/>`;
  };
  const balls: [number, number, string][] = [
    [82, 112, "#ef4444"], [120, 116, "#fde047"], [66, 168, "#fde047"], [104, 156, "#ef4444"],
    [138, 176, "#60a5fa"], [50, 226, "#ef4444"], [92, 214, "#fde047"], [130, 232, "#ef4444"], [158, 212, "#60a5fa"],
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 290">
<rect x="86" y="244" width="28" height="40" rx="3" fill="#7c4a1e" stroke="#3f2410" stroke-width="3"/>
${tier(120, 248, 84)}${tier(70, 178, 66)}${tier(30, 114, 48)}
<path d="M62 112 Q100 134 138 108 M44 168 Q100 196 156 162 M30 222 Q100 258 170 218" fill="none" stroke="#fde047" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>
${balls.map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="9" fill="${c}" stroke="#00000033" stroke-width="1.5"/><circle cx="${x - 3}" cy="${y - 3}" r="2.6" fill="#fff" fill-opacity="0.8"/>`).join("")}
<polygon points="${starPoints(100, 22, 24, 10)}" fill="#fde047" stroke="#b45309" stroke-width="3" stroke-linejoin="round"/>
</svg>`;
}

// ---- プレゼント ----
function giftSvg(box: string, ribbon: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect x="10" y="42" width="80" height="54" rx="4" fill="${box}" stroke="#00000044" stroke-width="3"/>
<rect x="9" y="34" width="82" height="16" rx="3" fill="${box}" stroke="#00000044" stroke-width="3"/>
<rect x="44" y="34" width="12" height="62" fill="${ribbon}"/>
<rect x="9" y="38" width="82" height="9" fill="${ribbon}" fill-opacity="0.001"/>
<path d="M50 34 C28 6 8 20 30 34 Z M50 34 C72 6 92 20 70 34 Z" fill="${ribbon}" stroke="#00000044" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="50" cy="34" r="6" fill="${ribbon}" stroke="#00000044" stroke-width="2"/>
</svg>`;
}

// ---- 背景にまく雪の結晶(タイル) ----
const SNOWFLAKE_SVG_TILE = (() => {
  const flake = (cx: number, cy: number, r: number) => {
    const arms = [0, 60, 120]
      .map((a) => `<g transform="rotate(${a} ${cx} ${cy})"><line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}"/><path d="M${cx - r * 0.3} ${cy - r * 0.62} L${cx} ${cy - r * 0.38} L${cx + r * 0.3} ${cy - r * 0.62} M${cx - r * 0.3} ${cy + r * 0.62} L${cx} ${cy + r * 0.38} L${cx + r * 0.3} ${cy + r * 0.62}"/></g>`)
      .join("");
    return arms;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><g fill="none" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${flake(60, 60, 26)}${flake(210, 130, 18)}${flake(110, 230, 22)}${flake(268, 262, 12)}${flake(250, 30, 10)}</g><g fill="#ffffff" fill-opacity="0.25"><circle cx="150" cy="40" r="3.5"/><circle cx="20" cy="160" r="3"/><circle cx="180" cy="270" r="3.5"/><circle cx="285" cy="190" r="2.5"/><circle cx="130" cy="130" r="2.5"/></g></svg>`;
})();
export const CHRISTMAS_WATERMARK = toUri(SNOWFLAKE_SVG_TILE);

/** 「Christmas」テーマの背景イラスト一式(基準幅のときのpx)。 */
export const CHRISTMAS_ARTWORK: ArtworkLayer[] = [
  // 上: ライトとヒイラギ付きのガーランド
  { uri: toUri(GARLAND_TILE_SVG), top: 0, left: 0, right: 0, height: 120, repeatX: true },
  // 下: 奥の雪の丘 → ツリー・プレゼント → 手前の雪(幹の根元を隠す)
  { uri: toUri(SNOW_BACK_TILE_SVG), bottom: 0, left: 0, right: 0, height: 180, repeatX: true },
  { uri: toUri(treeSvg()), bottom: 34, left: 30, width: 207, height: 300 },
  { uri: toUri(treeSvg()), bottom: 34, right: 30, width: 221, height: 320 },
  { uri: toUri(giftSvg("#dc2626", "#fde047")), bottom: 40, left: 262, width: 120, height: 120 },
  { uri: toUri(giftSvg("#2563eb", "#f8fafc")), bottom: 36, left: 376, width: 86, height: 86 },
  { uri: toUri(giftSvg("#16a34a", "#dc2626")), bottom: 40, right: 285, width: 124, height: 124 },
  { uri: toUri(giftSvg("#fde047", "#dc2626")), bottom: 36, right: 402, width: 88, height: 88 },
  { uri: toUri(SNOW_FRONT_TILE_SVG), bottom: 0, left: 0, right: 0, height: 80, repeatX: true },
];
export const CHRISTMAS_BOTTOM_INSET = 300;
export const christmasTopInset = (scale: number): number => Math.max(0, 62 * scale);

/** 「Stage / Mic」テーマの背景イラスト一式。サイズ・位置はすべて基準幅(ARTWORK_BASE_WIDTH)のときのpx。
 * 絵は端で切れないようすべてキャンバスの内側に収め、不透明で描いて全体がはっきり見えるようにする。 */
const MIC_H = 400;
export const STAGE_ARTWORK: ArtworkLayer[] = [
  // 上: タイトルの右脇に、マイクを欠けずに大きく。
  { uri: toUri(MIC_SVG), top: 6, right: 80, width: Math.round(MIC_H * MIC_ASPECT), height: MIC_H, rotate: 14 },
  // 下の波打つ五線譜の帯(左右いっぱいに繰り返す)。下の余白(artworkBottomInset)の中に収める。
  { uri: toUri(WAVE_TILE_SVG), bottom: 0, left: 0, right: 0, height: 250, repeatX: true },
  // 帯の上に載る銀杏の葉(欠けないよう左右の端から離す)
  { uri: toUri(ginkgoSvg("#b9cc3c", "#7f9420")), bottom: 150, left: 40, ...leaf(150), rotate: 14 },
  { uri: toUri(ginkgoSvg("#a9c02f", "#6e8219")), bottom: 146, right: 40, ...leaf(160), rotate: -16 },
];
/** 下の帯の分として、キャンバスの下に確保する余白(px・基準幅のとき)。文字・カードが帯に重ならないように。 */
export const STAGE_BOTTOM_INSET = 230;
/** 上のマイクの分として、キャンバスの上に足す余白(px)。絵の下端(傾きの分を含む)が
 * 最初のカードの行に隠れないよう、絵の拡大率 `scale` に合わせて決める。ヘッダー(タイトル等)の
 * 高さは拡大しないので、絵が大きいほど余白を多く取る。 */
export const stageTopInset = (scale: number): number => Math.max(0, 470 * scale - 350);

/** 上の寸法を決めた基準の幅(px)。実際のキャンバスがこれより広いとき(全日程まとめなど)は、
 * イラストも同じ割合で大きくして、絵がキャンバスに対して小さく見えないようにする。 */
export const ARTWORK_BASE_WIDTH = 1500;
export function artworkScale(canvasWidth: number): number {
  return Math.max(1, Math.pow(canvasWidth / ARTWORK_BASE_WIDTH, 0.65));
}
