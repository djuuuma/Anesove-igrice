/**
 * „Nastavi“ na kartici igre (`GameModule.hasSavedRun`): ima li igrač (null = gost) započetu
 * partiju u bilo kojem modu. Ista provjera daje „Nastavi“ i u izboru moda (`view/modeMenu.ts`):
 * zapis mora proći `parseRun` / `parseSpider` tog moda (netaknuta partija se ne računa).
 */
import { parseRun } from './logic/run';
import { parseSpider } from './logic/spider/series';
import { MODES, drawFor, isKlasicni, suitsFor, type ModeId } from './view/modes';
import { readItem, runKey } from './view/storage';

type Read = (key: string) => string | null;

/** Sačuvana partija moda ili null; za Spider i etapa u kojoj je igrač. */
export function savedGame(mode: ModeId, playerId: string | null, read: Read = readItem): { stage?: number } | null {
  const raw = read(runKey(mode, playerId));
  if (isKlasicni(mode)) return parseRun(raw, drawFor(mode)) ? {} : null;
  const saved = parseSpider(raw, suitsFor(mode));
  return saved ? { stage: saved.run.won.length + 1 } : null;
}

/** Odluka nad bilo kakvim čitanjem zapisa (testovi daju svoje). */
export function hasSavedRunIn(read: Read, playerId: string | null): boolean {
  return MODES.some(({ id }) => savedGame(id, playerId, read) !== null);
}

/** Sinhrono i brzo (najviše četiri zapisa); nikad ne baca grešku. */
export function hasSavedRun(playerId: string | null): boolean {
  try {
    return hasSavedRunIn(readItem, playerId);
  } catch {
    return false;
  }
}
