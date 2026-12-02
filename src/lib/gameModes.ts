import type { GameModule } from '../games/types';

/** Dio igre koji je potreban za modove (bez registra, da nema kružnog uvoza). */
type GameInfo = Pick<GameModule, 'slug' | 'name' | 'modes'>;

/** Svi ID-evi pod kojima igra čuva rezultate (games.id u bazi). */
export function scoreIds(game: GameInfo): string[] {
  return game.modes?.length ? game.modes.map((m) => m.id) : [game.slug];
}

/** ID za rezultat: bez moda je to slug igre, a nepoznat mod daje null. */
export function resolveScoreId(game: GameInfo, mode?: string | null): string | null {
  if (mode === undefined || mode === null) return game.slug;
  return scoreIds(game).includes(mode) ? mode : null;
}

/** Naziv za statistiku, npr. „Soliter – Spider“; null ako rezultat ne pripada ovoj igri. */
export function scoreName(game: GameInfo, id: string): string | null {
  if (!scoreIds(game).includes(id)) return null;
  const mode = game.modes?.find((m) => m.id === id);
  return mode ? `${game.name} – ${mode.name}` : game.name;
}

/** Adresa rang-liste; prvi mod (= slug) se podrazumijeva. */
export function leaderboardPath(game: GameInfo, mode?: string | null): string {
  const id = resolveScoreId(game, mode) ?? game.slug;
  const path = `/${game.slug}/rang-lista`;
  return id === game.slug ? path : `${path}?mod=${encodeURIComponent(id)}`;
}
