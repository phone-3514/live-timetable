// 背景イラストの、下の帯の上に置く単品のモチーフ(季節・自然もの)。
// どれも SVG 文字列と縦横比を返す。

export type Motif = { svg: string; aspect: number };
const m = (w: number, h: number, body: string): Motif => ({
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`,
  aspect: w / h,
});
const OUT = 'stroke="#00000040" stroke-width="2.5" stroke-linejoin="round"';

export function sakuraTree(): Motif {
  const blobs: [number, number, number, string][] = [
    [110, 90, 62, "#f9a8d4"], [60, 110, 46, "#fbcfe8"], [160, 112, 48, "#f472b6"],
    [86, 56, 44, "#fbcfe8"], [140, 52, 42, "#f9a8d4"], [112, 132, 44, "#fbcfe8"],
  ];
  const dots = [[70, 80], [100, 60], [150, 86], [130, 130], [80, 130], [170, 120], [118, 100], [56, 106]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#ffffff" fill-opacity="0.85"/>`)
    .join("");
  return m(
    220,
    290,
    `<path d="M100 290 L104 170 Q80 140 66 120 M106 176 Q130 150 150 128 M104 200 L104 150" stroke="#7c4a2d" stroke-width="16" fill="none" stroke-linecap="round"/>
${blobs.map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join("")}${dots}`,
  );
}

export function tulip(color: string): Motif {
  return m(
    70,
    160,
    `<path d="M35 160 V64" stroke="#16a34a" stroke-width="6"/>
<path d="M35 140 C10 120 6 96 12 84 C26 96 34 116 35 136 Z M35 130 C58 112 64 92 58 80 C44 92 36 108 35 126 Z" fill="#22c55e"/>
<path d="M12 30 L22 44 L35 26 L48 44 L58 30 C62 60 52 76 35 76 C18 76 8 60 12 30 Z" fill="${color}" ${OUT}/>`,
  );
}

export function umbrella(a: string, b: string): Motif {
  return m(
    220,
    240,
    `<path d="M110 110 V210 Q110 232 92 232 Q76 232 76 216" fill="none" stroke="#475569" stroke-width="8" stroke-linecap="round"/>
<path d="M10 110 Q110 -20 210 110 Q185 92 160 110 Q135 92 110 110 Q85 92 60 110 Q35 92 10 110 Z" fill="${a}" ${OUT}/>
<path d="M60 110 Q70 30 110 10 Q85 50 85 101 Q72 96 60 110 Z M160 110 Q150 30 110 10 Q135 50 135 101 Q148 96 160 110 Z" fill="${b}"/>
<circle cx="110" cy="8" r="6" fill="#475569"/>`,
  );
}

export function hydrangea(colors: string[]): Motif {
  const florets: string[] = [];
  let k = 0;
  for (let y = 40; y <= 140; y += 24) {
    for (let x = 30; x <= 170; x += 26) {
      const dx = x - 100;
      const dy = y - 90;
      if (dx * dx + dy * dy > 74 * 74) continue;
      const c = colors[k++ % colors.length];
      const ox = (y / 24) % 2 ? 12 : 0;
      florets.push(
        `<g transform="translate(${x + ox} ${y})">${[0, 90, 180, 270].map((a) => `<ellipse cx="0" cy="-8" rx="7" ry="9" fill="${c}" transform="rotate(${a + 45})"/>`).join("")}<circle r="3" fill="#fef9c3"/></g>`,
      );
    }
  }
  return m(
    200,
    210,
    `<path d="M100 210 V150" stroke="#15803d" stroke-width="8"/>
<path d="M98 180 C60 180 30 160 24 140 C60 136 86 150 98 176 Z M102 184 C140 184 172 166 178 146 C140 140 114 156 102 180 Z" fill="#16a34a" ${OUT}/>
<circle cx="100" cy="90" r="80" fill="${colors[0]}" fill-opacity="0.35"/>${florets.join("")}`,
  );
}

export function palmTree(): Motif {
  const frond = (rot: number) =>
    `<path d="M0 0 C40 -30 90 -20 120 20 C90 0 50 -4 0 8 Z" fill="#16a34a" stroke="#14532d" stroke-width="3" transform="rotate(${rot})"/>`;
  return m(
    260,
    320,
    `<path d="M120 320 C126 240 132 170 150 100" stroke="#a16207" stroke-width="22" fill="none" stroke-linecap="round"/>
<g stroke="#713f12" stroke-width="3">${[300, 270, 240, 210, 180, 150, 125].map((y, i) => `<line x1="${112 + i * 4}" y1="${y}" x2="${136 + i * 4}" y2="${y - 6}"/>`).join("")}</g>
<g transform="translate(150 100)">${[-170, -130, -95, -60, -20, 20].map(frond).join("")}</g>
<circle cx="140" cy="112" r="11" fill="#78350f"/><circle cx="160" cy="114" r="11" fill="#92400e"/><circle cx="150" cy="124" r="11" fill="#78350f"/>`,
  );
}

export function sunflower(): Motif {
  const petals = Array.from({ length: 16 }, (_, i) => `<ellipse cx="0" cy="-40" rx="11" ry="24" fill="#facc15" stroke="#ca8a04" stroke-width="2" transform="rotate(${i * 22.5})"/>`).join("");
  return m(
    140,
    300,
    `<path d="M70 300 V110" stroke="#15803d" stroke-width="10"/>
<path d="M70 220 C30 220 10 196 8 176 C40 176 62 192 70 214 Z M70 180 C110 180 132 158 134 140 C100 140 78 156 70 176 Z" fill="#22c55e" ${OUT}/>
<g transform="translate(70 70)">${petals}<circle r="28" fill="#78350f"/><circle r="20" fill="#92400e" stroke="#451a03" stroke-width="2" stroke-dasharray="3 4"/></g>`,
  );
}

/** もみじの葉。 */
export function mapleLeaf(fill: string, vein: string): Motif {
  const lobes = [0, 52, 104, 256, 308];
  const pts: string[] = [];
  for (let a = -150; a <= 150; a += 5) {
    let r = 36;
    for (const l of lobes.map((x) => (x > 180 ? x - 360 : x))) {
      const d = Math.abs(a - l);
      if (d < 22) r = Math.max(r, 96 - d * 2.6 - (Math.abs(l) > 90 ? 22 : 0));
    }
    if (Math.round(a / 5) % 2) r -= 5;
    const t = (a * Math.PI) / 180;
    pts.push(`${(100 + r * Math.sin(t)).toFixed(1)},${(110 - r * Math.cos(t)).toFixed(1)}`);
  }
  return m(
    200,
    200,
    `<path d="M100 110 L100 192" stroke="${vein}" stroke-width="6" stroke-linecap="round"/>
<polygon points="${pts.join(" ")} 100,130" fill="${fill}" stroke="${vein}" stroke-width="3" stroke-linejoin="round"/>
<g stroke="${vein}" stroke-width="2.4" stroke-opacity="0.7">${[0, 52, -52, 104, -104].map((a) => `<line x1="100" y1="112" x2="${(100 + 74 * Math.sin((a * Math.PI) / 180)).toFixed(1)}" y2="${(110 - 74 * Math.cos((a * Math.PI) / 180)).toFixed(1)}"/>`).join("")}</g>`,
  );
}

export function pumpkin(lit = true): Motif {
  return m(
    220,
    190,
    `<path d="M108 40 C104 20 112 8 126 4" stroke="#15803d" stroke-width="12" fill="none" stroke-linecap="round"/>
<ellipse cx="60" cy="116" rx="52" ry="68" fill="#ea580c"/><ellipse cx="160" cy="116" rx="52" ry="68" fill="#ea580c"/>
<ellipse cx="110" cy="116" rx="58" ry="72" fill="#f97316" stroke="#9a3412" stroke-width="3"/>
<path d="M60 50 C40 90 40 140 60 182 M160 50 C180 90 180 140 160 182" stroke="#9a3412" stroke-width="3" fill="none"/>
${lit ? `<g fill="#fde047"><polygon points="70,96 96,96 83,74"/><polygon points="124,96 150,96 137,74"/><polygon points="102,112 118,112 110,124"/><path d="M58 136 L76 148 L88 136 L100 150 L112 136 L124 150 L136 136 L148 148 L162 136 C152 168 70 168 58 136 Z"/></g>` : ""}`,
  );
}

export function ghost(): Motif {
  return m(
    140,
    180,
    `<path d="M20 170 V70 C20 20 120 20 120 70 V170 L104 154 L88 170 L70 154 L52 170 L36 154 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="3" stroke-linejoin="round"/>
<ellipse cx="52" cy="76" rx="9" ry="13" fill="#1e1b4b"/><ellipse cx="88" cy="76" rx="9" ry="13" fill="#1e1b4b"/><ellipse cx="70" cy="110" rx="10" ry="13" fill="#1e1b4b"/>`,
  );
}

export function moon(color: string): Motif {
  return m(
    160,
    160,
    `<circle cx="80" cy="80" r="70" fill="${color}" fill-opacity="0.25"/><path d="M98 14 A66 66 0 1 0 146 104 A52 52 0 1 1 98 14 Z" fill="${color}"/>`,
  );
}

export function snowman(): Motif {
  return m(
    180,
    260,
    `<path d="M40 150 L4 118 M140 150 L176 116" stroke="#7c4a1e" stroke-width="6" stroke-linecap="round"/>
<circle cx="90" cy="200" r="58" fill="#ffffff" stroke="#bcd7f2" stroke-width="3"/><circle cx="90" cy="120" r="42" fill="#ffffff" stroke="#bcd7f2" stroke-width="3"/>
<circle cx="90" cy="56" r="32" fill="#ffffff" stroke="#bcd7f2" stroke-width="3"/>
<rect x="56" y="80" width="68" height="14" rx="6" fill="#dc2626"/><rect x="100" y="86" width="14" height="40" rx="5" fill="#dc2626"/>
<rect x="60" y="22" width="60" height="8" fill="#1f2937"/><rect x="70" y="-4" width="40" height="30" fill="#1f2937"/>
<circle cx="80" cy="52" r="4" fill="#1f2937"/><circle cx="100" cy="52" r="4" fill="#1f2937"/><polygon points="90,60 120,66 90,68" fill="#f97316"/>
<circle cx="90" cy="112" r="4.5" fill="#1f2937"/><circle cx="90" cy="132" r="4.5" fill="#1f2937"/>`,
  );
}

export function snowyPine(): Motif {
  const tier = (y0: number, y1: number, hw: number) =>
    `<polygon points="80,${y0} ${80 + hw},${y1} ${80 - hw},${y1}" fill="#0f766e" stroke="#134e4a" stroke-width="3" stroke-linejoin="round"/><path d="M${80 - hw * 0.8} ${y1 - 4} Q80 ${y1 - 16} ${80 + hw * 0.8} ${y1 - 4} L${80 + hw} ${y1} L${80 - hw} ${y1} Z" fill="#ffffff"/><polygon points="80,${y0} ${80 + hw * 0.35},${y0 + (y1 - y0) * 0.35} ${80 - hw * 0.35},${y0 + (y1 - y0) * 0.35}" fill="#ffffff"/>`;
  return m(160, 280, `<rect x="70" y="240" width="20" height="40" fill="#78350f"/>${tier(110, 244, 76)}${tier(56, 176, 58)}${tier(6, 110, 40)}`);
}
