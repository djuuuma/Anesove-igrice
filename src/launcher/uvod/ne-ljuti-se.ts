import { CRVENA, figura, PLAVA, polja, ZELENA, ZUTA, type Boje } from '../scene/ne-ljuti-se';
import { niz, type Uvod } from './tip';

const STRANE: readonly Boje[] = [PLAVA, ZUTA, ZELENA, CRVENA];
/** Krak table: tri reda polja od sredine prema rubu ekrana, srednji je kuća. */
const krak = (ugao: number, [boja, , svijetla]: Boje) =>
  `<g transform="rotate(${ugao}) scale(2.300)"><g transform="translate(62 -30)">${polja(15)}</g><g transform="translate(62 0)">${polja(15, svijetla, boja)}</g><g transform="translate(62 30)">${polja(15)}</g></g>`;

/** Ne ljuti se: slova doskakuću kao figure, a kad se crvena naljuti, tabla se zatvori oko nje. */
export const neLjutiSe: Uvod = {
  stil: 'ljutise',
  // Dva skoka s polja na polje, pa se pri doskoku spljošti.
  slovo: (i) => [
    { transform: 'translate(-150px, 0)', opacity: 0, easing: 'cubic-bezier(.2,.7,.5,1)' },
    { transform: `translate(-112px, ${-62 - (i % 3) * 8}px)`, opacity: 1, offset: 0.2, easing: 'cubic-bezier(.5,0,.8,.4)' },
    { transform: 'translate(-75px, 0)', offset: 0.42, easing: 'cubic-bezier(.2,.7,.5,1)' },
    { transform: `translate(-37px, ${-54 - (i % 3) * 8}px)`, offset: 0.64, easing: 'cubic-bezier(.5,0,.8,.4)' },
    { transform: 'translate(0, 5px) scale(1.14, .82)', offset: 0.84, easing: 'ease-out' },
    { transform: 'none', opacity: 1 },
  ],
  nebo: `<path d="M0 0H1600V800H0Z" fill="#f1eefa"/><path d="M0 0H680V210H0Z" fill="#2467e8"/><path d="M920 0H1600V210H920Z" fill="#ffbe1a"/><path d="M920 450H1600V800H920Z" fill="#1c9c58"/><path d="M0 450H680V800H0Z" fill="#e8352b"/><g transform="translate(800 330)">${[180, 270, 0, 90].map((u, s) => krak(u, STRANE[s]!)).join('')}</g>`,
  // Publika uz donju ivicu, sve četiri boje.
  prvi: niz(12, (i) => `<g transform="translate(${-20 + i * 138} ${i % 2 ? 46 : 22}) scale(2.300)">${figura(STRANE[(i * 3) % 4]!, i % 3 ? 'sretno' : 'mirno')}</g>`).join(''),
  zrake: false,
  iskre: { oblik: 'kocka', boje: ['#2467e8', '#ffbe1a', '#1c9c58', '#e8352b', '#ffffff'], broj: 26, sila: 640, teza: 900 },
  udar: 300,
  kraj: 720,
  izlaz: 'krug',
  // Koraci drvene figure, svaki malo viši.
  zvukSlova: (i) => ({ t: 0, d: 70, v: 0.13, f: 420 + i * 46, na: 300 + i * 40, w: 'triangle' }),
  // Udarac o sto, pa para.
  zvukUdara: [
    { t: 0, d: 150, v: 0.3, f: 170, na: 62, w: 'triangle' },
    { t: 0, d: 60, v: 0.16, sum: 900, na: 300 },
    { t: 110, d: 380, v: 0.07, sum: 5200, na: 2600 },
  ],
};
