import type { GameResult } from '../games/types';

/** Granice moraju odgovarati check constraintima u supabase/migrations/0001_init.sql. */
export const MAX_SCORE = 10_000_000;
export const MAX_DURATION_MS = 86_400_000;

/** Pretvori rezultat igre u cijele, nenegativne brojeve; null ako je besmislen. */
export function sanitizeResult(result: GameResult): GameResult | null {
  const { score, durationMs } = result;
  if (!Number.isFinite(score) || !Number.isFinite(durationMs)) return null;
  const s = Math.round(score);
  const d = Math.round(durationMs);
  if (s < 0 || s > MAX_SCORE) return null;
  return { score: s, durationMs: Math.min(Math.max(d, 0), MAX_DURATION_MS) };
}

/** Da li je ovo novi lični rekord? */
export function isNewRecord(score: number, previousBest: number | null): boolean {
  return score > 0 && (previousBest === null || score > previousBest);
}

/** Bosanska poruka za grešku pri čuvanju rezultata. */
export function scoreSaveErrorMessage(
  error: { message?: string } | null | undefined,
): string {
  const msg = error?.message ?? '';
  if (msg.includes('rate_limited')) return 'Previše partija u minuti — ovaj rezultat nije sačuvan.';
  if (/fetch|network|timeout|load failed/i.test(msg)) return 'Nema veze sa serverom — rezultat nije sačuvan.';
  return 'Rezultat nije sačuvan.';
}

/** Poruka kad je rezultat sačuvan na telefonu i čeka slanje (`pendingScores.ts`). */
export function scoreQueuedMessage(error: { message?: string } | null | undefined): string {
  if ((error?.message ?? '').includes('rate_limited')) {
    return 'Previše partija u minuti — rezultat će se poslati malo kasnije.';
  }
  return 'Nema veze sa serverom — rezultat će se poslati kad se veza vrati.';
}
