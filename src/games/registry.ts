import type { GameModule } from './types';
import { eksplozijaBlokova } from './eksplozija-blokova';
import { sestoboj } from './sestoboj';
import { soliter } from './soliter';
import { blockEscape } from './block-escape';
import { cuvariCarsije } from './cuvari-carsije';
import { ludiSpust } from './ludi-spust';
import { salter } from './salter';
import { sudoku } from './sudoku';
import { klikeri } from './klikeri';
import { sevdah } from './sevdah';
import { neLjutiSe } from './ne-ljuti-se';

/**
 * Spisak svih igara u launcheru.
 * Svaka igra živi u svom folderu: src/games/<ime-igre>/ (index.ts izvozi GameModule).
 * Novu igru dodaj ovdje.
 */
export const games: GameModule[] = [eksplozijaBlokova, sestoboj, soliter, blockEscape, cuvariCarsije, ludiSpust, salter, sudoku, klikeri, sevdah, neLjutiSe];

export function findGame(slug: string): GameModule | undefined {
  return games.find((g) => g.slug === slug);
}
