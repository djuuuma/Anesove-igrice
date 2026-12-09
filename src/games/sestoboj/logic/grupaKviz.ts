/**
 * Ko ne zna, ne zna (`kviz`) u grupnoj igri — pravila koja računa baza
 * (supabase/migrations/0030_sestoboj_grupa_kviz.sql). **SQL i TS moraju se poklapati.**
 *
 * 15 pitanja (6/6/3 po težini), svi odgovaraju istovremeno. Najbrži TAČAN odgovor +6 (isti ms →
 * svi najbrži +6), sporiji tačni 0, netačan −3, „Ne znam“ / bez odgovora 0. Pitanje traje 10 s
 * ili dok ne odgovore svi aktivni; zatim se 4 s prikazuju tačan odgovor i odgovori svih igrača.
 * Za vrijeme pitanja `igraci[].submitted` znači „odgovorio na ovo pitanje“.
 */
// Samo tipovi: PGlite test (scripts/sql-tests/grupa-kviz.mjs) uvozi ovaj fajl direktno u Node.
import type { KvizPick, KvizStep } from './kviz';

/** Iste vrijednosti kao KVIZ_* u logic/kviz.ts (dvoboj). */
const KVIZ_ANSWERS = 4;
const KVIZ_FAST = 6;
const KVIZ_WRONG = -3;
const KVIZ_SKIP = -1;

export const GRUPA_KVIZ_QUESTIONS = 15;
/** Raspodjela težina: 6 lakih, 6 srednjih, 3 teška. */
export const GRUPA_KVIZ_MIX: Record<1 | 2 | 3, number> = { 1: 6, 2: 6, 3: 3 };
/** Prikaz tačnog odgovora (_grupa_kviz_show_seconds). */
export const GRUPA_KVIZ_SHOW_SECONDS = 4;

/** Odgovor jednog igrača na zatvorenom pitanju. c/ms = null ako nije odgovorio (ili je izašao). */
export interface GrupaKvizShown {
  c: number | null;
  ms: number | null;
  pts: number;
}

export interface GrupaKvizLast {
  correct: number;
  /** Po mjestu. */
  igraci: GrupaKvizShown[];
}

export interface GrupaKvizData {
  type: 'kviz';
  n: number;
  q: number;
  step: KvizStep;
  /** Serverski početak pitanja (ms); null u `intro`. */
  qFrom: number | null;
  kategorija: string | null;
  pitanje: string | null;
  odgovori: string[] | null;
  last: GrupaKvizLast | null;
  /** Bodovi po zatvorenom pitanju i mjestu. */
  hist: number[][];
}

/**
 * Bodovi jednog pitanja po mjestu (SQL `_grupa_kviz_points`). `picks[i]` = odgovor igrača na
 * mjestu i, ili null (nije odgovorio / izašao).
 */
export function scoreKvizGrupa(correct: number, picks: readonly (KvizPick | null)[]): number[] {
  const right = picks.filter((p): p is KvizPick => p !== null && p.c === correct);
  const best = right.length ? Math.min(...right.map((p) => p.ms)) : null;
  return picks.map((p) => {
    if (p === null) return 0;
    if (p.c === correct) return p.ms === best ? KVIZ_FAST : 0;
    return p.c >= 0 ? KVIZ_WRONG : 0;
  });
}

/** Tačkica napretka zatvorenog pitanja: ko je uzeo +6 (jedan ili više), ili samo minusi / ništa. */
export type GrupaKvizDot = { kind: 'won'; seats: number[] } | { kind: 'minus' } | { kind: 'none' };

export function kvizDotGrupa(h: readonly number[]): GrupaKvizDot {
  const seats = h.map((p, i) => (p > 0 ? i : -1)).filter((i) => i >= 0);
  if (seats.length) return { kind: 'won', seats };
  return h.some((p) => p < 0) ? { kind: 'minus' } : { kind: 'none' };
}

/** 2370 → „2,37 s“ (dvije decimale, decimalni zarez). */
export function formatMs2(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(2).replace('.', ',')} s`;
}

/** Zbir runde po mjestu (iz `hist`). */
export function kvizTotalsGrupa(hist: readonly number[][], n: number): number[] {
  const out = Array.from({ length: n }, () => 0);
  for (const h of hist) h.forEach((p, i) => (out[i] = (out[i] ?? 0) + p));
  return out;
}

/** Može li igrač još kliknuti odgovor (prema serverskom vremenu `now`). */
export function grupaKvizCanAnswer(
  d: GrupaKvizData,
  answered: boolean,
  now: number,
  deadline: number | null,
): boolean {
  return d.step === 'ask' && !answered && d.qFrom !== null && now >= d.qFrom && (deadline === null || now < deadline);
}

// ---------------------------------------------------------------------------
// Parsiranje (podaci dolaze iz mreže)
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

function parseShown(x: unknown): GrupaKvizShown | null {
  if (!isObj(x)) return null;
  const c = x.c === null || x.c === undefined ? null : x.c;
  const ms = x.ms === null || x.ms === undefined ? null : x.ms;
  if (c !== null && !(isInt(c) && c >= KVIZ_SKIP && c < KVIZ_ANSWERS)) return null;
  if (ms !== null && !(isInt(ms) && ms >= 0)) return null;
  if (!isInt(x.pts)) return null;
  return { c, ms, pts: x.pts };
}

function parseLast(x: unknown): GrupaKvizLast | null {
  if (!isObj(x) || !isInt(x.correct) || x.correct < 0 || x.correct >= KVIZ_ANSWERS || !Array.isArray(x.igraci)) {
    return null;
  }
  const igraci: GrupaKvizShown[] = [];
  for (const r of x.igraci) {
    const s = parseShown(r);
    if (!s) return null;
    igraci.push(s);
  }
  return { correct: x.correct, igraci };
}

function parseAnswers(x: unknown): string[] | null {
  if (!Array.isArray(x) || x.length !== KVIZ_ANSWERS || !x.every((s) => typeof s === 'string')) return null;
  return x as string[];
}

/**
 * stage_data grupnog kviza → GrupaKvizData, ili null ako oblik ne valja.
 * `time` pretvara Postgres vrijeme u ms (parseTime iz duel.ts).
 */
export function parseGrupaKvizData(x: unknown, time: (v: unknown) => number | null): GrupaKvizData | null {
  if (!isObj(x) || x.type !== 'kviz') return null;
  const { n, q, step } = x;
  if (!isInt(n) || n < 1 || n > 30 || !isInt(q) || q < 0 || q >= n) return null;
  if (step !== 'intro' && step !== 'ask' && step !== 'show') return null;
  if (!Array.isArray(x.hist)) return null;
  const hist: number[][] = [];
  for (const h of x.hist) {
    if (!Array.isArray(h) || !h.every(isInt)) return null;
    hist.push(h as number[]);
  }
  const data: GrupaKvizData = {
    type: 'kviz',
    n,
    q,
    step,
    qFrom: null,
    kategorija: typeof x.kategorija === 'string' ? x.kategorija : null,
    pitanje: null,
    odgovori: null,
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
