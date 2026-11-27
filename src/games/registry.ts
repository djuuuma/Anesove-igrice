import type { GameModule } from './types';
import { sloziGame } from './slozi';

/** Spisak svih igara u launcheru. Novu igru dodaj ovdje. */
export const games: GameModule[] = [sloziGame];

export function findGame(slug: string): GameModule | undefined {
  return games.find((g) => g.slug === slug);
}
