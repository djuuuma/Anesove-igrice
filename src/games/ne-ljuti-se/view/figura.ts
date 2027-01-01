/** Figura: velika glava s licem, tamni obris i bijeli rub, pa se vidi na svakoj tabli. Lice bira `data-l` na roditelju. */
import type { Strana } from '../logic/table';
import { INK } from './izgled';

export type Lice = 'mirno' | 'strah' | 'sretno' | 'ljuto';

const TIJELO = 'M19 43C18 50 8 54 8 64 8 70 13 72.500 18 72.500H42C47 72.500 52 70 52 64 52 54 42 50 41 43Z';
const OBRIS = `<path d="${TIJELO}"/><circle cx="30" cy="25" r="20.500"/>`;
const oko = (x: number, dx: number, dy: number, r = 6.3) => `<ellipse cx="${x}" cy="25" rx="${r}" ry="${r + 1}" fill="#fff"/><circle cx="${x + dx}" cy="${25 + dy}" r="3.2" fill="${INK}"/>`;
const LICA: Record<Lice, string> = {
  mirno: `${oko(22, 1, 0.6)}${oko(38, 1, 0.6)}<path d="M24 37Q30 41 36 37" class="nlj-usta"/>`,
  strah: `${oko(22, -1.6, 0, 7)}${oko(38, -1.6, 0, 7)}<ellipse cx="30" cy="39" rx="3.800" ry="3" fill="${INK}"/><path d="M15 14.500 22 12.500M45 14.500 38 12.500" class="nlj-usta"/>`,
  sretno: `<path d="M17 26Q22 19 27 26M33 26Q38 19 43 26" class="nlj-usta"/><path d="M21 32H39Q37 42 30 42T21 32Z" fill="${INK}"/>`,
  ljuto: `${oko(22, 1.8, 1)}${oko(38, -1.8, 1)}<path d="M13 13.500 27 20M47 13.500 33 20" stroke="${INK}" stroke-width="4.600" stroke-linecap="round"/><path d="M21 39.500 25.500 36 30 39.500 34.500 36 39 39.500" class="nlj-usta"/>`,
};
/** Znak na grudima: strana se prepozna i bez boje. */
const ZNAK = [
  '<circle cx="30" cy="61" r="5.500"/>',
  '<rect x="25" y="56" width="10" height="10" rx="1.500"/>',
  '<path d="M30 54.500 36.500 66H23.500Z"/>',
  '<path d="M30 54 36.500 61 30 68 23.500 61Z"/>',
] as const;
const SVA_LICA = (Object.entries(LICA) as [Lice, string][]).map(([l, d]) => `<g class="nlj-lice nlj-l-${l}">${d}</g>`).join('');

let broj = 0;
/** Hamajlija je nacrtana na svakoj figuri, a vidi se samo uz `.nlj-ima` na roditelju. `a` su dodatni atributi za `<svg>` (npr. mjesto, kad je figura dio većeg crteža). */
export function figura(strana: Strana, a = ''): string {
  const id = `nlj-f${broj++}`;
  return `<svg viewBox="0 0 60 78" aria-hidden="true" ${a}><defs><clipPath id="${id}">${OBRIS}</clipPath></defs>
<ellipse cx="32" cy="71.500" rx="26" ry="6" fill="rgba(20,14,40,.32)"/>
<g stroke-linejoin="round" fill="#fff" stroke="#fff" stroke-width="10">${OBRIS}</g>
<g stroke-linejoin="round" fill="${INK}" stroke="${INK}" stroke-width="5.500">${OBRIS}</g>
<path d="${TIJELO}" fill="var(--b)"/><circle class="nlj-glava" cx="30" cy="25" r="20.500" fill="var(--b)"/>
<g clip-path="url(#${id})"><path d="M40 40H60V78H30C40 66 40 52 40 40Z" fill="var(--t)"/><path d="M44 5C57 16 54 40 33 45.500H60V0Z" fill="var(--t)" opacity=".5"/><path d="M14.500 20Q17 11 25.500 8.500" fill="none" stroke="var(--s)" stroke-width="4" stroke-linecap="round"/><path d="M18 45.500H42" stroke="${INK}" stroke-width="3" opacity=".35"/></g>
<g fill="var(--n)">${ZNAK[strana]}</g>${SVA_LICA}
<g class="nlj-para" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"><path d="M9 3Q4-2 9-8M51 3Q56-2 51-8"/></g>
<g class="nlj-stit" fill="none" stroke-linecap="round"><ellipse cx="30" cy="38" rx="33" ry="40" fill="rgba(120,215,255,.1)" stroke="${INK}" stroke-width="7"/><ellipse cx="30" cy="38" rx="33" ry="40" stroke="#5fd4ff" stroke-width="3.2"/><path d="M4 14Q-1 30 0 44M56 14Q61 30 60 44" stroke="#fff" stroke-width="3"/></g></svg>`;
}
