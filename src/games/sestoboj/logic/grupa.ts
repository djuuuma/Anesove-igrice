/**
 * Grupna igra (2–6 igrača): pravila koja računa baza (supabase/migrations/0029_sestoboj_grupe.sql;
 * kviz: 0030_sestoboj_grupa_kviz.sql + logic/grupaKviz.ts; Skocko: 0032_sestoboj_grupa_skocko.sql
 * + logic/grupaSkocko.ts; Parovi: 0034_sestoboj_grupa_parovi.sql + logic/grupaParovi.ts;
 * Asocijacije: 0036_sestoboj_grupa_asocijacije.sql + logic/grupaAsocijacije.ts).
 * Ovdje su ista pravila u TS-u — za prikaz i testove. **SQL i TS moraju se poklapati.**
 */
import type { RpnItem } from './broj';
import { parseStageData, parseTime, type StageData } from './duel';
import { parseGrupaAsocData, parseGrupaAsocResult, type GrupaAsocData, type GrupaAsocResult } from './grupaAsocijacije';
import { parseGrupaKvizData, type GrupaKvizData } from './grupaKviz';
import { parseGrupaParoviData, parseGrupaParoviResult, type GrupaParoviData, type GrupaParoviResult } from './grupaParovi';
import { parseGrupaSkockoData, parseGrupaSkockoResult, type GrupaSkockoData, type GrupaSkockoResult } from './grupaSkocko';
import { COMPUTER_BEAT_BONUS, COMPUTER_EQUAL_BONUS, LONGER_BONUS } from './slagalica';
import { parseRevans, type Revans } from './revans';

export const GRUPA_MIN_PLAYERS = 2;
export const GRUPA_MAX_PLAYERS = 6;
/** Soba koja ovoliko čeka bez početka se otkazuje (_grupa_lobby_interval). */
export const GRUPA_LOBBY_MS = 15 * 60_000;
/** Moj broj: bodovi za sve koji su najbliže cilju. */
export const GRUPA_BROJ_POINTS = 10;

/**
 * Runde grupne partije za n igrača (_grupa_stages; kviz od 0031, Skocko od 0033, Parovi od 0035,
 * Asocijacije × n od 0037 — domaćin i-te runde Asocijacija je igrač na mjestu i).
 */
export function grupaStages(n: number): string[] {
  return ['rijec', 'rijec', 'broj', 'broj', 'sifra', 'parovi', 'kviz', ...Array<string>(Math.max(0, n)).fill('asocijacije')];
}

export interface GrupaRijecScore {
  /** Bodovi po mjestu. */
  points: number[];
  /** Najduža ispravna riječ (null = niko nema ispravnu). */
  best: number | null;
  /** Bonus prema računaru za one s najdužom riječi: 0, 3 ili 6. */
  computerBonus: number;
}

/**
 * Slagalica u grupi. `lens[i]` = dužina ispravne riječi igrača na mjestu i (null = nema ispravnu
 * riječ, nije predao ili je izašao). Svako dobija svoja slova; svi s najdužom riječi još
 * +6 i +3 / +6 ako je ta riječ jednako duga / duža od računarove.
 */
export function scoreRijecGrupa(lens: readonly (number | null)[], computerLen: number): GrupaRijecScore {
  const valid = lens.filter((l): l is number => l !== null);
  const best = valid.length ? Math.max(...valid) : null;
  const computerBonus =
    best === null ? 0 : best > computerLen ? COMPUTER_BEAT_BONUS : best === computerLen ? COMPUTER_EQUAL_BONUS : 0;
  const points = lens.map((l) => (l === null ? 0 : l === best ? l + LONGER_BONUS + computerBonus : l));
  return { points, best, computerBonus };
}

/**
 * Moj broj u grupi. `values[i]` = vrijednost izraza igrača na mjestu i (null = neispravan izraz,
 * nije predao ili je izašao). 10 bodova svima koji su najbliže cilju, ostali 0.
 */
export function scoreBrojGrupa(values: readonly (number | null)[], target: number): number[] {
  const dist = values.map((v) => (v === null ? null : Math.abs(target - v)));
  const valid = dist.filter((d): d is number => d !== null);
  const near = valid.length ? Math.min(...valid) : null;
  return dist.map((d) => (d !== null && d === near ? GRUPA_BROJ_POINTS : 0));
}

export interface GrupaStanding {
  id: string;
  score: number;
  left: boolean;
}

/**
 * Pobjednik partije (_grupa_finish): jedini aktivni igrač s najviše bodova. Izjednačenje za
 * prvo mjesto, ili manje od 2 aktivna igrača (prijevremeni kraj) → null.
 */
export function grupaWinner(players: readonly GrupaStanding[], endedEarly = false): string | null {
  if (endedEarly) return null;
  const active = players.filter((p) => !p.left);
  if (!active.length) return null;
  const best = Math.max(...active.map((p) => p.score));
  const top = active.filter((p) => p.score === best);
  return top.length === 1 ? top[0].id : null;
}

/**
 * Mjesta na kraju: isti bodovi = isto mjesto (1, 1, 3…), redom po bodovima. Igrači koji su
 * izašli su na kraju liste, iza svih aktivnih.
 */
export function grupaPlaces(players: readonly GrupaStanding[]): { id: string; place: number }[] {
  const order = [...players].sort((a, b) => Number(a.left) - Number(b.left) || b.score - a.score);
  return order.map((p) => ({
    id: p.id,
    place: 1 + order.filter((q) => Number(q.left) < Number(p.left) || (q.left === p.left && q.score > p.score)).length,
  }));
}

// ---------------------------------------------------------------------------
// Red tabele `grupe` (javno stanje partije) — parsiranje kao parseDuel u duel.ts
// ---------------------------------------------------------------------------

export type GrupaStatus = 'waiting' | 'playing' | 'finished' | 'cancelled';
export type GrupaPhase = 'lobby' | 'generate' | 'play' | 'reveal';

export interface GrupaIgrac {
  id: string;
  name: string;
  /** Mjesto 0..5 = indeks u nizu (određuje boju). */
  seat: number;
  score: number;
  ready: boolean;
  submitted: boolean;
  left: boolean;
}

export interface GrupaRijecRes {
  word: string | null;
  len: number;
  valid: boolean;
  points: number;
}
export interface GrupaBrojRes {
  rpn: RpnItem[] | null;
  value: number | null;
  points: number;
}
export type GrupaStageResult =
  | { type: 'rijec'; computer: { word: string | null; len: number }; igraci: GrupaRijecRes[] }
  | { type: 'broj'; igraci: GrupaBrojRes[] }
  | GrupaSkockoResult
  | GrupaParoviResult
  | GrupaAsocResult;

export interface Grupa {
  id: string;
  code: string;
  status: GrupaStatus;
  owner: string;
  igraci: GrupaIgrac[];
  stages: string[];
  stage: number;
  phase: GrupaPhase;
  /** Zadatak runde za Slagalicu i Moj broj (null za kviz, Skocko, Parove i Asocijacije — oni imaju svoja polja). */
  stageData: StageData | null;
  /** Stanje grupnog kviza (drugačiji oblik nego u dvoboju: odgovori i bodovi po mjestu). */
  kviz: GrupaKvizData | null;
  /** Skocko: javni napredak po mjestu (svoju tablu igrač dobija iz RPC-a, `moje`). */
  skocko: GrupaSkockoData | null;
  /** Parovi: pojmovi i javni napredak po mjestu (svoju tablu igrač dobija iz RPC-a, `moje`). */
  parovi: GrupaParoviData | null;
  /** Asocijacije: javno stanje runde (red poteza po mjestima). */
  asoc: GrupaAsocData | null;
  stageResult: GrupaStageResult | null;
  /** Bodovi po rundi i mjestu: {"0": [14, 14, 0]}. */
  stagePoints: Record<string, number[]>;
  playFrom: number | null;
  deadline: number | null;
  winner: string | null;
  endedEarly: boolean;
  /** Revanš poslije kraja (0044); null = baza još nema revanš. */
  revans: Revans | null;
  createdAt: number;
  updatedAt: number;
}

type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): string | null => (typeof x === 'string' ? x : null);
const num = (x: unknown, d = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const STATUSES: GrupaStatus[] = ['waiting', 'playing', 'finished', 'cancelled'];
const PHASES: GrupaPhase[] = ['lobby', 'generate', 'play', 'reveal'];

function strArray(x: unknown): string[] {
  if (Array.isArray(x)) return x.filter((s): s is string => typeof s === 'string');
  if (typeof x === 'string' && x.startsWith('{') && x.endsWith('}')) {
    return x.slice(1, -1).split(',').map((s) => s.replace(/^"|"$/g, '')).filter(Boolean);
  }
  return [];
}

function parseIgraci(x: unknown): GrupaIgrac[] {
  if (!Array.isArray(x)) return [];
  return x.filter(isObj).map((p, i) => ({
    id: str(p.id) ?? '',
    name: str(p.name) ?? '?',
    seat: i,
    score: num(p.score),
    ready: p.ready === true,
    submitted: p.submitted === true,
    left: p.left === true,
  }));
}

function parseResult(x: unknown): GrupaStageResult | null {
  if (!isObj(x) || !Array.isArray(x.igraci)) return null;
  const rows = x.igraci.map((r) => (isObj(r) ? r : {}));
  if (x.type === 'rijec') {
    const c = isObj(x.computer) ? x.computer : {};
    return {
      type: 'rijec',
      computer: { word: str(c.word), len: num(c.len) },
      igraci: rows.map((r) => ({ word: str(r.word), len: num(r.len), valid: r.valid === true, points: num(r.points) })),
    };
  }
  if (x.type === 'sifra') return parseGrupaSkockoResult(x);
  if (x.type === 'parovi') return parseGrupaParoviResult(x);
  if (x.type === 'asocijacije') return parseGrupaAsocResult(x);
  if (x.type === 'broj') {
    return {
      type: 'broj',
      igraci: rows.map((r) => ({
        rpn: Array.isArray(r.rpn) ? (r.rpn as RpnItem[]) : null,
        value: typeof r.value === 'number' ? r.value : null,
        points: num(r.points),
      })),
    };
  }
  return null;
}

function parsePoints(x: unknown): Record<string, number[]> {
  if (!isObj(x)) return {};
  const out: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(x)) if (Array.isArray(v)) out[k] = v.map((n) => num(n));
  return out;
}

export function parseGrupa(x: unknown): Grupa | null {
  if (!isObj(x)) return null;
  const id = str(x.id);
  const owner = str(x.owner);
  const status = str(x.status) as GrupaStatus | null;
  if (!id || !owner || !status || !STATUSES.includes(status)) return null;
  const isKviz = isObj(x.stage_data) && x.stage_data.type === 'kviz';
  const isSkocko = isObj(x.stage_data) && x.stage_data.type === 'sifra';
  const isParovi = isObj(x.stage_data) && x.stage_data.type === 'parovi';
  const isAsoc = isObj(x.stage_data) && x.stage_data.type === 'asocijacije';
  return {
    id,
    code: str(x.code) ?? '',
    status,
    owner,
    igraci: parseIgraci(x.igraci),
    stages: strArray(x.stages),
    stage: num(x.stage),
    phase: PHASES.includes(x.phase as GrupaPhase) ? (x.phase as GrupaPhase) : 'lobby',
    stageData: isKviz || isSkocko || isParovi || isAsoc ? null : parseStageData(x.stage_data),
    kviz: isKviz ? parseGrupaKvizData(x.stage_data, parseTime) : null,
    skocko: isSkocko ? parseGrupaSkockoData(x.stage_data) : null,
    parovi: isParovi ? parseGrupaParoviData(x.stage_data) : null,
    asoc: isAsoc ? parseGrupaAsocData(x.stage_data) : null,
    stageResult: parseResult(x.stage_result),
    stagePoints: parsePoints(x.stage_points),
    playFrom: parseTime(x.play_from),
    deadline: parseTime(x.deadline),
    winner: str(x.winner),
    endedEarly: x.ended_early === true,
    revans: parseRevans(x),
    createdAt: parseTime(x.created_at) ?? 0,
    updatedAt: parseTime(x.updated_at) ?? 0,
  };
}

/** Zakašnjela poruka ne smije pregaziti novije stanje (isto vrijeme se prihvata). */
export function isNewerOrSameGrupa(next: Grupa, cur: Grupa | null): boolean {
  if (!cur || cur.id !== next.id) return true;
  return next.updatedAt >= cur.updatedAt;
}

/** Moje mjesto u partiji (null ako nisam u njoj). */
export function seatOf(g: Grupa, userId: string | null): number | null {
  const i = userId ? g.igraci.findIndex((p) => p.id === userId) : -1;
  return i >= 0 ? i : null;
}

/** Može li osnivač pokrenuti partiju (bar 2 igrača, svi ostali spremni). */
export function canStart(g: Grupa): boolean {
  return g.igraci.length >= GRUPA_MIN_PLAYERS && g.igraci.every((p) => p.id === g.owner || p.ready);
}

/** Broj kolona semafora: 2 → 2, 3 → 3, 4 → 2×2, 5–6 → 3. */
export function boardColumns(n: number): number {
  return n === 4 ? 2 : Math.min(3, Math.max(2, n));
}

/** Inicijal za kružić igrača. */
export function initial(name: string): string {
  return (name.trim()[0] ?? '?').toLocaleUpperCase('bs');
}
