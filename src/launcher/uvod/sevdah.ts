import { BIJELA, DAMAST, list, ROZA, ruza, ZUTA } from '../scene/sevdah';
import { niz, slucajno, type Uvod } from './tip';

const r = slucajno(23);
/** Harmonijski mol od A: svako slovo je sljedeći ton, kao da neko prebira po sazu. */
const LJESTVICA = [220, 246.9, 261.6, 293.7, 329.6, 349.2, 415.3, 440];

/** Damast: krupne ruže i listovi u dva bliska tona. */
const damast = [[800, 330, 190], [470, 90, 150], [1140, 110, 160], [250, 520, 170], [1370, 520, 175], [60, 160, 130], [1560, 200, 130], [690, 760, 120], [960, 740, 130]] as const;

/** Sevdah: slova se zatalasaju kao traka melodije, neko trzne žice, a ruže se rasprše. */
export const sevdah: Uvod = {
  stil: 'sevdah',
  slovo: (i) => [
    { transform: `translateY(${i % 2 ? 90 : -90}px) rotate(${i % 2 ? 14 : -14}deg)`, opacity: 0, easing: 'cubic-bezier(.3,.1,.3,1)' },
    { transform: `translateY(${i % 2 ? -12 : 12}px) rotate(${i % 2 ? -5 : 5}deg)`, opacity: 1, offset: 0.6, easing: 'ease-in-out' },
    { transform: 'none', opacity: 1 },
  ],
  nebo: `<rect width="1600" height="800" fill="#8c1535"/>${damast.map(([x, y, v], k) => `${niz(5, (i) => list(x, y, v * 1.7, i * 72 + k * 31, i % 2 ? '#841230' : '#951a3b', '#8c1535')).join('')}${ruza(x, y, v, DAMAST)}`).join('')}`,
  // Vijenac ruža uz donju ivicu.
  prvi: `<path d="M0 150${niz(8, (i) => `q50-${i % 2 ? -50 : 50} 100 0t100 0`).join('')}" fill="none" stroke="#22806d" stroke-width="12"/>${niz(17, (i) => `${list(i * 100, 150, 74, -120 + r() * 60)}${list(i * 100 + 30, 156, 70, -40 - r() * 40)}`).join('')}${niz(12, (i) => ruza(40 + i * 138, 152 + (i % 2) * 14, 50 + r() * 12, [ROZA, BIJELA, ZUTA][i % 3]!)).join('')}`,
  zrake: false,
  iskre: { oblik: 'latica', boje: ['#ffb9c4', '#ffe9dd', '#ffc65c', '#ff9db0', '#2f9d86'], broj: 30, sila: 560, teza: 260 },
  udar: 260,
  kraj: 700,
  izlaz: 'krug',
  zvukSlova: (i) => ({ t: 0, d: 260, v: 0.11, f: LJESTVICA[i % LJESTVICA.length]!, w: 'triangle' }),
  // Akord s kvartom odozdo, žica po žica.
  zvukUdara: [110, 164.8, 220, 261.6, 329.6].map((f, i) => ({ t: i * 38, d: 620 - i * 40, v: 0.12, f, w: 'triangle' as const })),
};
