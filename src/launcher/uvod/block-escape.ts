import { niz, slucajno, type Uvod } from './tip';

const r = slucajno(12);
export const OBLAK = 'M8 44a15 15 0 0 1 14-15 24 24 0 0 1 46-7 18 18 0 0 1 28 11 11 11 0 0 1-2 22H20A13 13 0 0 1 8 44Z';
const oblak = (x: number, y: number, s: number, o = 1) => `<path d="${OBLAK}" transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}"/>`;
const drvo = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="-8" width="6" height="14" rx="2" fill="#6b4526"/><circle cy="-22" r="16" fill="#2f8f5b"/><circle cx="-5" cy="-27" r="9" fill="#59b877" opacity=".7"/></g>`;

/** Block Escape: slova-blokovi doklize kao na tabli, vrata zasvijetle i balon ponese cijelo nebo gore. */
export const blockEscape: Uvod = {
  stil: 'drvo',
  boje: ['#e23d55', '#f39a2b', '#f2c230', '#6fae48', '#2bb3b8', '#4b7df0', '#9a5fd6'],
  // Redovi klize s dvije strane, kao blokovi po stazi: bez okretanja, uz mali udarac u susjeda.
  slovo: (i, n, red) => {
    const s = red % 2 ? 1 : -1;
    return [
      { transform: `translateX(${s * 105}vw)`, opacity: 1, easing: 'cubic-bezier(.2,.7,.3,1)' },
      { transform: `translateX(${-s * 5}px)`, offset: 0.74 },
      { transform: `translateX(${s * (i % n ? 2 : 0)}px)`, offset: 0.88 },
      { transform: 'none', opacity: 1 },
    ];
  },
  nebo: `<defs><linearGradient id="uv-dan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f9fd0"/><stop offset=".6" stop-color="#7fd0dc" stop-opacity=".85"/><stop offset="1" stop-color="#7fd0dc" stop-opacity="0"/></linearGradient></defs><rect width="1600" height="800" fill="url(#uv-dan)"/><circle cx="920" cy="120" r="120" fill="#fff3b8" opacity=".25"/><circle cx="920" cy="120" r="66" fill="#fff3b8" opacity=".85"/>${oblak(590, 70, 1.5, 0.92)}${oblak(860, 210, 1.15, 0.8)}${oblak(640, 300, 0.8, 0.6)}${niz(9, (i) => oblak((i * 190 + 40) % 1600, 60 + r() * 330, 0.8 + r() * 1.3, 0.45 + r() * 0.3)).join('')}`,
  prvi: `<path d="M0 92Q200 30 400 84T800 78 1200 70 1600 92V200H0Z" fill="#3aa06f"/>${niz(26, (i) => drvo(20 + i * 62 + r() * 24, 98 + r() * 12 - 16 * Math.sin(i / 2), 0.8 + r() * 0.5)).join('')}<path d="M0 138Q220 96 430 134T860 128 1290 122 1600 140V200H0Z" fill="#257a55"/><path d="${niz(60, (i) => `M${i * 27 + 6} ${168 + (i % 3) * 9}q3-9 6 0`).join('')}" stroke="#7fd49a" stroke-width="2.500" fill="none" opacity=".6"/>`,
  iskre: { oblik: 'oblak', boje: ['#ffffff', '#e6f7fb'], broj: 26, sila: 430, teza: -120 },
  udar: 260,
  kraj: 420,
  izlaz: 'uzlet',
  zvukSlova: (i) => ({ t: 0, d: 80, v: 0.06, f: [262, 294, 330, 392, 440][i % 5] }),
  zvukUdara: [
    ...[523, 659, 784].map((f, i) => ({ t: i * 70, d: 240, v: 0.07, f })),
    { t: 160, d: 760, v: 0.06, f: 220, na: 880, w: 'sine' },
    { t: 160, d: 700, v: 0.07, sum: 700, na: 2600 },
  ],
};
