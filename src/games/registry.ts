import type { GameModule } from './types';
import { eksplozijaBlokova } from './eksplozija-blokova';

/**
 * Spisak svih igara u launcheru.
 * Svaka igra živi u svom folderu: src/games/<ime-igre>/ (index.ts izvozi GameModule).
 * Novu igru dodaj ovdje.
 */
export const games: GameModule[] = [eksplozijaBlokova];

export function findGame(slug: string): GameModule | undefined {
  return games.find((g) => g.slug === slug);
}
