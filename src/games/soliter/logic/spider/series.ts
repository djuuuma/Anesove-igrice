import { isCount, isDuration, readObject } from '../validate';
import type { Suits } from './cards';
import { isMove, isWon, linkCount, replay, type SpiderMove, type SpiderState } from './game';
import { seriesTotal, stagePoints, type WonStage } from './score';

/** Povećaj ako se promijeni oblik zapisa, podjela, pravila poteza ili bodovanje. */
export const SPIDER_RUN_VERSION = 2;

/** Po etapi. */
export const MAX_UNDOS = 2;
/** Savjeti na početku niza; dobijene etape donose još (`stageHints`), a neiskorišteni se prenose. */
export const START_HINTS = 5;
/** Najviše savjeta za jednu dobijenu etapu. */
export const MAX_STAGE_HINTS = 5;

/** Savjeti za dobijenu etapu `stage`: 1. etapa +2, 2. +3, 3. +4, a od 4. po +5. */
export const stageHints = (stage: number) => Math.min(stage + 1, MAX_STAGE_HINTS);

/**
 * Niz etapa. Trenutna etapa = `won.length + 1`. Bodovi se ne pamte, nego se računaju iz
 * dobijenih etapa i ponovljenih poteza trenutne.
 */
export interface SpiderRun {
  v: typeof SPIDER_RUN_VERSION;
  won: WonStage[];
  seed: number;
  moves: SpiderMove[];
  undos: number;
  /** Savjeti na raspolaganju na početku ove etape. */
  hintBank: number;
  /** Savjeti iskorišteni u ovoj etapi. */
  hints: number;
  activeMs: number;
  /** Rekord kad je niz počeo, i da li je „Novi rekord!“ već prikazan. */
  bestAtStart: number;
  recordShown: boolean;
  /** Samo mod „Spider 2 boje“; zapis Spidera s jednom bojom ostaje isti kao ranije. */
  suits?: 2;
}

/** Etapa je započeta prvim potezom ili savjetom. */
export const stageStarted = (r: Pick<SpiderRun, 'moves' | 'undos' | 'hints'>) =>
  r.moves.length > 0 || r.undos > 0 || r.hints > 0;

/** Najviše savjeta koje niz može imati u ovoj etapi. */
export function maxHintBank(wonStages: number) {
  let bank = START_HINTS;
  for (let stage = 1; stage <= wonStages; stage++) bank += stageHints(stage);
  return bank;
}

export const hintsLeft = (r: Pick<SpiderRun, 'hintBank' | 'hints'>) => r.hintBank - r.hints;

/** Poništen potez se i dalje broji, pa poništavanje ne smanjuje broj poteza. */
export const moveCount = (r: Pick<SpiderRun, 'moves' | 'undos'>) => r.moves.length + r.undos;

export const runTotal = (run: SpiderRun, state: SpiderState) =>
  seriesTotal(run.won, stagePoints(run.won.length + 1, linkCount(state)));

/** Vrijeme cijelog niza. */
export const seriesMs = (won: readonly WonStage[], activeMs = 0) =>
  won.reduce((sum, w) => sum + w.activeMs, activeMs);

/** Upiši dobijenu etapu i pripremi sljedeću (nova podjela, sve ispočetka osim bodova i rekorda). */
export function nextStage(run: SpiderRun, seed: number): SpiderRun {
  return {
    ...run,
    won: [...run.won, { activeMs: run.activeMs, moves: moveCount(run) }],
    seed,
    moves: [],
    undos: 0,
    hintBank: hintsLeft(run) + stageHints(run.won.length + 1),
    hints: 0,
    activeMs: 0,
  };
}

export const serializeSpider = (run: SpiderRun) => JSON.stringify(run);

const isWonStage = (x: unknown): x is WonStage => {
  if (typeof x !== 'object' || x === null) return false;
  const { activeMs, moves } = x as Record<string, unknown>;
  return isDuration(activeMs) && isCount(moves) && moves > 0;
};

/**
 * Vraća null za sve što nije ispravan, započet niz s nedovršenom etapom i tim brojem boja
 * (zapis jednog moda se ne može učitati u drugom).
 */
export function parseSpider(
  raw: string | null,
  suits: Suits = 1,
): { run: SpiderRun; state: SpiderState } | null {
  const data = readObject(raw);
  if (!data) return null;
  const { v, won, seed, moves, undos, activeMs, bestAtStart, recordShown } = data;
  if ((v !== 1 && v !== SPIDER_RUN_VERSION) || !Number.isSafeInteger(seed)) return null;
  if ((data.suits ?? 1) !== suits) return null;
  if (!Array.isArray(won) || !won.every(isWonStage)) return null;
  if (!Array.isArray(moves) || !moves.every(isMove)) return null;
  if (!isCount(undos) || undos > MAX_UNDOS || !isCount(data.hints)) return null;
  // Stari zapis (10 savjeta po etapi) dobije savjete po novom pravilu.
  const hintBank = v === 1 ? maxHintBank(won.length) : data.hintBank;
  if (!isCount(hintBank) || hintBank > maxHintBank(won.length)) return null;
  const hints = v === 1 ? Math.min(data.hints, hintBank) : data.hints;
  if (hints > hintBank) return null;
  if (!isDuration(activeMs) || !isCount(bestAtStart) || typeof recordShown !== 'boolean') return null;

  const run: SpiderRun = {
    v: SPIDER_RUN_VERSION,
    won: won.map((w) => ({ activeMs: w.activeMs, moves: w.moves })),
    seed: seed as number,
    moves,
    undos,
    hintBank,
    hints,
    activeMs,
    bestAtStart,
    recordShown,
    ...(suits === 2 ? { suits } : {}),
  };
  // Nova etapa bez poteza se čuva, ali ne i netaknuta prva.
  if (run.won.length === 0 && !stageStarted(run)) return null;
  const state = replay(run.seed, run.moves, suits);
  if (!state || isWon(state)) return null;
  return { run, state };
}
