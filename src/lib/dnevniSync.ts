import { ucitajNeposlane, ukloniNeposlan } from './dnevni';
import { isRetryable } from './pendingScores';
import { saveDailyResult } from './scores';

let uToku: Promise<number> | null = null;

/**
 * Pošalji rezultate dnevnog izazova koji čekaju na telefonu (red iz `dnevni.ts`). Poslan ili
 * odbijen rezultat izlazi iz reda (npr. dan je prošao); kod greške mreže slanje staje do sljedećeg
 * puta. Već upisan rezultat baza prima kao „postoji“, pa ponovno slanje ne smeta.
 * Vraća broj poslanih; dva poziva u isto vrijeme dijele isto slanje.
 */
export function posaljiNeposlaneDnevne(userId: string): Promise<number> {
  uToku ??= (async () => {
    let poslano = 0;
    for (const n of ucitajNeposlane(userId)) {
      try {
        await saveDailyResult(n.igra, n.dan, { score: n.score, durationMs: n.durationMs });
        poslano++;
      } catch (err) {
        if (isRetryable(err as { message?: string })) break;
        console.warn('Rezultat izazova odbijen:', err);
      }
      ukloniNeposlan(userId, n.igra, n.dan);
    }
    return poslano;
  })().finally(() => {
    uToku = null;
  });
  return uToku;
}
