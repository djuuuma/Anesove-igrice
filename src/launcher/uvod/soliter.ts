import { rombNiti } from '../romb';
import { KARO, PIK, SRCE, znak } from '../scene/dijelovi';
import { niz, type Uvod } from './tip';

const TREF = 'M50 6c12 0 21 9 21 20 0 6-2 11-6 15 4-3 9-4 13-4 12 0 20 9 20 20S89 78 77 78c-9 0-17-5-22-13 1 13 5 21 14 27H31c9-6 13-14 14-27-5 8-13 13-22 13C11 78 2 68 2 57s8-20 20-20c4 0 9 1 13 4-4-4-6-9-6-15C29 15 38 6 50 6Z';
const ZNAKOVI = [SRCE, PIK, KARO, TREF];
/** Karte leže licem gore ispred ćilima, svaka malo drukčije okrenuta. */
const karta = (x: number, u: number, d: string, slovo: string, crvena: boolean) => {
  const b = crvena ? '#d4243f' : '#241b36';
  return `<g transform="translate(${x} 96) rotate(${u})"><rect x="-39" y="-51" width="80" height="112" rx="11" opacity=".25"/><rect x="-40" y="-56" width="80" height="112" rx="11" fill="#fffaf2" stroke="#d9cdb8" stroke-width="1.500"/><text x="-25" y="-30" font-size="25" font-weight="900" text-anchor="middle" fill="${b}">${slovo}</text>${znak(d, -25, -16, 15, b)}${znak(d, 5, 8, 44, b)}</g>`;
};

/** Soliter: naslov se podijeli kao karte, lepeza se raširi, a cijeli ekran se okrene kao karta i odleti. */
export const soliter: Uvod = {
  stil: 'karta',
  boje: ['#d4243f', '#241b36'],
  uzSlovo: (i) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${ZNAKOVI[i % 4]}" fill="currentColor"/></svg>`,
  slovo: (i, n) => [
    { transform: `translate(${((n - 1) / 2 - i) * 46}px,-30vh) rotate(${(i - n / 2) * 30}deg) rotateY(180deg) scale(1.3)`, opacity: 0 },
    { transform: `translate(${((n - 1) / 2 - i) * 20}px,-9vh) rotate(${(i - n / 2) * 12}deg) rotateY(90deg) scale(1.2)`, opacity: 1, offset: 0.45 },
    { transform: `rotate(${(i - (n - 1) / 2) * 2.5}deg) translateY(4px)`, opacity: 1, offset: 0.85 },
    { transform: `rotate(${(i - (n - 1) / 2) * 2.5}deg) translateY(${Math.abs(i - (n - 1) / 2) * 2}px)`, opacity: 1 },
  ],
  nebo: `<defs><radialGradient id="uv-lampa" cx=".5" cy=".38" r=".5"><stop offset="0" stop-color="#d9ffe9" stop-opacity=".34"/><stop offset="1" stop-color="#d9ffe9" stop-opacity="0"/></radialGradient></defs><g opacity=".075">${niz(66, (i) => znak(ZNAKOVI[(i + Math.floor(i / 11)) % 4], 50 + (i % 11) * 150, 70 + Math.floor(i / 11) * 132, 62, '#fff')).join('')}</g><rect width="1600" height="800" fill="url(#uv-lampa)"/>`,
  prvi: `<rect y="112" width="1600" height="100" fill="#5c1520"/><path d="M0 112h1600M0 124h1600" stroke="#d8a13a" stroke-width="4"/><path d="${niz(134, (i) => `M${i * 12 + 3} 112v-13`).join('')}" stroke="#efe3c8" stroke-width="3" stroke-linecap="round"/>${niz(27, (i) => `<g transform="translate(${i * 60 + 3} 134) scale(6)">${rombNiti()}</g>`).join('')}${karta(300, -16, PIK, 'A', false)}${karta(545, 12, KARO, '10', true)}${karta(660, -11, SRCE, 'J', true)}${karta(938, 13, TREF, 'K', false)}${karta(1070, -9, KARO, 'Q', true)}${karta(1330, 15, SRCE, 'A', true)}`,
  iskre: { oblik: 'karta', boje: ['#ff5d72', '#ffffff', '#ffd66b'], broj: 34, sila: 560, teza: 620 },
  udar: 350,
  kraj: 640,
  izlaz: 'karta',
  zvukSlova: (i) => ({ t: 0, d: 55, v: 0.09, sum: 2600 + i * 240 }),
  zvukUdara: [
    ...niz(6, (i) => ({ t: i * 26, d: 45, v: 0.08, sum: 2200 + i * 420 })),
    ...[587, 740, 880, 1175].map((f, i) => ({ t: 60 + i * 60, d: 360, v: 0.06, f, w: 'sine' as const })),
    { t: 330, d: 260, v: 0.07, sum: 900, na: 3600 },
  ],
};
