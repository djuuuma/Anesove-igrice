import type { GameModule } from '../games/types';

/**
 * Da li kartica igre pokazuje „Nastavi“: igra javlja da igrač (null = gost) ima započetu
 * partiju. Greška u igri ne smije srušiti početni ekran, pa se tada smatra da partije nema.
 */
export function hasSavedRun(game: Pick<GameModule, 'hasSavedRun'>, playerId: string | null): boolean {
  try {
    return game.hasSavedRun?.(playerId) === true;
  } catch {
    return false;
  }
}
