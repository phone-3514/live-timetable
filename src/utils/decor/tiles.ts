// 共有画像の背景イラストのうち、左右いっぱいに横へ繰り返して敷く「帯」(上の飾り・下の地面)。
// どれも左端と右端の高さをそろえてあり、繰り返しても継ぎ目が出ない。

const svg = (vb: string, body: string, extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${extra}>${body}</svg>`;

/** 上の帯の、たるんだロープ(2次ベジェ)上の点。 */
function swag(sag: number, y0 = 10, w = 400) {
  const P1y = y0 + sag * 2;
  return (t: number): [number, number] => [w * t, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * P1y + t * t * y0];
}
const rope = (sag: number, color: string, width: number, y0 = 10) =>
  `<path d="M0 ${y0} Q200 ${y0 + sag * 2} 400 ${y0}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const TS = [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92];

/** 三角の旗を吊るしたガーランド。 */
export function buntingTile(colors: string[], ropeColor: string): string {
  const at = swag(30);
  const flags = TS.map((t, i) => {
    const [x, y] = at(t);
    const c = colors[i % colors.length];
    return `<polygon points="${(x - 20).toFixed(1)},${y.toFixed(1)} ${(x + 20).toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y + 50).toFixed(1)}" fill="${c}" stroke="#00000033" stroke-width="2" stroke-linejoin="round"/>`;
  }).join("");
  return svg("0 0 400 130", rope(30, ropeColor, 4) + flags);
}

/** 電球を吊るしたライトの列。 */
export function lightsTile(colors: string[], wire: string, glow = 0.3): string {
  const at = swag(36);
  const bulbs = TS.map((t, i) => {
    const [x, y] = at(t);
    const c = colors[i % colors.length];
    return `<circle cx="${x.toFixed(1)}" cy="${(y + 16).toFixed(1)}" r="20" fill="${c}" fill-opacity="${glow}"/><rect x="${(x - 4).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="8" height="8" rx="1" fill="${wire}"/><ellipse cx="${x.toFixed(1)}" cy="${(y + 18).toFixed(1)}" rx="8" ry="10" fill="${c}"/><ellipse cx="${(x - 2.5).toFixed(1)}" cy="${(y + 14).toFixed(1)}" rx="2.2" ry="3.4" fill="#ffffff" fill-opacity="0.75"/>`;
  }).join("");
  return svg("0 0 400 130", rope(36, wire, 3) + bulbs);
}

/** ロープから糸で吊るした飾り(星・葉など)。item(x, y) はその位置に描くSVG片。 */
export function hangingTile(item: (x: number, y: number, i: number) => string, ropeColor: string): string {
  const at = swag(22);
  const parts = TS.map((t, i) => {
    const [x, y] = at(t);
    const len = 18 + (i % 3) * 14;
    return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + len).toFixed(1)}" stroke="${ropeColor}" stroke-width="2"/>${item(x, y + len, i)}`;
  }).join("");
  return svg("0 0 400 140", rope(22, ropeColor, 4) + parts);
}

/** 上の端に積もった雪とつらら。 */
export function iciclesTile(): string {
  const ice = [20, 58, 92, 130, 170, 205, 246, 282, 318, 360]
    .map((x, i) => {
      const h = 34 + ((i * 37) % 5) * 12;
      return `<path d="M${x - 9} 34 L${x + 9} 34 L${x} ${34 + h} Z" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="2" stroke-linejoin="round"/>`;
    })
    .join("");
  return svg(
    "0 0 400 120",
    `${ice}<path d="M0 0 H400 V30 C360 46 330 24 290 38 S220 26 180 40 S100 26 60 40 S20 30 0 30 Z" fill="#ffffff"/><path d="M400 30 C360 46 330 24 290 38 S220 26 180 40 S100 26 60 40 S20 30 0 30" fill="none" stroke="#bae6fd" stroke-width="3"/>`,
  );
}

/** 桜の枝と花。 */
export function blossomBranchTile(): string {
  const flower = (x: number, y: number, r: number, c: string) =>
    `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288]
      .map((a) => `<ellipse cx="0" cy="${-r * 0.55}" rx="${r * 0.42}" ry="${r * 0.6}" fill="${c}" transform="rotate(${a})"/>`)
      .join("")}<circle r="${r * 0.22}" fill="#fde047"/></g>`;
  const pts: [number, number, number, string][] = [
    [30, 30, 17, "#f9a8d4"], [80, 44, 13, "#fbcfe8"], [128, 50, 19, "#f472b6"], [176, 44, 14, "#fbcfe8"],
    [222, 36, 18, "#f9a8d4"], [268, 52, 13, "#f472b6"], [312, 60, 18, "#fbcfe8"], [360, 48, 15, "#f9a8d4"],
  ];
  return svg(
    "0 0 400 110",
    `<path d="M0 20 C80 40 120 60 200 34 S330 70 400 20" fill="none" stroke="#7c4a2d" stroke-width="8" stroke-linecap="round"/>
<path d="M110 52 L132 82 M250 44 L262 76 M330 56 L352 84" stroke="#7c4a2d" stroke-width="4" stroke-linecap="round"/>
${pts.map(([x, y, r, c]) => flower(x, y, r, c)).join("")}
${flower(134, 86, 11, "#fbcfe8")}${flower(264, 80, 10, "#f9a8d4")}${flower(354, 88, 11, "#f472b6")}`,
  );
}

/** 雨雲。 */
export function cloudsTile(fill: string, shade: string): string {
  return svg(
    "0 0 400 110",
    `<path d="M0 0 H400 V40 C390 70 350 72 336 56 C324 84 276 86 262 60 C246 82 206 80 198 56 C180 86 130 84 124 58 C108 80 66 80 58 56 C40 78 6 70 0 40 Z" fill="${shade}"/>
<path d="M0 0 H400 V30 C388 56 352 58 340 44 C326 68 282 70 268 48 C252 68 210 66 202 44 C186 70 136 70 128 46 C112 66 72 66 62 44 C44 64 8 58 0 30 Z" fill="${fill}"/>`,
  );
}

/** 鎖(輪をつないだ帯)。 */
export function chainTile(metal: string, edge: string): string {
  const links = Array.from({ length: 10 }, (_, i) => {
    const x = 20 + i * 40;
    return i % 2 === 0
      ? `<ellipse cx="${x}" cy="30" rx="26" ry="13" fill="none" stroke="${edge}" stroke-width="11"/><ellipse cx="${x}" cy="30" rx="26" ry="13" fill="none" stroke="${metal}" stroke-width="7"/>`
      : `<ellipse cx="${x}" cy="30" rx="24" ry="5" fill="none" stroke="${edge}" stroke-width="11"/><ellipse cx="${x}" cy="30" rx="24" ry="5" fill="none" stroke="${metal}" stroke-width="7"/>`;
  }).join("");
  const spikes = Array.from({ length: 10 }, (_, i) => `<polygon points="${i * 40 + 12},44 ${i * 40 + 28},44 ${i * 40 + 20},74" fill="${metal}" stroke="${edge}" stroke-width="2"/>`).join("");
  return svg("0 0 400 80", spikes + links);
}

/** 五線譜と音符の帯(上用)。 */
export function staffTile(line: string, note: string): string {
  const ys = [16, 28, 40, 52, 64];
  const n = (x: number, y: number) =>
    `<ellipse cx="${x}" cy="${y}" rx="9" ry="6.5" transform="rotate(-22 ${x} ${y})" fill="${note}"/><rect x="${x + 6.5}" y="${y - 40}" width="3" height="40" fill="${note}"/>`;
  return svg(
    "0 -24 400 100",
    `<g stroke="${line}" stroke-width="2">${ys.map((y) => `<line x1="0" y1="${y}" x2="400" y2="${y}"/>`).join("")}</g>
${n(40, 58)}${n(96, 46)}${n(150, 34)}<path d="M156.5 -6 L216.5 -12 L216.5 -2 L156.5 4 Z" fill="${note}"/>${n(210, 28)}${n(270, 52)}${n(326, 40)}${n(376, 22)}`,
  );
}

// ===== 下の帯 =====

/** 奥と手前の2段の丘。 */
export function hillsTile(back: string, front: string, dots?: string): string {
  return svg(
    "0 0 600 200",
    `<path d="M0 60 C100 28 200 28 300 60 S500 92 600 60 V200 H0 Z" fill="${back}"/>
<path d="M0 86 C120 56 180 56 300 86 S480 116 600 86 V200 H0 Z" fill="${front}"/>
${dots ? `<g fill="${dots}"><circle cx="90" cy="130" r="4"/><circle cx="240" cy="150" r="3"/><circle cx="420" cy="138" r="4"/><circle cx="530" cy="160" r="3"/><circle cx="330" cy="176" r="3.5"/></g>` : ""}`,
    ' preserveAspectRatio="none"',
  );
}

/** 手前の低い地面(飾りの根元を隠す)。 */
export function groundTile(fill: string, edge: string): string {
  return svg(
    "0 0 600 100",
    `<path d="M0 44 C100 18 200 18 300 44 S500 70 600 44 V100 H0 Z" fill="${fill}"/>
<path d="M0 44 C100 18 200 18 300 44 S500 70 600 44" fill="none" stroke="${edge}" stroke-width="3"/>`,
    ' preserveAspectRatio="none"',
  );
}

/** 草むら(手前)。 */
export function grassTile(fill: string, tip: string): string {
  const blades = Array.from({ length: 30 }, (_, i) => {
    const x = i * 20 + 4;
    const h = 30 + ((i * 7) % 5) * 7;
    return `<path d="M${x} 100 Q${x + 4} ${70 - h + 30} ${x + 10} ${60 - h + 30} Q${x + 8} ${80 - h / 2} ${x + 16} 100 Z" fill="${i % 3 === 0 ? tip : fill}"/>`;
  }).join("");
  return svg("0 0 600 100", `<rect x="0" y="70" width="600" height="30" fill="${fill}"/>${blades}`);
}

/** 波と砂浜。 */
export function wavesTile(): string {
  return svg(
    "0 0 600 200",
    `<path d="M0 50 C75 20 150 20 225 50 S375 80 450 50 S560 26 600 50 V200 H0 Z" fill="#38bdf8"/>
<path d="M0 50 C75 20 150 20 225 50 S375 80 450 50 S560 26 600 50" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
<path d="M0 92 C100 70 200 70 300 92 S500 114 600 92 V200 H0 Z" fill="#0ea5e9"/>
<path d="M0 92 C100 70 200 70 300 92 S500 114 600 92" fill="none" stroke="#e0f2fe" stroke-width="5"/>
<path d="M0 140 C150 120 300 124 450 140 S560 152 600 140 V200 H0 Z" fill="#fde68a"/>
<g fill="#f59e0b" fill-opacity="0.5"><circle cx="80" cy="170" r="3"/><circle cx="260" cy="180" r="2.5"/><circle cx="420" cy="166" r="3"/><circle cx="540" cy="184" r="2.5"/></g>`,
    ' preserveAspectRatio="none"',
  );
}

/** 炎。 */
export function flamesTile(): string {
  const tongue = (x: number, h: number, c: string) =>
    `<path d="M${x - 34} 200 C${x - 40} ${200 - h * 0.5} ${x - 6} ${200 - h * 0.6} ${x} ${200 - h} C${x + 8} ${200 - h * 0.6} ${x + 40} ${200 - h * 0.5} ${x + 34} 200 Z" fill="${c}"/>`;
  const xs = [30, 90, 150, 210, 270, 330, 390, 450, 510, 570];
  return svg(
    "0 0 600 200",
    xs.map((x, i) => tongue(x, 120 + ((i * 53) % 4) * 22, "#b91c1c")).join("") +
      xs.map((x, i) => tongue(x + 8, 80 + ((i * 31) % 4) * 16, "#f97316")).join("") +
      xs.map((x, i) => tongue(x + 4, 44 + ((i * 17) % 3) * 12, "#fde047")).join("")
  );
}

/** ピアノの鍵盤(1オクターブで継ぎ目なし)。 */
export function pianoTile(white: string, black: string, edge: string): string {
  const whites = Array.from({ length: 7 }, (_, i) => `<rect x="${i * 40}" y="0" width="40" height="120" fill="${white}" stroke="${edge}" stroke-width="2"/>`).join("");
  const blacks = [1, 2, 4, 5, 6].map((k) => `<rect x="${k * 40 - 12}" y="0" width="24" height="74" rx="2" fill="${black}"/>`).join("");
  return svg("0 0 280 120", whites + blacks);
}

/** 手を上げた観客のシルエット。 */
export function crowdTile(fill: string, rim: string): string {
  const people = [40, 110, 180, 250, 320, 390, 460, 530]
    .map((x, i) => {
      const y = 70 + (i % 3) * 10;
      const up = i % 2 === 0;
      return `<circle cx="${x}" cy="${y}" r="22" fill="${fill}" stroke="${rim}" stroke-width="2"/>${
        up ? `<path d="M${x - 14} ${y + 20} L${x - 34} ${y - 50}" stroke="${fill}" stroke-width="12" stroke-linecap="round"/><path d="M${x + 16} ${y + 20} L${x + 30} ${y - 40}" stroke="${fill}" stroke-width="12" stroke-linecap="round"/>` : ""
      }<path d="M${x - 40} 200 C${x - 40} ${y + 26} ${x + 40} ${y + 26} ${x + 40} 200 Z" fill="${fill}" stroke="${rim}" stroke-width="2"/>`;
    })
    .join("");
  return svg("0 0 600 200", people);
}

/** ふわふわの雲(下用)。 */
export function puffyCloudsTile(fill: string, shade: string): string {
  return svg(
    "0 0 600 160",
    `<path d="M0 70 C30 30 90 30 110 60 C130 20 200 20 220 62 C250 30 310 36 320 70 C350 34 420 34 440 66 C470 30 540 30 560 64 C580 50 600 60 600 70 V160 H0 Z" fill="${shade}"/>
<path d="M0 100 C40 70 90 72 120 96 C150 64 220 66 240 98 C270 70 330 72 350 100 C380 70 450 72 470 98 C500 72 570 72 600 100 V160 H0 Z" fill="${fill}"/>`,
    ' preserveAspectRatio="none"',
  );
}
