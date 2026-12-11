// 背景全体に薄くまく小さな模様(タイル)。カードの上にも重なるので、どれも薄く描く。
import { toUri } from "../shareArtwork";

const SPOTS: [number, number, number, number][] = [
  [50, 50, 1, -20], [200, 40, 0.7, 30], [130, 140, 0.9, 10], [260, 170, 0.6, -40],
  [40, 220, 0.75, 50], [180, 260, 1, -10], [280, 280, 0.55, 20], [100, 290, 0.5, 70],
];

function scatter(draw: (s: number, i: number) => string, opacity: number): string {
  const body = SPOTS.map(([x, y, s, r], i) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${draw(s, i)}</g>`).join("");
  return toUri(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"><g opacity="${opacity}">${body}</g></svg>`);
}
const pick = (colors: string[], i: number) => colors[i % colors.length];

export const petalsWm = (colors: string[], o = 0.35) =>
  scatter((_, i) => `<path d="M0 -12 C10 -6 10 6 0 12 C-10 6 -10 -6 0 -12 Z M0 -12 L-3 -15 L0 -10 L3 -15 Z" fill="${pick(colors, i)}"/>`, o);
export const raindropsWm = (color: string, o = 0.28) =>
  scatter(() => `<path d="M0 -14 C6 -4 9 2 9 6 A9 9 0 0 1 -9 6 C-9 2 -6 -4 0 -14 Z" fill="${color}"/>`, o);
export const bubblesWm = (color: string, o = 0.3) =>
  scatter(() => `<circle r="10" fill="none" stroke="${color}" stroke-width="2.5"/><circle cx="-3" cy="-3" r="2.5" fill="${color}"/>`, o);
export const leavesWm = (colors: string[], o = 0.3) =>
  scatter((_, i) => `<path d="M0 -14 C12 -8 12 8 0 14 C-12 8 -12 -8 0 -14 Z" fill="${pick(colors, i)}"/><line x1="0" y1="-12" x2="0" y2="18" stroke="${pick(colors, i)}" stroke-width="2"/>`, o);
export const batsWm = (color: string, o = 0.3) =>
  scatter(() => `<path d="M0 -4 C4 -10 8 -10 10 -6 C14 -12 22 -10 26 -4 C20 -4 18 0 16 4 C12 0 6 2 0 8 C-6 2 -12 0 -16 4 C-18 0 -20 -4 -26 -4 C-22 -10 -14 -12 -10 -6 C-8 -10 -4 -10 0 -4 Z" fill="${color}"/>`, o);
export const confettiWm = (colors: string[], o = 0.45) =>
  scatter((_, i) => (i % 2 ? `<rect x="-8" y="-3" width="16" height="6" rx="1" fill="${pick(colors, i)}"/>` : `<circle r="5" fill="${pick(colors, i + 1)}"/>`), o);
export const snowflakesWm = (color: string, o = 0.3) =>
  scatter(
    () =>
      `<g stroke="${color}" stroke-width="2.4" stroke-linecap="round">${[0, 60, 120].map((a) => `<g transform="rotate(${a})"><line y1="-16" y2="16"/><path d="M-5 -11 L0 -7 L5 -11 M-5 11 L0 7 L5 11" fill="none"/></g>`).join("")}</g>`,
    o,
  );
export const starsWm = (color: string, o = 0.35) =>
  scatter(() => `<polygon points="0,-12 3.5,-4 12,-4 5,2 8,11 0,6 -8,11 -5,2 -12,-4 -3.5,-4" fill="${color}"/>`, o);
export const boltsWm = (color: string, o = 0.25) =>
  scatter(() => `<polygon points="4,-16 -8,2 0,2 -4,16 10,-4 2,-4 8,-16" fill="${color}"/>`, o);
export const heartsWm = (colors: string[], o = 0.4) =>
  scatter((_, i) => `<path d="M0 10 C-14 0 -12 -12 -5 -12 C-2 -12 0 -9 0 -7 C0 -9 2 -12 5 -12 C12 -12 14 0 0 10 Z" fill="${pick(colors, i)}"/>`, o);
export const notesWm = (color: string, o = 0.22) =>
  scatter(() => `<g fill="${color}"><ellipse cx="-4" cy="10" rx="7" ry="5" transform="rotate(-22 -4 10)"/><rect x="2" y="-16" width="2.5" height="26"/><path d="M4.5 -16 C12 -10 13 -2 10 4 C10 -3 7 -7 4.5 -8 Z"/></g>`, o);
export const sparksWm = (color: string, o = 0.3) =>
  scatter(() => `<polygon points="0,-10 3,0 0,10 -3,0" fill="${color}"/><polygon points="-10,0 0,-3 10,0 0,3" fill="${color}"/>`, o);
export const dotsWm = (color: string, o = 0.18) => scatter(() => `<circle r="4" fill="${color}"/>`, o);
