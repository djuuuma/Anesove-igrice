import { applyMove, deal, isMove, isWon, type Draw, type Move, type State } from './game';
import { isCount, isDuration, readObject } from './validate';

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
  /** Samo mod „Tri karte“; zapis Klasičnog ostaje isti kao ranije (bez polja). */
  draw?: 3;
}

/** Stanje nakon svih poteza; null ako je neki nedozvoljen. */
export function replay(seed: number, moves: readonly Move[], draw: Draw = 1): State | null {
  let s: State | null = deal(seed, draw);
  for (const m of moves) {
    s = applyMove(s, m);
    if (!s) return null;
  }
  return s;
}

export function serializeRun(run: Omit<SavedRun, 'v' | 'draw'>, draw: Draw = 1): string {
  return JSON.stringify({ v: RUN_VERSION, ...run, ...(draw === 3 ? { draw } : {}) });
}

/**
 * Vraća null za sve što nije ispravna, započeta i nezavršena partija s tim načinom otvaranja
 * (zapis „Tri karte“ se ne može učitati kao Klasični, i obrnuto).
 */
export function parseRun(raw: string | null, draw: Draw = 1): { run: SavedRun; state: State } | null {
  const data = readObject(raw);
  if (!data) return null;
  const { v, seed, moves, undos, activeMs, bestAtStart } = data;
  if (v !== RUN_VERSION || !Number.isSafeInteger(seed)) return null;
  if ((data.draw ?? 1) !== draw) return null;
  if (!isCount(undos) || !isCount(bestAtStart)) return null;
  if (!isDuration(activeMs)) return null;
  if (!Array.isArray(moves) || !moves.every(isMove)) return null;
  if (moves.length === 0 && undos === 0) return null;

  const run: SavedRun = {
    v: RUN_VERSION,
    seed: seed as number,
    moves,
    undos,
    activeMs,
    bestAtStart,
    ...(draw === 3 ? { draw } : {}),
  };
  const state = replay(run.seed, run.moves, draw);
  if (!state || isWon(state)) return null;
  return { run, state };
}
