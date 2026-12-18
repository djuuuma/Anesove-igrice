/**
 * „Nastavi“ na kartici igre (`GameModule.hasSavedRun`): ima li igrač (null = gost) nedovršenu
 * partiju. Ključ i provjera su isti kao kad igra odlučuje da li da partiju nastavi
 * (`view/SloziApp.ts`, `logic/run.ts`).
 */
import { parseRun } from './logic/run';

/** Nedovršena partija se pamti posebno za svakog igrača (i za gosta). */
export const runKey = (playerId: string | null) => `slozi.run.${playerId ?? 'gost'}`;

/** Odluka nad bilo kakvim čitanjem zapisa (testovi daju svoje). */
export function hasSavedRunIn(read: (key: string) => string | null, playerId: string | null): boolean {
  return parseRun(read(runKey(playerId))) !== null;
}

/** Sinhrono i brzo; nikad ne baca grešku (privatni prozor, blokiran localStorage…). */
export function hasSavedRun(playerId: string | null): boolean {
  try {
    return hasSavedRunIn((key) => localStorage.getItem(key), playerId);
  } catch {
    return false;
  }
}
