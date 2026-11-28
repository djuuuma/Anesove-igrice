/**
 * Ko ne zna, ne zna (`kviz`) — čista logika. Mora se poklapati sa SQL-om u
 * supabase/migrations/0015_kviz.sql (`_kviz_points`, oblik stage_data / stage_result).
 *
 * Tok runde: `intro` (uvodno odbrojavanje, pitanje se još ne zna) → za svako od 10 pitanja
 * `ask` (oba igrača odgovaraju, rok 10 s) → `show` (tačan odgovor 3 s) → … → `reveal`.
 * Bodovi po pitanju: prvi TAČAN odgovor +6, tačan ali sporiji 0, netačan −3, „Ne znam“ /
 * bez odgovora 0. Brzinu mjeri server (ms od početka pitanja); isti ms → domaćin.
 */
import type { Side } from './duel';

export const KVIZ_QUESTIONS = 10;
export const KVIZ_ANSWERS = 4;
export const KVIZ_ANSWER_SECONDS = 10;
export const KVIZ_SHOW_SECONDS = 3;
/** Kasni odgovori (mreža) se primaju još ovoliko nakon roka; klijent tada zove sync. */
export const KVIZ_GRACE_MS = 500;
export const KVIZ_FAST = 6;
export const KVIZ_WRONG = -3;
/** Izbor „Ne znam“. */
export const KVIZ_SKIP = -1;
/** Raspodjela težina u jednoj partiji: 4 laka, 4 srednja, 2 teška. */
export const KVIZ_MIX: Record<1 | 2 | 3, number> = { 1: 4, 2: 4, 3: 2 };

/** Odgovor igrača: c = 0..3 ili −1 („Ne znam“), ms = vrijeme od početka pitanja. */
export interface KvizPick {
  c: number;
  ms: number;
}

/** Kako se igrač vidi u otkrivanju pitanja. c/ms = null ako nije odgovorio. */
export interface KvizShown {
  c: number | null;
  ms: number | null;
  pts: number;
}

export interface KvizLast {
  correct: number;
  p1: KvizShown;
  p2: KvizShown;
}

export type KvizStep = 'intro' | 'ask' | 'show';

export interface KvizStageData {
  type: 'kviz';
  n: number;
  q: number;
  step: KvizStep;
  /** Serverski početak pitanja (ms); null u `intro`. */
  qFrom: number | null;
  kategorija: string | null;
  pitanje: string | null;
  odgovori: string[] | null;
  answered: Record<Side, boolean>;
  last: KvizLast | null;
  /** Bodovi po zatvorenom pitanju. */
  hist: Record<Side, number>[];
}

export interface KvizResultQuestion {
  pitanje: string;
  odgovori: string[];
  correct: number;
  p1: KvizShown;
  p2: KvizShown;
}

export interface KvizStageResult {
  type: 'kviz';
  host: Side;
  pitanja: KvizResultQuestion[];
  p1: { points: number };
  p2: { points: number };
}

const isRight = (p: KvizPick | null, correct: number) => p !== null && p.c === correct;
const isWrong = (p: KvizPick | null, correct: number) => p !== null && p.c >= 0 && p.c !== correct;

/** Bodovi jednog pitanja. Isto kao SQL `_kviz_points`. */
export function kvizPoints(
  correct: number,
  p1: KvizPick | null,
  p2: KvizPick | null,
  host: Side,
): Record<Side, number> {
  const r1 = isRight(p1, correct);
  const r2 = isRight(p2, correct);
  const out = { p1: 0, p2: 0 };
  if (r1 && r2) {
    const first: Side = p1!.ms < p2!.ms ? 'p1' : p2!.ms < p1!.ms ? 'p2' : host;
    out[first] = KVIZ_FAST;
  } else if (r1) out.p1 = KVIZ_FAST;
  else if (r2) out.p2 = KVIZ_FAST;
  if (isWrong(p1, correct)) out.p1 = KVIZ_WRONG;
  if (isWrong(p2, correct)) out.p2 = KVIZ_WRONG;
  return out;
}

/** Kako obojiti tačkicu napretka zatvorenog pitanja. */
export type KvizDot = 'p1' | 'p2' | 'minus' | 'none';

export function kvizDot(h: Record<Side, number>): KvizDot {
  if (h.p1 > 0) return 'p1';
  if (h.p2 > 0) return 'p2';
  if (h.p1 < 0 || h.p2 < 0) return 'minus';
  return 'none';
}

/** 2410 → „2,4 s“. */
export function formatMs(ms: number): string {
  const s = Math.max(0, ms) / 1000;
  return `${s.toFixed(1).replace('.', ',')} s`;
}

/** Zbir runde po igraču (iz `hist`). */
export function kvizTotals(hist: Record<Side, number>[]): Record<Side, number> {
  return hist.reduce((a, h) => ({ p1: a.p1 + h.p1, p2: a.p2 + h.p2 }), { p1: 0, p2: 0 });
}

/** Može li igrač još kliknuti odgovor (prema serverskom vremenu `now`). */
export function kvizCanAnswer(d: KvizStageData, me: Side, now: number, deadline: number | null): boolean {
  return (
    d.step === 'ask' &&
    !d.answered[me] &&
    d.qFrom !== null &&
    now >= d.qFrom &&
    (deadline === null || now < deadline)
  );
}

// ---------------------------------------------------------------------------
// Parsiranje (podaci dolaze iz mreže)
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

function parseShown(x: unknown): KvizShown | null {
  if (!isObj(x)) return null;
  const c = x.c === null || x.c === undefined ? null : x.c;
  const ms = x.ms === null || x.ms === undefined ? null : x.ms;
  if (c !== null && !(isInt(c) && c >= KVIZ_SKIP && c < KVIZ_ANSWERS)) return null;
  if (ms !== null && !(isInt(ms) && ms >= 0)) return null;
  if (!isInt(x.pts)) return null;
  return { c, ms, pts: x.pts };
}

function parseLast(x: unknown): KvizLast | null {
  if (!isObj(x) || !isInt(x.correct) || x.correct < 0 || x.correct >= KVIZ_ANSWERS) return null;
  const p1 = parseShown(x.p1);
  const p2 = parseShown(x.p2);
  return p1 && p2 ? { correct: x.correct, p1, p2 } : null;
}

function parseAnswers(x: unknown): string[] | null {
  if (!Array.isArray(x) || x.length !== KVIZ_ANSWERS || !x.every((s) => typeof s === 'string')) return null;
  return x as string[];
}

/**
 * stage_data tipa `kviz` → KvizStageData, ili null ako oblik ne valja.
 * `time` pretvara Postgres vrijeme u ms (parseTime iz duel.ts).
 */
export function parseKvizData(x: Raw, time: (v: unknown) => number | null): KvizStageData | null {
  const n = x.n;
  const q = x.q;
  const step = x.step;
  if (!isInt(n) || n < 1 || n > 20 || !isInt(q) || q < 0 || q >= n) return null;
  if (step !== 'intro' && step !== 'ask' && step !== 'show') return null;
  const answered = isObj(x.answered) ? x.answered : {};
  if (!Array.isArray(x.hist)) return null;
  const hist: Record<Side, number>[] = [];
  for (const h of x.hist) {
    if (!isObj(h) || !isInt(h.p1) || !isInt(h.p2)) return null;
    hist.push({ p1: h.p1, p2: h.p2 });
  }
  const data: KvizStageData = {
    type: 'kviz',
    n,
    q,
    step,
    qFrom: null,
    kategorija: typeof x.kategorija === 'string' ? x.kategorija : null,
    pitanje: null,
    odgovori: null,
    answered: { p1: answered.p1 === true, p2: answered.p2 === true },
    last: null,
    hist,
  };
  if (step === 'intro') return data;
  const qFrom = time(x.q_from);
  const odgovori = parseAnswers(x.odgovori);
  if (qFrom === null || typeof x.pitanje !== 'string' || !odgovori) return null;
  data.qFrom = qFrom;
  data.pitanje = x.pitanje;
  data.odgovori = odgovori;
  if (step === 'show') {
    data.last = parseLast(x.last);
    if (!data.last) return null;
  }
  return data;
}

/** stage_result tipa `kviz` → KvizStageResult, ili null. */
export function parseKvizResult(x: unknown): KvizStageResult | null {
  if (!isObj(x) || !Array.isArray(x.pitanja)) return null;
  const pitanja: KvizResultQuestion[] = [];
  for (const it of x.pitanja) {
    if (!isObj(it) || typeof it.pitanje !== 'string') return null;
    const odgovori = parseAnswers(it.odgovori);
    const p1 = parseShown(it.p1);
    const p2 = parseShown(it.p2);
    if (!odgovori || !p1 || !p2 || !isInt(it.correct) || it.correct < 0 || it.correct >= KVIZ_ANSWERS) return null;
    pitanja.push({ pitanje: it.pitanje, odgovori, correct: it.correct, p1, p2 });
  }
  const pts = (p: unknown) => ({ points: isObj(p) && isInt(p.points) ? p.points : 0 });
  return { type: 'kviz', host: x.host === 'p2' ? 'p2' : 'p1', pitanja, p1: pts(x.p1), p2: pts(x.p2) };
}
