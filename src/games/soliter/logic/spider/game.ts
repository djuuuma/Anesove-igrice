import { Rng } from '../../../../lib/rng';
import { KING, RANKS } from '../cards';
import type { Column } from '../game';
import { CARD_COUNT, rankOf, spiderSuit, type Suits } from './cards';

export const COLUMNS = 10;
export const RUNS = 8;
/** Veza u jednom završenom nizu od kralja do asa. */
export const RUN_LINKS = RANKS - 1;

/** U špilu i kolonama je gornja (sljedeća) karta posljednja. Završeni nizovi idu od kralja do asa. */
export interface SpiderState {
  stock: number[];
  columns: Column[];
  completed: number[][];
  /** Dvije boje (mod „Spider 2 boje“); bez polja su sve karte pik, kao ranije. */
  suits?: 2;
}

export const suitsOf = (s: SpiderState): Suits => s.suits ?? 1;

export type SpiderMove =
  /** Po jedna karta na svaku kolonu. */
  | { t: 'deal' }
  | { t: 'move'; from: number; count: number; to: number };

/** Zadnjih `count` karata kolone `i`. */
export interface SpiderSource {
  i: number;
  count: number;
}

/** Isto miješanje za jednu i dvije boje; boja zavisi samo od kompleta karte. */
export function deal(seed: number, suits: Suits = 1): SpiderState {
  const rng = new Rng(seed);
  const deck = Array.from({ length: CARD_COUNT }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const columns: Column[] = [];
  let at = 0;
  for (let i = 0; i < COLUMNS; i++) {
    const down = i < 4 ? 5 : 4;
    columns.push({ down: deck.slice(at, at + down), up: [deck[at + down]] });
    at += down + 1;
  }
  return { stock: deck.slice(at), columns, completed: [], ...(suits === 2 ? { suits } : {}) };
}

/** Karta smije na kartu za jedan veću, bilo koje boje. */
const fits = (onto: number, card: number) => rankOf(onto) === rankOf(card) + 1;

/** Veza: karta na karti za jedan većoj iste boje. Samo veze čine niz koji se prenosi i boduje. */
export const linked = (upper: number, lower: number, suits: Suits = 1) =>
  fits(upper, lower) && spiderSuit(upper, suits) === spiderSuit(lower, suits);

/** Koliko zadnjih otvorenih karata čini niz iste boje (toliko se može prenijeti). */
export function runLength(up: readonly number[], suits: Suits = 1): number {
  if (up.length === 0) return 0;
  let n = 1;
  while (n < up.length && linked(up[up.length - n - 1], up[up.length - n], suits)) n++;
  return n;
}

/** Veze na stolu i u završenim nizovima (najviše 96). Zatvorene karte se ne broje. */
export function linkCount(s: SpiderState): number {
  const suits = suitsOf(s);
  let n = s.completed.length * RUN_LINKS;
  for (const { up } of s.columns) {
    for (let i = 1; i < up.length; i++) if (linked(up[i - 1], up[i], suits)) n++;
  }
  return n;
}

export const isWon = (s: SpiderState) => s.completed.length === RUNS;

/**
 * Dijeli se dok ima karata u špilu, i kad su neke kolone prazne: nova karta tada padne na
 * prazno mjesto. (Ranije su sve kolone morale biti popunjene; stari zapisi i dalje važe,
 * jer je svako tadašnje dijeljenje dozvoljeno i sada.)
 */
export function canDeal(s: SpiderState): boolean {
  return s.stock.length > 0;
}

/** Skloni završene nizove i okreni karte koje su ostale na vrhu. */
function settle(
  columns: Column[],
  completed: number[][],
  suits: Suits,
): Pick<SpiderState, 'columns' | 'completed'> {
  const done = [...completed];
  const settled = columns.map(({ down, up }) => {
    let rest = up;
    // Niz od 13 karata može biti samo od kralja do asa, i uvijek je jedne boje.
    while (runLength(rest, suits) === RANKS) {
      done.push(rest.slice(-RANKS));
      rest = rest.slice(0, -RANKS);
    }
    if (rest.length === 0 && down.length > 0) return { down: down.slice(0, -1), up: down.slice(-1) };
    return rest === up ? { down, up } : { down, up: rest };
  });
  return { columns: settled, completed: done };
}

/** Odigraj potez. Ulazno stanje se ne mijenja; nedozvoljen potez vraća null. */
export function applyMove(s: SpiderState, m: SpiderMove): SpiderState | null {
  const suits = suitsOf(s);
  if (m.t === 'deal') {
    if (!canDeal(s)) return null;
    const n = s.stock.length;
    const columns = s.columns.map(({ down, up }, i) => ({ down, up: [...up, s.stock[n - 1 - i]] }));
    return { ...s, stock: s.stock.slice(0, n - COLUMNS), ...settle(columns, s.completed, suits) };
  }
  const from = s.columns[m.from];
  const to = s.columns[m.to];
  if (!from || !to || m.from === m.to) return null;
  if (!Number.isInteger(m.count) || m.count < 1 || m.count > runLength(from.up, suits)) return null;
  const cards = from.up.slice(-m.count);
  if (to.up.length > 0 && !fits(to.up[to.up.length - 1], cards[0])) return null;
  const columns = s.columns.map((c, i) => {
    if (i === m.from) return { down: c.down, up: c.up.slice(0, -m.count) };
    if (i === m.to) return { down: c.down, up: [...c.up, ...cards] };
    return c;
  });
  return { ...s, ...settle(columns, s.completed, suits) };
}

/** Stanje nakon svih poteza; null ako je neki nedozvoljen. */
export function replay(seed: number, moves: readonly SpiderMove[], suits: Suits = 1): SpiderState | null {
  let s: SpiderState | null = deal(seed, suits);
  for (const m of moves) {
    s = applyMove(s, m);
    if (!s) return null;
  }
  return s;
}

type CardMove = Extract<SpiderMove, { t: 'move' }>;

/** Selidba cijele kolone u praznu kolonu ništa ne mijenja. */
function isPointless(s: SpiderState, m: CardMove): boolean {
  const from = s.columns[m.from];
  return from.down.length === 0 && m.count === from.up.length && s.columns[m.to].up.length === 0;
}

/** Svi dozvoljeni potezi iz ovog stanja. */
export function legalMoves(s: SpiderState): SpiderMove[] {
  const moves: SpiderMove[] = canDeal(s) ? [{ t: 'deal' }] : [];
  const suits = suitsOf(s);
  for (let from = 0; from < COLUMNS; from++) {
    const { up } = s.columns[from];
    for (let count = 1; count <= runLength(up, suits); count++) {
      const first = up[up.length - count];
      for (let to = 0; to < COLUMNS; to++) {
        if (to === from) continue;
        const target = s.columns[to].up;
        if (target.length === 0 || fits(target[target.length - 1], first)) {
          moves.push({ t: 'move', from, count, to });
        }
      }
    }
  }
  return moves;
}

const usefulMoves = (s: SpiderState) =>
  legalMoves(s).filter((m): m is CardMove => m.t === 'move' && !isPointless(s, m));

/** Dozvoljen potez s izvora na kolonu, ili null. */
export function moveTo(s: SpiderState, from: SpiderSource, to: number): SpiderMove | null {
  const m: SpiderMove = { t: 'move', from: from.i, count: from.count, to };
  return applyMove(s, m) ? m : null;
}

/**
 * Potez na dodir: prvo na kartu iste boje (nova veza), pa najduži niz na koloni (pa lijevo), a
 * prazna kolona samo ako nema drugog mjesta. S jednom bojom je svaki potez nova veza.
 */
export function bestMove(s: SpiderState, from: SpiderSource): SpiderMove | null {
  const suits = suitsOf(s);
  const card = s.columns[from.i]?.up[s.columns[from.i].up.length - from.count];
  let best: CardMove | null = null;
  let bestRank = -1;
  for (const m of usefulMoves(s)) {
    if (m.from !== from.i || m.count !== from.count) continue;
    const target = s.columns[m.to].up;
    const link = target.length > 0 && linked(target[target.length - 1], card, suits);
    const rank = (link ? 100 : 0) + runLength(target, suits); // 0 = prazna kolona
    if (rank > bestRank) {
      best = m;
      bestRank = rank;
    }
  }
  return best;
}

/** Ima li dijeljenja ili poteza koji nije besmislena selidba? */
export function hasAnyMove(s: SpiderState): boolean {
  return canDeal(s) || usefulMoves(s).length > 0;
}

/** 0 = završava niz, 1 = otkriva kartu ili prazni kolonu, 2 = nova veza, 3 = ništa od toga. */
function gain(s: SpiderState, m: CardMove, next: SpiderState): number {
  if (next.completed.length > s.completed.length) return 0;
  const from = s.columns[m.from];
  if (m.count === from.up.length) return 1; // besmislene selidbe su već izbačene
  return linkCount(next) > linkCount(s) ? 2 : 3;
}

/**
 * Savjet za sljedeći potez; null ako nijedan ne koristi. Ne mijenja partiju i ne gleda
 * zatvorene karte.
 */
export function hint(s: SpiderState): CardMove | null {
  const before = linkCount(s);
  let best: CardMove | null = null;
  let bestRank: number[] = [];
  for (const m of usefulMoves(s)) {
    const next = applyMove(s, m)!;
    const kind = gain(s, m, next);
    if (kind === 3) {
      // Koristi samo ako oslobodi bolji potez na koloni s koje su karte otišle.
      const helps = usefulMoves(next).some(
        (n) =>
          (n.from === m.from || n.to === m.from) &&
          !(n.from === m.to && n.to === m.from) &&
          gain(next, n, applyMove(next, n)!) < 3,
      );
      if (!helps) continue;
    }
    const rank = [kind, before - linkCount(next), -m.count, m.from, m.to];
    const diff = rank.findIndex((v, i) => v !== bestRank[i]);
    if (!best || (diff >= 0 && rank[diff] < bestRank[diff])) {
      best = m;
      bestRank = rank;
    }
  }
  return best;
}

const inRange = (x: unknown, max: number): x is number =>
  Number.isInteger(x) && (x as number) >= 0 && (x as number) < max;

/** Provjera oblika poteza iz sačuvanog zapisa (pravila provjerava applyMove). */
export function isMove(x: unknown): x is SpiderMove {
  if (typeof x !== 'object' || x === null) return false;
  const m = x as Record<string, unknown>;
  if (m.t === 'deal') return true;
  return (
    m.t === 'move' && inRange(m.from, COLUMNS) && inRange(m.to, COLUMNS) && inRange(m.count, KING + 2)
  );
}
