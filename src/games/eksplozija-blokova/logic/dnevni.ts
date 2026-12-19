/**
 * Pokušaj dnevnog izazova na uređaju (docs/plan-dnevni-izazov.md §4, §8), pod ključem
 * `slozi.dnevni.<igrač|gost>`. Pamti se samo jedan dan:
 * - dok pokušaj traje: `{ dan, run }`, gdje je `run` zapis partije (`serializeRun`);
 * - kad je završen: `{ dan, score, durationMs }`, pa se izazov tog dana ne može igrati ponovo.
 * Zapis drugog dana se ne računa (nezavršen pokušaj od juče se poslije ponoći više ne nudi).
 * Obični zapis partije (`slozi.run.*`) i rekordi se ne diraju.
 */

export const dnevniKey = (playerId: string | null) => `slozi.dnevni.${playerId ?? 'gost'}`;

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

const isCount = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;

/** Zapis za dan `dan`; null za drugi dan i za sve neispravno. */
export function parseDnevni(raw: string | null, dan: string): DnevniZapis | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.dan !== dan) return null;
  if (typeof d.run === 'string') return { dan, run: d.run };
  const { score, durationMs } = d;
  if (isCount(score) && typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs >= 0) {
    return { dan, score, durationMs };
  }
  return null;
}

export const jeZavrsen = (z: DnevniZapis | null): z is DnevniRezultat => z !== null && 'score' in z;
