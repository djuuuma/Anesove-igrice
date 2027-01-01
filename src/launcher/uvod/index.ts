import { blockEscape } from './block-escape';
import { cuvariCarsije } from './cuvari-carsije';
import { klikeri } from './klikeri';
import { ludiSpust } from './ludi-spust';
import { neLjutiSe } from './ne-ljuti-se';
import { salter } from './salter';
import { sestoboj } from './sestoboj';
import { sevdah } from './sevdah';
import { slozi } from './slozi';
import { soliter } from './soliter';
import { sudoku } from './sudoku';
import type { Uvod } from './tip';

export type { Uvod };

/** Uvodi su dio launchera (ne uvoze kod igre), po slug-u igre. */
const UVODI: Readonly<Record<string, Uvod>> = {
  slozi,
  sestoboj,
  soliter,
  'block-escape': blockEscape,
  'cuvari-carsije': cuvariCarsije,
  'ludi-spust': ludiSpust,
  salter,
  sudoku,
  klikeri,
  sevdah,
  'ne-ljuti-se': neLjutiSe,
};

/** Uvod igre; igra koja ga još nema dobije ime na pločicama i krug, bez svojih slika. */
export const uvodIgre = (slug: string): Uvod => UVODI[slug] ?? { ...sestoboj, nebo: '', prvi: '' };
