/** Zajednički dijelovi crteža table. Platno je 900 × 1300, jedno polje 100. */
import { STRANE, type Mjesto, type Tabla } from '../../logic/table';

export const X = (n: number) => +((n + 0.5) * 100).toFixed(1);
export const krug = (m: Mjesto, r: number, a: string) => `<circle cx="${X(m[0])}" cy="${X(m[1])}" r="${r}" ${a}/>`;
export const linija = (l: readonly Mjesto[], a: string, kraj = 'Z') =>
  `<path d="M${l.map((m) => `${X(m[0])} ${X(m[1])}`).join('L')}${kraj}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${a}/>`;
export const ugao = (a: Mjesto, b: Mjesto) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;

const STRELICE = '<path d="M-17-19 6 0-17 19M4-19 27 0 4 19" fill="none" stroke="var(--n)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" transform="translate(-5 0)"/>';
/** Startno polje u boji strane, sa strelicom kud se kreće. */
export const startovi = (t: Tabla, oblik: string) => STRANE.map((s) => {
  const a = t.put[s * 10]!, b = t.put[s * 10 + 1]!;
  return `<g class="nlj-p${s}" transform="translate(${X(a[0])} ${X(a[1])})">${oblik}<g transform="rotate(${ugao(a, b)})">${STRELICE}</g></g>`;
}).join('');
export const kuce = (t: Tabla, f: (m: Mjesto) => string) => STRANE.map((s) => `<g class="nlj-p${s}">${t.kuca[s]!.map(f).join('')}</g>`).join('');

/** Dvorište: svijetla ploča u boji strane, pa se figure kod kuće jasno vide. */
export const dvorista = (t: Tabla, zaobljeno: number, sirina = 0.55) => STRANE.map((s) => {
  const l = t.dom[s]!, x = l.map((m) => m[0]), y = l.map((m) => m[1]);
  const x0 = Math.max(-0.42, Math.min(...x) - sirina), x1 = Math.min(8.42, Math.max(...x) + sirina), y0 = Math.min(...y) - 0.62, y1 = Math.max(...y) + 0.44;
  return `<g class="nlj-p${s}"><rect class="nlj-dvor" data-s="${s}" x="${X(x0)}" y="${X(y0)}" width="${(x1 - x0) * 100}" height="${(y1 - y0) * 100}" rx="${zaobljeno}"/>${l.map((m) => `<ellipse cx="${X(m[0])}" cy="${X(m[1]) + 8}" rx="36" ry="24" fill="var(--b)" opacity=".38"/>`).join('')}</g>`;
}).join('');
