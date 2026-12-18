import type { GameModule } from '../games/types';
import { scoreIds, scoreName } from '../lib/gameModes';
import type { DuelRecord, GameStats } from '../lib/scores';

/** Dio igre koji treba statistici u Postavkama. */
export type StatsGame = Pick<GameModule, 'slug' | 'name' | 'modes' | 'leaderboard' | 'statsUnit' | 'statsWinScore'>;

type Forms = readonly [one: string, few: string, many: string];

/** Podrazumijevana riječ za broj upisanih rezultata. */
export const PARTIJA: Forms = ['partija', 'partije', 'partija'];

/** Oblik riječi za broj: 1 (21, 31…), 2–4 (22–24…), ostalo; 11–14 uvijek treći oblik. */
export function countWord(n: number, forms: Forms): string {
  const d = n % 10;
  const dd = n % 100;
  if (dd >= 11 && dd <= 14) return forms[2];
  if (d === 1) return forms[0];
  if (d >= 2 && d <= 4) return forms[1];
  return forms[2];
}

/** Igra kojoj pripada ID rezultata (slug ili mod). */
export function gameOfScore<G extends StatsGame>(games: readonly G[], id: string): G | undefined {
  return games.find((g) => scoreIds(g).includes(id));
}

/** Naziv igre (i moda); nepoznat ID (npr. iz novije verzije) prikazuje se kakav jeste. */
export function statsName(games: readonly StatsGame[], id: string): string {
  for (const game of games) {
    const name = scoreName(game, id);
    if (name) return name;
  }
  return id;
}

/** Riječ za broj upisanih rezultata te igre (npr. „nivoa“ za Block Escape). */
export function statsUnit(game: StatsGame | undefined): Forms {
  return game?.statsUnit ?? PARTIJA;
}

/** Redom kao na početnom ekranu: igre iz registra i njihovi modovi; nepoznati ID-evi na kraju. */
export function orderStats(stats: readonly GameStats[], games: readonly StatsGame[]): GameStats[] {
  const order = games.flatMap((g) => scoreIds(g));
  const pos = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? order.length : i;
  };
  return [...stats].sort((a, b) => pos(a.gameId) - pos(b.gameId) || a.gameId.localeCompare(b.gameId));
}

/** „Ukupno partija“: samo igre koje broje partije (ne npr. riješene nivoe). */
export function totalGames(stats: readonly GameStats[], games: readonly StatsGame[]): number {
  return stats.reduce((n, s) => (statsUnit(gameOfScore(games, s.gameId))[0] === PARTIJA[0] ? n + s.gamesPlayed : n), 0);
}

/** Rezultat od kojeg je partija pobjeda (npr. Soliter Klasični: 1000); undefined = nije poznato. */
export function winScoreFor(games: readonly StatsGame[], id: string): number | undefined {
  return gameOfScore(games, id)?.statsWinScore?.[id];
}

/** Postotak pobjeda, zaokružen; null kad nema partija. */
export function winPercent(wins: number, played: number): number | null {
  if (!(played > 0)) return null;
  return Math.round((Math.min(Math.max(wins, 0), played) / played) * 100);
}

/** „Pobjede 12 · porazi 5 · neriješeno 2“ */
export function recordLabel(r: DuelRecord): string {
  const n = (v: number) => v.toLocaleString('bs');
  return `Pobjede ${n(r.wins)} · porazi ${n(r.losses)} · neriješeno ${n(r.draws)}`;
}
