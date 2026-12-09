/**
 * Asocijacije (`asocijacije`) u grupnoj igri: N rundi na kraju partije, svako jednom domaćin.
 *
 * Pravila (ista su u bazi, 0036_sestoboj_grupa_asocijacije.sql — drži ih usklađenim!):
 * - domaćin i-te runde je igrač na mjestu i i igra prvi; ako je izašao, runda se preskače,
 * - red poteza: od igrača na potezu dalje po mjestima (kružno); igrači koji su izašli se preskaču,
 * - potez kao u dvoboju (logic/asocijacije.ts): otvori jedno polje pa po želji pogađaj; tačno →
 *   bodovi i isti igrač nastavlja (20 s), netačno / „Dalje“ → sljedeći (30 s),
 * - kad su sva polja otvorena, svaki igrač ima još GRUPA_ASOC_ATTEMPTS (1) potez; tačan odgovor
 *   ga ne troši; kad ga potroše svi aktivni, runda je gotova,
 * - bodovanje kao u dvoboju; igrač na potezu izađe → potez odmah ide sljedećem (`leave`).
 *
 * Igrači su mjesta (0..N-1): `turn`, `host`, `by` su brojevi, `left` je niz po mjestu.
 * `gone[i]` = igrač na mjestu i je izašao (iz `igraci[i].left`).
 */
import {
  allOpen,
  COLS,
  COLUMN_LETTERS,
  columnPoints,
  FIELD_COUNT,
  FINAL,
  fieldsOfCol,
  finalPoints,
  matchesAnswer,
  MAX_GUESS,
  normalizeAnswer,
  type AsocLastKind,
  type AsocSecret,
} from './asocijacije';

/** Potezi po igraču kad su sva polja otvorena (u dvoboju 2). SQL: _grupa_asoc_attempts(). */
export const GRUPA_ASOC_ATTEMPTS = 1;

export interface GrupaAsocSolved {
  word: string;
  /** Mjesto igrača koji je riješio. */
  by: number;
  pts: number;
}

export type GrupaAsocLastKind = AsocLastKind | 'leave';
export interface GrupaAsocLast {
  by: number;
  kind: GrupaAsocLastKind;
  /** open/timeout: otvoreno polje (-1 = ništa); guess: cilj 0..4; pass/leave: -1. */
  target: number;
  text?: string;
  ok?: boolean;
}

/** Javno stanje runde (`stage_data`). */
export interface GrupaAsocData {
  type: 'asocijacije';
  /** Domaćin runde (mjesto) — igra prvi i ima krunu. */
  host: number;
  turn: number;
  fields: (string | null)[];
  cols: (GrupaAsocSolved | null)[];
  final: GrupaAsocSolved | null;
  opened: boolean;
  move: number;
  /** Preostali potezi po mjestu kad su sva polja otvorena. */
  left: number[];
  last: GrupaAsocLast | null;
}

/** Kraj runde: cijela tabla i bodovi runde po mjestu. */
export interface GrupaAsocResult {
  type: 'asocijacije';
  host: number;
  fields: string[];
  cols: string[];
  final: string;
  igraci: { points: number }[];
}

// ---------------------------------------------------------------------------
// Runde partije
// ---------------------------------------------------------------------------

/** Indeks prve runde Asocijacija u spisku (−1 ako ih nema). */
export function firstAsocStage(stages: readonly string[]): number {
  return stages.indexOf('asocijacije');
}

/** Domaćin runde `stage` (mjesto), ili null ako to nije runda Asocijacija. */
export function asocHostOf(stages: readonly string[], stage: number): number | null {
  const first = firstAsocStage(stages);
  return first >= 0 && stages[stage] === 'asocijacije' ? stage - first : null;
}

/** „Asocijacije 2/4“: redni broj runde Asocijacija i ukupno. */
export function asocRoundLabel(stages: readonly string[], stage: number): string {
  const first = firstAsocStage(stages);
  const total = stages.filter((t) => t === 'asocijacije').length;
  return `${stage - first + 1}/${total}`;
}

export function grupaAsocInitial(n: number, host: number): GrupaAsocData {
  return {
    type: 'asocijacije',
    host,
    turn: host,
    fields: Array<string | null>(FIELD_COUNT).fill(null),
    cols: [null, null, null, null],
    final: null,
    opened: false,
    move: 0,
    left: Array<number>(n).fill(GRUPA_ASOC_ATTEMPTS),
    last: null,
  };
}

// ---------------------------------------------------------------------------
// Stanje runde (SQL: _grupa_asoc_*)
// ---------------------------------------------------------------------------

const isGone = (gone: readonly boolean[], seat: number) => gone[seat] ?? true;

export function isFinishedGrupa(s: GrupaAsocData, gone: readonly boolean[]): boolean {
  if (s.final !== null) return true;
  if (!allOpen(s)) return false;
  return !gone.some((g, i) => !g && (s.left[i] ?? 0) > 0);
}

export function mayGuessGrupa(s: GrupaAsocData, gone: readonly boolean[]): boolean {
  return !isFinishedGrupa(s, gone) && (s.opened || allOpen(s));
}

export function mayOpenGrupa(s: GrupaAsocData, gone: readonly boolean[]): boolean {
  return !isFinishedGrupa(s, gone) && !s.opened && !allOpen(s);
}

export function canGuessTargetGrupa(s: GrupaAsocData, gone: readonly boolean[], target: number): boolean {
  if (!mayGuessGrupa(s, gone)) return false;
  if (target === FINAL) return s.final === null;
  if (!Number.isInteger(target) || target < 0 || target >= COLS) return false;
  return s.cols[target] === null && fieldsOfCol(target).some((i) => s.fields[i] !== null);
}

/**
 * Sljedeći na potezu poslije `me`: prvi aktivni po redu sjedenja (kružno, `me` zadnji) koji —
 * kad su sva polja otvorena — još ima poteza. Nema nikoga → `me` (runda je tad gotova).
 */
export function nextTurn(s: GrupaAsocData, gone: readonly boolean[], me: number): number {
  const n = gone.length;
  const open = allOpen(s);
  for (let k = 1; k <= n; k++) {
    const seat = (me + k) % n;
    if (!isGone(gone, seat) && (!open || (s.left[seat] ?? 0) > 0)) return seat;
  }
  return me;
}

/**
 * Red poteza za traku „Red:“ — aktivni igrači od onoga na potezu dalje po mjestima. Kad su sva
 * polja otvorena, samo oni koji još imaju poteza (onaj na potezu je uvijek prvi).
 */
export function turnOrder(s: GrupaAsocData, gone: readonly boolean[]): number[] {
  const n = gone.length;
  const open = allOpen(s);
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    const seat = (s.turn + k) % n;
    if (isGone(gone, seat)) continue;
    if (k > 0 && open && (s.left[seat] ?? 0) <= 0) continue;
    out.push(seat);
  }
  return out;
}

/** Bodovi mjesta u rundi (SQL: _grupa_asoc_points). */
export function roundPointsGrupa(s: GrupaAsocData, seat: number): number {
  let pts = 0;
  for (const c of s.cols) if (c && c.by === seat) pts += c.pts;
  if (s.final && s.final.by === seat) pts += s.final.pts;
  return pts;
}

export interface GrupaAsocStep {
  state: GrupaAsocData;
  /** Bodovi koje je igrač na potezu dobio ovim potezom. */
  points: number;
  /** Isti igrač nastavlja (tačan odgovor / otvoreno polje). */
  hit: boolean;
}

/** Kraj poteza (SQL: _grupa_asoc_end_turn). Potez bez otvaranja troši pokušaj. */
function endTurn(s: GrupaAsocData, gone: readonly boolean[]): GrupaAsocData {
  const me = s.turn;
  const left = s.left.slice();
  if (!s.opened) left[me] = Math.max(0, (left[me] ?? 0) - 1);
  const mid = { ...s, left };
  return { ...mid, turn: nextTurn(mid, gone, me), opened: false };
}

export function applyOpenGrupa(
  s: GrupaAsocData,
  gone: readonly boolean[],
  secret: AsocSecret,
  field: number,
): GrupaAsocStep | null {
  if (!mayOpenGrupa(s, gone)) return null;
  if (!Number.isInteger(field) || field < 0 || field >= FIELD_COUNT || s.fields[field] !== null) return null;
  const fields = s.fields.slice();
  fields[field] = secret.fields[field];
  return {
    state: { ...s, fields, opened: true, move: s.move + 1, last: { by: s.turn, kind: 'open', target: field } },
    points: 0,
    hit: true,
  };
}

export function applyGuessGrupa(
  s: GrupaAsocData,
  gone: readonly boolean[],
  secret: AsocSecret,
  target: number,
  text: string,
): GrupaAsocStep | null {
  if (!canGuessTargetGrupa(s, gone, target)) return null;
  const guess = text.trim().slice(0, MAX_GUESS);
  if (normalizeAnswer(guess) === '') return null;
  const by = s.turn;
  const base = { ...s, move: s.move + 1 };
  const accepted = target === FINAL ? secret.final : secret.cols[target];
  if (!matchesAnswer(guess, accepted)) {
    return {
      state: endTurn({ ...base, last: { by, kind: 'guess', target, text: guess, ok: false } }, gone),
      points: 0,
      hit: false,
    };
  }
  const last: GrupaAsocLast = { by, kind: 'guess', target, text: guess, ok: true };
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

export function applyPassGrupa(s: GrupaAsocData, gone: readonly boolean[]): GrupaAsocStep | null {
  if (!mayGuessGrupa(s, gone)) return null;
  return {
    state: endTurn({ ...s, move: s.move + 1, last: { by: s.turn, kind: 'pass', target: -1 } }, gone),
    points: 0,
    hit: false,
  };
}

/** Istek roka: ako igrač mora otvoriti, otvori mu se `field` (server bira nasumično). */
export function applyTimeoutGrupa(
  s: GrupaAsocData,
  gone: readonly boolean[],
  secret: AsocSecret,
  field: number | null,
): GrupaAsocStep | null {
  if (isFinishedGrupa(s, gone)) return null;
  let cur = s;
  let target = -1;
  if (mayOpenGrupa(s, gone)) {
    if (field === null || field < 0 || field >= FIELD_COUNT || s.fields[field] !== null) return null;
    const fields = s.fields.slice();
    fields[field] = secret.fields[field];
    cur = { ...s, fields, opened: true };
    target = field;
  }
  return {
    state: endTurn({ ...cur, move: s.move + 1, last: { by: s.turn, kind: 'timeout', target } }, gone),
    points: 0,
    hit: false,
  };
}

/** Igrač na potezu je izašao (`gone` ga već ima): potez ide sljedećem (SQL: _grupa_asoc_leave_step). */
export function applyLeaveGrupa(s: GrupaAsocData, gone: readonly boolean[]): GrupaAsocData {
  return {
    ...s,
    turn: nextTurn(s, gone, s.turn),
    opened: false,
    move: s.move + 1,
    last: { by: s.turn, kind: 'leave', target: -1 },
  };
}

/** Šta je igrač riješio u rundi, za listu rezultata: „A, C, konačno“ (prazno = ništa). */
export function solvedText(s: GrupaAsocData, seat: number): string {
  const out: string[] = s.cols.flatMap((c, i) => (c && c.by === seat ? [COLUMN_LETTERS[i]] : []));
  if (s.final?.by === seat) out.push('konačno');
  return out.join(', ');
}

/**
 * Poredak runde po bodovima (isti bodovi = isto mjesto); igrači koji su izašli su na kraju.
 * Vraća mjesta redom za prikaz.
 */
export function rankAsocRound(points: readonly number[], left: readonly boolean[] = []): { i: number; place: number }[] {
  const order = points
    .map((p, i) => ({ p, i, gone: left[i] === true }))
    .sort((x, y) => Number(x.gone) - Number(y.gone) || y.p - x.p || x.i - y.i);
  return order.map(({ i, p, gone }) => ({
    i,
    place: 1 + order.filter((o) => Number(o.gone) < Number(gone) || (o.gone === gone && o.p > p)).length,
  }));
}

// ---------------------------------------------------------------------------
// Parsiranje (stage_data / stage_result iz baze)
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const seatOk = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < 6;
const int = (x: unknown, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? Math.trunc(x) : d);
const LAST_KINDS: readonly string[] = ['open', 'guess', 'pass', 'timeout', 'leave'];

function parseSolved(x: unknown): GrupaAsocSolved | null | undefined {
  if (x === null || x === undefined) return null;
  if (!isObj(x) || typeof x.word !== 'string' || !seatOk(x.by)) return undefined;
  return { word: x.word, by: x.by, pts: int(x.pts) };
}

function parseLast(x: unknown): GrupaAsocLast | null {
  if (!isObj(x) || !seatOk(x.by) || !LAST_KINDS.includes(x.kind as string)) return null;
  const last: GrupaAsocLast = { by: x.by, kind: x.kind as GrupaAsocLastKind, target: int(x.target, -1) };
  if (typeof x.text === 'string') last.text = x.text;
  if (typeof x.ok === 'boolean') last.ok = x.ok;
  return last;
}

export function parseGrupaAsocData(x: unknown): GrupaAsocData | null {
  if (!isObj(x) || x.type !== 'asocijacije') return null;
  if (!Array.isArray(x.fields) || x.fields.length !== FIELD_COUNT) return null;
  if (!Array.isArray(x.cols) || x.cols.length !== COLS) return null;
  if (!seatOk(x.turn) || !seatOk(x.host) || !Array.isArray(x.left)) return null;
  const cols = x.cols.map(parseSolved);
  const final = parseSolved(x.final);
  if (cols.some((c) => c === undefined) || final === undefined) return null;
  return {
    type: 'asocijacije',
    host: x.host,
    turn: x.turn,
    fields: x.fields.map((f) => (typeof f === 'string' ? f : null)),
    cols: cols as (GrupaAsocSolved | null)[],
    final,
    opened: x.opened === true,
    move: int(x.move),
    left: x.left.map((v) => int(v)),
    last: parseLast(x.last),
  };
}

export function parseGrupaAsocResult(x: unknown): GrupaAsocResult | null {
  if (!isObj(x) || x.type !== 'asocijacije') return null;
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);
  const fields = strs(x.fields);
  const cols = strs(x.cols);
  if (fields.length !== FIELD_COUNT || cols.length !== COLS || typeof x.final !== 'string') return null;
  if (!seatOk(x.host) || !Array.isArray(x.igraci)) return null;
  return {
    type: 'asocijacije',
    host: x.host,
    fields,
    cols,
    final: x.final,
    igraci: x.igraci.map((r) => ({ points: isObj(r) ? int(r.points) : 0 })),
  };
}
