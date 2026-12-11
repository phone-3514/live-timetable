// 背景イラストの、下の帯の上に置く単品のモチーフ(楽器・お祝い・カフェなど)。
import type { Motif } from "./itemsNature";

const m = (w: number, h: number, body: string): Motif => ({
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`,
  aspect: w / h,
});
const OUT = 'stroke="#00000055" stroke-width="3" stroke-linejoin="round"';

export function balloons(colors: string[]): Motif {
  const b = (x: number, y: number, c: string) =>
    `<path d="M${x} ${y + 52} C${x - 10} ${y + 120} ${x + 20} ${y + 150} 110 300" fill="none" stroke="#64748b" stroke-width="2"/>
<ellipse cx="${x}" cy="${y}" rx="38" ry="46" fill="${c}" ${OUT}/><polygon points="${x - 7},${y + 52} ${x + 7},${y + 52} ${x},${y + 44}" fill="${c}"/>
<ellipse cx="${x - 13}" cy="${y - 16}" rx="7" ry="12" fill="#ffffff" fill-opacity="0.6" transform="rotate(-20 ${x - 13} ${y - 16})"/>`;
  return m(220, 300, b(60, 110, colors[1]) + b(160, 100, colors[2]) + b(110, 54, colors[0]));
}

export function star(fill: string, stroke: string): Motif {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? 90 : 38;
    return `${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return m(200, 200, `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="6" stroke-linejoin="round"/>`);
}

export function mortarboard(): Motif {
  return m(
    240,
    170,
    `<path d="M60 70 V120 C60 150 180 150 180 120 V70 Z" fill="#111827" stroke="#374151" stroke-width="3"/>
<polygon points="120,10 236,56 120,102 4,56" fill="#1f2937" stroke="#4b5563" stroke-width="3" stroke-linejoin="round"/>
<circle cx="120" cy="56" r="6" fill="#facc15"/><path d="M120 56 L200 80 V130" stroke="#facc15" stroke-width="5" fill="none"/>
<path d="M192 128 H208 L212 164 H188 Z" fill="#facc15"/>`,
  );
}

export function diploma(): Motif {
  return m(
    260,
    110,
    `<rect x="20" y="26" width="220" height="58" rx="29" fill="#fef3c7" stroke="#b45309" stroke-width="4"/>
<ellipse cx="226" cy="55" rx="14" ry="29" fill="#fde68a" stroke="#b45309" stroke-width="4"/>
<rect x="112" y="22" width="26" height="66" fill="#dc2626"/>
<path d="M125 88 L110 108 M125 88 L142 108" stroke="#dc2626" stroke-width="8" stroke-linecap="round"/>`,
  );
}

export function bouquet(): Motif {
  const f = (x: number, y: number, c: string) =>
    `<g transform="translate(${x} ${y})">${[0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="0" cy="-14" rx="10" ry="15" fill="${c}" transform="rotate(${a})"/>`).join("")}<circle r="8" fill="#fde047"/></g>`;
  return m(
    200,
    280,
    `<path d="M70 70 L100 180 L130 70" stroke="#15803d" stroke-width="6" fill="none"/>
${f(60, 70, "#f472b6")}${f(140, 70, "#fb7185")}${f(100, 40, "#fbbf24")}${f(100, 100, "#f9a8d4")}${f(40, 120, "#c084fc")}${f(160, 120, "#60a5fa")}
<polygon points="40,140 160,140 112,270 88,270" fill="#fef3c7" stroke="#b45309" stroke-width="3" stroke-linejoin="round"/>
<path d="M84 190 L116 190 M80 190 C60 210 70 226 90 200 M120 190 C140 210 130 226 110 200" stroke="#dc2626" stroke-width="7" fill="none" stroke-linecap="round"/>`,
  );
}

/** エレキギター(縦向き)。 */
export function guitar(body: string, pick: string): Motif {
  return m(
    150,
    360,
    `<rect x="66" y="20" width="18" height="190" fill="#78350f"/>
<path d="M62 2 H90 L94 34 H58 Z" fill="#1f2937"/>
${[44, 70, 96, 122, 148, 174].map((y) => `<line x1="66" y1="${y}" x2="84" y2="${y}" stroke="#d4d4d8" stroke-width="2"/>`).join("")}
<path d="M75 200 C40 190 18 214 26 246 C32 268 16 284 22 310 C30 350 120 350 128 310 C134 284 118 268 124 246 C132 214 110 190 75 200 Z" fill="${body}" ${OUT}/>
<path d="M60 240 C50 260 54 300 76 312 C100 300 104 262 92 240 Z" fill="${pick}" fill-opacity="0.9"/>
<rect x="56" y="250" width="38" height="9" rx="2" fill="#18181b"/><rect x="56" y="276" width="38" height="9" rx="2" fill="#18181b"/>
<rect x="60" y="304" width="30" height="6" fill="#a1a1aa"/>
<g stroke="#e4e4e7" stroke-width="1">${[69, 72, 75, 78, 81].map((x) => `<line x1="${x}" y1="20" x2="${x}" y2="306"/>`).join("")}</g>`,
  );
}

/** 変形ギター(V字)。 */
export function flyingV(body: string): Motif {
  return m(
    200,
    360,
    `<rect x="91" y="20" width="18" height="200" fill="#3f3f46"/><path d="M84 0 H116 L120 30 H80 Z" fill="#18181b"/>
<polygon points="100,190 190,350 150,352 100,262 50,352 10,350" fill="${body}" ${OUT}/>
<rect x="82" y="236" width="36" height="9" rx="2" fill="#18181b"/><rect x="82" y="262" width="36" height="9" rx="2" fill="#18181b"/>
<g stroke="#e4e4e7" stroke-width="1">${[94, 97, 100, 103, 106].map((x) => `<line x1="${x}" y1="20" x2="${x}" y2="290"/>`).join("")}</g>`,
  );
}

/** アンプ(スピーカー2発)。 */
export function amp(face: string, grill: string, accent: string): Motif {
  return m(
    220,
    240,
    `<rect x="6" y="6" width="208" height="228" rx="10" fill="${face}" ${OUT}/>
<rect x="18" y="18" width="184" height="30" rx="4" fill="#27272a"/>
${[40, 70, 100, 130, 160].map((x) => `<circle cx="${x}" cy="33" r="7" fill="${accent}"/>`).join("")}
<rect x="18" y="58" width="184" height="164" rx="6" fill="${grill}"/>
<circle cx="110" cy="100" r="34" fill="#18181b" stroke="${accent}" stroke-width="3"/><circle cx="110" cy="100" r="12" fill="#3f3f46"/>
<circle cx="110" cy="178" r="34" fill="#18181b" stroke="${accent}" stroke-width="3"/><circle cx="110" cy="178" r="12" fill="#3f3f46"/>`,
  );
}

/** サックス。 */
export function saxophone(brass: string, dark: string): Motif {
  const keys = [[86, 70], [88, 100], [90, 130], [94, 160], [100, 190]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${dark}" stroke="${brass}" stroke-width="3"/>`)
    .join("");
  return m(
    200,
    330,
    `<path d="M66 6 L82 30" stroke="${dark}" stroke-width="10" stroke-linecap="round"/>
<path d="M82 30 C86 100 86 180 100 236 C112 282 170 290 172 236 L168 206" fill="none" stroke="${dark}" stroke-width="38" stroke-linecap="round"/>
<path d="M82 30 C86 100 86 180 100 236 C112 282 170 290 172 236 L168 206" fill="none" stroke="${brass}" stroke-width="32" stroke-linecap="round"/>
<path d="M150 214 L148 160 C148 140 196 140 196 160 L190 214 Z" fill="${brass}" stroke="${dark}" stroke-width="4"/>
<ellipse cx="172" cy="158" rx="24" ry="9" fill="${dark}"/>${keys}`,
  );
}

/** 昔風のマイクとスタンド。 */
export function vintageMic(metal: string, dark: string): Motif {
  return m(
    140,
    360,
    `<rect x="40" y="10" width="60" height="96" rx="28" fill="${metal}" stroke="${dark}" stroke-width="4"/>
${[30, 46, 62, 78].map((y) => `<line x1="46" y1="${y}" x2="94" y2="${y}" stroke="${dark}" stroke-width="3"/>`).join("")}
<rect x="50" y="104" width="40" height="16" rx="4" fill="${dark}"/>
<rect x="64" y="120" width="12" height="210" fill="${metal}" stroke="${dark}" stroke-width="2"/>
<ellipse cx="70" cy="338" rx="56" ry="14" fill="${dark}"/>`,
  );
}

/** ドラムセット(バスドラ・スネア・シンバル)。 */
export function drumKit(shell: string, head: string, metal: string): Motif {
  return m(
    300,
    240,
    `<path d="M240 40 V230 M60 70 V230" stroke="#71717a" stroke-width="5"/>
<ellipse cx="240" cy="40" rx="56" ry="10" fill="${metal}" stroke="#a16207" stroke-width="3"/>
<ellipse cx="60" cy="70" rx="46" ry="9" fill="${metal}" stroke="#a16207" stroke-width="3"/>
<rect x="36" y="140" width="64" height="44" fill="${shell}" ${OUT}/><ellipse cx="68" cy="140" rx="32" ry="9" fill="${head}" ${OUT}/>
<circle cx="170" cy="160" r="72" fill="${shell}" ${OUT}/><circle cx="170" cy="160" r="56" fill="${head}"/>
<circle cx="170" cy="160" r="22" fill="${shell}" fill-opacity="0.35"/>
<rect x="200" y="96" width="70" height="40" fill="${shell}" ${OUT}/><ellipse cx="235" cy="96" rx="35" ry="9" fill="${head}" ${OUT}/>`,
  );
}

export function notes(color: string): Motif {
  return m(
    200,
    200,
    `<g fill="${color}"><ellipse cx="44" cy="160" rx="20" ry="14" transform="rotate(-22 44 160)"/><rect x="58" y="60" width="7" height="100"/>
<ellipse cx="140" cy="140" rx="20" ry="14" transform="rotate(-22 140 140)"/><rect x="154" y="40" width="7" height="100"/>
<path d="M58 60 L161 40 L161 64 L58 84 Z"/></g>`,
  );
}

export function coffeeCup(): Motif {
  return m(
    200,
    220,
    `<path d="M80 20 C64 40 96 50 80 70 M110 10 C94 34 126 44 110 66 M140 20 C124 40 156 50 140 70" fill="none" stroke="#a8a29e" stroke-width="5" stroke-linecap="round"/>
<ellipse cx="110" cy="200" rx="90" ry="16" fill="#e7e5e4" stroke="#a8a29e" stroke-width="3"/>
<path d="M150 120 C192 120 192 176 146 172" fill="none" stroke="#f5f5f4" stroke-width="14"/>
<path d="M40 90 H160 L148 184 C146 196 54 196 52 184 Z" fill="#fafaf9" stroke="#a8a29e" stroke-width="3"/>
<ellipse cx="100" cy="90" rx="60" ry="11" fill="#78350f"/><path d="M80 90 C90 82 110 82 120 90" stroke="#d6a77a" stroke-width="3" fill="none"/>
<rect x="52" y="130" width="96" height="10" fill="#a47148" fill-opacity="0.5"/>`,
  );
}

export function pottedPlant(): Motif {
  const leaf = (rot: number, len: number, c: string) =>
    `<path d="M0 0 C${len * 0.3} -${len * 0.25} ${len * 0.8} -${len * 0.2} ${len} 0 C${len * 0.7} ${len * 0.2} ${len * 0.3} ${len * 0.2} 0 0 Z" fill="${c}" stroke="#14532d" stroke-width="2" transform="rotate(${rot})"/>`;
  return m(
    200,
    280,
    `<g transform="translate(100 150)">${leaf(-160, 90, "#4d7c0f")}${leaf(-130, 110, "#65a30d")}${leaf(-100, 120, "#4d7c0f")}${leaf(-75, 116, "#65a30d")}${leaf(-45, 104, "#4d7c0f")}${leaf(-15, 86, "#65a30d")}</g>
<path d="M44 160 H156 L142 270 H58 Z" fill="#c2794d" stroke="#7c3f1d" stroke-width="3" stroke-linejoin="round"/>
<rect x="38" y="152" width="124" height="22" rx="4" fill="#d38b5d" stroke="#7c3f1d" stroke-width="3"/>`,
  );
}

/** 稲妻。 */
export function bolt(fill: string, stroke: string): Motif {
  return m(120, 200, `<polygon points="70,4 14,112 56,112 40,196 108,78 66,78 90,4" fill="${fill}" stroke="${stroke}" stroke-width="5" stroke-linejoin="round"/>`);
}

export function gift(box: string, ribbon: string): Motif {
  return m(
    100,
    100,
    `<rect x="10" y="42" width="80" height="54" rx="4" fill="${box}" stroke="#00000044" stroke-width="3"/>
<rect x="9" y="34" width="82" height="16" rx="3" fill="${box}" stroke="#00000044" stroke-width="3"/>
<rect x="44" y="34" width="12" height="62" fill="${ribbon}"/>
<path d="M50 34 C28 6 8 20 30 34 Z M50 34 C72 6 92 20 70 34 Z" fill="${ribbon}" stroke="#00000044" stroke-width="2.5" stroke-linejoin="round"/>`,
  );
}
