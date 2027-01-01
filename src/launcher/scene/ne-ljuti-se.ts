import type { ScenaIgre } from './tip';

const INK = '#1d1a2f';
/** Boje strana kao u igri: osnovna, tamna, svijetla. */
export type Boje = readonly [boja: string, tamna: string, svijetla: string];
export const PLAVA: Boje = ['#2467e8', '#1748ad', '#8fb4ff'];
export const ZUTA: Boje = ['#ffbe1a', '#d98a00', '#ffe99b'];
export const ZELENA: Boje = ['#1c9c58', '#0f6e3b', '#74dba0'];
export const CRVENA: Boje = ['#e8352b', '#ad1a17', '#ff9a8f'];

const OBRIS = '<path d="M19 43C18 50 8 54 8 64 8 70 13 72.500 18 72.500H42C47 72.500 52 70 52 64 52 54 42 50 41 43Z"/><circle cx="30" cy="25" r="20.500"/>';
const oko = (x: number, dx: number) => `<ellipse cx="${x}" cy="25" rx="6.300" ry="7.300" fill="#fff" stroke="none"/><circle cx="${x + dx}" cy="26" r="3.200" fill="${INK}" stroke="none"/>`;
const LICA = {
  ljuto: `${oko(22, 1.8)}${oko(38, -1.8)}<path d="M13 13.500 27 20M47 13.500 33 20" stroke-width="4.600"/><path d="M21 39.500 25.500 36 30 39.500 34.500 36 39 39.500"/>`,
  sretno: `<path d="M17 26Q22 19 27 26M33 26Q38 19 43 26"/><path d="M21 32H39Q37 42 30 42T21 32Z" fill="${INK}" stroke="none"/>`,
  mirno: `${oko(22, 1)}${oko(38, 1)}<path d="M24 37Q30 41 36 37"/>`,
} as const;

/** Figura iz igre, visoka 78 jedinica, s nogama u (30, 72). */
export const figura = ([b, t, s]: Boje, lice: keyof typeof LICA) =>
  `<ellipse cx="32" cy="71.500" rx="26" ry="6" fill="#140e28" opacity=".32"/><g stroke-linejoin="round" fill="#fff" stroke="#fff" stroke-width="10">${OBRIS}</g><g stroke-linejoin="round" fill="${INK}" stroke="${INK}" stroke-width="5.500">${OBRIS}</g><g fill="${lice === 'ljuto' ? '#ff2a1a' : b}">${OBRIS}</g>
<path d="M40 43H41C42 50 52 54 52 64 52 70 47 72.500 42 72.500H30C40 64 40 54 40 43ZM44 10C53 22 49 40 33 45.300 62 42 55 15 44 10Z" fill="${t}"/><path d="M14.500 20Q17 11 25.500 8.500" fill="none" stroke="${s}" stroke-width="4" stroke-linecap="round"/><path d="M19.500 45.500H40.500" stroke="${INK}" stroke-width="3" opacity=".35"/>
<g fill="none" stroke="${INK}" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round">${LICA[lice]}</g>`;

const tacke = (l: readonly (readonly [number, number])[]) => l.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10.500"/>`).join('');
const PLOHE = '<path d="M50 6 91 26 50 47 9 26Z" fill="#fff"/><path d="M9 26 50 47V94L9 71Z" fill="#e2dcf2"/><path d="M91 26 50 47V94L91 71Z" fill="#b6acd6"/>';
/** Kocka, 100 × 100: gore je šestica. */
export const kocka = `<g stroke="#fff" stroke-width="15" stroke-linejoin="round">${PLOHE}</g><g stroke="${INK}" stroke-width="6" stroke-linejoin="round">${PLOHE}</g><g fill="${INK}"><g transform="matrix(.41 .2 -.41 .21 50 6)">${tacke([[22, 26], [50, 26], [78, 26], [22, 74], [50, 74], [78, 74]])}</g><g transform="matrix(.41 .21 0 .46 9 26)">${tacke([[28, 28], [72, 72]])}</g><g transform="matrix(.41 -.21 0 .46 50 47)">${tacke([[26, 26], [50, 50], [74, 74]])}</g></g>`;

/** Red polja staze, razmaknutih po 30; `boja` je za kuću. */
export const polja = (n: number, boja = '#fff', rub = '#cfc7e4') =>
  `<path d="M0 0H${(n - 1) * 30}" stroke="${rub}" stroke-width="7"/>${Array.from({ length: n }, (_, i) => `<circle cx="${i * 30}" r="11.500" fill="${boja}" stroke="${rub}" stroke-width="3"/>`).join('')}`;

/**
 * Ne ljuti se: crvena figura koju je neko upravo vratio. Radnja: kocka se dokotrlja, a figura dvaput
 * poskoči od ljutnje dok joj izlazi para.
 */
export const neLjutiSe: ScenaIgre = {
  redovi: ['Ne ljuti', 'se'],
  a: '#1f9f5b',
  b: '#0d6135',
  rub: '#073d20',
  pozadina: `<g class="r-nlj-iza"><g transform="translate(108 128) rotate(-64)"><rect x="-60" y="-49" width="330" height="98" rx="20" fill="#f1eefa"/><g transform="translate(-30 -30)">${polja(10)}</g><g transform="translate(-30 0)">${polja(10, '#ff9a8f', '#e8352b')}</g><g transform="translate(-30 30)">${polja(10)}</g></g></g>`,
  junak: `<g transform="translate(17 17) scale(1.320)"><g class="r-nlj-figura">${figura(CRVENA, 'ljuto')}<g class="r-nlj-para" stroke="#fff" stroke-width="5.500" stroke-linecap="round" fill="none"><path d="M8 3Q3-2 8-8M52 3Q57-2 52-8"/></g></g></g><g transform="translate(70 84) scale(.38)"><g class="r-nlj-kocka">${kocka}</g></g>`,
};
