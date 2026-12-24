/** Dijelovi scena koje crta više igara (blok, karta, zrake). Sve su SVG tekst u jedinicama viewBoxa. */

/** Boje blokova: crvena, žuta, zelena, plava, narandžasta, ljubičasta. */
export const C = { cr: '#e8384f', zu: '#f7b81f', ze: '#2fb567', pl: '#3f9df5', na: '#f27f2c', lj: '#a75cf0' };

/** Blok s osvijetljenim ivicama; `k` su dodatni atributi grupe. */
export const kocka = (x: number, y: number, b: string, s = 20, k = '') => { const u = s * .19, d = s - 2 * u; return `<g ${k}><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="2.4" fill="${b}"/><path d="M${x + 1} ${y + 1}h${s - 2}l${1 - u} ${u - 1}h${-d}z" fill="#fff" opacity=".5"/><path d="M${x + 1} ${y + 1}l${u - 1} ${u - 1}v${d}l${1 - u} ${u - 1}z" fill="#fff" opacity=".2"/><path d="M${x + s - 1} ${y + 1}l${1 - u} ${u - 1}v${d}l${u - 1} ${u - 1}z" opacity=".18"/><path d="M${x + 1} ${y + s - 1}l${u - 1} ${1 - u}h${d}l${u - 1} ${u - 1}z" opacity=".34"/></g>`; };

export const PIK = 'M50 6c28 24 43 39 43 54 0 13-10 21-22 21-8 0-14-4-17-10 1 11 5 18 13 23H33c8-5 12-12 13-23-3 6-9 10-17 10C17 81 7 73 7 60 7 45 22 30 50 6Z';
export const SRCE = 'M50 88C22 67 7 51 7 33 7 19 18 9 31 9c9 0 15 5 19 13 4-8 10-13 19-13 13 0 24 10 24 24 0 18-15 34-43 55Z';
export const KARO = 'M50 4 82 50 50 96 18 50Z';

/** Znak karte veličine `v` sa sredinom u (x, y). */
export const znak = (d: string, x: number, y: number, v: number, b: string) =>
  `<path transform="translate(${x - v / 2} ${y - v / 2}) scale(${v / 100})" d="${d}" fill="${b}"/>`;

/** Zrake oko tačke, od poluprečnika r1 do r2. */
export const zrake = (cx: number, cy: number, r1: number, r2: number, n: number, b: string, w = 2.4) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n - 0.3;
    const t = (r: number) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
    d += `M${t(r1)}L${t(r2)}`;
  }
  return `<path d="${d}" stroke="${b}" stroke-width="${w}" stroke-linecap="round"/>`;
};
