import { applyMove, deal, isMove, isWon, type Move, type State } from './game';

/** Povećaj ako se promijeni oblik zapisa, podjela ili pravila poteza. */
export const RUN_VERSION = 1;

/** Nedovršena partija: seed + potezi. Stanje se dobija ponavljanjem poteza. */
export interface SavedRun {
  v: typeof RUN_VERSION;
  seed: number;
  moves: Move[];
  undos: number;
  /** Vrijeme stvarnog igranja (bez vremena dok je aplikacija skrivena). */
  activeMs: number;
  /** Rekord u trenutku kad je partija počela (za „Novi rekord!“). */
  bestAtStart: number;
}

/** Stanje nakon svih poteza; null ako je neki nedozvoljen. */
export function replay(seed: number, moves: readonly Move[]): State | null {
  let s: State | null = deal(seed);
  for (const m of moves) {
    s = applyMove(s, m);
    if (!s) return null;
  }
  return s;
}

export function serializeRun(run: Omit<SavedRun, 'v'>): string {
  return JSON.stringify({ v: RUN_VERSION, ...run });
}

const isCount = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;

/** Vraća null za sve što nije ispravna, započeta i nezavršena partija. */
export function parseRun(raw: string | null): { run: SavedRun; state: State } | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { v, seed, moves, undos, activeMs, bestAtStart } = data as Record<string, unknown>;
  if (v !== RUN_VERSION || !Number.isSafeInteger(seed)) return null;
  if (!isCount(undos) || !isCount(bestAtStart)) return null;
  if (typeof activeMs !== 'number' || !Number.isFinite(activeMs) || activeMs < 0) return null;
  if (!Array.isArray(moves) || !moves.every(isMove)) return null;
  if (moves.length === 0 && undos === 0) return null;

  const run: SavedRun = {
    v: RUN_VERSION,
    seed: seed as number,
    moves,
    undos,
    activeMs,
    bestAtStart,
  };
  const state = replay(run.seed, run.moves);
  if (!state || isWon(state)) return null;
  return { run, state };
}
