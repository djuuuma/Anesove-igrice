import type { GameModule } from '../games/types';
import type { LeaderboardPeriod } from '../lib/scores';

/** Tabovi vremena na rang-listi, redom kako se prikazuju. */
export const PERIODS: readonly { id: LeaderboardPeriod; name: string }[] = [
  { id: 'sedmica', name: 'Ova sedmica' },
  { id: 'sve', name: 'Sve vrijeme' },
];

/**
 * Rang-lista po najboljem rezultatu ili po pobjedama ima i „Ova sedmica“. Vlastita rang-lista
 * igre (npr. napredak u Block Escapeu) je samo „Sve vrijeme“.
 */
export function hasPeriodTabs(game: Pick<GameModule, 'leaderboard'>): boolean {
  return typeof game.leaderboard !== 'object';
}

/** Vrijeme iz adrese (`?period=sedmica`); bez njega ili nepoznato = sve vrijeme. */
export function readPeriod(params: URLSearchParams): LeaderboardPeriod {
  return params.get('period') === 'sedmica' ? 'sedmica' : 'sve';
}

/** Upit adrese rang-liste: mod (prvi = slug se ne piše) i vrijeme (sve vrijeme se ne piše). */
export function boardParams(slug: string, scoreId: string, period: LeaderboardPeriod): Record<string, string> {
  const out: Record<string, string> = {};
  if (scoreId !== slug) out.mod = scoreId;
  if (period === 'sedmica') out.period = 'sedmica';
  return out;
}
