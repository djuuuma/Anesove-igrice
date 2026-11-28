/**
 * Mini-igra „Parovi“ (ključ `parovi`): spoji 8 pojmova iz lijeve kolone s parom iz desne.
 *
 * Pravila (ista su i u bazi, migracija 0010_parovi.sql — drži ih usklađenim!):
 * - lijevi pojmovi idu redom odozgo nadolje (`cur` = 0..7, 8 = kraj),
 * - za svaki pojam prvo bira domaćin runde; tačno → +2 i ide se na sljedeći pojam,
 * - promašaj ili isteklo vrijeme → isti pojam odmah pokušava protivnik (`steal`), jednom;
 *   tačno → +2 protivniku, inače par ostaje nespojen; sljedeći pojam opet počinje domaćin,
 * - svaki potez traje najviše MOVE_SECONDS (i za domaćina i za preuzimanje),
 * - desni pojam koji je već spojen ne može se ponovo izabrati,
 * - `move` broji poteze; potez sa zastarjelim brojem server odbacuje (dupli tap).
 *
 * Tačan raspored (`key[l]` = indeks desnog pojma za lijevi `l`) je tajna servera do kraja runde.
 */
// Samo tip: duel.ts uvozi ovaj fajl za parsiranje, pa ne pravimo kružni uvoz vrijednosti.
import type { Side } from './duel';

const other = (s: Side): Side => (s === 'p1' ? 'p2' : 'p1');

export const PAIR_COUNT = 8;
export const PAIR_POINTS = 2;
/** Rok za jedan potez (s). SQL: _parovi_move_seconds(). */
export const MOVE_SECONDS = 12;

export interface ParoviLink {
  /** Indeks lijevog pojma. */
  l: number;
  /** Indeks desnog pojma; -1 = isteklo vrijeme (ništa izabrano). */
  r: number;
  by: Side;
}

/** Javni dio stanja runde (dio `stage_data`). */
export interface ParoviState {
  cur: number;
  turn: Side;
  steal: boolean;
  move: number;
  links: ParoviLink[];
  misses: ParoviLink[];
}

export function initialState(host: Side): ParoviState {
  return { cur: 0, turn: host, steal: false, move: 0, links: [], misses: [] };
}

export function isFinished(s: ParoviState): boolean {
  return s.cur >= PAIR_COUNT;
}

/** Da li je `key` permutacija 0..7. */
export function isValidKey(key: readonly number[]): boolean {
  if (key.length !== PAIR_COUNT) return false;
  const seen = new Set(key);
  return seen.size === PAIR_COUNT && key.every((k) => Number.isInteger(k) && k >= 0 && k < PAIR_COUNT);
}

/** Desni pojmovi koji se još mogu izabrati (nisu spojeni). */
export function availableRights(s: ParoviState): number[] {
  const used = new Set(s.links.map((x) => x.r));
  return Array.from({ length: PAIR_COUNT }, (_, i) => i).filter((i) => !used.has(i));
}

export interface PickResult {
  state: ParoviState;
  correct: boolean;
  /** Ko je dobio bodove ovim potezom (null = niko). */
  scorer: Side | null;
}

/**
 * Jedan potez igrača koji je na redu (`s.turn`). `right = null` znači isteklo vrijeme.
 * Vraća null za nedozvoljen potez (runda gotova, indeks van opsega, pojam već spojen).
 */
export function applyPick(
  s: ParoviState,
  key: readonly number[],
  host: Side,
  right: number | null,
): PickResult | null {
  if (isFinished(s)) return null;
  if (right !== null) {
    if (!Number.isInteger(right) || right < 0 || right >= PAIR_COUNT) return null;
    if (s.links.some((x) => x.r === right)) return null;
  }
  const by = s.turn;
  const correct = right !== null && key[s.cur] === right;
  const base = { ...s, move: s.move + 1 };

  if (correct) {
    return {
      state: { ...base, links: [...s.links, { l: s.cur, r: right, by }], cur: s.cur + 1, turn: host, steal: false },
      correct,
      scorer: by,
    };
  }
  const misses = [...s.misses, { l: s.cur, r: right ?? -1, by }];
  if (!s.steal) {
    // Promašio domaćin → isti pojam odmah dobija protivnik.
    return { state: { ...base, misses, turn: other(host), steal: true }, correct, scorer: null };
  }
  // Promašio i protivnik → par ostaje nespojen, sljedeći pojam počinje domaćin.
  return { state: { ...base, misses, cur: s.cur + 1, turn: host, steal: false }, correct, scorer: null };
}

/** Bodovi igrača u ovoj rundi. */
export function roundPoints(s: ParoviState, side: Side): number {
  return s.links.filter((x) => x.by === side).length * PAIR_POINTS;
}

/**
 * Referentno miješanje (server radi isto u SQL-u): lijeva kolona ostaje redom, desna se
 * miješa. Vraća desnu kolonu i ključ. `rand` vraća [0, 1).
 */
export function shuffleRound(
  pairs: readonly (readonly [string, string])[],
  rand: () => number = Math.random,
): { left: string[]; right: string[]; key: number[] } {
  const order = pairs.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  // order[pos] = lijevi indeks čiji je desni pojam na poziciji pos.
  const key = new Array<number>(pairs.length);
  order.forEach((l, pos) => (key[l] = pos));
  return { left: pairs.map((p) => p[0]), right: order.map((l) => pairs[l][1]), key };
}
