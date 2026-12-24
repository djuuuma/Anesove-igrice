import type { GameMode, GameModule } from '../games/types';

/** Dio igre koji je potreban za modove (bez registra, da nema kružnog uvoza). */
type GameInfo = Pick<GameModule, 'slug' | 'name' | 'modes' | 'leaderboard'>;

/** Svi ID-evi pod kojima igra čuva rezultate (games.id u bazi). */
export function scoreIds(game: GameInfo): string[] {
  return game.modes?.length ? game.modes.map((m) => m.id) : [game.slug];
}

/** ID za rezultat: bez moda je to slug igre, a nepoznat mod daje null. */
export function resolveScoreId(game: GameInfo, mode?: string | null): string | null {
  if (mode === undefined || mode === null) return game.slug;
  return scoreIds(game).includes(mode) ? mode : null;
}

/** Igra kojoj pripada ID rezultata (slug ili mod); null ako je nema u spisku. */
export function gameForScore<T extends GameInfo>(list: readonly T[], id: string): T | null {
  return list.find((g) => scoreIds(g).includes(id)) ?? null;
}

/** Naziv za statistiku, npr. „Soliter – Spider“; null ako rezultat ne pripada ovoj igri. */
export function scoreName(game: GameInfo, id: string): string | null {
  if (!scoreIds(game).includes(id)) return null;
  const mode = game.modes?.find((m) => m.id === id);
  return mode ? `${game.name} – ${mode.name}` : game.name;
}

/**
 * Da li svaki mod ima svoju rang-listu. Tako je samo kad lista broji najbolji rezultat; lista po
 * pobjedama ili vlastita lista igre je ista za sve modove (modovi tada imaju samo svoj rekord i
 * statistiku).
 */
export function modesHaveOwnBoard(game: Pick<GameModule, 'leaderboard'>): boolean {
  return game.leaderboard === undefined || game.leaderboard === 'best';
}

/** Modovi kao tabovi na rang-listi: samo kad svaki mod ima svoju listu i ima ih bar dva. */
export function leaderboardModes(game: GameInfo): readonly GameMode[] {
  return modesHaveOwnBoard(game) && game.modes && game.modes.length > 1 ? game.modes : [];
}

/** Adresa rang-liste; prvi mod (= slug) se podrazumijeva, a lista koja ne zavisi od moda ga nema. */
export function leaderboardPath(game: GameInfo, mode?: string | null): string {
  const id = modesHaveOwnBoard(game) ? (resolveScoreId(game, mode) ?? game.slug) : game.slug;
  const path = `/${game.slug}/rang-lista`;
  return id === game.slug ? path : `${path}?mod=${encodeURIComponent(id)}`;
}
