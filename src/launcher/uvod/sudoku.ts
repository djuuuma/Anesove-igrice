import { cifre, kutije, PLAVA, ZUTA } from '../scene/sudoku';
import { kutijaOde } from './izlazi';
import { niz, type Uvod } from './tip';

/** Daleka tabla: velike, jedva vidljive kutije i poneki broj u njima (na telefonu se vidi samo sredina). */
const DALEKE = niz(9 * 4, (i) => `<rect x="${(i % 9) * 196 - 76}" y="${Math.floor(i / 9) * 196 - 2}" width="184" height="184" rx="28"/>`).join('');
const BROJEVI = [[4, 665, 29], [1, 861, 90], [9, 935, 151], [7, 665, 225], [6, 935, 347], [3, 1192, 90], [8, 1131, 482], [5, 1449, 286], [2, 408, 151], [7, 347, 421], [9, 151, 347], [1, 212, 617]] as const;

const UDAR = 340;
const KRAJ = 600;

/** Sudoku: slova sjednu u polja, zadnji broj popuni tablu, pa se njenih devet kutija raširi i redom nestane. */
export const sudoku: Uvod = {
  stil: 'polja',
  // Kao kad se broj upiše: polje kratko padne i odmah stoji.
  slovo: () => [
    { transform: 'translateY(-64px) scale(1.3)', opacity: 0, easing: 'cubic-bezier(.5,0,.9,.5)' },
    { transform: 'translateY(0) scale(1,.9)', opacity: 1, offset: 0.6, easing: 'cubic-bezier(.2,.8,.4,1)' },
    { transform: 'none', opacity: 1 },
  ],
  nebo: `<rect width="1600" height="800" fill="${PLAVA}"/><g fill="#fff" opacity=".07">${DALEKE}</g><g opacity=".13">${cifre(BROJEVI, 42, '#fff')}</g>`,
  // Donji red table; donja ivica ekrana ga siječe.
  prvi: kutije(niz(11, (i) => [6 + ((i + 2) % 3), i * 160, 128] as const), 148),
  zrake: false,
  iskre: { oblik: 'polje', boje: [ZUTA, '#ffffff'], broj: 28, sila: 640, teza: 1300 },
  udar: UDAR,
  kraj: KRAJ,
  izlaz: 'kutije',
  zvukSlova: (i) => ({ t: 0, d: 55, v: 0.1, f: 520 + (i % 3) * 60, na: 330 }),
  zvukUdara: [
    { t: 0, d: 220, v: 0.2, f: 118, na: 54, w: 'sine' },
    { t: 0, d: 60, v: 0.09, sum: 1300, na: 500 },
    // Kutije odlaze jedna za drugom.
    ...niz(9, (k) => ({ t: KRAJ - UDAR + kutijaOde(k) + 40, d: 45, v: 0.05, f: 420 + k * 45, na: 300 + k * 30 })),
  ],
};
