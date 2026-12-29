import type { ScenaIgre } from './tip';

/** Boje ruže: spoljne latice, unutrašnje, srce i konac. */
export type BojeRuze = readonly [spolja: string, latice: string, srce: string, konac: string];
export const ROZA: BojeRuze = ['#ff9db0', '#ffb9c4', '#ffd3d6', '#d9446a'];
export const BIJELA: BojeRuze = ['#ffe0d0', '#fff0e4', '#fff8f0', '#f0a08a'];
export const ZUTA: BojeRuze = ['#ffb02e', '#ffc65c', '#ffdb8c', '#d9780c'];
export const DAMAST: BojeRuze = ['#92173a', '#97193c', '#9d1d42', '#84122f'];

const b = (v: number) => Math.round(v * 10) / 10;
const latice = (n: number, od: number, r: number) =>
  Array.from({ length: n }, (_, i) => {
    const u = (i * 2 * Math.PI) / n + od, q = b(r);
    return `M${b(Math.cos(u) * r * 1.27 - r)} ${b(Math.sin(u) * r * 1.27)}a${q} ${q} 0 1 0 ${b(2 * r)} 0a${q} ${q} 0 1 0 ${b(-2 * r)} 0Z`;
  }).join('');
/** Vezena ruža kao u igri, poluprečnika `r`. `k` je klasa grupe (radnja na pločici). */
export const ruza = (x: number, y: number, r: number, [t1, t2, t3, t4]: BojeRuze, k = '') =>
  `<g transform="translate(${x} ${y})"><g class="${k}"><path d="${latice(6, 0.3, r * 0.44)}" fill="${t1}"/><path d="${latice(5, 0.9, r * 0.33)}" fill="${t2}"/><circle r="${b(r * 0.34)}" fill="${t3}"/><path d="M${b(r * 0.21)} ${b(r * 0.09)}a${b(r * 0.23)} ${b(r * 0.23)} 0 1 1-${b(r * 0.03)}-${b(r * 0.24)}M${b(r * 0.1)} 0a${b(r * 0.11)} ${b(r * 0.11)} 0 1 1-${b(r * 0.05)}-${b(r * 0.1)}" fill="none" stroke="${t4}" stroke-width="${b(r * 0.085)}" stroke-linecap="round"/></g></g>`;
/** List dužine `d` od tačke (x, y) pod uglom `u` stepeni. */
export const list = (x: number, y: number, d: number, u: number, boja = '#2f9d86', zila = '#1c6b5b') =>
  `<g transform="translate(${x} ${y}) rotate(${u}) scale(${b(d / 10) / 10})"><path d="M0 0Q45-42 100 0Q45 42 0 0Z" fill="${boja}"/><path d="M12 0h66" stroke="${zila}" stroke-width="6" stroke-linecap="round"/></g>`;

/** Svilena traka po putanji `d`, sa šavom od konca. */
export const traka = (d: string, w: number, k = '') =>
  `<g class="${k}" fill="none" stroke-linecap="round"><path d="${d}" transform="translate(1.5 4)" stroke="#4a0a1c" stroke-opacity=".4" stroke-width="${w}"/><path d="${d}" stroke="#ffcdb9" stroke-width="${w}"/><path d="${d}" stroke="#ffe9dd" stroke-width="${b(w * 0.45)}"/></g>`;

/** Saz: trup s nacrtanom ružom, dug vrat s prečkama i tri žice. Sredina okretanja je na trupu. */
const PRECKE = [-52, -45, -38, -30, -21, -11].map((y) => `M-3.2 ${y}h6.4`).join('');
const saz = `<path d="M0-6C9 4 27 14 27 34 27 50 15 59 0 59S-27 50-27 34C-27 14-9 4 0-6Z" fill="#4a0a1c" opacity=".4" transform="translate(3 4)"/>
<path d="M0-6C9 4 27 14 27 34 27 50 15 59 0 59S-27 50-27 34C-27 14-9 4 0-6Z" fill="#7b3712"/><path d="M0 0C8 9 22 17 22 34 22 47 12 54 0 54S-22 47-22 34C-22 17-8 9 0 0Z" fill="#e9a951"/><path d="M0 0C-8 9-22 17-22 34-22 47-12 54 0 54-9 44-8 14 0 0Z" fill="#f6c476"/>
<path d="M-4-60h8L3.6 12h-7.200Z" fill="#5a2409"/><path d="M-5.5-72h11l-1.5 13h-8Z" fill="#7b3712"/><path d="M-5.5-69h-6M-5-63h-6M5.5-69h6M5-63h6" stroke="#ffcf8a" stroke-width="3.4" stroke-linecap="round"/><path d="${PRECKE}" stroke="#ffcf8a" stroke-width="1.3"/>
<circle cy="27" r="6.5" fill="#4a1a07"/><circle cy="27" r="6.5" fill="none" stroke="#7b3712" stroke-width="1.8"/><path d="M-8 45h16" stroke="#5a2409" stroke-width="3.6" stroke-linecap="round"/>
<g stroke="#fff4e2" stroke-width=".9"><path class="r-se-zica" d="M-2-62V45"/><path class="r-se-zica" d="M0-62V45"/><path class="r-se-zica" d="M2-62V45"/></g>`;

/**
 * Sevdah: saz na damastu, a oko vrata mu svilena traka melodije. Radnja: neko trzne žice, traka se
 * zatalasa i ruže procvjetaju jedna za drugom.
 */
export const sevdah: ScenaIgre = {
  a: '#a81c42',
  b: '#6d0f2b',
  rub: '#3f0717',
  pozadina: `${ruza(118, 44, 58, ['#a52247', '#ad2a4f', '#b4335a', '#8a1536'])}${list(52, 82, 58, 152, '#97193c', '#a81c42')}${list(60, 20, 60, 200, '#97193c', '#a81c42')}`,
  junak: `${traka('M4 112c26 12 30-16 14-30S30 44 62 52 104 34 92 8', 12, 'r-se-traka')}<g transform="translate(56 66) rotate(24)"><g class="r-se-saz">${saz}</g></g>
${list(20, 104, 20, 200)}${list(24, 98, 20, -28)}${ruza(20, 102, 15, ROZA, 'r-se-ruza')}${list(90, 26, 17, 30)}${ruza(88, 26, 11.5, ZUTA, 'r-se-ruza r-se-2')}${ruza(17, 72, 9, BIJELA, 'r-se-ruza r-se-3')}`,
};
