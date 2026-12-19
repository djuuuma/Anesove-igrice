/**
 * Pokušaj dnevnog izazova na uređaju (docs/plan-dnevni-izazov.md §4, §8), pod ključem
 * `<mod>.dnevni.<igrač|gost>`. Pamti se samo jedan dan:
 * - dok pokušaj traje: `{ dan, run }`, gdje je `run` zapis partije tog moda (`serializeRun` /
 *   `serializeSpider`);
 * - kad je završen: `{ dan, score, durationMs }`, pa se izazov tog dana ne može igrati ponovo.
 * Zapis drugog dana se ne računa (nezavršen pokušaj od juče se poslije ponoći više ne nudi).
 */
import { isCount, isDuration, readObject } from './validate';

export interface DnevniPokusaj {
  dan: string;
  run: string;
}

export interface DnevniRezultat {
  dan: string;
  score: number;
  durationMs: number;
}

export type DnevniZapis = DnevniPokusaj | DnevniRezultat;

export const serializeDnevni = (z: DnevniZapis) => JSON.stringify(z);

/** Zapis za dan `dan`; null za drugi dan i za sve neispravno. */
export function parseDnevni(raw: string | null, dan: string): DnevniZapis | null {
  const data = readObject(raw);
  if (!data || data.dan !== dan) return null;
  if (typeof data.run === 'string') return { dan, run: data.run };
  const { score, durationMs } = data;
  if (isCount(score) && isDuration(durationMs)) return { dan, score, durationMs };
  return null;
}

export const jeZavrsen = (z: DnevniZapis | null): z is DnevniRezultat => z !== null && 'score' in z;
