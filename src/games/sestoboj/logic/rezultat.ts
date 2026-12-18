/**
 * Bodovi koje igra na kraju partije šalje launcheru (lični rekord u `scores`).
 *
 * Ko preda dvoboj ili izađe iz grupne partije, ne dobija sačuvane bodove: predaja ne smije
 * postati lični rekord. Protivnik koji je ostao i dalje dobija svoje bodove.
 */
import type { Duel } from './duel';
import type { Grupa } from './grupa';

/** Rezultati u bazi su ≥ 0 (Kviz može oboriti zbir ispod nule). */
const clean = (score: number) => Math.max(0, score);

/** Moji bodovi iz završenog dvoboja; null = ne šalje se (nisam u partiji ili sam je predao). */
export function duelResultScore(d: Duel, userId: string | null): number | null {
  if (!userId || d.status !== 'finished' || d.forfeitBy === userId) return null;
  if (d.p1 === userId) return clean(d.p1Score);
  if (d.p2 === userId) return clean(d.p2Score);
  return null;
}

/** Moji bodovi iz završene grupne partije; null = ne šalje se (nisam u njoj ili sam izašao). */
export function grupaResultScore(g: Grupa, seat: number | null): number | null {
  const p = seat === null ? undefined : g.igraci[seat];
  if (!p || g.status !== 'finished' || p.left) return null;
  return clean(p.score);
}
