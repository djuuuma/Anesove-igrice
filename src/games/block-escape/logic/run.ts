/**
 * Započet nivo, sačuvan na uređaju. Pamte se potezi, a stanje se dobija njihovim ponavljanjem,
 * pa nema posebne provjere table.
 */
import { initialState, isSolved, replay } from './game';
import { HINTS_PER_TRY } from './score';
import type { Level, Move, State } from './types';

export const RUN_VERSION = 1;
const MAX_ACTIVE_MS = 24 * 3600 * 1000;

export interface SavedRun {
  levelId: string;
  /** levelHash nivoa; drugačiji nivo = zapis se odbacuje. */
  levelHash: string;
  /** Potezi koji vode do trenutnog stanja (poništeni se brišu). */
  moves: Move[];
  /** Svi odigrani potezi, i poništeni; nikad ne opada. */
  madeMoves: number;
  activeMs: number;
  /**
   * Iskorišteni savjeti u ovom pokušaju. Dodato bez nove verzije: stari zapis ga nema (0), a
   * zapis bez savjeta ga ni ne upisuje, pa je isti kao prije.
   */
  hints?: number;
}

export const serializeRun = ({ hints, ...r }: SavedRun) => JSON.stringify({ v: RUN_VERSION, ...r, ...(hints ? { hints } : {}) });

const isPos = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isInteger(n));

function cleanMove(m: unknown): Move | null {
  if (!m || typeof m !== 'object') return null;
  const o = m as Record<string, unknown>;
  if (typeof o.block !== 'string') return null;
  if (o.t === 'move' && isPos(o.to)) return { t: 'move', block: o.block, to: [(o.to as number[])[0], (o.to as number[])[1]] };
  if (o.t === 'exit' && isPos(o.from) && Number.isInteger(o.door)) return { t: 'exit', block: o.block, from: [(o.from as number[])[0], (o.from as number[])[1]], door: o.door as number };
  return null;
}

/**
 * Pročitaj zapis za dati nivo. `null` za: drugu verziju, drugi ili promijenjen nivo, pokvaren
 * ili nedozvoljen potez, već riješen nivo i nemoguć broj poteza, vremena ili savjeta.
 */
export function parseRun(text: string | null, level: Level, hash: string): { run: SavedRun; state: State } | null {
  if (!text) return null;
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    if (raw.v !== RUN_VERSION || raw.levelId !== level.id || raw.levelHash !== hash) return null;
    if (!Array.isArray(raw.moves) || raw.moves.length > 5000) return null;
    const moves = raw.moves.map(cleanMove);
    if (moves.some((m) => !m)) return null;
    const { madeMoves, activeMs } = raw;
    if (!Number.isInteger(madeMoves) || (madeMoves as number) < moves.length || (madeMoves as number) > 100_000) return null;
    if (typeof activeMs !== 'number' || !Number.isFinite(activeMs) || activeMs < 0 || activeMs > MAX_ACTIVE_MS) return null;
    const hints = raw.hints ?? 0;
    if (!Number.isInteger(hints) || (hints as number) < 0 || (hints as number) > HINTS_PER_TRY) return null;
    const state = replay(level, moves as Move[], initialState(level));
    if (!state || isSolved(state)) return null;
    const run: SavedRun = { levelId: level.id, levelHash: hash, moves: moves as Move[], madeMoves: madeMoves as number, activeMs };
    if (hints) run.hints = hints as number;
    return { run, state };
  } catch {
    return null;
  }
}

/** Nivo iz zapisa, bez provjere poteza (za izbor „Nastavi“ na mapi). */
export function runLevelId(text: string | null): string | null {
  try {
    const raw = JSON.parse(text ?? 'null') as { v?: unknown; levelId?: unknown } | null;
    return raw?.v === RUN_VERSION && typeof raw.levelId === 'string' ? raw.levelId : null;
  } catch {
    return null;
  }
}
