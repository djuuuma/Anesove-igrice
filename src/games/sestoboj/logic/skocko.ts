/**
 * Skocko (`sifra`) — pogađanje skrivene kombinacije od 4 znaka (6 mogućih, smiju se ponavljati).
 *
 * Igrač na potezu (domaćin runde) ima 6 pokušaja; ako ne pogodi (ili mu istekne vrijeme),
 * protivnik dobija jedan, 7. pokušaj. Sudija je baza (0010_skocko.sql): `_skocko_feedback` i
 * `_skocko_points` tamo MORAJU davati isto što i funkcije ispod.
 */

/** Broj različitih znakova (indeksi 0..5: srce, pik, baklava, tref, zvijezda, kruna). */
export const SYMBOL_COUNT = 6;
/** Dužina kombinacije. */
export const COMBO_LENGTH = 4;
/** Pokušaji igrača na potezu; 7. pokušaj dobija protivnik. */
export const HOST_ATTEMPTS = 6;
export const OPPONENT_ATTEMPT = HOST_ATTEMPTS + 1;
/** Vrijeme za igrača na potezu i za protivnikov 7. pokušaj (SQL: _duel_play_seconds, _skocko_extra_seconds). */
export const HOST_PLAY_MS = 60_000;
export const OPPONENT_PLAY_MS = 15_000;

export interface Feedback {
  /** Znakovi na pravom mjestu (crveni krugovi). */
  red: number;
  /** Znakovi koji postoje, ali na drugom mjestu (žuti krugovi). */
  yellow: number;
}

export function isValidCombo(x: unknown): x is number[] {
  return (
    Array.isArray(x) &&
    x.length === COMBO_LENGTH &&
    x.every((v) => Number.isInteger(v) && v >= 0 && v < SYMBOL_COUNT)
  );
}

/**
 * Crveni = isti znak na istom mjestu. Žuti = zajednički znakovi (po znaku najmanje od dva
 * brojanja) minus crveni. Redoslijed krugova ne odaje pozicije.
 */
export function feedback(secret: readonly number[], guess: readonly number[]): Feedback {
  let red = 0;
  const cs = new Array<number>(SYMBOL_COUNT).fill(0);
  const cg = new Array<number>(SYMBOL_COUNT).fill(0);
  for (let i = 0; i < COMBO_LENGTH; i++) {
    if (secret[i] === guess[i]) red++;
    cs[secret[i]]++;
    cg[guess[i]]++;
  }
  let common = 0;
  for (let k = 0; k < SYMBOL_COUNT; k++) common += Math.min(cs[k], cg[k]);
  return { red, yellow: common - red };
}

/** Bodovi za pogodak u pokušaju `attempt` (1..7): 1–4 → 20, 5 → 15, 6 → 10, 7 (protivnik) → 10. */
export function pointsFor(attempt: number): number {
  if (attempt >= 1 && attempt <= 4) return 20;
  if (attempt === 5) return 15;
  if (attempt === 6 || attempt === OPPONENT_ATTEMPT) return 10;
  return 0;
}

// ---------------------------------------------------------------------------
// Stanje runde iz baze (stage_data / stage_result)
// ---------------------------------------------------------------------------

type Side = 'p1' | 'p2';

export interface SkockoGuess extends Feedback {
  by: Side;
  combo: number[];
}

/** Javno stanje: pokušaji redom; `turn` = ko pogađa (domaćin, pa protivnik za 7. pokušaj). */
export interface SkockoStageData {
  type: 'sifra';
  turn: 'host' | 'opponent';
  guesses: SkockoGuess[];
}

export interface SkockoStageResult {
  type: 'sifra';
  host: Side;
  secret: number[];
  /** Ko je pogodio (null = niko). */
  solvedBy: Side | null;
  /** U kojem pokušaju (1..6 domaćin, 7 protivnik). */
  attempt: number | null;
  p1: { points: number };
  p2: { points: number };
}

type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const count = (x: unknown) => (Number.isInteger(x) && (x as number) >= 0 && (x as number) <= COMBO_LENGTH ? (x as number) : 0);

function parseGuess(x: unknown): SkockoGuess | null {
  if (!isObj(x) || !isValidCombo(x.combo) || (x.by !== 'p1' && x.by !== 'p2')) return null;
  return { by: x.by, combo: x.combo, red: count(x.red), yellow: count(x.yellow) };
}

export function parseSkockoData(x: Raw): SkockoStageData | null {
  if (!Array.isArray(x.guesses) || x.guesses.length > OPPONENT_ATTEMPT) return null;
  const guesses = x.guesses.map(parseGuess);
  if (guesses.some((g) => g === null)) return null;
  return { type: 'sifra', turn: x.turn === 'opponent' ? 'opponent' : 'host', guesses: guesses as SkockoGuess[] };
}

export function parseSkockoResult(x: Raw): SkockoStageResult | null {
  if (!isValidCombo(x.secret)) return null;
  const pts = (p: unknown) => ({ points: isObj(p) && typeof p.points === 'number' ? p.points : 0 });
  return {
    type: 'sifra',
    host: x.host === 'p2' ? 'p2' : 'p1',
    secret: x.secret,
    solvedBy: x.solved_by === 'p1' || x.solved_by === 'p2' ? x.solved_by : null,
    attempt: typeof x.attempt === 'number' ? x.attempt : null,
    p1: pts(x.p1),
    p2: pts(x.p2),
  };
}

/**
 * Raspored na tabli: 7 redova (0..5 domaćin, 6 protivnikov pokušaj). Domaćinu je možda isteklo
 * vrijeme prije 6. pokušaja, pa protivnikov pokušaj uvijek ide u zadnji red.
 */
export function boardRows(data: SkockoStageData, host: Side): (SkockoGuess | null)[] {
  const rows: (SkockoGuess | null)[] = new Array(OPPONENT_ATTEMPT).fill(null);
  let r = 0;
  for (const g of data.guesses) {
    if (g.by === host) {
      if (r < HOST_ATTEMPTS) rows[r++] = g;
    } else rows[HOST_ATTEMPTS] = g;
  }
  return rows;
}

/** Red koji se trenutno popunjava (null = niko ne pogađa). */
export function activeRow(data: SkockoStageData, host: Side): number | null {
  if (data.turn === 'opponent') return boardRows(data, host)[HOST_ATTEMPTS] ? null : HOST_ATTEMPTS;
  const n = data.guesses.filter((g) => g.by === host).length;
  return n < HOST_ATTEMPTS ? n : null;
}
