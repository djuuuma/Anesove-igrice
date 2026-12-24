import { niz, slucajno, type Uvod } from './tip';

const r = slucajno(23);
const bor = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-6" width="8" height="16" fill="#5b3b24"/><path d="M0-86 21-50H11L30-24H15L36 0H-36L-15-24H-30L-11-50H-21Z" fill="#1f5148"/><path d="M0-86 21-50Q12-56 6-50T-7-51-21-50ZM-30-24-19-39Q-8-30 2-36T19-39L30-24Q20-30 11-24T-8-25-30-24ZM-36 0-24-15Q-10-5 2-11T24-15L36 0Q24-6 13-1T-11-2-36 0Z" fill="#fff"/></g>`;

/** Ludi spust: slova dojure niz padinu, Pahuljko se odrazi, a val snijega odnese sliku. */
export const ludiSpust: Uvod = {
  stil: 'snijeg',
  slovo: (i) => [
    { transform: `translate(-110vw,${-60 - i * 4}px) skewX(28deg)`, opacity: 1, easing: 'cubic-bezier(.15,.6,.35,1)' },
    { transform: 'translate(13px,0) skewX(-15deg)', offset: 0.66, easing: 'cubic-bezier(.4,0,.6,1)' },
    { transform: 'translate(-4px,0) skewX(5deg)', offset: 0.84 },
    { transform: 'none', opacity: 1 },
  ],
  nebo: `<defs><linearGradient id="uv-zima" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6aa8"/><stop offset=".5" stop-color="#8cc0e2"/><stop offset=".75" stop-color="#cfe6f2" stop-opacity=".6"/><stop offset="1" stop-color="#1c3a63" stop-opacity="0"/></linearGradient></defs><rect width="1600" height="800" fill="url(#uv-zima)"/><path d="M0 420 150 250 270 350 430 190 590 360 700 270 830 380 990 200 1130 350 1290 230 1440 360 1600 260V640H0Z" fill="#7fa8c9"/><path d="M430 190 372 252 408 242 436 268 470 238 498 262ZM990 200 928 268 968 256 998 286 1030 252 1062 280ZM150 250 104 302 140 292 166 316 196 288ZM1290 230 1240 288 1280 276 1306 304 1344 280ZM700 270 664 300 692 296 712 314 740 304Z" fill="#fff"/><g fill="#fff">${niz(90, () => `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 780).toFixed(0)}" r="${(1.2 + r() * 3).toFixed(1)}" opacity="${(0.4 + r() * 0.5).toFixed(2)}"/>`).join('')}</g>`,
  prvi: `<path d="M0 96Q260 40 520 92T1010 84 1600 70V200H0Z" fill="#d7e8f3"/>${niz(17, (i) => (i > 6 && i < 10 ? '' : bor(30 + i * 97 + r() * 30, 118 + r() * 20, 0.75 + r() * 0.45))).join('')}${bor(646, 130, 0.9)}${bor(966, 124, 1)}<path d="M0 146Q240 104 500 142T1000 138 1600 120V200H0Z" fill="#fff"/><path d="M0 176Q300 150 640 174T1240 168 1600 166V200H0Z" fill="#dcebf5"/>`,
  iskre: { oblik: 'snijeg', boje: ['#ffffff', '#dff1fb'], broj: 60, sila: 640, teza: 700 },
  udar: 250,
  kraj: 430,
  izlaz: 'snijeg',
  zvukSlova: (i) => ({ t: 0, d: 90, v: 0.045, sum: 1800 + i * 200, na: 900 }),
  zvukUdara: [
    { t: 0, d: 260, v: 0.07, f: 320, na: 980, w: 'sine' },
    { t: 120, d: 700, v: 0.13, sum: 900, na: 4200 },
    ...[784, 988, 1175, 1568].map((f, i) => ({ t: 90 + i * 60, d: 320, v: 0.045, f, w: 'sine' as const })),
  ],
};
