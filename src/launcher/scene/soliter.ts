import { rombNiti } from '../romb';
import { KARO, PIK, SRCE, znak } from './dijelovi';
import type { ScenaIgre } from './tip';

/** Karta u lepezi, okrenuta za `u` stepeni oko donjeg ugla. */
const karta = (u: number, rub: string, sadrzaj: string, lice = '#fffaf2') =>
  `<g class="r-so-k" style="--u:${u}deg;transform:rotate(${u}deg);transform-origin:46px 176px;transform-box:view-box"><rect x="23" y="35" width="48" height="70" rx="7" opacity=".28"/><rect x="22" y="33" width="48" height="70" rx="7" fill="${lice}" stroke="${rub}" stroke-width="1"/>${sadrzaj}</g>`;

const lice = (r: string, d: string, b: string) =>
  `<text x="31" y="49" font-size="16" font-weight="900" text-anchor="middle" fill="${b}">${r}</text>${znak(d, 31, 57, 9, b)}${znak(d, 49, 73, 27, b)}`;

/** Soliter: zelena čoha i lepeza karata s ćilimom na poleđini. Radnja: lepeza se skupi i raširi. */
export const soliter: ScenaIgre = {
  a: '#15876a',
  b: '#07392f',
  rub: '#052a23',
  pozadina: `<ellipse cx="112" cy="104" rx="130" ry="70" fill="#fff" opacity=".07"/><g opacity=".1">${[[-70, 40], [-30, 84], [4, 58], [40, 96], [150, 20]].map(([x, y], i) => znak([PIK, SRCE, KARO][i % 3], x, y, 26, '#fff')).join('')}</g>`,
  junak: karta(-21, '#f0c67a', `<rect x="26" y="37" width="40" height="62" rx="4.500" fill="none" stroke="#d8a13a" stroke-width="1.200"/><g transform="translate(32.500 54) scale(3)">${rombNiti()}</g>`, '#8e2430') + karta(-8, '#d9cdb8', lice('K', PIK, '#241b36')) + karta(5, '#d9cdb8', lice('Q', KARO, '#d4243f')) + karta(18, '#d9cdb8', lice('A', SRCE, '#d4243f')),
};
