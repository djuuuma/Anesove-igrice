import { Rng } from '../../../lib/rng';
import { CARD_COUNT, KING, RANKS, SUITS, isRed, rankOf, suitOf } from './cards';

export const COLUMNS = 7;
/** Broj zatvorenih karata u kolonama na početku (0 + 1 + … + 6). */
export const HIDDEN_AT_START = 21;

export interface Column {
  down: number[];
  up: number[];
}

/** Koliko se karata otvara iz špila odjednom: 1 (Klasični) ili 3 (Tri karte). */
export type Draw = 1 | 3;

/** U svakoj hrpi je gornja karta posljednja u nizu. */
export interface State {
  stock: number[];
  waste: number[];
  foundations: number[][];
  columns: Column[];
  /** Vraćanja karata u špil dok je bilo zatvorenih karata (naplaćuju se). */
  paidRecycles: number;
  /** Otvaranje po tri karte; bez polja se otvara po jedna (pa je stanje Klasičnog isto kao ranije). */
  draw?: 3;
}

export const drawOf = (s: State): Draw => s.draw ?? 1;

export type Move =
  | { t: 'draw' }
  | { t: 'recycle' }
  /** Otvorena hrpa → baza / kolona. */
  | { t: 'wf' }
  | { t: 'wc'; to: number }
  /** Kolona → baza / druga kolona. */
  | { t: 'cf'; from: number }
  | { t: 'cc'; from: number; count: number; to: number }
  /** Baza → kolona. */
  | { t: 'fc'; suit: number; to: number };

export type Source =
  | { p: 'waste' }
  | { p: 'foundation'; suit: number }
  | { p: 'column'; i: number; count: number };
export type Target = { p: 'foundation' } | { p: 'column'; i: number };

const top = (a: readonly number[]): number | undefined => a[a.length - 1];

/** Ista podjela za oba načina otvaranja; razlikuje se samo `draw`. */
export function deal(seed: number, draw: Draw = 1): State {
  const rng = new Rng(seed);
  const deck = Array.from({ length: CARD_COUNT }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const columns: Column[] = [];
  let at = 0;
  for (let i = 0; i < COLUMNS; i++) {
    columns.push({ down: deck.slice(at, at + i), up: [deck[at + i]] });
    at += i + 1;
  }
  return {
    stock: deck.slice(at),
    waste: [],
    foundations: Array.from({ length: SUITS }, () => []),
    columns,
    paidRecycles: 0,
    ...(draw === 3 ? { draw } : {}),
  };
}

export const hiddenCount = (s: State) => s.columns.reduce((n, c) => n + c.down.length, 0);
export const foundationCount = (s: State) => s.foundations.reduce((n, f) => n + f.length, 0);
export const isWon = (s: State) => foundationCount(s) === CARD_COUNT;

export function fitsFoundation(s: State, card: number): boolean {
  return s.foundations[suitOf(card)].length === rankOf(card);
}

export function fitsColumn(s: State, card: number, to: number): boolean {
  const onto = top(s.columns[to].up);
  if (onto === undefined) return rankOf(card) === KING;
  return isRed(onto) !== isRed(card) && rankOf(onto) === rankOf(card) + 1;
}

/** Skini zadnjih `count` otvorenih karata i po potrebi okreni sljedeću. */
function takeFromColumn(col: Column, count: number): Column {
  const up = col.up.slice(0, col.up.length - count);
  const hidden = top(col.down);
  if (up.length > 0 || hidden === undefined) return { down: col.down, up };
  return { down: col.down.slice(0, -1), up: [hidden] };
}

const replaceAt = <T>(a: T[], i: number, v: T): T[] => a.map((x, k) => (k === i ? v : x));

const pushFoundation = (f: number[][], card: number) =>
  replaceAt(f, suitOf(card), [...f[suitOf(card)], card]);

const pushColumn = (cols: Column[], to: number, cards: number[]) =>
  replaceAt(cols, to, { down: cols[to].down, up: [...cols[to].up, ...cards] });

/** Odigraj potez. Ulazno stanje se ne mijenja; nedozvoljen potez vraća null. */
export function applyMove(s: State, m: Move): State | null {
  switch (m.t) {
    case 'draw': {
      // Po tri: gornja karta špila ide prva, pa je treća otvorena karta na vrhu hrpe.
      const n = Math.min(drawOf(s), s.stock.length);
      if (n === 0) return null;
      const cards = s.stock.slice(-n).reverse();
      return { ...s, stock: s.stock.slice(0, -n), waste: [...s.waste, ...cards] };
    }
    case 'recycle': {
      if (s.stock.length > 0 || s.waste.length === 0) return null;
      return {
        ...s,
        stock: [...s.waste].reverse(),
        waste: [],
        paidRecycles: s.paidRecycles + (hiddenCount(s) > 0 ? 1 : 0),
      };
    }
    case 'wf': {
      const card = top(s.waste);
      if (card === undefined || !fitsFoundation(s, card)) return null;
      return {
        ...s,
        waste: s.waste.slice(0, -1),
        foundations: pushFoundation(s.foundations, card),
      };
    }
    case 'wc': {
      const card = top(s.waste);
      if (card === undefined || !s.columns[m.to] || !fitsColumn(s, card, m.to)) return null;
      return { ...s, waste: s.waste.slice(0, -1), columns: pushColumn(s.columns, m.to, [card]) };
    }
    case 'cf': {
      const col = s.columns[m.from];
      if (!col) return null;
      const card = top(col.up);
      if (card === undefined || !fitsFoundation(s, card)) return null;
      return {
        ...s,
        columns: replaceAt(s.columns, m.from, takeFromColumn(col, 1)),
        foundations: pushFoundation(s.foundations, card),
      };
    }
    case 'cc': {
      const col = s.columns[m.from];
      if (!col || !s.columns[m.to] || m.from === m.to) return null;
      if (!Number.isInteger(m.count) || m.count < 1 || m.count > col.up.length) return null;
      const cards = col.up.slice(col.up.length - m.count);
      if (!fitsColumn(s, cards[0], m.to)) return null;
      const columns = replaceAt(s.columns, m.from, takeFromColumn(col, m.count));
      return { ...s, columns: pushColumn(columns, m.to, cards) };
    }
    case 'fc': {
      const pile = s.foundations[m.suit];
      if (!pile || !s.columns[m.to]) return null;
      const card = top(pile);
      if (card === undefined || !fitsColumn(s, card, m.to)) return null;
      return {
        ...s,
        foundations: replaceAt(s.foundations, m.suit, pile.slice(0, -1)),
        columns: pushColumn(s.columns, m.to, [card]),
      };
    }
  }
}

/** Potez koji prenosi karte s izvora na odredište (null ako nije dozvoljen). */
export function moveTo(s: State, from: Source, to: Target): Move | null {
  let m: Move;
  if (to.p === 'foundation') {
    if (from.p === 'waste') m = { t: 'wf' };
    else if (from.p === 'column' && from.count === 1) m = { t: 'cf', from: from.i };
    else return null;
  } else if (from.p === 'waste') {
    m = { t: 'wc', to: to.i };
  } else if (from.p === 'foundation') {
    m = { t: 'fc', suit: from.suit, to: to.i };
  } else {
    m = { t: 'cc', from: from.i, count: from.count, to: to.i };
  }
  return applyMove(s, m) ? m : null;
}

/** Selidba cijele kolone u praznu kolonu ništa ne mijenja. */
function isPointless(s: State, m: Move): boolean {
  if (m.t !== 'cc') return false;
  const from = s.columns[m.from];
  return from.down.length === 0 && m.count === from.up.length && s.columns[m.to].up.length === 0;
}

/** Svi dozvoljeni potezi iz ovog stanja. */
export function legalMoves(s: State): Move[] {
  const candidates: Move[] = [{ t: 'draw' }, { t: 'recycle' }, { t: 'wf' }];
  for (let to = 0; to < COLUMNS; to++) {
    candidates.push({ t: 'wc', to }, { t: 'cf', from: to });
    for (let suit = 0; suit < SUITS; suit++) candidates.push({ t: 'fc', suit, to });
    for (let from = 0; from < COLUMNS; from++) {
      for (let count = 1; count <= s.columns[from].up.length; count++) {
        candidates.push({ t: 'cc', from, count, to });
      }
    }
  }
  return candidates.filter((m) => applyMove(s, m) !== null);
}

/** Potez na dodir: baza → neprazna kolona → prazna kolona. S baze se vraća samo prevlačenjem. */
export function bestMove(s: State, from: Source): Move | null {
  if (from.p === 'foundation') return null;
  const toFoundation = moveTo(s, from, { p: 'foundation' });
  if (toFoundation) return toFoundation;
  for (const wantEmpty of [false, true]) {
    for (let i = 0; i < COLUMNS; i++) {
      if ((s.columns[i].up.length === 0) !== wantEmpty) continue;
      const m = moveTo(s, from, { p: 'column', i });
      if (m && !isPointless(s, m)) return m;
    }
  }
  return null;
}

/**
 * Karte iz špila i otvorene hrpe koje se samim otvaranjem i vraćanjem mogu dovesti na vrh
 * hrpe. Po jedna: sve. Po tri: samo neke, jer se krug ponavlja dok se nijedna karta ne odigra.
 */
export function reachableWaste(s: State): number[] {
  if (drawOf(s) === 1) return [...s.stock, ...s.waste];
  const seen = new Set<number>();
  let cur = s;
  let recycles = 0;
  // Do kraja špila, pa još jedan puni krug.
  for (let guard = 0; guard <= 2 * CARD_COUNT && recycles < 2; guard++) {
    const card = top(cur.waste);
    if (card !== undefined) seen.add(card);
    const next = applyMove(cur, { t: 'draw' }) ?? applyMove(cur, { t: 'recycle' });
    if (!next) break;
    if (next.stock.length > cur.stock.length) recycles++;
    cur = next;
  }
  return [...seen];
}

/**
 * Ima li još ijednog poteza osim otvaranja špila i besmislenih selidbi?
 * Gleda svaku kartu koja se otvaranjem može dovesti na vrh hrpe (`reachableWaste`).
 */
export function hasAnyMove(s: State): boolean {
  for (const card of reachableWaste(s)) {
    if (fitsFoundation(s, card) || s.columns.some((_, i) => fitsColumn(s, card, i))) return true;
  }
  return legalMoves(s).some(
    (m) => (m.t === 'cf' || m.t === 'cc' || m.t === 'fc') && !isPointless(s, m),
  );
}

/**
 * Po jedna: kad su sve karte u kolonama otvorene, pobjeda je sigurna. Po tri nije (karta iz
 * špila može ostati nedostupna), pa se „Završi“ nudi samo ako ga `autoFinishMoves` riješi.
 */
export const canAutoFinish = (s: State) =>
  !isWon(s) && hiddenCount(s) === 0 && (drawOf(s) === 1 || autoFinishMoves(s).length > 0);

/** Potezi do pobjede (prazan niz ako se partija ne može automatski završiti). */
export function autoFinishMoves(s: State): Move[] {
  if (isWon(s) || hiddenCount(s) > 0) return [];
  const moves: Move[] = [];
  let cur = s;
  /** Vraćanja u špil otkad nijedna karta nije otišla na bazu: dva znače da se krug ponavlja. */
  let idleRecycles = 0;
  // Sigurna granica: za svaku kartu najviše jedan puni krug kroz špil.
  for (let guard = 0; guard < CARD_COUNT * CARD_COUNT && !isWon(cur); guard++) {
    const options: Move[] = [{ t: 'wf' }];
    for (let from = 0; from < COLUMNS; from++) options.push({ t: 'cf', from });
    options.push({ t: 'draw' }, { t: 'recycle' });
    let next: State | null = null;
    for (const m of options) {
      next = applyMove(cur, m);
      if (next) {
        moves.push(m);
        if (m.t === 'recycle') idleRecycles++;
        else if (m.t !== 'draw') idleRecycles = 0;
        break;
      }
    }
    if (!next || idleRecycles > 1) return [];
    cur = next;
  }
  return isWon(cur) ? moves : [];
}

const inRange = (x: unknown, max: number): x is number =>
  Number.isInteger(x) && (x as number) >= 0 && (x as number) < max;

/** Provjera oblika poteza iz sačuvanog zapisa (pravila provjerava applyMove). */
export function isMove(x: unknown): x is Move {
  if (typeof x !== 'object' || x === null) return false;
  const m = x as Record<string, unknown>;
  switch (m.t) {
    case 'draw':
    case 'recycle':
    case 'wf':
      return true;
    case 'wc':
      return inRange(m.to, COLUMNS);
    case 'cf':
      return inRange(m.from, COLUMNS);
    case 'cc':
      return inRange(m.from, COLUMNS) && inRange(m.to, COLUMNS) && inRange(m.count, RANKS + 1);
    case 'fc':
      return inRange(m.suit, SUITS) && inRange(m.to, COLUMNS);
    default:
      return false;
  }
}
