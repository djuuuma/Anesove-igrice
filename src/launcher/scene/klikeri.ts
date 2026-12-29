import type { ScenaIgre } from './tip';

/** Boje stakla: tijelo i dvije trake šare. */
export type Staklo = readonly [tijelo: string, prva: string, druga: string];
export const ZUTO: Staklo = ['#8f7f5c', '#ffb41f', '#e0401c'];
export const ZELENO: Staklo = ['#4f7f74', '#2fc06a', '#e8c230'];
export const PLAVO: Staklo = ['#5f7f9c', '#3f8fe8', '#f4f6fa'];
export const CRVENO: Staklo = ['#8a5f64', '#d92b34', '#f6ead8'];

/**
 * Prelivi i oblik klikera poluprečnika 100 sa sredinom u (0, 0). Svaka slika nosi svoje, jer se na
 * ulazu pločica sakrije dok se njena slika širi.
 */
export const prelivi = (id: string) =>
  `<defs><clipPath id="${id}-k"><circle r="100"/></clipPath><radialGradient id="${id}-t" cx="0" cy="0" r="100" gradientUnits="userSpaceOnUse"><stop offset=".55" stop-color="#0d1318" stop-opacity="0"/><stop offset="1" stop-color="#0d1318" stop-opacity=".62"/></radialGradient><radialGradient id="${id}-o" cx="-34" cy="-40" r="92" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="${id}-s"><stop offset=".25" stop-color="#0d1318" stop-opacity=".62"/><stop offset="1" stop-color="#0d1318" stop-opacity="0"/></radialGradient><radialGradient id="${id}-c"><stop stop-color="#ffe6b0" stop-opacity=".75"/><stop offset="1" stop-color="#ffe6b0" stop-opacity="0"/></radialGradient></defs>`;

/** Stakleni kliker odozgo: sjena i svjetlo na tlu, šara (klasa `k` je okreće), pa odsjaj koji stoji. */
export const kliker = (id: string, x: number, y: number, r: number, [t, a, b]: Staklo, ugao = 0, k = '') =>
  `<g transform="translate(${x} ${y}) scale(${r / 100})"><ellipse cx="58" cy="66" rx="128" ry="100" transform="rotate(48 58 66)" fill="url(#${id}-s)"/><ellipse cx="94" cy="104" rx="66" ry="36" transform="rotate(48 94 104)" fill="url(#${id}-c)"/><g clip-path="url(#${id}-k)"><circle r="100" fill="${t}"/><g transform="rotate(${ugao})"><g class="${k}"><g transform="scale(.87)"><path d="M-96-14C-74-80 26-106 88-52 36-62-6-34 2 0-32 12-48 52-26 92-74 74-104 34-96-14Z" fill="${a}"/><path d="M2 0C-6-34 36-62 88-52 108-8 92 52 52 84 50 44 34 14 2 0Z" fill="${b}"/><path d="M-26 92C-48 52-32 12 2 0" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="5"/><path d="M-90-22C-60-66 14-88 80-52" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="7"/></g></g></g><circle r="100" fill="url(#${id}-o)"/></g><circle r="100.500" fill="url(#${id}-t)"/><path d="M78 44A90 90 0 0 1 22 87" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="7" stroke-linecap="round"/><ellipse cx="-38" cy="-46" rx="20" ry="13" transform="rotate(-42 -38 -46)" fill="#fff" opacity=".95"/></g>`;

/** Krug od krede: isprekidan rub, kao rukom povučen. */
export const kreda = (x: number, y: number, r: number, w: number, boja = '#f4f1ea') =>
  `<g transform="translate(${x} ${y})" fill="none" stroke="${boja}" stroke-linecap="round"><circle r="${r}" stroke-width="${w}" opacity=".5"/><circle r="${r}" stroke-width="${w * 0.62}" stroke-dasharray="${w * 7} ${w * 0.5} ${w * 11} ${w * 0.35} ${w * 4} ${w * 0.6}" opacity=".85"/></g>`;

/** Sunce od krede, kao na asfaltu u igri. */
export const sunce = (x: number, y: number, r: number, w: number) =>
  `<g transform="translate(${x} ${y})" fill="none" stroke="#ffe27a" stroke-width="${w}" stroke-linecap="round" opacity=".6"><circle r="${r}"/><path d="${Array.from({ length: 10 }, (_, i) => { const u = i * 0.628 + 0.2, t = (k: number) => `${(Math.cos(u) * r * k).toFixed(1)} ${(Math.sin(u) * r * k).toFixed(1)}`; return `M${t(1.4)}L${t(1.85)}`; }).join('')}"/></g>`;

/**
 * Klikeri: veliko mačije oko u krugu od krede. Radnja: mali kliker se zatrči i udari ga, a veliki se
 * zakotrlja u mjestu (šara se okrene, odsjaj stoji).
 */
export const klikeri: ScenaIgre = {
  a: '#5b6872',
  b: '#333d46',
  rub: '#1c242b',
  pozadina: `${kreda(113, 58, 74, 3.4)}${sunce(6, 104, 13, 2.2)}<path d="M-190 30l40-6 18 9 46-5M-60-60l12 30-6 22 10 24" fill="none" stroke="#1c242b" stroke-width="1.300" opacity=".5"/>`,
  junak: `${prelivi('kls')}${kliker('kls', 84, 26, 12, PLAVO, 30)}<g class="r-kl-veliki">${kliker('kls', 60, 71, 34, ZUTO, 0, 'r-kl-sara')}</g><g class="r-kl-mali">${kliker('kls', 15, 104, 13, ZELENO, 200, 'r-kl-sara')}</g>`,
};
