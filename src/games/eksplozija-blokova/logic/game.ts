import { Rng } from './rng';
import { SHAPES, getShape, type Shape } from './shapes';
import { difficultyAt, scaledWeight } from './difficulty';

// ---------- Pravila ----------

export const BOARD_SIZE = 8;
export const TRAY_SIZE = 3;
export const COLOR_COUNT = 7;

/**
 * Combo se čuva ovoliko poteza bez brisanja. Na ovom potezu bez brisanja
 * (trećem uzastopnom) combo se gubi.
 */
export const COMBO_GRACE_MOVES = 3;

/** Bonus za brisanje: 1 linija = 10, 2 = 30, 3 = 60, 4 = 100… */
export function lineBonus(lines: number): number {
  return (10 * lines * (lines + 1)) / 2;
}

/** Osnovni bonus kad je tabla nakon brisanja potpuno prazna. */
export const PERFECT_CLEAR_BASE = 300;
/** Čista tabla dodatno donosi ovoliko puta bodove za brisanje iz tog poteza. */
export const PERFECT_CLEAR_MULTIPLIER = 3;

/**
 * Srazmjerni bonus za čistu tablu: što je potez kojim je tabla očišćena
 * vrijedniji (više linija odjednom, veći combo), to je veći i bonus.
 */
export function perfectClearBonus(linePoints: number): number {
  return PERFECT_CLEAR_BASE + PERFECT_CLEAR_MULTIPLIER * linePoints;
}

// ---------- Tipovi ----------

/** 0 = prazno polje, 1..COLOR_COUNT = boja kockice. */
export type Board = readonly number[];

export interface Piece {
  shapeId: string;
  color: number;
}

export interface GameState {
  board: Board;
  /** Komadi koje igrač može postaviti; null = već iskorišten. */
  tray: readonly (Piece | null)[];
  score: number;
  /** Broj uzastopnih poteza s brisanjem (0 = nema comba). */
  combo: number;
  /** Uzastopni potezi bez brisanja otkad je combo aktivan. */
  movesWithoutClear: number;
  moves: number;
  gameOver: boolean;
  seed: number;
  rngState: number;
}

export interface MoveResult {
  state: GameState;
  clearedRows: number[];
  clearedCols: number[];
  /** Ukupno bodova dobijenih ovim potezom. */
  points: number;
  placementPoints: number;
  clearPoints: number;
  perfectClear: boolean;
  /** Bonus za čistu tablu (uključen u clearPoints), 0 ako tabla nije očišćena. */
  perfectBonus: number;
  /** true ako je ovim potezom izgubljen combo. */
  comboLost: boolean;
  /** true ako je ovaj potez donio novu trojku komada. */
  refilled: boolean;
}

// ---------- Tabla ----------

export function emptyBoard(): Board {
  return new Array(BOARD_SIZE * BOARD_SIZE).fill(0);
}

export const idx = (row: number, col: number) => row * BOARD_SIZE + col;

export function canPlace(board: Board, shape: Shape, row: number, col: number): boolean {
  if (row < 0 || col < 0) return false;
  if (row + shape.height > BOARD_SIZE || col + shape.width > BOARD_SIZE) return false;
  return shape.cells.every(([r, c]) => board[idx(row + r, col + c)] === 0);
}

/** Da li oblik igdje može stati na tablu. */
export function fitsAnywhere(board: Board, shape: Shape): boolean {
  for (let r = 0; r <= BOARD_SIZE - shape.height; r++) {
    for (let c = 0; c <= BOARD_SIZE - shape.width; c++) {
      if (canPlace(board, shape, r, c)) return true;
    }
  }
  return false;
}

/** Pronalazi pune redove i kolone. */
export function findFullLines(board: Board): { rows: number[]; cols: number[] } {
  const rows: number[] = [];
  const cols: number[] = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    let rowFull = true;
    let colFull = true;
    for (let j = 0; j < BOARD_SIZE; j++) {
      if (board[idx(i, j)] === 0) rowFull = false;
      if (board[idx(j, i)] === 0) colFull = false;
    }
    if (rowFull) rows.push(i);
    if (colFull) cols.push(i);
  }
  return { rows, cols };
}

// ---------- Generator komada ----------

interface Weighted {
  shape: Shape;
  weight: number;
}

function pickWeighted(rng: Rng, pool: readonly Weighted[]): Shape {
  const total = pool.reduce((s, x) => s + x.weight, 0);
  let roll = rng.next() * total;
  for (const w of pool) {
    roll -= w.weight;
    if (roll < 0) return w.shape;
  }
  return pool[pool.length - 1].shape;
}

function makePiece(rng: Rng, shape: Shape): Piece {
  return { shapeId: shape.id, color: 1 + rng.int(COLOR_COUNT) };
}

/** Popunjenost table, 0..1. */
export function boardFill(board: Board): number {
  return board.reduce((n, v) => n + (v === 0 ? 0 : 1), 0) / board.length;
}

/** Tabla nakon postavljanja oblika i brisanja punih linija, uz broj obrisanih linija. */
function placeAndClear(board: Board, shape: Shape, row: number, col: number): [Board, number] {
  const next = [...board];
  for (const [r, c] of shape.cells) next[idx(row + r, col + c)] = 1;
  const { rows, cols } = findFullLines(next);
  for (const r of rows) for (let c = 0; c < BOARD_SIZE; c++) next[idx(r, c)] = 0;
  for (const c of cols) for (let r = 0; r < BOARD_SIZE; r++) next[idx(r, c)] = 0;
  return [next, rows.length + cols.length];
}

/** Najviše linija koje oblik može obrisati jednim postavljanjem (0 = ne može ništa). */
export function maxLinesCleared(board: Board, shape: Shape): number {
  let best = 0;
  for (let r = 0; r <= BOARD_SIZE - shape.height; r++) {
    for (let c = 0; c <= BOARD_SIZE - shape.width; c++) {
      if (!canPlace(board, shape, r, c)) continue;
      best = Math.max(best, placeAndClear(board, shape, r, c)[1]);
    }
  }
  return best;
}

/** Da li svi komadi mogu stati na tablu nekim redoslijedom (uz brisanje linija između). */
export function traySolvable(board: Board, pieces: readonly Piece[]): boolean {
  if (pieces.length === 0) return true;
  const tried = new Set<string>();
  for (let i = 0; i < pieces.length; i++) {
    const id = pieces[i].shapeId;
    if (tried.has(id)) continue; // isti oblik u drugom redoslijedu ne donosi ništa novo
    tried.add(id);
    const shape = getShape(id);
    const rest = pieces.filter((_, j) => j !== i);
    for (let r = 0; r <= BOARD_SIZE - shape.height; r++) {
      for (let c = 0; c <= BOARD_SIZE - shape.width; c++) {
        if (!canPlace(board, shape, r, c)) continue;
        if (traySolvable(placeAndClear(board, shape, r, c)[0], rest)) return true;
      }
    }
  }
  return false;
}

/**
 * Pomoćni komad: oblik koji može obrisati barem jednu liniju. Oblici koji
 * brišu više linija imaju veću šansu. null ako takvog oblika nema.
 */
function pickHelperShape(board: Board, rng: Rng, pool: readonly Weighted[]): Shape | null {
  const candidates: Weighted[] = [];
  for (const w of pool) {
    const lines = maxLinesCleared(board, w.shape);
    if (lines > 0) candidates.push({ shape: w.shape, weight: w.weight * lines });
  }
  return candidates.length > 0 ? pickWeighted(rng, candidates) : null;
}

const MAX_REROLLS = 20;

/**
 * Nova trojka komada, prilagođena težini partije (vidi `difficulty.ts`).
 * Uvijek garantuje da barem jedan komad može stati na tablu, a na početku
 * partije i da sva tri stanu te često ubacuje komad koji sigurno briše liniju.
 * @param moves broj odigranih poteza (0 = početak partije)
 */
export function generateTray(board: Board, rng: Rng, moves: number = 0): Piece[] {
  const d = difficultyAt(moves, boardFill(board));
  const pool: Weighted[] = SHAPES.map((shape) => ({ shape, weight: scaledWeight(shape, d) }));
  const randomTray = () => Array.from({ length: TRAY_SIZE }, () => makePiece(rng, pickWeighted(rng, pool)));

  const helper = rng.next() < d.helpChance ? pickHelperShape(board, rng, pool) : null;
  const withHelper = (tray: Piece[]) => {
    if (helper) tray[rng.int(TRAY_SIZE)] = makePiece(rng, helper);
    return tray;
  };

  if (d.allMustFit) {
    for (let attempt = 0; attempt < MAX_REROLLS; attempt++) {
      const tray = withHelper(randomTray());
      if (traySolvable(board, tray)) return tray;
    }
  }
  for (let attempt = 0; attempt < MAX_REROLLS; attempt++) {
    const tray = withHelper(randomTray());
    if (tray.some((p) => fitsAnywhere(board, getShape(p.shapeId)))) return tray;
  }
  // Rezerva: prvi komad biramo samo od oblika koji stanu.
  const fitting = pool.filter((w) => fitsAnywhere(board, w.shape));
  const tray = randomTray();
  if (fitting.length > 0) tray[0] = makePiece(rng, pickWeighted(rng, fitting));
  return tray;
}

// ---------- Partija ----------

export function newGame(seed: number = (Math.random() * 2 ** 32) >>> 0): GameState {
  const rng = new Rng(seed);
  const board = emptyBoard();
  const tray = generateTray(board, rng);
  return {
    board,
    tray,
    score: 0,
    combo: 0,
    movesWithoutClear: 0,
    moves: 0,
    gameOver: false,
    seed,
    rngState: rng.state,
  };
}

/** Da li nijedan preostali komad ne može stati. */
export function isStuck(board: Board, tray: readonly (Piece | null)[]): boolean {
  return tray.every((p) => p === null || !fitsAnywhere(board, getShape(p.shapeId)));
}

/** Koliko još poteza bez brisanja combo preživljava (0 ako combo nije aktivan). */
export function comboMovesLeft(state: GameState): number {
  return state.combo > 0 ? COMBO_GRACE_MOVES - state.movesWithoutClear : 0;
}

/**
 * Postavlja komad iz ladice na (row, col) gornjeg lijevog ugla oblika.
 * Vraća null ako potez nije dozvoljen. Ne mijenja ulazno stanje.
 */
export function placePiece(
  state: GameState,
  trayIndex: number,
  row: number,
  col: number,
): MoveResult | null {
  if (state.gameOver) return null;
  const piece = state.tray[trayIndex];
  if (!piece) return null;
  const shape = getShape(piece.shapeId);
  if (!canPlace(state.board, shape, row, col)) return null;

  // 1) Postavi komad
  const board = [...state.board];
  for (const [r, c] of shape.cells) board[idx(row + r, col + c)] = piece.color;
  const placementPoints = shape.cells.length;

  // 2) Obriši pune redove i kolone (istovremeno)
  const { rows, cols } = findFullLines(board);
  for (const r of rows) for (let c = 0; c < BOARD_SIZE; c++) board[idx(r, c)] = 0;
  for (const c of cols) for (let r = 0; r < BOARD_SIZE; r++) board[idx(r, c)] = 0;
  const lines = rows.length + cols.length;

  // 3) Combo i bodovi za brisanje
  let combo = state.combo;
  let movesWithoutClear = state.movesWithoutClear;
  let comboLost = false;
  let clearPoints = 0;
  let perfectClear = false;
  let perfectBonus = 0;

  if (lines > 0) {
    combo += 1;
    movesWithoutClear = 0;
    clearPoints = lineBonus(lines) * combo;
    perfectClear = board.every((v) => v === 0);
    if (perfectClear) {
      perfectBonus = perfectClearBonus(clearPoints);
      clearPoints += perfectBonus;
    }
  } else if (combo > 0) {
    movesWithoutClear += 1;
    if (movesWithoutClear >= COMBO_GRACE_MOVES) {
      combo = 0;
      movesWithoutClear = 0;
      comboLost = true;
    }
  }

  // 4) Ladica: kad su sva tri komada iskorištena, dolazi nova trojka
  let tray: (Piece | null)[] = state.tray.map((p, i) => (i === trayIndex ? null : p));
  let rngState = state.rngState;
  let refilled = false;
  if (tray.every((p) => p === null)) {
    const rng = new Rng(rngState);
    tray = generateTray(board, rng, state.moves + 1);
    rngState = rng.state;
    refilled = true;
  }

  const points = placementPoints + clearPoints;
  const next: GameState = {
    board,
    tray,
    score: state.score + points,
    combo,
    movesWithoutClear,
    moves: state.moves + 1,
    gameOver: isStuck(board, tray),
    seed: state.seed,
    rngState,
  };

  return {
    state: next,
    clearedRows: rows,
    clearedCols: cols,
    points,
    placementPoints,
    clearPoints,
    perfectClear,
    perfectBonus,
    comboLost,
    refilled,
  };
}
