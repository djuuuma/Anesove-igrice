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

/**
 * Svi bodovi su pomnoženi ovim faktorom (od verzije 0.23.0; ranije 1). Stari rezultati
 * su pomnoženi istim faktorom: baza (0023_slozi_bodovi_x5.sql), lokalni rekord i sačuvana
 * partija (run.ts, SloziApp.ts).
 */
export const SCORE_SCALE = 5;

/** Bodovi po postavljenom polju. */
export const CELL_POINTS = SCORE_SCALE;

/** Bonus za brisanje: 1 linija = 50, 2 = 150, 3 = 300, 4 = 500… */
export function lineBonus(lines: number): number {
  return (10 * SCORE_SCALE * lines * (lines + 1)) / 2;
}

/** Osnovni bonus kad je tabla nakon brisanja potpuno prazna. */
export const PERFECT_CLEAR_BASE = 300 * SCORE_SCALE;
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

// ---------- Šansa za čistu tablu ----------

/**
 * Kad tabla nije prazna i postoji način da se jednim ili dva komada potpuno očisti,
 * nova trojka s ovom vjerovatnoćom sadrži baš te komade. Ostatak trojke je običan,
 * pa igrač i dalje mora sam vidjeti priliku (i redoslijed).
 */
export const PERFECT_TRAY_CHANCE = 0.5;
/** Iznad ove popunjenosti se ne traži (tada čista tabla s 1–2 komada ionako nije moguća). */
export const PERFECT_MAX_FILL = 0.45;
/** Najviše rješenja koje skupljamo prije izbora (dovoljno za raznolikost, a brzo). */
const PERFECT_MAX_SOLUTIONS = 60;

const isEmptyBoard = (b: Board) => b.every((v) => v === 0);

/** Najveća širina/visina oblika (najviše polja koje jedan komad doda u red ili kolonu). */
const MAX_SPAN = Math.max(...SHAPES.map((s) => Math.max(s.width, s.height)));

/** Popunjena polja i broj popunjenih po redu/koloni — računa se jednom po tabli. */
interface Counts {
  filled: number[];
  rowCnt: number[];
  colCnt: number[];
}

function countBoard(board: Board): Counts {
  const filled: number[] = [];
  const rowCnt = new Array<number>(BOARD_SIZE).fill(0);
  const colCnt = new Array<number>(BOARD_SIZE).fill(0);
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 0) continue;
    filled.push(i);
    rowCnt[Math.floor(i / BOARD_SIZE)]++;
    colCnt[i % BOARD_SIZE]++;
  }
  return { filled, rowCnt, colCnt };
}

/**
 * Da li jedan komad datog oblika može potpuno očistiti tablu.
 * Brzo: ne pravi nove table, nego broji popunjenost redova i kolona.
 */
export function clearsWith(board: Board, shape: Shape, counts: Counts = countBoard(board)): boolean {
  const { filled, rowCnt, colCnt } = counts;
  if (filled.length === 0 || filled.length + shape.cells.length < BOARD_SIZE) return false;
  const gone = (row: number, col: number) => rowCnt[row] === BOARD_SIZE || colCnt[col] === BOARD_SIZE;
  for (let r = 0; r <= BOARD_SIZE - shape.height; r++) {
    for (let c = 0; c <= BOARD_SIZE - shape.width; c++) {
      if (!canPlace(board, shape, r, c)) continue;
      for (const [dr, dc] of shape.cells) {
        rowCnt[r + dr]++;
        colCnt[c + dc]++;
      }
      let ok = true;
      for (let k = 0; ok && k < filled.length; k++) {
        const i = filled[k];
        ok = gone(Math.floor(i / BOARD_SIZE), i % BOARD_SIZE);
      }
      for (let k = 0; ok && k < shape.cells.length; k++) {
        ok = gone(r + shape.cells[k][0], c + shape.cells[k][1]);
      }
      for (const [dr, dc] of shape.cells) {
        rowCnt[r + dr]--;
        colCnt[c + dc]--;
      }
      if (ok) return true;
    }
  }
  return false;
}

/**
 * Brza provjera: svako popunjeno polje mora biti u redu ili koloni kojoj fali
 * najviše MAX_SPAN polja — inače ga jedan komad ne može obrisati.
 */
function mightClearWithOne({ filled, rowCnt, colCnt }: Counts): boolean {
  if (filled.length === 0) return false;
  return filled.every(
    (i) =>
      BOARD_SIZE - rowCnt[Math.floor(i / BOARD_SIZE)] <= MAX_SPAN ||
      BOARD_SIZE - colCnt[i % BOARD_SIZE] <= MAX_SPAN,
  );
}

/** Gornja granica provjera „može li ovaj oblik očistiti tablu“ po jednoj pretrazi. */
const PERFECT_MAX_CHECKS = 2500;

/**
 * Nizovi od jednog ili dva oblika kojima se tabla može potpuno očistiti
 * (komadi se postavljaju tim redoslijedom). Prazan niz ako ih nema.
 * Pretraga ima fiksnu gornju granicu posla (deterministički — ne zavisi od brzine uređaja).
 */
export function findPerfectClears(board: Board, limit: number = PERFECT_MAX_SOLUTIONS): Shape[][] {
  const found: Shape[][] = [];
  if (isEmptyBoard(board)) return found;
  const counts0 = countBoard(board);
  // Jedan komad
  for (const s of SHAPES) if (clearsWith(board, s, counts0)) found.push([s]);
  // Dva komada (svaki par oblika samo jednom)
  const pairs = new Set<string>();
  let checks = 0;
  for (const s1 of SHAPES) {
    for (let r = 0; r <= BOARD_SIZE - s1.height; r++) {
      for (let c = 0; c <= BOARD_SIZE - s1.width; c++) {
        if (!canPlace(board, s1, r, c)) continue;
        const [b1] = placeAndClear(board, s1, r, c);
        const counts1 = countBoard(b1);
        if (!mightClearWithOne(counts1)) continue;
        for (const s2 of SHAPES) {
          const key = `${s1.id}+${s2.id}`;
          if (pairs.has(key)) continue;
          if (++checks > PERFECT_MAX_CHECKS) return found;
          if (!clearsWith(b1, s2, counts1)) continue;
          pairs.add(key);
          found.push([s1, s2]);
          if (found.length >= limit) return found;
        }
      }
    }
  }
  return found;
}

/**
 * Popuni tačno zadana prazna polja s najviše `left` komada (bilo kojeg oblika).
 * Backtracking: prvo nepokriveno polje mora biti prvo polje nekog komada.
 */
function tileCells(cells: Set<number>, left: number, out: Shape[]): boolean {
  if (cells.size === 0) return true;
  if (left === 0) return false;
  let first = Infinity;
  for (const i of cells) if (i < first) first = i;
  const fr = Math.floor(first / BOARD_SIZE);
  const fc = first % BOARD_SIZE;
  for (const shape of SHAPES) {
    if (shape.cells.length > cells.size) continue;
    // Prvo polje oblika (redoslijed čitanja) ide na `first`
    const [ar, ac] = shape.cells[0];
    const r0 = fr - ar;
    const c0 = fc - ac;
    if (r0 < 0 || c0 < 0 || r0 + shape.height > BOARD_SIZE || c0 + shape.width > BOARD_SIZE) continue;
    const covered = shape.cells.map(([r, c]) => idx(r0 + r, c0 + c));
    if (!covered.every((i) => cells.has(i))) continue;
    for (const i of covered) cells.delete(i);
    out.push(shape);
    if (tileCells(cells, left - 1, out)) return true;
    out.pop();
    for (const i of covered) cells.add(i);
  }
  return false;
}

/** Svi redoslijedi niza (za ≤ 3 elementa). */
function permutations<T>(xs: readonly T[]): T[][] {
  if (xs.length <= 1) return [[...xs]];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));
}

/** Da li se oblici, nekim redoslijedom i na nekim mjestima, mogu postaviti tako da tabla bude čista. */
function clearsInSomeOrder(board: Board, shapes: readonly Shape[]): boolean {
  const go = (b: Board, rest: readonly Shape[]): boolean => {
    if (rest.length === 1) return clearsWith(b, rest[0]);
    const [s0, ...more] = rest;
    for (let r = 0; r <= BOARD_SIZE - s0.height; r++) {
      for (let c = 0; c <= BOARD_SIZE - s0.width; c++) {
        if (!canPlace(b, s0, r, c)) continue;
        const [nb] = placeAndClear(b, s0, r, c);
        if (!isEmptyBoard(nb) && go(nb, more)) return true;
      }
    }
    return false;
  };
  return permutations(shapes).some((order) => go(board, order));
}

/**
 * „Sastavljeno“ rješenje sa do TRAY_SIZE komada: biraju se redovi i kolone tako da je
 * svako popunjeno polje u nekom od njih, a prazna polja u njima se tačno popune komadima.
 * Kad su sve te linije pune, brišu se i tabla je čista. Rješenje se još provjeri pravim
 * postavljanjem (linije se brišu čim se napune, pa redoslijed može biti bitan).
 * Vraća oblike ili null.
 */
export function tiledClear(board: Board): Shape[] | null {
  const { filled } = countBoard(board);
  if (filled.length === 0) return null;
  const rows = [...new Set(filled.map((i) => Math.floor(i / BOARD_SIZE)))];
  // Svaki podskup redova; kolone su one koje trebaju za polja van tih redova
  for (let mask = 0; mask < 1 << rows.length; mask++) {
    const R = new Set(rows.filter((_, k) => mask & (1 << k)));
    const C = new Set(filled.filter((i) => !R.has(Math.floor(i / BOARD_SIZE))).map((i) => i % BOARD_SIZE));
    const empty = new Set<number>();
    for (let i = 0; i < board.length; i++) {
      if (board[i] !== 0) continue;
      if (R.has(Math.floor(i / BOARD_SIZE)) || C.has(i % BOARD_SIZE)) empty.add(i);
    }
    if (empty.size === 0 || empty.size > TRAY_SIZE * 9) continue;
    const shapes: Shape[] = [];
    if (tileCells(empty, TRAY_SIZE, shapes) && clearsInSomeOrder(board, shapes)) return shapes;
  }
  return null;
}

/**
 * Trojka „prilike za čistu tablu“: komadi jednog rješenja + nasumični ostatak,
 * izmiješani. null ako se ne desi (šansa) ili rješenja nema.
 */
function perfectTray(board: Board, rng: Rng, pool: readonly Weighted[]): Piece[] | null {
  if (isEmptyBoard(board) || boardFill(board) > PERFECT_MAX_FILL) return null;
  if (rng.next() >= PERFECT_TRAY_CHANCE) return null;
  const solutions = findPerfectClears(board);
  const tiled = tiledClear(board);
  if (tiled) solutions.push(tiled);
  if (solutions.length === 0) return null;
  const pick = solutions[rng.int(solutions.length)];
  const tray = pick.map((shape) => makePiece(rng, shape));
  while (tray.length < TRAY_SIZE) tray.push(makePiece(rng, pickWeighted(rng, pool)));
  // Izmiješaj da rješenje ne bude uvijek na istom mjestu
  return shuffle(tray, rng);
}

const MAX_REROLLS = 20;

/** Izmiješaj niz na mjestu (Fisher–Yates). */
function shuffle<T>(xs: T[], rng: Rng): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

/** Postavi oblik gdje briše najviše linija (kod izjednačenja nasumično). null ako ne staje. */
function placeBest(board: Board, shape: Shape, rng: Rng): Board | null {
  let bestLines = -1;
  let best: Board[] = [];
  for (let r = 0; r <= BOARD_SIZE - shape.height; r++) {
    for (let c = 0; c <= BOARD_SIZE - shape.width; c++) {
      if (!canPlace(board, shape, r, c)) continue;
      const [next, lines] = placeAndClear(board, shape, r, c);
      if (lines > bestLines) {
        bestLines = lines;
        best = [];
      }
      if (lines === bestLines) best.push(next);
    }
  }
  return best.length > 0 ? best[rng.int(best.length)] : null;
}

/**
 * Sastavi trojku koja sigurno ima rješenje: svaki komad se bira samo od oblika koji
 * stanu na tablu nakon prethodnih (uz brisanje linija), pa je sam redoslijed biranja rješenje.
 *
 * Uvijek uspije u pravoj partiji: poslije brisanja svaki red ima barem jedno prazno polje,
 * pa uvijek staje barem „dot“.
 */
function buildSolvableTray(board: Board, rng: Rng, pool: readonly Weighted[], first: Shape | null): Piece[] {
  const tray: Piece[] = [];
  let b = board;
  for (let k = 0; k < TRAY_SIZE; k++) {
    const fitting = pool.filter((w) => fitsAnywhere(b, w.shape));
    // Samo za potpuno punu tablu (nije moguća u partiji): ništa ne staje
    const shape = k === 0 && first ? first : pickWeighted(rng, fitting.length > 0 ? fitting : pool);
    tray.push(makePiece(rng, shape));
    b = placeBest(b, shape, rng) ?? b;
  }
  return shuffle(tray, rng); // da redoslijed u ladici ne odaje rješenje
}

/**
 * Nova trojka komada, prilagođena težini partije (vidi `difficulty.ts`).
 * Barem jedan komad uvijek staje. Skoro uvijek se i sva tri mogu postaviti nekim
 * redoslijedom (uz brisanje linija između); samo kasnije u partiji ta se provjera vrlo
 * rijetko preskoči (`uncheckedChance`), pa je nerješiva trojka moguća, ali izuzetno rijetka.
 * Na početku partije često ubacuje i komad koji sigurno briše liniju.
 * @param moves broj odigranih poteza (0 = početak partije)
 */
export function generateTray(board: Board, rng: Rng, moves: number = 0): Piece[] {
  const d = difficultyAt(moves, boardFill(board));
  const pool: Weighted[] = SHAPES.map((shape) => ({ shape, weight: scaledWeight(shape, d) }));
  const randomTray = () => Array.from({ length: TRAY_SIZE }, () => makePiece(rng, pickWeighted(rng, pool)));

  // Ponekad: prilika za čistu tablu (vidi PERFECT_TRAY_CHANCE)
  const perfect = perfectTray(board, rng, pool);
  if (perfect && traySolvable(board, perfect)) return perfect;

  const helper = rng.next() < d.helpChance ? pickHelperShape(board, rng, pool) : null;

  const unchecked = rng.next() < d.uncheckedChance;
  const accept = (tray: Piece[]) => (unchecked ? !isStuck(board, tray) : traySolvable(board, tray));

  for (let attempt = 0; attempt < MAX_REROLLS; attempt++) {
    const tray = randomTray();
    if (helper) tray[rng.int(TRAY_SIZE)] = makePiece(rng, helper);
    if (accept(tray)) return tray;
  }
  return buildSolvableTray(board, rng, pool, helper);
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
  const placementPoints = shape.cells.length * CELL_POINTS;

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
