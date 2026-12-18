/**
 * Stanje dvoboja kako ga šalje baza (tabela public.duels, migracija 0002_duels.sql).
 * Baza je „sudija“: ona generiše zadatke, prima odgovore, računa bodove i pomjera runde.
 * Klijent samo prikazuje stanje i šalje odgovore.
 */
import type { RpnItem } from './broj';
import { isTile, TILE_COUNT } from './slagalica';
import { isValidKey, PAIR_COUNT, type ParoviLink, type ParoviState } from './parovi';
import {
  COLS,
  FIELD_COUNT,
  type AsocLast,
  type AsocSolved,
  type AsocState,
} from './asocijacije';
import { parseKvizData, parseKvizResult, type KvizStageData, type KvizStageResult } from './kviz';
import { parseSkockoData, parseSkockoResult, type SkockoStageData, type SkockoStageResult } from './skocko';
import { parseRevans, type Revans } from './revans';

export type DuelStatus = 'waiting' | 'playing' | 'finished' | 'cancelled';
/**
 * ready    — čeka se da oba igrača pritisnu "Spreman sam!" (samo prije prve runde)
 * generate — runda čeka da domaćin pritisne „Izvuci…“ (rok = automatsko generisanje)
 * play     — igra se (od playFrom do deadline; prije playFrom se vrte brojevi)
 * reveal   — prikaz rezultata runde (do deadline)
 */
export type DuelPhase = 'ready' | 'generate' | 'play' | 'reveal';
const PHASES: DuelPhase[] = ['ready', 'generate', 'play', 'reveal'];

export interface BrojStageData {
  type: 'broj';
  numbers: number[];
  target: number;
}
export interface RijecStageData {
  type: 'rijec';
  /** 12 pločica (mala slova; dž/lj/nj kao jedna pločica). */
  letters: string[];
}
/** Parovi: javno stanje runde; mijenja se nakon svakog poteza (vidi logic/parovi.ts). */
export interface ParoviStageData extends ParoviState {
  type: 'parovi';
  pitanje: string;
  /** 8 lijevih pojmova, redom kojim se spajaju. */
  left: string[];
  /** 8 desnih pojmova, promiješano. */
  right: string[];
}
/** Asocijacije: javno stanje runde; mijenja se nakon svakog poteza (vidi logic/asocijacije.ts). */
export interface AsocStageData extends AsocState {
  type: 'asocijacije';
}
export type { KvizStageData, KvizStageResult } from './kviz';
export type { SkockoStageData, SkockoStageResult } from './skocko';
export type StageData =
  | BrojStageData
  | RijecStageData
  | ParoviStageData
  | AsocStageData
  | KvizStageData
  | SkockoStageData;

export interface BrojPlayerResult {
  rpn: RpnItem[] | null;
  value: number | null;
  points: number;
}
export interface BrojStageResult {
  type: 'broj';
  p1: BrojPlayerResult;
  p2: BrojPlayerResult;
}
export interface RijecPlayerResult {
  /** Riječ koju je server sastavio iz predanih pločica (null = ništa predano). */
  word: string | null;
  /** Broj pločica (slova); 0 ako riječ nije ispravna. */
  len: number;
  valid: boolean;
  points: number;
}
export interface RijecStageResult {
  type: 'rijec';
  host: Side;
  computer: { word: string | null; len: number };
  p1: RijecPlayerResult;
  p2: RijecPlayerResult;
}
export interface ParoviStageResult {
  type: 'parovi';
  host: Side;
  /** Tačan raspored: key[l] = indeks desnog pojma za lijevi pojam l. */
  key: number[];
  p1: { points: number };
  p2: { points: number };
}
export interface AsocStageResult {
  type: 'asocijacije';
  host: Side;
  /** Cijela tabla: 16 polja, 4 rješenja kolona i konačno rješenje. */
  fields: string[];
  cols: string[];
  final: string;
  p1: { points: number };
  p2: { points: number };
}
export type StageResult =
  | BrojStageResult
  | RijecStageResult
  | ParoviStageResult
  | AsocStageResult
  | KvizStageResult
  | SkockoStageResult;

export interface Duel {
  id: string;
  code: string;
  status: DuelStatus;
  p1: string;
  p2: string | null;
  p1Name: string;
  p2Name: string | null;
  stages: string[];
  stage: number;
  phase: DuelPhase;
  stageData: StageData | null;
  stageResult: StageResult | null;
  /** Rok trenutne faze (ms, sat servera): auto-generisanje / kraj igranja / kraj prikaza. */
  deadline: number | null;
  /** Kad prestaje vrtnja brojeva i počinje igranje (phase play). */
  playFrom: number | null;
  p1Submitted: boolean;
  p2Submitted: boolean;
  /** Pritisnuo "Spreman sam!" (phase ready). */
  p1Ready: boolean;
  p2Ready: boolean;
  p1Score: number;
  p2Score: number;
  /**
   * Bodovi po rundama: `[p1, p2]` po indeksu runde (migracija 0020). Runda bez zapisa = 0 : 0.
   * null = nepoznato (baza bez 0020 ili partija koja je počela prije nje).
   */
  stagePoints: Record<string, [number, number]> | null;
  winner: string | null;
  forfeitBy: string | null;
  /** Revanš poslije kraja (0044); null = baza još nema revanš. */
  revans: Revans | null;
  /** Vrijeme zadnje izmjene reda (ms) — služi kao verzija stanja. */
  updatedAt: number;
}

/**
 * Da li je `next` novije (ili isto) stanje od `cur`. Poruke mogu stići izvan reda
 * (Realtime vs. RPC odgovor), pa staro stanje ne smije pregaziti novo.
 * Jednako vrijeme se prihvata: više izmjena u istoj transakciji ima isti updated_at,
 * a stižu redom.
 */
export function isNewerOrSame(next: Duel, cur: Duel | null): boolean {
  if (!cur || cur.id !== next.id) return true;
  return next.updatedAt >= cur.updatedAt;
}

export type Side = 'p1' | 'p2';

/**
 * Domaćin runde (mora odgovarati public._duel_host): parne runde p1, neparne p2.
 * Domaćin pokreće generisanje i dobija bodove kad je rezultat isti.
 */
export function hostSide(stage: number): Side {
  return stage % 2 === 0 ? 'p1' : 'p2';
}

/**
 * Igre bez izvlačenja (mora odgovarati public._duel_wait_seconds): faza generate traje kratko
 * i runda kreće sama, bez domaćinovog „Izvuci…“.
 */
export const AUTO_START_TYPES: ReadonlySet<string> = new Set(['parovi', 'asocijacije', 'kviz', 'sifra']);
export const AUTO_START_MS = 5_000;
export const GENERATE_MS = 30_000;
export const isAutoStart = (type: string | undefined) => AUTO_START_TYPES.has(type ?? '');
/** Koliko traje faza generate za datu igru. */
export const generateMs = (type: string | undefined) => (isAutoStart(type) ? AUTO_START_MS : GENERATE_MS);

/** Kodovi soba: bez slova/brojeva koji se lako pomiješaju (0/O, 1/I/L). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 4;

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH);
}

export function isValidCode(code: string): boolean {
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c));
}

export function sideOf(duel: Duel, userId: string): Side | null {
  if (duel.p1 === userId) return 'p1';
  if (duel.p2 === userId) return 'p2';
  return null;
}

export function other(side: Side): Side {
  return side === 'p1' ? 'p2' : 'p1';
}

// ---------------------------------------------------------------------------
// Parsiranje (podaci dolaze iz mreže — provjeri oblik, ne vjeruj slijepo)
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>;

const isObj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): string | null => (typeof x === 'string' ? x : null);
const int = (x: unknown, d = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : d);
/**
 * Postgres vrijeme ("2026-11-28 03:40:00.123456+00", "…T…+00:00") → ms.
 * Neki preglednici (Safari) ne vole više od 3 decimale ni razmak umjesto "T".
 */
export function parseTime(x: unknown): number | null {
  if (typeof x !== 'string') return null;
  let s = x.trim().replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1');
  if (/[+-]\d{2}$/.test(s)) s += ':00';
  else if (!/(Z|[+-]\d{2}:?\d{2})$/.test(s)) s += 'Z';
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}
const time = parseTime;

/** text[] stiže kao JSON niz (RPC) ili ponekad kao "{a,b}" string. */
function strArray(x: unknown): string[] {
  if (Array.isArray(x)) return x.filter((s): s is string => typeof s === 'string');
  if (typeof x === 'string' && x.startsWith('{') && x.endsWith('}')) {
    return x.slice(1, -1).split(',').map((s) => s.replace(/^"|"$/g, '')).filter(Boolean);
  }
  return [];
}

const side = (x: unknown): Side | null => (x === 'p1' || x === 'p2' ? x : null);
const pairIdx = (x: unknown): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < PAIR_COUNT;

function parseLinks(x: unknown, allowTimeout: boolean): ParoviLink[] | null {
  if (!Array.isArray(x)) return null;
  const out: ParoviLink[] = [];
  for (const it of x) {
    if (!isObj(it)) return null;
    const by = side(it.by);
    const okR = pairIdx(it.r) || (allowTimeout && it.r === -1);
    if (!by || !pairIdx(it.l) || !okR) return null;
    out.push({ l: it.l, r: it.r as number, by });
  }
  return out;
}

function parseParoviData(x: Raw): ParoviStageData | null {
  const left = strArray(x.left);
  const right = strArray(x.right);
  const turn = side(x.turn);
  const links = parseLinks(x.links, false);
  const misses = parseLinks(x.misses, true);
  const cur = int(x.cur, -1);
  if (left.length !== PAIR_COUNT || right.length !== PAIR_COUNT) return null;
  if (!turn || !links || !misses || cur < 0 || cur > PAIR_COUNT) return null;
  return {
    type: 'parovi',
    pitanje: str(x.pitanje) ?? '',
    left,
    right,
    cur,
    turn,
    steal: x.steal === true,
    move: int(x.move),
    links,
    misses,
  };
}

function parseSolved(x: unknown): AsocSolved | null | undefined {
  if (x === null || x === undefined) return null;
  if (!isObj(x)) return undefined;
  const word = str(x.word);
  const by = side(x.by);
  if (word === null || !by) return undefined;
  return { word, by, pts: int(x.pts) };
}

const LAST_KINDS = ['open', 'guess', 'pass', 'timeout'];

function parseAsocLast(x: unknown): AsocLast | null {
  if (!isObj(x)) return null;
  const by = side(x.by);
  if (!by || !LAST_KINDS.includes(x.kind as string)) return null;
  const last: AsocLast = { by, kind: x.kind as AsocLast['kind'], target: int(x.target, -1) };
  if (typeof x.text === 'string') last.text = x.text;
  if (typeof x.ok === 'boolean') last.ok = x.ok;
  return last;
}

function parseAsocData(x: Raw): AsocStageData | null {
  if (!Array.isArray(x.fields) || x.fields.length !== FIELD_COUNT) return null;
  const fields = x.fields.map((f) => (typeof f === 'string' ? f : null));
  if (!Array.isArray(x.cols) || x.cols.length !== COLS) return null;
  const cols = x.cols.map(parseSolved);
  const final = parseSolved(x.final);
  const turn = side(x.turn);
  if (cols.some((c) => c === undefined) || final === undefined || !turn) return null;
  const left = isObj(x.left) ? x.left : {};
  return {
    type: 'asocijacije',
    fields,
    cols: cols as (AsocSolved | null)[],
    final,
    turn,
    opened: x.opened === true,
    move: int(x.move),
    left: { p1: int(left.p1), p2: int(left.p2) },
    last: parseAsocLast(x.last),
  };
}

export function parseStageData(x: unknown): StageData | null {
  if (isObj(x) && x.type === 'parovi') return parseParoviData(x);
  if (isObj(x) && x.type === 'asocijacije') return parseAsocData(x);
  if (isObj(x) && x.type === 'kviz') return parseKvizData(x, time);
  if (isObj(x) && x.type === 'sifra') return parseSkockoData(x);
  if (isObj(x) && x.type === 'rijec') {
    const letters = Array.isArray(x.letters) ? x.letters.filter(isTile) : [];
    return letters.length === TILE_COUNT ? { type: 'rijec', letters } : null;
  }
  if (!isObj(x) || x.type !== 'broj') return null;
  const numbers = Array.isArray(x.numbers) ? x.numbers.map((v) => int(v)) : [];
  if (numbers.length !== 6) return null;
  return { type: 'broj', numbers, target: int(x.target) };
}

function parseBrojPlayer(x: unknown): BrojPlayerResult {
  if (!isObj(x)) return { rpn: null, value: null, points: 0 };
  const rpn = Array.isArray(x.rpn) ? (x.rpn as RpnItem[]) : null;
  return {
    rpn,
    value: typeof x.value === 'number' ? x.value : null,
    points: int(x.points),
  };
}

function parseRijecPlayer(x: unknown): RijecPlayerResult {
  if (!isObj(x)) return { word: null, len: 0, valid: false, points: 0 };
  return { word: str(x.word), len: int(x.len), valid: x.valid === true, points: int(x.points) };
}

function parseStageResult(x: unknown): StageResult | null {
  if (isObj(x) && x.type === 'kviz') return parseKvizResult(x);
  if (isObj(x) && x.type === 'sifra') return parseSkockoResult(x);
  if (isObj(x) && x.type === 'asocijacije') {
    const fields = strArray(x.fields);
    const cols = strArray(x.cols);
    const final = str(x.final);
    if (fields.length !== FIELD_COUNT || cols.length !== COLS || final === null) return null;
    const pts = (p: unknown) => ({ points: isObj(p) ? int(p.points) : 0 });
    return { type: 'asocijacije', host: x.host === 'p2' ? 'p2' : 'p1', fields, cols, final, p1: pts(x.p1), p2: pts(x.p2) };
  }
  if (isObj(x) && x.type === 'parovi') {
    const key = Array.isArray(x.key) ? x.key.map((v) => int(v, -1)) : [];
    if (!isValidKey(key)) return null;
    const pts = (p: unknown) => ({ points: isObj(p) ? int(p.points) : 0 });
    return { type: 'parovi', host: x.host === 'p2' ? 'p2' : 'p1', key, p1: pts(x.p1), p2: pts(x.p2) };
  }
  if (isObj(x) && x.type === 'rijec') {
    const c = isObj(x.computer) ? x.computer : {};
    return {
      type: 'rijec',
      host: x.host === 'p2' ? 'p2' : 'p1',
      computer: { word: str(c.word), len: int(c.len) },
      p1: parseRijecPlayer(x.p1),
      p2: parseRijecPlayer(x.p2),
    };
  }
  if (!isObj(x) || x.type !== 'broj') return null;
  return { type: 'broj', p1: parseBrojPlayer(x.p1), p2: parseBrojPlayer(x.p2) };
}

function parseStagePoints(x: unknown): Duel['stagePoints'] {
  if (!isObj(x)) return null;
  const out: Record<string, [number, number]> = {};
  for (const [k, v] of Object.entries(x)) {
    if (!/^\d+$/.test(k) || !Array.isArray(v) || v.length !== 2 || !v.every(Number.isInteger)) return null;
    out[k] = [v[0], v[1]];
  }
  return out;
}

const STATUSES: DuelStatus[] = ['waiting', 'playing', 'finished', 'cancelled'];

/** Red iz baze (snake_case JSON) → Duel. null ako oblik nije ispravan. */
export function parseDuel(x: unknown): Duel | null {
  if (!isObj(x)) return null;
  const id = str(x.id);
  const p1 = str(x.p1);
  const status = str(x.status) as DuelStatus | null;
  if (!id || !p1 || !status || !STATUSES.includes(status)) return null;
  return {
    id,
    code: str(x.code) ?? '',
    status,
    p1,
    p2: str(x.p2),
    p1Name: str(x.p1_name) ?? '?',
    p2Name: str(x.p2_name),
    stages: strArray(x.stages),
    stage: int(x.stage),
    phase: PHASES.includes(x.phase as DuelPhase) ? (x.phase as DuelPhase) : 'play',
    stageData: parseStageData(x.stage_data),
    stageResult: parseStageResult(x.stage_result),
    deadline: time(x.deadline),
    playFrom: time(x.play_from),
    p1Submitted: x.p1_submitted === true,
    p2Submitted: x.p2_submitted === true,
    p1Ready: x.p1_ready === true,
    p2Ready: x.p2_ready === true,
    p1Score: int(x.p1_score),
    p2Score: int(x.p2_score),
    stagePoints: parseStagePoints(x.stage_points),
    winner: str(x.winner),
    forfeitBy: str(x.forfeit_by),
    revans: parseRevans(x),
    updatedAt: time(x.updated_at) ?? 0,
  };
}
