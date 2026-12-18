import { describe, expect, it } from 'vitest';
import { Rng } from '../../../../lib/rng';
import type { Column } from '../game';
import { deal as dealKlasicni } from '../game';
import { parseRun } from '../run';
import { CARD_COUNT, HEART, SUIT, rankOf, spiderSuit } from './cards';
import {
  COLUMNS,
  applyMove,
  bestMove,
  canDeal,
  deal,
  hasAnyMove,
  hint,
  isMove,
  isWon,
  legalMoves,
  linkCount,
  moveTo,
  replay,
  runLength,
  type SpiderMove,
  type SpiderState,
} from './game';
import {
  MAX_LINKS,
  movesMultiplier,
  seriesTotal,
  stagePoints,
  timeMultiplier,
  winBonus,
} from './score';
import {
  MAX_STAGE_HINTS,
  MAX_UNDOS,
  START_HINTS,
  hintsLeft,
  maxHintBank,
  moveCount,
  nextStage,
  parseSpider,
  runTotal,
  seriesMs,
  serializeSpider,
  stageHints,
  type SpiderRun,
} from './series';

const LABELS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const K_TO_A = [...LABELS].reverse().join(' ');

/** Pravi karte po oznaci, svaku s drugim ID-em (najviše 8 iste vrijednosti). */
function maker() {
  const used = new Array<number>(13).fill(0);
  return (text: string) =>
    text
      .split(' ')
      .filter(Boolean)
      .map((label) => {
        const rank = LABELS.indexOf(label);
        expect(rank).toBeGreaterThanOrEqual(0);
        expect(used[rank]).toBeLessThan(8);
        return rank + 13 * used[rank]++;
      });
}

/** Stanje od oznaka: kolona je „zatvorene | otvorene“ ili samo otvorene. Nije nužno 104 karte. */
function make(cols: Record<number, string>, opts: { stock?: string; completed?: number } = {}): SpiderState {
  const cards = maker();
  const columns: Column[] = Array.from({ length: COLUMNS }, (_, i) => {
    const parts = (cols[i] ?? '').split('|');
    const up = cards(parts[parts.length - 1]);
    return { down: parts.length > 1 ? cards(parts[0]) : [], up };
  });
  const stock = cards(opts.stock ?? '');
  const completed = Array.from({ length: opts.completed ?? 0 }, () => cards(K_TO_A));
  return { stock, columns, completed };
}

const show = (cards: readonly number[]) => cards.map((c) => LABELS[rankOf(c)]).join(' ');
const mv = (from: number, count: number, to: number): SpiderMove => ({ t: 'move', from, count, to });
const DEAL: SpiderMove = { t: 'deal' };

const allCards = (s: SpiderState) => [
  ...s.stock,
  ...s.completed.flat(),
  ...s.columns.flatMap((k) => [...k.down, ...k.up]),
];

/** Cijela dobijena partija (seed 2): „d“ = dijeljenje, inače kolona, kolona, broj karata. */
const WIN_SEED = 2;
const WIN: SpiderMove[] = `
  191 121 161 181 202 d 142 161 752 483 431 242 201 251 231 323 361 413 143 464 607 642 601
  06a 262 361 013 301 534 751 473 242 572 022 011 041 612 d 415 601 691 371 355 972 093 341 301
  934 982 951 156 581 561 d 972 d 911 911 d 971 951 451 481 451 411 082 584 818 121 611 681 632
  303 103 341 832 481 343 374 272 721 713 832 814 282 423 836 872 212 581 511 511 531 812 821
  821 234 281 124 017 736 701 733 872 716 726 27c 033 731`
  .trim()
  .split(/\s+/)
  .map((x) => (x === 'd' ? DEAL : mv(Number(x[0]), parseInt(x[2], 36), Number(x[1]))));

describe('podjela', () => {
  it('ima po 8 karata svake vrijednosti, 54 na stolu i 50 u špilu', () => {
    const s = deal(7);
    const cards = allCards(s);
    expect(cards).toHaveLength(CARD_COUNT);
    expect(new Set(cards).size).toBe(CARD_COUNT);
    for (let r = 0; r < 13; r++) expect(cards.filter((c) => rankOf(c) === r)).toHaveLength(8);
    expect(s.columns.map((c) => c.down.length)).toEqual([5, 5, 5, 5, 4, 4, 4, 4, 4, 4]);
    expect(s.columns.every((c) => c.up.length === 1)).toBe(true);
    expect(s.stock).toHaveLength(50);
  });

  it('zavisi samo od seeda i ne mijenja klasičnu', () => {
    expect(deal(5)).toEqual(deal(5));
    expect(deal(5)).not.toEqual(deal(6));
    const k = dealKlasicni(5);
    expect(k.columns.flatMap((c) => [...c.down, ...c.up]).concat(k.stock)).toHaveLength(52);
  });
});

describe('snimak', () => {
  it('deset poteza daje iste bodove kao na snimku', () => {
    // Vidljive karte su sa snimka; zatvorene su dopuna, osim 6 i A koje se otkriju.
    let s: SpiderState | null = make(
      {
        0: '2 4 5 7 3|A',
        1: '2 4 5 7 3|A',
        2: '2 4 5 7 3|8',
        3: '2 4 5 7 3|A',
        4: '2 4 5 7|8',
        5: '2 4 5 A|Q',
        6: 'J Q K 10|6',
        7: 'J Q K 10|3',
        8: 'J Q K 6|8',
        9: 'J Q K 9|9',
      },
      // Dijeli se s kraja: K1 = 9, K2 = K, …, K10 = 6.
      { stock: '6 8 10 J 10 7 J 2 K 9' },
    );
    const moves = [
      mv(8, 1, 9),
      DEAL,
      mv(4, 1, 8),
      mv(5, 1, 3),
      mv(7, 1, 6),
      mv(3, 2, 5),
      mv(5, 3, 1),
      mv(9, 1, 8),
      mv(9, 1, 0),
      mv(8, 3, 9),
    ];
    const scores = moves.map((m) => {
      s = applyMove(s!, m);
      expect(s).not.toBeNull();
      return stagePoints(1, linkCount(s!));
    });
    expect(scores).toEqual([60, 120, 120, 180, 240, 300, 360, 420, 420, 480]);
    expect(s!.columns.map((c) => show(c.up))).toEqual([
      'A 9 8',
      'A K Q J 10',
      '8 2',
      'A',
      '8',
      'A',
      '6 J 10',
      '3',
      '6',
      '9 8 7 6',
    ]);
  });
});

describe('potezi', () => {
  it('prenosi cijeli niz ili njegov donji dio, ali ne i karte iznad njega', () => {
    const s = make({ 0: '5 9 8 7', 1: '9', 2: '10', 3: '6' });
    expect(runLength(s.columns[0].up)).toBe(3);
    expect(show(applyMove(s, mv(0, 2, 1))!.columns[1].up)).toBe('9 8 7');
    expect(show(applyMove(s, mv(0, 3, 2))!.columns[2].up)).toBe('10 9 8 7');
    expect(applyMove(s, mv(0, 4, 3))).toBeNull();
  });

  it('odbija pogrešne poteze', () => {
    const s = make({ 0: '8', 1: '9', 2: '7' });
    for (const m of [mv(0, 1, 0), mv(1, 1, 0), mv(0, 1, 2), mv(0, 0, 1), mv(0, 2, 1), mv(0, 0.5, 1), mv(3, 1, 1), mv(0, 1, 10), mv(-1, 1, 0)]) {
      expect(applyMove(s, m)).toBeNull();
    }
  });

  it('u praznu kolonu ide svaki niz', () => {
    const s = make({ 0: 'K 5 4' });
    expect(show(applyMove(s, mv(0, 1, 3))!.columns[3].up)).toBe('4');
    expect(show(applyMove(s, mv(0, 2, 3))!.columns[3].up)).toBe('5 4');
  });

  it('okreće otkrivenu kartu', () => {
    const next = applyMove(make({ 0: '3 K|8', 1: '9' }), mv(0, 1, 1))!;
    expect(show(next.columns[0].down)).toBe('3');
    expect(show(next.columns[0].up)).toBe('K');
  });

  it('dijeljenje ide dok ima karata u špilu', () => {
    const stock = 'A 2 3 4 5 6 7 8 9 10';
    const full = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, 'K'])) as Record<number, string>;
    // Samo 8 kraljeva postoji, pa zadnje dvije kolone imaju druge karte.
    const s = make({ ...full, 8: 'Q', 9: 'Q' }, { stock });
    expect(canDeal(s)).toBe(true);
    const next = applyMove(s, DEAL)!;
    expect(next.stock).toHaveLength(0);
    expect(next.columns.map((c) => show(c.up.slice(-1))).join(' ')).toBe('10 9 8 7 6 5 4 3 2 A');
    expect(canDeal(next)).toBe(false);
    expect(applyMove(next, DEAL)).toBeNull();
  });

  it('nove karte padaju i na prazne kolone', () => {
    const stock = 'A 2 3 4 5 6 7 8 9 10';
    const full = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, 'K'])) as Record<number, string>;
    const gap = make({ ...full, 8: 'Q J 5', 9: '' }, { stock });
    expect(canDeal(gap)).toBe(true);
    const next = applyMove(gap, DEAL)!;
    expect(next.columns.every((c) => c.up.length > 0)).toBe(true);
    expect(show(next.columns[9].up)).toBe('A');
    expect(show(next.columns[8].up)).toBe('Q J 5 2');
    // I kad je na stolu manje od 10 karata, i kad su ispod zatvorene karte.
    for (const cols of [
      { 0: 'K Q J', 1: '9 8 7', 2: '4 3 2' },
      { 0: '5|K Q J', 1: '9 8 7', 2: '4 3 2 2' },
    ]) {
      const s = make(cols, { stock });
      expect(canDeal(s)).toBe(true);
      expect(applyMove(s, DEAL)!.columns.every((c) => c.up.length > 0)).toBe(true);
    }
  });

  it('stari zapis s dijeljenjem tek na popunjene kolone i dalje važi', () => {
    // Pobjeda iz testa ispod odigrana je po starom pravilu.
    for (let i = 0; i < WIN.length; i++) {
      if (WIN[i].t !== 'deal') continue;
      const before = replay(WIN_SEED, WIN.slice(0, i))!;
      expect(before.columns.every((c) => c.up.length > 0)).toBe(true);
    }
    expect(isWon(replay(WIN_SEED, WIN)!)).toBe(true);
  });
});

describe('završeni nizovi', () => {
  const K_TO_2 = K_TO_A.slice(0, -2);

  it('niz se sklanja, okreće se karta ispod, a veze ostaju', () => {
    const s = make({ 0: `5 7|${K_TO_2}`, 1: '9 A' });
    const next = applyMove(s, mv(1, 1, 0))!;
    expect(next.completed.map(show)).toEqual([K_TO_A]);
    expect(show(next.columns[0].down)).toBe('5');
    expect(show(next.columns[0].up)).toBe('7');
    expect(linkCount(next)).toBe(linkCount(s) + 1);
  });

  it('karte iznad niza ostaju, a kolona može ostati prazna', () => {
    const above = applyMove(make({ 0: `4 ${K_TO_2}`, 1: 'A' }), mv(1, 1, 0))!;
    expect(show(above.columns[0].up)).toBe('4');
    expect(above.columns[1]).toEqual({ down: [], up: [] });
    const empty = applyMove(make({ 0: K_TO_2, 1: 'A' }), mv(1, 1, 0))!;
    expect(empty.columns[0]).toEqual({ down: [], up: [] });
  });

  it('dijeljenje može završiti više nizova odjednom', () => {
    const cols: Record<number, string> = { 0: K_TO_2, 1: `3|${K_TO_2}` };
    for (let i = 2; i < 10; i++) cols[i] = i < 6 ? '5' : '7';
    const s = make(cols, { stock: '9 9 9 9 10 10 10 10 A A' });
    const next = applyMove(s, DEAL)!;
    expect(next.completed).toHaveLength(2);
    expect(next.columns[0]).toEqual({ down: [], up: [] });
    expect(show(next.columns[1].up)).toBe('3');
  });

  it('osmi niz je pobjeda', () => {
    const s = make({ 0: K_TO_2, 1: 'A' }, { completed: 7 });
    expect(isWon(s)).toBe(false);
    expect(linkCount(s)).toBe(95);
    const won = applyMove(s, mv(1, 1, 0))!;
    expect(isWon(won)).toBe(true);
    expect(linkCount(won)).toBe(MAX_LINKS);
  });

  it('cijela partija: pobjeda tek zadnjim potezom, a poništavanje vraća sve', () => {
    expect(WIN).toHaveLength(109);
    let s = deal(WIN_SEED);
    WIN.forEach((m, i) => {
      const next = applyMove(s, m)!;
      expect(next).not.toBeNull();
      expect(isWon(next)).toBe(i === WIN.length - 1);
      expect(replay(WIN_SEED, WIN.slice(0, i))).toEqual(s);
      s = next;
    });
    expect(new Set(allCards(s)).size).toBe(CARD_COUNT);
    expect(linkCount(s)).toBe(MAX_LINKS);
  });
});

describe('nasumične partije', () => {
  it('čuvaju sve karte i ne mijenjaju ulaz', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = new Rng(seed * 7919);
      let s = deal(seed);
      for (let i = 0; i < 150; i++) {
        const moves = legalMoves(s);
        if (moves.length === 0) break;
        const m = moves[rng.int(moves.length)];
        const copy = structuredClone(s);
        const next = applyMove(s, m)!;
        expect(next).not.toBeNull();
        expect(s).toEqual(copy);
        const cards = allCards(next);
        expect(cards).toHaveLength(CARD_COUNT);
        expect(new Set(cards).size).toBe(CARD_COUNT);
        for (const { down, up } of next.columns) {
          if (down.length) expect(up.length).toBeGreaterThan(0);
          expect(runLength(up)).toBeLessThan(13);
        }
        for (const run of next.completed) expect(show(run)).toBe(K_TO_A);
        // Nezavisno prebrojane veze.
        const text = next.columns.map((c) => c.up.map(rankOf));
        const fresh = text.reduce((n, r) => n + r.filter((x, k) => k > 0 && r[k - 1] - x === 1).length, 0);
        expect(linkCount(next)).toBe(fresh + 12 * next.completed.length);
        // Nema lažnog „nema više poteza“: dok ima karata u špilu, može se dijeliti.
        if (next.stock.length > 0) expect(hasAnyMove(next)).toBe(true);
        s = next;
      }
    }
  });
});

describe('dodir, savjet i kraj', () => {
  it('dodir bira najduži niz, pa lijevu kolonu, pa praznu', () => {
    expect(bestMove(make({ 0: '8', 1: '9', 2: '10 9' }), { i: 0, count: 1 })).toEqual(mv(0, 1, 2));
    expect(bestMove(make({ 0: 'J', 1: '4', 2: '10', 3: 'J' }), { i: 2, count: 1 })).toEqual(mv(2, 1, 0));
    const s = make({ 0: '3 8', 1: '4' });
    expect(bestMove(s, { i: 0, count: 1 })).toEqual(mv(0, 1, 2));
    expect(bestMove(s, { i: 1, count: 1 })).toBeNull(); // cijela kolona u praznu
    expect(bestMove(s, { i: 0, count: 2 })).toBeNull();
    expect(moveTo(s, { i: 0, count: 1 }, 1)).toBeNull();
  });

  it('savjet: završi niz, pa otkrij kartu, pa napravi vezu', () => {
    const K_TO_2 = K_TO_A.slice(0, -2);
    const s = make({ 0: K_TO_2, 1: '5 A', 2: '4|8', 3: '9', 4: 'K 3', 5: '4 4' });
    expect(hint(s)).toEqual(mv(1, 1, 0));
    const noRun = make({ 0: 'K', 1: '5 A', 2: '4|8', 3: '9', 4: 'K 3', 5: '6 4', 6: 'K', 7: 'K', 8: 'K', 9: 'K' });
    expect(hint(noRun)).toEqual(mv(2, 1, 3));
    const link = make({ 0: 'K 3', 1: '6 4', 2: 'K', 3: 'K', 4: 'K', 5: 'K', 6: 'K', 7: 'K', 8: 'Q 10', 9: 'Q 10' });
    expect(hint(link)).toEqual(mv(0, 1, 1));
  });

  it('savjet ne predlaže premještanje ukrug', () => {
    // 7 može samo s jedne osmice na drugu i to ništa ne oslobađa.
    const s = make({ 0: 'K 8 7', 1: 'K 8', 2: 'K', 3: 'K', 4: 'K', 5: 'K', 6: 'K', 7: 'J 2', 8: 'J 2', 9: 'J 2' });
    expect(legalMoves(s)).toEqual([mv(0, 1, 1)]);
    expect(hint(s)).toBeNull();
    expect(hasAnyMove(s)).toBe(true);
    // Ako oslobođena osmica može na devetku i tako otkriti kartu, potez pomaže.
    const helps = make({ 0: '5|8 7', 1: 'K 8', 2: '2 9', 3: 'K', 4: 'K', 5: 'K', 6: 'K', 7: 'K', 8: 'J 2', 9: 'J 2' });
    expect(hint(helps)).toEqual(mv(0, 2, 2)); // oboje odjednom je još bolje
  });

  it('savjet ne popunjava praznu kolonu samo zbog dijeljenja', () => {
    const cols = { 0: 'K 5 2', 1: 'K', 2: 'K', 3: 'K', 4: 'K', 5: 'K', 6: 'K', 7: 'K', 8: 'J 9' };
    expect(hint(make(cols))).toBeNull();
    // Ako se skloni 10, dama može na kralja.
    expect(hint(make({ ...cols, 8: 'Q 10' }))).toEqual(mv(8, 1, 9));
    // S kartama u špilu prazna kolona ostaje prazna, a igrač dobija „Podijeli nove karte.“
    const s = make(cols, { stock: 'A A A A A A A A 2 2' });
    expect(hint(s)).toBeNull();
    expect(canDeal(s)).toBe(true);
  });

  it('savjet je uvijek dozvoljen potez i ne mijenja stanje', () => {
    let s = deal(WIN_SEED);
    for (const m of WIN.slice(0, -1)) {
      const copy = structuredClone(s);
      const h = hint(s);
      if (h) expect(applyMove(s, h)).not.toBeNull();
      expect(s).toEqual(copy);
      s = applyMove(s, m)!;
    }
  });

  it('kraj: bez dijeljenja i bez korisnih poteza', () => {
    const cols = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, 'K'])) as Record<number, string>;
    expect(hasAnyMove(make({ ...cols, 8: 'J', 9: 'J' }))).toBe(false);
    // Selidba jedinog kralja u praznu kolonu se ne broji.
    expect(hasAnyMove(make({ 0: 'K' }))).toBe(false);
    expect(hasAnyMove(make({ 0: '3|K' }))).toBe(true);
    expect(hasAnyMove(make({ ...cols, 8: 'Q', 9: 'J' }))).toBe(true);
  });
});

describe('bodovi', () => {
  const FAST = { activeMs: 240_999, moves: 120 };
  const GOOD = { activeMs: 600_000, moves: 180 };
  const SLOW = { activeMs: 960_000, moves: 240 };
  const series = (w: typeof GOOD, n: number) => seriesTotal(Array.from({ length: n }, () => w));

  it('tabela iz plana', () => {
    const expected: [number, number, number, number][] = [
      [1, 6760, 9760, 14760],
      [3, 40560, 58560, 88560],
      [6, 141960, 204960, 309960],
      [7, 189280, 273280, 413280],
      [8, 243360, 351360, 531360],
      [9, 304200, 439200, 664200],
    ];
    for (const [n, slow, good, best] of expected) {
      expect([series(SLOW, n), series(GOOD, n), series(FAST, n)]).toEqual([slow, good, best]);
    }
  });

  it('primjer iz plana i druga etapa', () => {
    expect(seriesTotal([GOOD], stagePoints(2, 10))).toBe(10960);
    expect(winBonus(3, GOOD)).toBe(12000);
  });

  it('bonus na granicama i samo cijeli brojevi', () => {
    expect(winBonus(1, { activeMs: 0, moves: 0 })).toBe(9000);
    expect(winBonus(1, { activeMs: 241_000, moves: 120 })).toBe(8991);
    expect(winBonus(1, { activeMs: 240_000, moves: 121 })).toBe(8950);
    expect(winBonus(1, { activeMs: 9e9, moves: 9999 })).toBe(1000);
    expect(winBonus(2, { activeMs: 241_000, moves: 120 })).toBe(17982);
    for (let t = 240; t <= 960; t += 37) {
      for (let m = 120; m <= 240; m += 7) {
        expect(Number.isInteger(winBonus(1, { activeMs: t * 1000, moves: m }))).toBe(true);
      }
    }
  });

  it('prikaz množilaca', () => {
    expect([0, 240, 241, 600, 959, 960, 5000].map((t) => timeMultiplier(t * 1000))).toEqual([
      '×3',
      '×3',
      '×2,9',
      '×2',
      '×1',
      '×1',
      '×1',
    ]);
    expect([0, 120, 121, 180, 240, 999].map(movesMultiplier)).toEqual(['×3', '×3', '×2,9', '×2', '×1', '×1']);
  });

  it('pobjeda je uvijek iznad nedovršene iste etape', () => {
    for (let n = 1; n <= 10; n++) {
      const before = Array.from({ length: n - 1 }, () => GOOD);
      expect(seriesTotal([...before, SLOW])).toBeGreaterThan(
        seriesTotal(before, stagePoints(n, MAX_LINKS - 1)),
      );
    }
  });

  it('ukupno ne prelazi granicu baze', () => {
    expect(series(FAST, 36)).toBe(9_830_160);
    expect(series(FAST, 37)).toBe(10_000_000);
    expect(seriesTotal(Array.from({ length: 60 }, () => FAST), 5000)).toBe(10_000_000);
  });

  it('premještanje veze ne donosi ništa, a razdvajanje oduzima', () => {
    const s = make({ 0: '8 7', 1: '8' });
    expect(linkCount(applyMove(s, mv(0, 1, 1))!)).toBe(linkCount(s));
    const split = applyMove(s, mv(0, 1, 5))!;
    expect(stagePoints(2, linkCount(s)) - stagePoints(2, linkCount(split))).toBe(120);
    expect(linkCount(applyMove(split, mv(5, 1, 0))!)).toBe(linkCount(s));
  });
});

describe('niz etapa i zapis', () => {
  const run = (p: Partial<SpiderRun> = {}): SpiderRun => ({
    v: 2,
    won: [],
    seed: WIN_SEED,
    moves: WIN.slice(0, 40),
    undos: 1,
    hintBank: START_HINTS,
    hints: 3,
    activeMs: 65_000,
    bestAtStart: 500,
    recordShown: true,
    ...p,
  });
  const parse = (p: object) => parseSpider(JSON.stringify({ ...run(), ...p }));

  it('sljedeća etapa čuva niz, a ostalo kreće ispočetka', () => {
    const next = nextStage(run({ moves: WIN, undos: 2, activeMs: 600_000 }), 99);
    expect(next).toEqual({
      v: 2,
      won: [{ activeMs: 600_000, moves: 111 }],
      seed: 99,
      moves: [],
      undos: 0,
      hintBank: START_HINTS - 3 + 2,
      hints: 0,
      activeMs: 0,
      bestAtStart: 500,
      recordShown: true,
    });
    expect(runTotal(next, deal(99))).toBe(seriesTotal(next.won));
    expect(seriesMs(next.won, 5000)).toBe(605_000);
  });

  it('savjeti: 5 na početku, dobijena etapa donosi +2, +3, +4, pa +5, neiskorišteni se prenose', () => {
    expect([1, 2, 3, 4, 5, 50].map(stageHints)).toEqual([2, 3, 4, 5, 5, 5]);
    expect(MAX_STAGE_HINTS).toBe(5);
    expect([0, 1, 2, 3, 4, 5].map(maxHintBank)).toEqual([5, 7, 10, 14, 19, 24]);
    expect(hintsLeft(run())).toBe(2);
    const second = nextStage(run({ hints: 0 }), 1);
    expect(hintsLeft(second)).toBe(START_HINTS + 2);
    const third = nextStage({ ...second, hints: START_HINTS + 2 }, 2);
    expect(hintsLeft(third)).toBe(3);
    const fourth = nextStage({ ...third, hints: 1 }, 3);
    expect(hintsLeft(fourth)).toBe(2 + 4);
    // Ni najveći mogući broj savjeta ne prelazi granicu koju provjerava zapis.
    expect(fourth.hintBank).toBeLessThanOrEqual(maxHintBank(fourth.won.length));
  });

  it('stari zapis (v1) dobije savjete po novom pravilu', () => {
    const old = { ...run({ won: [{ activeMs: 1000, moves: 109 }] }), v: 1, hints: 9 } as Record<string, unknown>;
    delete old.hintBank;
    const saved = parseSpider(JSON.stringify(old))!;
    expect(saved.run.v).toBe(2);
    expect(saved.run.hintBank).toBe(START_HINTS + 2);
    expect(hintsLeft(saved.run)).toBe(0);
  });

  it('snimi pa pročita isto stanje i iste bodove', () => {
    const r = run({ won: [{ activeMs: 600_000, moves: 180 }] });
    const saved = parseSpider(serializeSpider(r))!;
    expect(saved.run).toEqual(r);
    expect(saved.state).toEqual(replay(r.seed, r.moves));
    expect(runTotal(saved.run, saved.state)).toBe(9760 + 120 * linkCount(saved.state));
  });

  it('poništavanje vraća stanje, ali se potez i dalje broji', () => {
    const before = run({ undos: 0 });
    const after = run({ moves: before.moves.slice(0, -1), undos: 1 });
    expect(moveCount(after)).toBe(moveCount(before));
    expect(parseSpider(serializeSpider(after))!.state).toEqual(replay(WIN_SEED, WIN.slice(0, 39)));
  });

  it('čuva novu etapu bez poteza, ali ne i netaknutu prvu', () => {
    const fresh = { moves: [], undos: 0, hints: 0, activeMs: 0 };
    expect(parse(fresh)).toBeNull();
    expect(parse({ ...fresh, won: [{ activeMs: 1000, moves: 109 }] })).not.toBeNull();
    expect(parse({ ...fresh, hints: 1 })).not.toBeNull();
    expect(parse({ ...fresh, undos: 1 })).not.toBeNull();
  });

  it('odbija pokvaren, prekoračen i već dobijen zapis', () => {
    expect(parse({})).not.toBeNull();
    expect(parse({ undos: MAX_UNDOS, hints: START_HINTS })).not.toBeNull();
    for (const bad of [
      { v: 3 },
      { seed: 1.5 },
      { undos: MAX_UNDOS + 1 },
      { hints: START_HINTS + 1 },
      { hints: -1 },
      { hintBank: START_HINTS + 1 },
      { hintBank: -1 },
      { hintBank: undefined },
      { activeMs: -1 },
      { activeMs: 'x' },
      { bestAtStart: null },
      { recordShown: 1 },
      { won: null },
      { won: [null] },
      { won: [{ activeMs: -1, moves: 100 }] },
      { won: [{ activeMs: 1, moves: 0 }] },
      { won: [{ activeMs: 1, moves: 1.5 }] },
      { moves: [{ t: 'draw' }] },
      { moves: [mv(0, 1, 0)] },
      { moves: WIN },
      { moves: null },
    ]) {
      expect(parse(bad)).toBeNull();
    }
    for (const raw of [null, '', '{', 'null', '[]', '5']) expect(parseSpider(raw)).toBeNull();
  });

  it('modovi ne čitaju zapise jedan drugog', () => {
    expect(parseRun(serializeSpider(run()))).toBeNull();
    const klasicni = { v: 1, seed: 3, moves: [{ t: 'draw' }], undos: 0, activeMs: 10, bestAtStart: 0 };
    expect(parseRun(JSON.stringify(klasicni))?.state.waste).toHaveLength(1);
    expect(parseSpider(JSON.stringify(klasicni))).toBeNull();
  });

  it('provjerava oblik poteza', () => {
    expect(isMove(DEAL)).toBe(true);
    expect(isMove(mv(9, 12, 0))).toBe(true);
    for (const bad of [null, 5, {}, { t: 'x' }, mv(10, 1, 0), mv(0, 1, -1), mv(0, 1.5, 1), { t: 'move', from: 0, to: 1 }]) {
      expect(isMove(bad)).toBe(false);
    }
  });
});

describe('dvije boje', () => {
  /** Kao `make`, ali „7h“ je srce, a karta bez slova pik (najviše 4 iste vrijednosti po boji). */
  function make2(cols: Record<number, string>, opts: { stock?: string; completed?: string[] } = {}): SpiderState {
    const used = [new Array<number>(13).fill(0), new Array<number>(13).fill(0)];
    const cards = (text: string) =>
      text
        .split(' ')
        .filter(Boolean)
        .map((label) => {
          const heart = label.endsWith('h');
          const rank = LABELS.indexOf(heart ? label.slice(0, -1) : label);
          expect(rank).toBeGreaterThanOrEqual(0);
          const n = used[heart ? 1 : 0][rank]++;
          expect(n).toBeLessThan(4);
          return rank + 13 * (2 * n + (heart ? 1 : 0));
        });
    const columns: Column[] = Array.from({ length: COLUMNS }, (_, i) => {
      const parts = (cols[i] ?? '').split('|');
      return { down: parts.length > 1 ? cards(parts[0]) : [], up: cards(parts[parts.length - 1]) };
    });
    return {
      stock: cards(opts.stock ?? ''),
      columns,
      completed: (opts.completed ?? []).map(cards),
      suits: 2,
    };
  }
  const H_K_TO_A = K_TO_A.split(' ').map((l) => `${l}h`).join(' ');
  const suitText = (cards: readonly number[]) => cards.map((c) => (spiderSuit(c, 2) === HEART ? 'h' : 's')).join('');

  it('podjela: ista mješavina kao s jednom bojom, po 52 pika i srca', () => {
    const one = deal(7);
    const two = deal(7, 2);
    expect(two).toEqual({ ...one, suits: 2 });
    const cards = allCards(two);
    expect(cards.filter((c) => spiderSuit(c, 2) === HEART)).toHaveLength(52);
    for (let r = 0; r < 13; r++) {
      expect(cards.filter((c) => rankOf(c) === r && spiderSuit(c, 2) === HEART)).toHaveLength(4);
    }
    expect(cards.every((c) => spiderSuit(c, 1) === SUIT)).toBe(true);
  });

  it('karta smije na veću bilo koje boje, ali se prenosi samo niz iste boje', () => {
    const s = make2({ 0: '9 8h 7h', 1: '9h', 2: '10h', 3: '8', 4: '10' });
    expect(runLength(s.columns[0].up, 2)).toBe(2);
    expect(runLength(s.columns[0].up, 1)).toBe(3);
    expect(show(applyMove(s, mv(0, 2, 1))!.columns[1].up)).toBe('9 8 7'); // srce na srce
    expect(show(applyMove(s, mv(0, 1, 3))!.columns[3].up)).toBe('8 7'); // srce na pik
    expect(applyMove(s, mv(0, 3, 2))).toBeNull(); // 9 pik nije u nizu sa srcima
    expect(applyMove(s, mv(0, 3, 4))).toBeNull();
    expect(legalMoves(s).filter((m) => m.t === 'move' && m.from === 0).every((m) => m.t === 'move' && m.count <= 2)).toBe(true);
  });

  it('veze i bodovi: samo karta na kartu iste boje', () => {
    const s = make2({ 0: 'K Qh J 10 9 9h 8h' });
    // K-Q i Q-J su različite boje; J-10, 10-9 i 9h-8h su veze.
    expect(linkCount(s)).toBe(3);
    expect(linkCount(applyMove(s, mv(0, 2, 5))!)).toBe(3); // niz nosi svoju vezu
    const next = applyMove(s, mv(0, 1, 5))!;
    expect(linkCount(next)).toBe(2);
    expect(linkCount(applyMove(next, mv(5, 1, 0))!)).toBe(3);
    // Srce na piku je dozvoljeno, ali ne donosi bodove.
    expect(linkCount(applyMove(next, mv(5, 1, 0))!)).toBe(linkCount(s));
    expect(linkCount(applyMove(make2({ 0: '9', 1: '8h' }), mv(1, 1, 0))!)).toBe(0);
  });

  it('niz od kralja do asa se sklanja samo kad je jedne boje', () => {
    const mixed = make2({ 0: 'K Q J 10 9 8 7 6 5 4 3h 2', 1: 'A' });
    const after = applyMove(mixed, mv(1, 1, 0))!;
    expect(after.completed).toHaveLength(0);
    expect(after.columns[0].up).toHaveLength(13);
    expect(runLength(after.columns[0].up, 2)).toBe(2);
    const hearts = make2({ 0: `4|${H_K_TO_A.slice(0, -3)}`, 1: 'Ah' });
    const done = applyMove(hearts, mv(1, 1, 0))!;
    expect(done.completed).toHaveLength(1);
    expect(suitText(done.completed[0])).toBe('h'.repeat(13));
    expect(done.suits).toBe(2);
    expect(linkCount(done)).toBe(12);
  });

  it('dodir bira kartu iste boje, pa najduži niz', () => {
    const s = make2({ 0: '7h', 1: 'J 10 9 8', 2: '8h', 3: 'Q 8' });
    expect(bestMove(s, { i: 0, count: 1 })).toEqual(mv(0, 1, 2));
    const noSame = make2({ 0: '7h', 1: 'J 10 9 8', 3: 'Q 8' });
    expect(bestMove(noSame, { i: 0, count: 1 })).toEqual(mv(0, 1, 1));
  });

  it('savjet premješta srce sa pika na srce (nova veza)', () => {
    // Ostale kolone nemaju korisnog poteza (kraljevi i petice bez šestica).
    const cols = { 0: 'K 8 7h', 1: 'K 8h', 2: 'K', 3: 'K', 4: 'Kh', 5: 'Kh', 6: 'Kh', 7: 'Kh', 8: '5', 9: '5h' };
    const s = make2(cols);
    expect(hint(s)).toEqual(mv(0, 1, 1));
    // Obrnuto (srce sa srca na pik) ne donosi ništa.
    const back = applyMove(s, mv(0, 1, 1))!;
    expect(hint(back)).toBeNull();
    expect(hasAnyMove(back)).toBe(true); // konzervativno: premještanje se i dalje broji
  });

  it('nasumične partije: karte se čuvaju, a svaki završen niz je jedne boje', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = new Rng(seed * 4099);
      let s = deal(seed, 2);
      for (let i = 0; i < 200; i++) {
        const moves = legalMoves(s);
        if (moves.length === 0) break;
        const next = applyMove(s, moves[rng.int(moves.length)])!;
        expect(next).not.toBeNull();
        expect(next.suits).toBe(2);
        const cards = allCards(next);
        expect(new Set(cards).size).toBe(CARD_COUNT);
        for (const run of next.completed) {
          expect(show(run)).toBe(K_TO_A);
          expect(new Set(suitText(run)).size).toBe(1);
        }
        for (const { down, up } of next.columns) {
          if (down.length) expect(up.length).toBeGreaterThan(0);
          expect(runLength(up, 2)).toBeLessThan(13);
        }
        if (next.stock.length > 0) expect(hasAnyMove(next)).toBe(true);
        s = next;
      }
    }
  });

  it('savjet je uvijek dozvoljen potez', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const rng = new Rng(seed);
      let s = deal(seed, 2);
      for (let i = 0; i < 80; i++) {
        const h = hint(s);
        if (h) expect(applyMove(s, h)).not.toBeNull();
        const moves = legalMoves(s);
        if (!moves.length) break;
        s = applyMove(s, moves[rng.int(moves.length)])!;
      }
    }
  });

  it('zapis: snimi pa pročita, a modovi ne čitaju zapise jedan drugog', () => {
    const moves = [mv(0, 1, 1), DEAL].filter((m) => applyMove(deal(3, 2), m));
    const r: SpiderRun = {
      v: 2,
      won: [],
      seed: 3,
      moves: moves.length ? moves : [DEAL],
      undos: 0,
      hintBank: START_HINTS,
      hints: 0,
      activeMs: 1000,
      bestAtStart: 0,
      recordShown: false,
      suits: 2,
    };
    const raw = serializeSpider(r);
    const saved = parseSpider(raw, 2)!;
    expect(saved.run).toEqual(r);
    expect(saved.state).toEqual(replay(3, r.moves, 2));
    expect(saved.state.suits).toBe(2);
    expect(parseSpider(raw)).toBeNull();
    const { suits: _, ...one } = r;
    expect(parseSpider(serializeSpider(one), 2)).toBeNull();
    expect(parseSpider(serializeSpider(one))).not.toBeNull();
    // Etapa poslije pobjede zadrži broj boja.
    expect(nextStage(r, 9).suits).toBe(2);
  });
});
