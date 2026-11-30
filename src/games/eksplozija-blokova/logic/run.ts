import { BOARD_SIZE, COLOR_COUNT, COMBO_GRACE_MOVES, SCORE_SCALE, TRAY_SIZE, isStuck, type GameState, type Piece } from './game';
import { SHAPES } from './shapes';

/**
 * Nedovršena partija sačuvana na uređaju, da se igra može nastaviti
 * i nakon zatvaranja aplikacije. Povećaj verziju ako se oblik zapisa promijeni.
 */
export const RUN_VERSION = 2;
/** Verzija 1 = bodovi prije množenja sa SCORE_SCALE; takva partija se nastavlja s pomnoženim bodovima. */
const RUN_VERSION_UNSCALED = 1;

export interface SavedRun {
  v: typeof RUN_VERSION;
  state: GameState;
  /** Vrijeme stvarnog igranja (bez pauza dok je aplikacija zatvorena). */
  activeMs: number;
  /** Rekord u trenutku kad je partija počela (za poruku „Novi rekord!“). */
  bestAtStart: number;
}

export function serializeRun(run: Omit<SavedRun, 'v'>): string {
  return JSON.stringify({ v: RUN_VERSION, ...run });
}

const shapeIds = new Set(SHAPES.map((s) => s.id));
const isCount = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;
const isInt = (x: unknown): x is number => Number.isSafeInteger(x);

function isPiece(x: unknown): x is Piece {
  if (typeof x !== 'object' || x === null) return false;
  const p = x as Record<string, unknown>;
  return (
    typeof p.shapeId === 'string' &&
    shapeIds.has(p.shapeId) &&
    isInt(p.color) &&
    p.color >= 1 &&
    p.color <= COLOR_COUNT
  );
}

/**
 * Pročitaj sačuvanu partiju. Vraća null za sve što nije ispravna partija
 * u toku (stara verzija, pokvaren zapis, završena partija…).
 */
export function parseRun(raw: string | null): SavedRun | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.v !== RUN_VERSION && d.v !== RUN_VERSION_UNSCALED) return null;
  const scale = d.v === RUN_VERSION_UNSCALED ? SCORE_SCALE : 1;
  if (typeof d.activeMs !== 'number' || !Number.isFinite(d.activeMs) || d.activeMs < 0) return null;
  if (!isCount(d.bestAtStart)) return null;

  const s = d.state as Record<string, unknown> | null;
  if (typeof s !== 'object' || s === null) return null;
  const { board, tray } = s;
  if (!Array.isArray(board) || board.length !== BOARD_SIZE * BOARD_SIZE) return null;
  if (!board.every((v) => isInt(v) && v >= 0 && v <= COLOR_COUNT)) return null;
  if (!Array.isArray(tray) || tray.length !== TRAY_SIZE) return null;
  if (!tray.every((p) => p === null || isPiece(p))) return null;
  if (tray.every((p) => p === null)) return null;
  if (!isCount(s.score) || !isCount(s.combo) || !isCount(s.moves)) return null;
  if (!isCount(s.movesWithoutClear) || s.movesWithoutClear >= COMBO_GRACE_MOVES) return null;
  if (!isInt(s.seed) || !isInt(s.rngState)) return null;

  const state: GameState = {
    board: board as number[],
    tray: tray as (Piece | null)[],
    score: s.score * scale,
    combo: s.combo,
    movesWithoutClear: s.movesWithoutClear,
    moves: s.moves,
    gameOver: false,
    seed: s.seed,
    rngState: s.rngState,
  };
  // Završena (ili zaglavljena) partija se ne nastavlja.
  if (s.gameOver !== false || isStuck(state.board, state.tray)) return null;

  return { v: RUN_VERSION, state, activeMs: d.activeMs, bestAtStart: d.bestAtStart * scale };
}
