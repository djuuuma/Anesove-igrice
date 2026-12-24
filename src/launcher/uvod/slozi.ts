import { C, kocka } from '../scene/dijelovi';
import { niz, slucajno, type Uvod } from './tip';

const BOJE = [C.cr, C.zu, C.ze, C.pl, C.na, C.lj];
const r = slucajno(41);
/** Gomila blokova na dnu; u sredini niža, da ne priđe naslovu. */
const GOMILA = niz(40, (x) => {
  const visina = 1 + Math.round(r() * 1.4 + Math.min(1.6, Math.abs(x - 19.5) / 7));
  return niz(visina, (y) => kocka(x * 40, 160 - y * 40, BOJE[Math.floor(r() * 6)], 40)).join('');
}).join('');
const DALEKI = niz(26, () => {
  const x = Math.floor(r() * 25) * 64 + 4;
  const y = Math.floor(r() * 12) * 64 + 4;
  return `<rect x="${x}" y="${y}" width="56" height="56" rx="11" fill="${BOJE[Math.floor(r() * 6)]}" opacity=".3"/>`;
}).join('');

/** Block Blast: slova-blokovi padnu na gomilu, red pukne i cijeli ekran se raspadne u blokove. */
export const slozi: Uvod = {
  stil: 'blok',
  boje: [C.cr, C.na, C.zu, C.ze, C.pl, C.lj],
  slovo: (i) => [
    { transform: `translateY(-70vh) rotate(${i % 2 ? 40 : -40}deg)`, opacity: 1, easing: 'cubic-bezier(.45,0,.85,.55)' },
    { transform: 'translateY(0) scale(1.14,.8)', offset: 0.62, easing: 'cubic-bezier(.2,.7,.4,1)' },
    { transform: 'translateY(-9px) scale(.96,1.05)', offset: 0.8, easing: 'cubic-bezier(.5,0,.8,.5)' },
    { transform: 'none', opacity: 1 },
  ],
  nebo: `<defs><pattern id="uv-polja" width="64" height="64" patternUnits="userSpaceOnUse"><rect x="4" y="4" width="56" height="56" rx="11" fill="#fff" opacity=".055"/></pattern></defs><rect width="1600" height="800" fill="url(#uv-polja)"/>${DALEKI}`,
  prvi: GOMILA,
  iskre: { oblik: 'kocka', boje: BOJE, broj: 54, sila: 760, teza: 1500 },
  udar: 230,
  kraj: 300,
  izlaz: 'blokovi',
  zvukSlova: (i) => ({ t: 0, d: 80, v: 0.07, f: 150 + i * 22, na: 80 + i * 14 }),
  zvukUdara: [
    { t: 0, d: 420, v: 0.3, f: 150, na: 42, w: 'sine' },
    { t: 0, d: 520, v: 0.18, sum: 900, na: 180 },
    ...[659, 831, 988, 1319].map((f, i) => ({ t: 80 + i * 55, d: 380, v: 0.06, f, w: 'sine' as const })),
  ],
};
