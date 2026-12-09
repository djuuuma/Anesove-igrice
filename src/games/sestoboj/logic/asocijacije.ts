/**
 * Mini-igra „Asocijacije“ (ključ `asocijacije`): 4 kolone (A–D) po 4 polja i konačno rješenje.
 *
 * Pravila (ista su i u bazi, migracija 0013_asocijacije.sql — drži ih usklađenim!):
 * - prvi igra domaćin runde; potez = otvori JEDNO polje (dok ima zatvorenih), pa po želji
 *   pogađaj rješenje kolone (u kojoj je otvoreno barem jedno polje) ili konačno rješenje,
 * - tačno → bodovi, kolona se otvori, isti igrač nastavlja pogađati (ne otvara novo polje),
 * - netačno ili „Dalje“ → potez prelazi na protivnika,
 * - kad su sva polja otvorena, svaki igrač ima još ATTEMPTS poteza (samo pogađanje); tačan
 *   odgovor ne troši pokušaj; kad oba potroše pokušaje, runda je gotova,
 * - kolona = 2 + broj njenih neotvorenih polja; konačno = 5 + bodovi svih neriješenih kolona,
 * - istek roka: ako igrač nije otvorio polje, otvori mu se nasumično polje; potez prelazi dalje,
 * - `move` broji poteze; zahtjev sa zastarjelim brojem server odbacuje (dupli tap).
 *
 * Polja su indeksi 0..15: kolona = floor(i / 4), red = i % 4 (A1..A4, B1..B4, …).
 * Cilj pogađanja: 0..3 = kolona, FINAL (4) = konačno rješenje.
 */
// Samo tip: duel.ts uvozi ovaj fajl za parsiranje, pa ne pravimo kružni uvoz vrijednosti.
import type { Side } from './duel';

const other = (s: Side): Side => (s === 'p1' ? 'p2' : 'p1');

export const COLS = 4;
export const ROWS = 4;
export const FIELD_COUNT = COLS * ROWS;
export const FINAL = 4;
export const COLUMN_POINTS = 2;
export const FINAL_POINTS = 5;
/** Pokušaja po igraču kad su sva polja otvorena. */
export const ATTEMPTS = 2;
/** Rok poteza (s). SQL: _asoc_turn_seconds(). */
export const TURN_SECONDS = 30;
/** Rok nakon tačnog odgovora (s). SQL: _asoc_hit_seconds(). */
export const HIT_SECONDS = 20;
/** Najduži odgovor koji server prima. */
export const MAX_GUESS = 30;
export const COLUMN_LETTERS = ['A', 'B', 'C', 'D'] as const;

// ---------------------------------------------------------------------------
// Provjera odgovora (SQL: _asoc_norm / _asoc_match)
// ---------------------------------------------------------------------------

/**
 * Svodi odgovor na oblik za poređenje: mala slova, bez „kukica“ (č ć → c, š → s, ž → z,
 * đ → dj, dž → dz), bez razmaka i znakova. „Djed Mraz“ i „djedmraz“ su isto.
 */
export function normalizeAnswer(text: string): string {
  return text
    .toLocaleLowerCase('bs')
    .replaceAll('đ', 'dj')
    .replace(/[čć]/g, 'c')
    .replaceAll('š', 's')
    .replaceAll('ž', 'z')
    .replace(/[^a-z0-9]/g, '');
}

/** Odgovori kraći od ovoga prihvataju se samo kao tačan oblik (ili iz liste `prihvata`). */
export const STEM_MIN = 5;
/** Koliko slova smije imati nastavak dopisan na osnovu riječi (kuća → kućni, kralj → kralja). */
export const STEM_EXTRA = 3;

/** Osnova riječi za blago prihvatanje oblika: bez zadnjeg samoglasnika. */
export function answerStem(normalized: string): string | null {
  if (normalized.length < STEM_MIN) return null;
  return /[aeiou]$/.test(normalized) ? normalized.slice(0, -1) : normalized;
}

/**
 * Da li je `guess` tačan odgovor? `accepted` = [rješenje, ...prihvata].
 * Tačno je ako se (normalizovano) poklapa s nekim oblikom iz liste, ili ako počinje
 * osnovom glavnog rješenja i ima najviše STEM_EXTRA slova više od nje.
 */
export function matchesAnswer(guess: string, accepted: readonly string[]): boolean {
  const g = normalizeAnswer(guess);
  if (g.length === 0) return false;
  const forms = accepted.map(normalizeAnswer);
  if (forms.includes(g)) return true;
  const stem = answerStem(forms[0] ?? '');
  return stem !== null && g.startsWith(stem) && g.length - stem.length <= STEM_EXTRA;
}

// ---------------------------------------------------------------------------
// Stanje runde
// ---------------------------------------------------------------------------

export interface AsocSolved {
  /** Rješenje (prvi oblik iz liste). */
  word: string;
  by: Side;
  pts: number;
}

export type AsocLastKind = 'open' | 'guess' | 'pass' | 'timeout';
/** Zadnji potez — za animaciju i da protivnik vidi šta je ukucano. */
export interface AsocLast {
  by: Side;
  kind: AsocLastKind;
  /** open/timeout: otvoreno polje (-1 = ništa); guess: cilj 0..4. */
  target: number;
  text?: string;
  ok?: boolean;
}

/** Javni dio stanja runde (dio `stage_data`). */
export interface AsocState {
  /** 16 polja: tekst otvorenog polja ili null. */
  fields: (string | null)[];
  /** Riješene kolone (null = još nije). */
  cols: (AsocSolved | null)[];
  final: AsocSolved | null;
  turn: Side;
  /** Igrač na potezu je već otvorio polje u ovom potezu. */
  opened: boolean;
  move: number;
  /** Preostali pokušaji kad su sva polja otvorena. */
  left: Record<Side, number>;
  last: AsocLast | null;
}

/** Tajni dio (server): sadržaj table i prihvaćeni oblici. */
export interface AsocSecret {
  fields: string[];
  /** Za svaku kolonu [rješenje, ...oblici]. */
  cols: string[][];
  /** [rješenje, ...oblici]. */
  final: string[];
}

export function initialState(host: Side): AsocState {
  return {
    fields: Array<string | null>(FIELD_COUNT).fill(null),
    cols: [null, null, null, null],
    final: null,
    turn: host,
    opened: false,
    move: 0,
    left: { p1: ATTEMPTS, p2: ATTEMPTS },
    last: null,
  };
}

export const colOf = (field: number) => Math.floor(field / ROWS);
export const fieldsOfCol = (col: number) => Array.from({ length: ROWS }, (_, r) => col * ROWS + r);

/** Samo tabla (polja i rješenja) — dijele je dvoboj i grupna igra (logic/grupaAsocijacije.ts). */
export interface AsocBoardLike {
  fields: readonly (string | null)[];
  cols: readonly unknown[];
}

export function allOpen(s: Pick<AsocBoardLike, 'fields'>): boolean {
  return s.fields.every((f) => f !== null);
}

export function isFinished(s: AsocState): boolean {
  return s.final !== null || (allOpen(s) && s.left.p1 <= 0 && s.left.p2 <= 0);
}

/** Smije li igrač na potezu sada pogađati (već otvorio polje, ili su sva otvorena). */
export function mayGuess(s: AsocState): boolean {
  return !isFinished(s) && (s.opened || allOpen(s));
}

/** Smije li igrač na potezu sada otvoriti polje. */
export function mayOpen(s: AsocState): boolean {
  return !isFinished(s) && !s.opened && !allOpen(s);
}

/** Može li se cilj (0..3 kolona, 4 konačno) uopšte pogađati u ovom stanju. */
export function canGuessTarget(s: AsocState, target: number): boolean {
  if (!mayGuess(s)) return false;
  if (target === FINAL) return s.final === null;
  if (!Number.isInteger(target) || target < 0 || target >= COLS) return false;
  return s.cols[target] === null && fieldsOfCol(target).some((i) => s.fields[i] !== null);
}

/** Bodovi za kolonu u trenutnom stanju: 2 + njena neotvorena polja. */
export function columnPoints(s: Pick<AsocBoardLike, 'fields'>, col: number): number {
  return COLUMN_POINTS + fieldsOfCol(col).filter((i) => s.fields[i] === null).length;
}

/** Bodovi za konačno rješenje: 5 + bodovi svih neriješenih kolona. */
export function finalPoints(s: AsocBoardLike): number {
  let pts = FINAL_POINTS;
  for (let c = 0; c < COLS; c++) if (s.cols[c] === null) pts += columnPoints(s, c);
  return pts;
}

/** Bodovi igrača u ovoj rundi. */
export function roundPoints(s: AsocState, side: Side): number {
  let pts = 0;
  for (const c of s.cols) if (c && c.by === side) pts += c.pts;
  if (s.final && s.final.by === side) pts += s.final.pts;
  return pts;
}

export interface StepResult {
  state: AsocState;
  /** Bodovi koje je igrač na potezu dobio ovim potezom. */
  points: number;
  /** Isti igrač nastavlja (tačan odgovor) → rok HIT_SECONDS; inače novi potez → TURN_SECONDS. */
  hit: boolean;
}

/**
 * Kraj poteza igrača `s.turn`. Potez bez otvaranja (sva polja već otvorena) troši pokušaj.
 * Sljedeći je protivnik, osim ako je potrošio pokušaje (tada opet isti igrač).
 */
function endTurn(s: AsocState): AsocState {
  const me = s.turn;
  const left = { ...s.left };
  if (!s.opened) left[me] = Math.max(0, left[me] - 1);
  let turn = other(me);
  if (allOpen(s) && left[turn] <= 0) turn = me;
  return { ...s, turn, opened: false, left };
}

/** Otvori polje `field`. null = nedozvoljeno (nije red za otvaranje, polje već otvoreno…). */
export function applyOpen(s: AsocState, secret: AsocSecret, field: number): StepResult | null {
  if (!mayOpen(s)) return null;
  if (!Number.isInteger(field) || field < 0 || field >= FIELD_COUNT || s.fields[field] !== null) return null;
  const fields = s.fields.slice();
  fields[field] = secret.fields[field];
  return {
    state: { ...s, fields, opened: true, move: s.move + 1, last: { by: s.turn, kind: 'open', target: field } },
    points: 0,
    hit: true,
  };
}

/** Pogađanje cilja `target` (0..3 kolona, 4 konačno). null = nedozvoljeno. */
export function applyGuess(s: AsocState, secret: AsocSecret, target: number, text: string): StepResult | null {
  if (!canGuessTarget(s, target)) return null;
  const guess = text.trim().slice(0, MAX_GUESS);
  if (normalizeAnswer(guess) === '') return null;
  const by = s.turn;
  const base = { ...s, move: s.move + 1 };
  const accepted = target === FINAL ? secret.final : secret.cols[target];
  if (!matchesAnswer(guess, accepted)) {
    return {
      state: endTurn({ ...base, last: { by, kind: 'guess', target, text: guess, ok: false } }),
      points: 0,
      hit: false,
    };
  }
  const last: AsocLast = { by, kind: 'guess', target, text: guess, ok: true };
  if (target === FINAL) {
    const pts = finalPoints(s);
    return { state: { ...base, final: { word: secret.final[0], by, pts }, last }, points: pts, hit: true };
  }
  const pts = columnPoints(s, target);
  const fields = s.fields.slice();
  for (const i of fieldsOfCol(target)) fields[i] = secret.fields[i];
  const cols = s.cols.slice();
  cols[target] = { word: secret.cols[target][0], by, pts };
  return { state: { ...base, fields, cols, last }, points: pts, hit: true };
}

/** „Dalje“ — kraj poteza bez (daljnjeg) pogađanja. Dozvoljeno tek kad se smije pogađati. */
export function applyPass(s: AsocState): StepResult | null {
  if (!mayGuess(s)) return null;
  return {
    state: endTurn({ ...s, move: s.move + 1, last: { by: s.turn, kind: 'pass', target: -1 } }),
    points: 0,
    hit: false,
  };
}

/**
 * Istekao rok poteza. Ako igrač nije otvorio polje (a ima zatvorenih), otvori mu se `field`
 * (server bira nasumično zatvoreno polje). Zatim potez prelazi dalje.
 */
export function applyTimeout(s: AsocState, secret: AsocSecret, field: number | null): StepResult | null {
  if (isFinished(s)) return null;
  let cur = s;
  let target = -1;
  if (mayOpen(s)) {
    if (field === null || field < 0 || field >= FIELD_COUNT || s.fields[field] !== null) return null;
    const fields = s.fields.slice();
    fields[field] = secret.fields[field];
    cur = { ...s, fields, opened: true };
    target = field;
  }
  return {
    state: endTurn({ ...cur, move: s.move + 1, last: { by: s.turn, kind: 'timeout', target } }),
    points: 0,
    hit: false,
  };
}
