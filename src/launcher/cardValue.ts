import type { GameModule } from '../games/types';
import { broj } from '../lib/dnevni';
import { fetchMyWins } from '../lib/scores';

/** „1 pobjeda“, „2–4 pobjede“, „5+ pobjeda“ (11–14 pobjeda). */
export function winsLabel(n: number): string {
  const d = n % 10;
  const dd = n % 100;
  const word = d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? 'pobjede' : 'pobjeda';
  return `${broj(n)} ${word}`;
}

/**
 * Kartica igre na početnom ekranu pokazuje isto što i njena rang-lista. Za rang-listu po
 * pobjedama ili vlastitu rang-listu igre vraća funkciju koja učita tekst za prijavljenog igrača
 * (npr. „8 pobjeda“, „Nivo 26“; null = još nema). Za rang-listu po najboljem rezultatu vraća
 * null: tada kartica pokazuje lični rekord.
 */
export function rankValueLoader(
  game: Pick<GameModule, 'leaderboard'>,
): (() => Promise<string | null>) | null {
  const board = game.leaderboard;
  if (board === 'wins') return () => fetchMyWins().then((n) => (n === null ? null : winsLabel(n)));
  if (typeof board === 'object') {
    return () => board.loadMine().then((v) => (v === null ? null : board.format(v)));
  }
  return null;
}
