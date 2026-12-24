import { niz, slucajno, type Uvod } from './tip';

const r = slucajno(77);
const SLOVA = 'SLAGČŠŽĐIEOKARTUMNP729';
const plocica = (x: number, y: number, u: number, s: number, c: string, zlatna: boolean) =>
  `<g transform="translate(${x} ${y}) rotate(${u}) scale(${s})"><rect x="-27" y="-21" width="54" height="54" rx="12" fill="${zlatna ? '#a86a10' : '#b78a52'}"/><rect x="-27" y="-27" width="54" height="54" rx="12" fill="${zlatna ? '#ffcf4d' : '#fff1d6'}"/><path d="M-17-24h34" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/><text y="14" font-size="42" font-weight="900" text-anchor="middle" fill="${zlatna ? '#5a2f00' : '#5b1f9a'}">${c}</text></g>`;
const HRPA = niz(46, (i) => {
  const x = i * 36 - 10 + r() * 20;
  const sredina = Math.min(1, Math.abs(x - 800) / 500);
  return plocica(x, 172 - (i % 3) * 30 - sredina * 26 + r() * 14, r() * 70 - 35, 0.95 + r() * 0.35, SLOVA[Math.floor(r() * SLOVA.length)], i % 7 === 3);
}).join('');
const DALEKA = niz(34, () => {
  const v = 40 + r() * 70;
  return `<text x="${(r() * 1600).toFixed(0)}" y="${(r() * 800).toFixed(0)}" font-size="${v.toFixed(0)}" transform-origin="center" opacity="${(0.05 + r() * 0.09).toFixed(2)}">${SLOVA[Math.floor(r() * SLOVA.length)]}</text>`;
}).join('');

/** Slagalica: pločice se okrenu i slože ime, preko njih prođe zlatni talas, pa se krug zatvori oko mozga. */
export const sestoboj: Uvod = {
  stil: 'plocica',
  slovo: (i) => [
    { transform: `perspective(500px) translateY(${i % 2 ? 46 : -46}px) rotateX(${i % 2 ? -100 : 100}deg) scale(.7)`, opacity: 0 },
    { transform: 'perspective(500px) translateY(0) rotateX(-16deg) scale(1.1)', opacity: 1, offset: 0.68 },
    { transform: 'perspective(500px) translateY(0) rotateX(0) scale(1)', opacity: 1 },
  ],
  nebo: `<circle cx="800" cy="300" r="420" fill="#ff8fb1" opacity=".1"/><circle cx="800" cy="300" r="260" fill="#ffd23f" opacity=".12"/><g fill="#fff" font-weight="900">${DALEKA}</g>`,
  prvi: HRPA,
  iskre: { oblik: 'slovo', boje: ['#ffd66b', '#fff1d6', '#ff8fb1', '#c98bff'], broj: 40, sila: 620, teza: 900 },
  udar: 170,
  kraj: 520,
  izlaz: 'krug',
  zvukSlova: (i) => ({ t: 0, d: 70, v: 0.07, f: 420 + i * 34 }),
  zvukUdara: [
    { t: 0, d: 260, v: 0.05, sum: 3200, na: 7000 },
    ...[523, 659, 784, 1047].map((f, i) => ({ t: i * 62, d: 420, v: 0.07, f, w: 'sine' as const })),
    { t: 560, d: 170, v: 0.05, f: 900, na: 260, w: 'sine' },
  ],
};
