/**
 * Osnovni SVG crteži (1 polje = 100 jedinica). Prenešeno iz odobrenog mockupa
 * `mockups/block-escape.html`; sve vraća SVG kao tekst.
 */
import type { ColorId, Pos } from '../logic/types';

/** Znak boje: isti u svim dizajnima, da se boje razlikuju i bez boje (polje -50..50). */
export const SIGNS: Record<ColorId, string> = {
  crvena: 'M0 36C-42 8-40-30-17-30-7-30-2-23 0-16 2-23 7-30 17-30 40-30 42 8 0 36Z',
  narandzasta: 'M0-36A36 36 0 1 0 0 36 36 36 0 1 0 0-36ZM0-15A15 15 0 1 1 0 15 15 15 0 1 1 0-15Z',
  zuta: 'm0-40 11 26 28 3-21 19 6 28L0 22l-24 14 6-28-21-19 28-3Z',
  zelena: 'M-34 34C-40-14-12-36 36-36 38 12 14 38-20 26L8-8-34 34Z',
  tirkizna: 'M14-38A38 38 0 1 0 36 20 30 30 0 0 1 14-38Z',
  plava: 'M0-42C18-16 30-4 30 12A30 30 0 0 1-30 12C-30-4-18-16 0-42Z',
  ljubicasta: 'M0-40 34 0 0 40-34 0Z',
  bijela: 'M-13-37h26v24h24v26H13v24h-26V13h-24v-26h24Z',
};

/** Nazivi boja za čitač ekrana. */
export const COLOR_NAMES: Record<ColorId, string> = {
  crvena: 'crveni', narandzasta: 'narandžasti', zuta: 'žuti', zelena: 'zeleni',
  tirkizna: 'tirkizni', plava: 'plavi', ljubicasta: 'ljubičasti', bijela: 'bijeli',
};

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const y = rgb(b);
  return '#' + rgb(a).map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
};

export const sign = (color: ColorId, x: number, y: number, size: number, fill: string) =>
  `<path d="${SIGNS[color]}" fill-rule="evenodd" fill="${fill}" transform="translate(${x} ${y}) scale(${size / 100})"/>`;

const BELL = 'M-5-34a5 5 0 0 1 10 0c15 4 21 16 21 31 0 12 4 17 10 23H-36c6-6 10-11 10-23 0-15 6-27 21-31ZM-10 26h20a10 10 0 0 1-20 0Z';
export const bell = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fffdf6" stroke="#241d18" stroke-width="4"/><path d="${BELL}" fill="#241d18" transform="translate(${x} ${y + r * 0.06}) scale(${r / 54})"/>`;

interface Corner { x: number; y: number; d1: Pos; d2: Pos; turn: number }

/** Uglovi jedne konture oko svih polja, uvučene za `inset`, u smjeru kazaljke. */
export function corners(cells: readonly Pos[], inset: number): Corner[] {
  const has = new Set(cells.map((p) => p.join())), edge = new Map<string, [number, number]>();
  for (const [r, c] of cells) {
    if (!has.has([r - 1, c].join())) edge.set([c, r].join(), [c + 1, r]);
    if (!has.has([r, c + 1].join())) edge.set([c + 1, r].join(), [c + 1, r + 1]);
    if (!has.has([r + 1, c].join())) edge.set([c + 1, r + 1].join(), [c, r + 1]);
    if (!has.has([r, c - 1].join())) edge.set([c, r + 1].join(), [c, r]);
  }
  const start = [...edge.keys()][0], pts: number[][] = [], out: Corner[] = [];
  let k = start;
  do { pts.push(k.split(',').map(Number)); k = edge.get(k)!.join(); } while (k !== start);
  pts.forEach((p, i) => {
    const a = pts.at(i - 1)!, q = pts[(i + 1) % pts.length];
    const d1: Pos = [p[0] - a[0], p[1] - a[1]], d2: Pos = [q[0] - p[0], q[1] - p[1]], turn = d1[0] * d2[1] - d1[1] * d2[0];
    if (turn) out.push({ x: p[0] * 100 + (-d1[1] - d2[1]) * inset, y: p[1] * 100 + (d1[0] + d2[0]) * inset, d1, d2, turn });
  });
  return out;
}

/** Kontura; ugao je 'round', 'cut' (zasječen) ili 'step' (stepenica). */
export function outline(cells: readonly Pos[], inset: number, R = 0, kind: 'round' | 'cut' | 'step' = 'round'): string {
  return corners(cells, inset).map((p, i) => {
    const r = p.turn > 0 ? R : R * 0.55, a = [p.x - p.d1[0] * r, p.y - p.d1[1] * r], b = [p.x + p.d2[0] * r, p.y + p.d2[1] * r];
    const turn = kind === 'round' ? `Q${p.x} ${p.y} ${b}` : kind === 'cut' ? `L${b}` : `L${a[0] + p.d2[0] * r} ${a[1] + p.d2[1] * r}L${b}`;
    return (i ? 'L' : 'M') + a + turn;
  }).join('') + 'Z';
}

/** Kose ivice između dvije konture, osvijetljene odozgo lijevo. */
export function bevel(cells: readonly Pos[], a: number, b: number, k = 1): string {
  const A = corners(cells, a), B = corners(cells, b);
  return A.map((p, i) => {
    const j = (i + 1) % A.length, [dx, dy] = p.d2;
    const [f, o] = dx > 0 ? ['#fff', 0.5] : dy < 0 ? ['#fff', 0.25] : dy > 0 ? ['#000', 0.2] : ['#000', 0.36];
    return `<path d="M${p.x} ${p.y}L${A[j].x} ${A[j].y}L${B[j].x} ${B[j].y}L${B[i].x} ${B[i].y}Z" fill="${f}" opacity="${(o as number) * k}"/>`;
  }).join('');
}

export const mid = ([r, c]: Pos): [number, number] => [c * 100 + 50, r * 100 + 50];
let uid = 0;
export const nextId = (p: string) => `be-${p}${++uid}`;
export const clipTo = (d: string, inner: string) => { const id = nextId('k'); return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`; };
export const path = (d: string, fill: string, rest = '') => `<path d="${d}" fill="${fill}" ${rest}/>`;
export const line = (d: string, stroke: string, w: number, rest = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" ${rest}/>`;
export const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, rest = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${rest}/>`;
export const circ = (x: number, y: number, r: number, fill: string, rest = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${rest}/>`;
export const ell = (x: number, y: number, rx: number, ry: number, fill: string, rest = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${rest}/>`;
export const per = (cells: readonly Pos[], fn: (x: number, y: number, r: number, c: number) => string) => cells.map(([r, c]) => fn(c * 100, r * 100, r, c)).join('');
export const shade = (d: string, y = 7, o = 0.35) => path(d, '#000', `opacity="${o}" transform="translate(0 ${y})"`);
export const times = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('');
export const flower = (x: number, y: number, c: string, eye: string) =>
  `<circle cx="${x}" cy="${y}" r="10" fill="${eye}" stroke="${c}" stroke-width="15" stroke-linecap="round" stroke-dasharray="0 12.57"/><circle cx="${x}" cy="${y}" r="6.5" fill="${eye}"/>`;

/** Uzorci koje koriste dizajni; ubacuju se jednom u igru. */
export const PATTERNS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="be-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
  <pattern id="be-planks" width="100" height="25" patternUnits="userSpaceOnUse"><path d="M0 1.5h100" stroke="#1b0d05" stroke-width="3" opacity=".38"/><path d="M12 13h36M62 17h26" stroke="#1b0d05" stroke-width="1.6" opacity=".2"/></pattern>
  <pattern id="be-stone" width="64" height="44" patternUnits="userSpaceOnUse"><path d="M0 1h64M0 23h64M18 0v22M50 22v22" stroke="#000" stroke-width="2.5" opacity=".2" fill="none"/></pattern>
  <pattern id="be-hazard" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M6 0v26" stroke="#10131c" stroke-width="12" opacity=".55"/></pattern>
</defs></svg>`;
