import { Rng } from './rng';
import { SHAPES, getShape, type Shape } from './shapes';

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

const TOTAL_WEIGHT = SHAPES.reduce((s, x) => s + x.weight, 0);

function randomShape(rng: Rng, pool: readonly Shape[] = SHAPES): Shape {
  const total = pool === SHAPES ? TOTAL_WEIGHT : pool.reduce((s, x) => s + x.weight, 0);
  let roll = rng.next() * total;
  for (const s of pool) {
    roll -= s.weight;
    if (roll < 0) return s;
  }
  return pool[pool.length - 1];
}

function randomPiece(rng: Rng, pool?: readonly Shape[]): Piece {
  const shape = randomShape(rng, pool);
  return { shapeId: shape.id, color: 1 + rng.int(COLOR_COUNT) };
}

const MAX_REROLLS = 20;

/**
 * Nova trojka komada. Garantuje da barem jedan komad može stati na tablu,
 * kako partija ne bi završila samo zbog loše sreće.
 */
export function generateTray(board: Board, rng: Rng): Piece[] {
  for (let attempt = 0; attempt < MAX_REROLLS; attempt++) {
    const tray = Array.from({ length: TRAY_SIZE }, () => randomPiece(rng));
    if (tray.some((p) => fitsAnywhere(board, getShape(p.shapeId)))) return tray;
  }
  // Rezerva: prvi komad biramo samo od oblika koji stanu.
  const fitting = SHAPES.filter((s) => fitsAnywhere(board, s));
  const tray = Array.from({ length: TRAY_SIZE }, () => randomPiece(rng));
  if (fitting.length > 0) tray[0] = randomPiece(rng, fitting);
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
    tray = generateTray(board, rng);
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
