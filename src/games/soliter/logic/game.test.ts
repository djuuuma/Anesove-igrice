import { describe, expect, it } from 'vitest';
import { Rng } from '../../../lib/rng';
import { CARD_COUNT, KING, RANKS, isRed, rankOf, suitOf } from './cards';
import {
  applyMove,
  autoFinishMoves,
  bestMove,
  canAutoFinish,
  deal,
  drawOf,
  fitsColumn,
  hasAnyMove,
  hiddenCount,
  isWon,
  legalMoves,
  moveTo,
  reachableWaste,
  type Move,
  type State,
} from './game';
import { parseRun, replay, serializeRun } from './run';
import { scoreOf } from './score';

/** Karta po boji (0 srce, 1 pik, 2 karo, 3 tref) i vrijednosti (1 = as … 13 = kralj). */
const c = (suit: number, rank: number) => suit * RANKS + rank - 1;
const [H, S, D, C] = [0, 1, 2, 3];
const upTo = (suit: number, n: number) => Array.from({ length: n }, (_, i) => c(suit, i + 1));

function make(p: Partial<State> & { cols?: Record<number, { down?: number[]; up: number[] }> } = {}): State {
  const { cols = {}, ...rest } = p;
  return {
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    columns: Array.from({ length: 7 }, (_, i) => ({ down: cols[i]?.down ?? [], up: cols[i]?.up ?? [] })),
    paidRecycles: 0,
    ...rest,
  };
}

const allCards = (s: State) => [
  ...s.stock,
  ...s.waste,
  ...s.foundations.flat(),
  ...s.columns.flatMap((k) => [...k.down, ...k.up]),
];

function checkInvariants(s: State) {
  const cards = allCards(s);
  expect(cards).toHaveLength(CARD_COUNT);
  expect(new Set(cards).size).toBe(CARD_COUNT);
  s.foundations.forEach((f, suit) => expect(f).toEqual(upTo(suit, f.length)));
  for (const { down, up } of s.columns) {
    if (down.length) expect(up.length).toBeGreaterThan(0);
    for (let i = 1; i < up.length; i++) {
      expect(isRed(up[i])).not.toBe(isRed(up[i - 1]));
      expect(rankOf(up[i])).toBe(rankOf(up[i - 1]) - 1);
    }
  }
}

describe('podjela', () => {
  it('ima 52 različite karte, kolone 1–7 i 24 karte u špilu', () => {
    const s = deal(12345);
    checkInvariants(s);
    expect(s.columns.map((k) => k.down.length)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(s.columns.every((k) => k.up.length === 1)).toBe(true);
    expect(s.stock).toHaveLength(24);
    expect(hiddenCount(s)).toBe(21);
  });

  it('zavisi samo od seeda', () => {
    expect(deal(7)).toEqual(deal(7));
    expect(deal(7)).not.toEqual(deal(8));
  });
});

describe('potezi', () => {
  it('špil: po jedna karta, vraćanje čuva redoslijed', () => {
    const start = make({ stock: [1, 2, 3], cols: { 0: { down: [9], up: [c(H, 13)] } } });
    expect(applyMove(start, { t: 'recycle' })).toBeNull();
    let s = start;
    for (let i = 0; i < 3; i++) s = applyMove(s, { t: 'draw' })!;
    expect(s.waste).toEqual([3, 2, 1]);
    expect(applyMove(s, { t: 'draw' })).toBeNull();
    s = applyMove(s, { t: 'recycle' })!;
    expect(s).toEqual({ ...start, paidRecycles: 1 });
    expect(applyMove(make(), { t: 'recycle' })).toBeNull();
  });

  it('vraćanje je besplatno kad nema zatvorenih karata', () => {
    expect(applyMove(make({ waste: [1] }), { t: 'recycle' })!.paidRecycles).toBe(0);
  });

  it('otvorena hrpa → baza i kolona', () => {
    expect(applyMove(make({ waste: [c(S, 1)] }), { t: 'wf' })!.foundations[S]).toEqual([c(S, 1)]);
    expect(applyMove(make({ waste: [c(S, 2)] }), { t: 'wf' })).toBeNull();
    const s = make({ waste: [c(S, 5)], cols: { 0: { up: [c(H, 6)] }, 1: { up: [c(C, 6)] } } });
    expect(applyMove(s, { t: 'wc', to: 0 })!.columns[0].up).toEqual([c(H, 6), c(S, 5)]);
    expect(applyMove(s, { t: 'wc', to: 1 })).toBeNull(); // ista boja
    expect(applyMove(s, { t: 'wc', to: 2 })).toBeNull(); // prazna traži kralja
  });

  it('u praznu kolonu ide samo kralj', () => {
    for (let card = 0; card < CARD_COUNT; card++) {
      expect(fitsColumn(make(), card, 0)).toBe(rankOf(card) === KING);
    }
  });

  it('kolona → baza okreće sljedeću kartu', () => {
    const s = make({ cols: { 3: { down: [40, 41], up: [c(H, 1)] } } });
    const next = applyMove(s, { t: 'cf', from: 3 })!;
    expect(next.columns[3]).toEqual({ down: [40], up: [41] });
    expect(next.foundations[H]).toEqual([c(H, 1)]);
    expect(applyMove(next, { t: 'cf', from: 0 })).toBeNull();
  });

  it('prenosi dio niza, ali ne na istu kolonu ni s pogrešnim brojem karata', () => {
    const s = make({
      cols: { 0: { down: [50], up: [c(H, 8), c(S, 7), c(D, 6)] }, 1: { up: [c(D, 8)] } },
    });
    const next = applyMove(s, { t: 'cc', from: 0, count: 2, to: 1 })!;
    expect(next.columns[0]).toEqual({ down: [50], up: [c(H, 8)] });
    expect(next.columns[1].up).toEqual([c(D, 8), c(S, 7), c(D, 6)]);
    for (const count of [0, 1, 3, 4]) {
      expect(applyMove(s, { t: 'cc', from: 0, count, to: 1 })).toBeNull();
    }
    expect(applyMove(s, { t: 'cc', from: 0, count: 2, to: 0 })).toBeNull();
  });

  it('baza → kolona, samo gornja karta', () => {
    const s = make({
      foundations: [upTo(H, 5), [], [], []],
      cols: { 0: { up: [c(S, 6)] }, 1: { up: [c(D, 6)] } },
    });
    const next = applyMove(s, { t: 'fc', suit: H, to: 0 })!;
    expect(next.foundations[H]).toEqual(upTo(H, 4));
    expect(next.columns[0].up).toEqual([c(S, 6), c(H, 5)]);
    expect(applyMove(s, { t: 'fc', suit: H, to: 1 })).toBeNull();
    expect(applyMove(s, { t: 'fc', suit: S, to: 0 })).toBeNull();
  });

  it('nasumične partije čuvaju sve karte i ne mijenjaju ulaz', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = new Rng(seed * 977);
      let s = deal(seed);
      for (let n = 0; n < 120; n++) {
        const moves = legalMoves(s);
        if (!moves.length) break;
        const before = JSON.stringify(s);
        const next = applyMove(s, moves[rng.int(moves.length)])!;
        expect(JSON.stringify(s)).toBe(before);
        checkInvariants(next);
        s = next;
      }
    }
  });
});

describe('dodir i prevlačenje', () => {
  it('bira bazu, pa nepraznu kolonu, pa praznu', () => {
    const ace = make({ waste: [c(H, 1)], cols: { 0: { up: [c(S, 2)] } } });
    expect(bestMove(ace, { p: 'waste' })).toEqual({ t: 'wf' });
    const king = make({ waste: [c(H, 13)], cols: { 0: { up: [c(S, 2)] } } });
    expect(bestMove(king, { p: 'waste' })).toEqual({ t: 'wc', to: 1 });
  });

  it('ne seli cijelu kolonu u praznu, ali kralja iznad zatvorene karte da', () => {
    const source = { p: 'column', i: 0, count: 1 } as const;
    expect(bestMove(make({ cols: { 0: { up: [c(H, 13)] } } }), source)).toBeNull();
    expect(bestMove(make({ cols: { 0: { down: [5], up: [c(H, 13)] } } }), source)).toEqual({
      t: 'cc',
      from: 0,
      count: 1,
      to: 1,
    });
  });

  it('niz ne ide na bazu, a karta s baze samo prevlačenjem u kolonu', () => {
    const s = make({ foundations: [upTo(H, 5), [], [], []], cols: { 0: { up: [c(S, 6)] } } });
    const source = { p: 'foundation', suit: H } as const;
    expect(bestMove(s, source)).toBeNull();
    expect(moveTo(s, source, { p: 'column', i: 0 })).toEqual({ t: 'fc', suit: H, to: 0 });
    expect(moveTo(s, source, { p: 'foundation' })).toBeNull();
    const run = make({ cols: { 0: { up: [c(S, 2), c(H, 1)] } } });
    expect(moveTo(run, { p: 'column', i: 0, count: 2 }, { p: 'foundation' })).toBeNull();
  });
});

describe('nema više poteza', () => {
  const stuck = { 0: { down: [c(H, 1)], up: [c(H, 9)] }, 1: { down: [c(S, 1)], up: [c(D, 9)] } };
  // Sve kolone moraju biti zauzete inače kralj ima gdje.
  const full = {
    ...stuck,
    2: { up: [c(S, 9)] },
    3: { up: [c(C, 9)] },
    4: { up: [c(H, 5)] },
    5: { up: [c(D, 5)] },
    6: { up: [c(S, 5)] },
  };

  it('prepoznaje blokirano stanje i kad špil još ima karata', () => {
    expect(hasAnyMove(make({ cols: full }))).toBe(false);
    expect(hasAnyMove(make({ cols: full, stock: [c(H, 13)], waste: [c(H, 11)] }))).toBe(false);
  });

  it('vidi potez skriven duboko u špilu ili otvorenoj hrpi', () => {
    expect(hasAnyMove(make({ cols: full, stock: [c(C, 1), c(H, 13)] }))).toBe(true);
    expect(hasAnyMove(make({ cols: full, waste: [c(S, 8), c(H, 13)] }))).toBe(true);
  });

  it('vidi potez s baze', () => {
    const foundations = [[], [], upTo(D, 4), []];
    expect(hasAnyMove(make({ cols: full, foundations }))).toBe(true);
  });

  it('ne broji selidbu kralja iz kolone bez zatvorenih karata', () => {
    expect(hasAnyMove(make({ cols: { 0: { up: [c(H, 13)] } } }))).toBe(false);
  });
});

/** Stanje bez zatvorenih karata: po jedan niz od kralja, ostalo na bazama i u špilu. */
function readyToFinish(stockSeed: number, based: number): State {
  // Četiri niza K→(based+1) naizmjeničnih boja; neke karte se prebace u špil.
  const order = [H, S, D, C];
  const cols: Record<number, { up: number[] }> = {};
  const stock: number[] = [];
  const rng = new Rng(stockSeed);
  order.forEach((_, i) => {
    const up: number[] = [];
    for (let rank = 13; rank > based; rank--) up.push(c(order[(i + 13 - rank) % 4], rank));
    const keep = rng.int(up.length + 1);
    stock.push(...up.slice(keep));
    cols[i] = { up: up.slice(0, keep) };
  });
  for (let i = stock.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [stock[i], stock[j]] = [stock[j], stock[i]];
  }
  const cut = rng.int(stock.length + 1);
  return make({
    cols,
    stock: stock.slice(0, cut),
    waste: stock.slice(cut),
    foundations: order.map((suit) => upTo(suit, based)),
    paidRecycles: 2,
  });
}

describe('„Završi“', () => {
  it('uvijek dođe do pobjede, i s punim špilom, bez novih kazni', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const start = readyToFinish(seed, seed % 12);
      checkInvariants(start);
      expect(canAutoFinish(start)).toBe(true);
      let s = start;
      for (const m of autoFinishMoves(start)) s = applyMove(s, m)!;
      expect(isWon(s)).toBe(true);
      expect(s.paidRecycles).toBe(2);
    }
  });

  it('ne nudi se dok ima zatvorenih karata ni nakon pobjede', () => {
    expect(canAutoFinish(deal(1))).toBe(false);
    expect(autoFinishMoves(deal(1))).toEqual([]);
    expect(canAutoFinish(make({ foundations: [H, S, D, C].map((x) => upTo(x, 13)) }))).toBe(false);
  });
});

describe('bodovi', () => {
  const won = (paidRecycles = 0) =>
    make({ foundations: [H, S, D, C].map((x) => upTo(x, 13)), paidRecycles });

  it('početak je 0, a kazne ne vode ispod nule', () => {
    expect(scoreOf(deal(3), 0, 0).total).toBe(0);
    expect(scoreOf({ ...deal(3), paidRecycles: 5 }, 40, 0).total).toBe(0);
  });

  it('primjer iz plana: 2425', () => {
    expect(scoreOf(won(2), 4, 360_000)).toEqual({
      foundation: 520,
      revealed: 105,
      undoPenalty: 20,
      recyclePenalty: 20,
      win: 1000,
      time: 840,
      total: 2425,
    });
  });

  it('vremenski bonus oko granice', () => {
    expect(scoreOf(won(), 0, 0).total).toBe(2825);
    expect(scoreOf(won(), 0, 1_198_999).time).toBe(2);
    expect(scoreOf(won(), 0, 1_199_000).time).toBe(1);
    expect(scoreOf(won(), 0, 1_200_000).time).toBe(0);
    expect(scoreOf(won(), 0, 9_000_000).time).toBe(0);
  });

  it('najgora pobjeda (1000) je iznad najboljeg poraza (615)', () => {
    const almost = make({
      foundations: [upTo(H, 13), upTo(S, 13), upTo(D, 13), upTo(C, 12)],
      cols: { 0: { up: [c(C, 13)] } },
    });
    expect(scoreOf(almost, 0, 0).total).toBe(615);
    expect(scoreOf(won(500), 500, 9_000_000).total).toBe(1000);
  });

  it('stavke se uvijek slažu s ukupnim', () => {
    for (const undos of [0, 3, 90, 126, 400]) {
      const r = scoreOf(won(7), undos, 100_000);
      expect(r.foundation + r.revealed - r.undoPenalty - r.recyclePenalty + r.win + r.time).toBe(r.total);
    }
  });

  it('karta koja ode s baze i vrati se ne donosi ništa', () => {
    const s = make({ foundations: [upTo(H, 5), [], [], []], cols: { 0: { up: [c(S, 6)] } } });
    const out = applyMove(s, { t: 'fc', suit: H, to: 0 })!;
    expect(scoreOf(out, 0, 0).total).toBe(scoreOf(s, 0, 0).total - 10);
    expect(scoreOf(applyMove(out, { t: 'cf', from: 0 })!, 0, 0)).toEqual(scoreOf(s, 0, 0));
  });
});

describe('zapis partije', () => {
  const moves: Move[] = [{ t: 'draw' }, { t: 'draw' }, { t: 'draw' }];
  const base = { seed: -99, moves, undos: 2, activeMs: 1234.5, bestAtStart: 50 };
  const tweak = (patch: object) => JSON.stringify({ v: 1, ...base, ...patch });

  it('snimi pa pročita isto stanje', () => {
    const r = parseRun(serializeRun(base))!;
    expect(r.run).toEqual({ v: 1, ...base });
    expect(r.state).toEqual(replay(-99, moves));
  });

  it('poništavanje = ponavljanje bez zadnjeg poteza, kazna ostaje i nakon učitavanja', () => {
    const before = replay(5, moves.slice(0, 2))!;
    const r = parseRun(serializeRun({ ...base, seed: 5, moves: moves.slice(0, 2), undos: 3 }))!;
    expect(r.state).toEqual(before);
    expect(r.run.undos).toBe(3);
    const won = make({ foundations: [H, S, D, C].map((x) => upTo(x, 13)) });
    expect(scoreOf(won, 2, 0).total - scoreOf(won, r.run.undos, 0).total).toBe(5);
  });

  it('pamti partiju poništenu do početka, ali ne i nezapočetu', () => {
    expect(parseRun(tweak({ moves: [], undos: 1 }))).not.toBeNull();
    expect(parseRun(tweak({ moves: [], undos: 0 }))).toBeNull();
  });

  it('odbija pokvaren, star i nedozvoljen zapis', () => {
    for (const raw of [null, '', '{', 'null', '[]', '5']) expect(parseRun(raw)).toBeNull();
    for (const patch of [
      { v: 0 },
      { seed: 1.5 },
      { seed: '1' },
      { undos: -1 },
      { activeMs: -1 },
      { activeMs: null },
      { bestAtStart: 'x' },
      { moves: {} },
      { moves: [null] },
      { moves: [{ t: 'nesto' }] },
      { moves: [{ t: 'wc', to: 1.5 }] },
      { moves: [{ t: 'wc', to: 7 }] },
      { moves: [{ t: 'fc', suit: 4, to: 0 }] },
      { moves: [{ t: 'cc', from: 0, to: 1, count: 99 }] },
      { moves: [{ t: 'recycle' }] }, // ispravan oblik, nedozvoljen potez
      { moves: Array(25).fill({ t: 'draw' }) },
    ]) {
      expect(parseRun(tweak(patch)), JSON.stringify(patch)).toBeNull();
    }
  });

  it('odbija završenu partiju', () => {
    // Pohlepni igrač nađe rješivu podjelu i odigra je do kraja.
    for (let seed = 1; seed <= 400; seed++) {
      const played = greedyWin(seed);
      if (!played) continue;
      const last = replay(seed, played)!;
      expect(isWon(last)).toBe(true);
      expect(parseRun(serializeRun({ ...base, seed, moves: played }))).toBeNull();
      expect(parseRun(serializeRun({ ...base, seed, moves: played.slice(0, -1) }))).not.toBeNull();
      return;
    }
    throw new Error('nijedna podjela nije riješena');
  });
});

/** Jednostavan igrač: baza, potez koji otkriva kartu, karta iz hrpe, pa špil. */
function greedyWin(seed: number): Move[] | null {
  let s = deal(seed);
  const out: Move[] = [];
  let idle = 0;
  while (!isWon(s)) {
    if (canAutoFinish(s)) return [...out, ...autoFinishMoves(s)];
    const moves = legalMoves(s);
    const hidden = hiddenCount(s);
    const m =
      moves.find((x) => x.t === 'cf' || x.t === 'wf') ??
      moves.find((x) => x.t === 'cc' && hiddenCount(applyMove(s, x)!) < hidden) ??
      moves.find((x) => x.t === 'wc') ??
      moves.find((x) => x.t === 'draw' || x.t === 'recycle');
    if (!m) return null;
    idle = m.t === 'draw' || m.t === 'recycle' ? idle + 1 : 0;
    if (idle > 60) return null;
    out.push(m);
    s = applyMove(s, m)!;
  }
  return out;
}

describe('karte', () => {
  it('boje se smjenjuju crvena/crna', () => {
    expect([H, S, D, C].map((x) => isRed(c(x, 1)))).toEqual([true, false, true, false]);
    expect(suitOf(c(C, 13))).toBe(C);
  });
});

describe('tri karte', () => {
  const tri = (p: Parameters<typeof make>[0] = {}) => ({ ...make(p), draw: 3 as const });

  it('ista podjela kao Klasični, samo s oznakom načina otvaranja', () => {
    const one = deal(11);
    const three = deal(11, 3);
    expect(three).toEqual({ ...one, draw: 3 });
    expect(drawOf(three)).toBe(3);
    expect(drawOf(one)).toBe(1);
    expect('draw' in one).toBe(false); // stari zapisi i testovi Klasičnog se ne mijenjaju
  });

  it('otvara tri karte, treća je na vrhu, a vraćanje čuva redoslijed', () => {
    const start = tri({ stock: [1, 2, 3, 4, 5], cols: { 0: { down: [9], up: [c(H, 13)] } } });
    let s = applyMove(start, { t: 'draw' })!;
    expect(s.stock).toEqual([1, 2]);
    expect(s.waste).toEqual([5, 4, 3]);
    s = applyMove(s, { t: 'draw' })!; // ostatak, manje od tri
    expect(s.stock).toEqual([]);
    expect(s.waste).toEqual([5, 4, 3, 2, 1]);
    expect(applyMove(s, { t: 'draw' })).toBeNull();
    s = applyMove(s, { t: 'recycle' })!;
    expect(s).toEqual({ ...start, paidRecycles: 1 });
  });

  it('igra se samo gornja karta otvorene hrpe', () => {
    const s = tri({ stock: [c(S, 1), c(H, 1), c(D, 5)] });
    const drawn = applyMove(s, { t: 'draw' })!;
    expect(drawn.waste).toEqual([c(D, 5), c(H, 1), c(S, 1)]);
    const one = applyMove(drawn, { t: 'wf' })!;
    expect(one.foundations[S]).toEqual([c(S, 1)]);
    const two = applyMove(one, { t: 'wf' })!;
    expect(two.foundations[H]).toEqual([c(H, 1)]);
    expect(applyMove(two, { t: 'wf' })).toBeNull(); // petica ne ide na bazu
  });

  it('nasumične partije čuvaju sve karte', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = new Rng(seed * 131);
      let s = deal(seed, 3);
      for (let n = 0; n < 150; n++) {
        const moves = legalMoves(s);
        if (!moves.length) break;
        const before = JSON.stringify(s);
        const next = applyMove(s, moves[rng.int(moves.length)])!;
        expect(JSON.stringify(s)).toBe(before);
        checkInvariants(next);
        expect(next.draw).toBe(3);
        s = next;
      }
    }
  });

  it('karta koju otvaranje nikad ne dovede na vrh ne računa se kao potez', () => {
    // Pune kolone bez ijednog poteza (kao u testu „nema više poteza“).
    const cols = {
      0: { down: [c(H, 1)], up: [c(H, 9)] },
      1: { down: [c(S, 1)], up: [c(D, 9)] },
      2: { up: [c(S, 9)] },
      3: { up: [c(C, 9)] },
      4: { up: [c(H, 5)] },
      5: { up: [c(D, 5)] },
      6: { up: [c(S, 5)] },
    };
    // Tref 8 je u sredini paketa od tri: po tri nikad nije na vrhu, po jedna jeste.
    const stock = [c(H, 12), c(C, 8), c(H, 11)];
    expect(reachableWaste(tri({ cols, stock }))).toEqual([c(H, 12)]);
    expect(hasAnyMove(tri({ cols, stock }))).toBe(false);
    expect(hasAnyMove(make({ cols, stock }))).toBe(true);
    // Na dnu paketa dođe na vrh hrpe; s četiri karte se krug pomjeri; i već otvorena na vrhu.
    expect(hasAnyMove(tri({ cols, stock: [c(C, 8), c(H, 11), c(H, 12)] }))).toBe(true);
    expect(hasAnyMove(tri({ cols, stock: [c(H, 12), c(C, 8), c(H, 11), c(H, 10)] }))).toBe(true);
    expect(hasAnyMove(tri({ cols, waste: [c(C, 8)] }))).toBe(true);
    // Samo dvije karte: poslije vraćanja se otvore obje i dama je opet na vrhu.
    expect(hasAnyMove(tri({ cols, waste: [c(C, 8), c(H, 12)] }))).toBe(false);
    // Četiri: poslije vraćanja je na vrhu treća karta odozgo.
    expect(hasAnyMove(tri({ cols, waste: [c(H, 12), c(H, 11), c(C, 8), c(H, 10)] }))).toBe(true);
    expect(hasAnyMove(tri({ cols, waste: [c(C, 8), c(H, 12), c(H, 11), c(H, 10)] }))).toBe(false);
  });

  it('„Završi“ samo kad ga igra sama može riješiti', () => {
    // Fale srce J, Q i K, sve u špilu.
    const foundations = [upTo(H, 10), upTo(S, 13), upTo(D, 13), upTo(C, 13)];
    const order = (cards: number[]) => tri({ foundations, stock: cards });
    // Špil J Q K (K na vrhu): otvaranje stavi J na vrh hrpe, pa ide redom.
    expect(canAutoFinish(order([c(H, 11), c(H, 12), c(H, 13)]))).toBe(true);
    // Špil K Q J (J na vrhu): na vrhu hrpe je kralj i krug se ponavlja.
    const blocked = order([c(H, 13), c(H, 12), c(H, 11)]);
    expect(autoFinishMoves(blocked)).toEqual([]);
    expect(canAutoFinish(blocked)).toBe(false);
    // Po jedna se isto stanje uvijek završi.
    const { draw: _, ...one } = blocked;
    expect(canAutoFinish(one)).toBe(true);
  });

  it('„Završi“ dovede do pobjede kad se nudi', () => {
    let offered = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const start = { ...readyToFinish(seed, seed % 12), draw: 3 as const };
      if (!canAutoFinish(start)) continue;
      offered++;
      let s: State = start;
      for (const m of autoFinishMoves(start)) s = applyMove(s, m)!;
      expect(isWon(s)).toBe(true);
      expect(s.paidRecycles).toBe(2);
    }
    expect(offered).toBeGreaterThan(5);
  });

  it('pobjeda je i dalje uvijek ≥ 1000, a poraz ispod', () => {
    const won = tri({ foundations: [H, S, D, C].map((x) => upTo(x, 13)), paidRecycles: 80 });
    expect(scoreOf(won, 300, 9_000_000).total).toBe(1000);
    const almost = tri({
      foundations: [upTo(H, 13), upTo(S, 13), upTo(D, 13), upTo(C, 12)],
      cols: { 0: { up: [c(C, 13)] } },
    });
    expect(scoreOf(almost, 0, 0).total).toBe(615);
  });

  it('zapis: snimi pa pročita, a modovi ne čitaju zapise jedan drugog', () => {
    const run = { seed: 4, moves: [{ t: 'draw' }, { t: 'draw' }] as Move[], undos: 1, activeMs: 10, bestAtStart: 0 };
    const raw = serializeRun(run, 3);
    expect(JSON.parse(raw).draw).toBe(3);
    const r = parseRun(raw, 3)!;
    expect(r.run).toEqual({ v: 1, ...run, draw: 3 });
    expect(r.state).toEqual(replay(4, run.moves, 3));
    expect(r.state.waste).toHaveLength(6);
    expect(parseRun(raw)).toBeNull();
    const klasicni = serializeRun(run);
    expect('draw' in JSON.parse(klasicni)).toBe(false);
    expect(parseRun(klasicni)!.state.waste).toHaveLength(2);
    expect(parseRun(klasicni, 3)).toBeNull();
    expect(parseRun(JSON.stringify({ ...JSON.parse(raw), draw: 2 }), 3)).toBeNull();
  });
});
