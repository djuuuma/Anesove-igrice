import type { GameModule } from '../games/types';
import { resolveScoreId, scoreIds } from '../lib/gameModes';
import type { ZapisPocetne } from '../lib/pocetna';
import { rankValueLoader } from './cardValue';

/** Jedna oznaka na pločici igre; isto što pokazuje i njena rang-lista. */
export type Oznaka =
  /** Lični rekord; `mod` je ime moda ako ih igra ima („Spider 12.400“). */
  | { vrsta: 'rekord'; id: string; mod: string | null; bodovi: number }
  /** Vrijednost posebne rang-liste, npr. „8 pobjeda“ ili „Nivo 26“. */
  | { vrsta: 'tekst'; tekst: string }
  | { vrsta: 'nije-igrao' }
  /** Još se učitava (ili nema interneta, a nema ni zapisa): samo trofej. */
  | { vrsta: 'nepoznato' };

/**
 * Igra s modovima pokazuje rekord zadnjeg igranog moda; dok ga nema (ili u njemu nema rekorda),
 * mod s najviše bodova. Igra bez rang-liste nema oznaku (null).
 */
export function oznakaPlocice(
  game: Pick<GameModule, 'slug' | 'name' | 'modes' | 'leaderboard'>,
  z: Pick<ZapisPocetne, 'rekordi' | 'rang' | 'modovi'>,
): Oznaka | null {
  if (game.leaderboard === 'nema') return null;
  if (rankValueLoader(game)) {
    if (!(game.slug in z.rang)) return { vrsta: 'nepoznato' };
    const tekst = z.rang[game.slug];
    return tekst === null ? { vrsta: 'nije-igrao' } : { vrsta: 'tekst', tekst };
  }
  const { rekordi } = z;
  if (!rekordi) return { vrsta: 'nepoznato' };
  const ids = scoreIds(game).filter((id) => rekordi[id] !== undefined);
  if (ids.length === 0) return { vrsta: 'nije-igrao' };
  const zadnji = resolveScoreId(game, z.modovi[game.slug]);
  const id = zadnji && ids.includes(zadnji) && game.slug in z.modovi ? zadnji : ids.reduce((a, b) => (rekordi[b] > rekordi[a] ? b : a));
  return { vrsta: 'rekord', id, mod: game.modes?.find((m) => m.id === id)?.name ?? null, bodovi: rekordi[id] };
}

/** Pozdrav po satu na telefonu: jutro od 5, dan od 10, veče od 18 h. */
export function pozdrav(sat: number): string {
  if (sat >= 5 && sat < 10) return 'Dobro jutro';
  return sat >= 10 && sat < 18 ? 'Dobar dan' : 'Dobro veče';
}
