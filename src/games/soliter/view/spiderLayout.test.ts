import { describe, expect, it } from 'vitest';
import { deal, type SpiderState } from '../logic/spider/game';
import { LABEL, computeSpiderLayout, spiderHitTest, spiderSteps } from './spiderLayout';

/** Kolona 0 ima zadati broj zatvorenih i otvorenih karata; ostale karte su u završenim nizovima. */
function tall(down: number, up: number): SpiderState {
  const cards = Array.from({ length: 104 }, (_, i) => i);
  const rest = cards.slice(down + up);
  return {
    stock: [],
    columns: Array.from({ length: 10 }, (_, i) =>
      i === 0 ? { down: cards.slice(0, down), up: cards.slice(down, down + up) } : { down: [], up: [] },
    ),
    completed: [rest],
  };
}

// Visine su prostor za karte: ekran bez zaglavlja, bodova i dugmadi.
const SIZES: [number, number][] = [
  [320, 400],
  [375, 640],
  [390, 670],
  [768, 850],
  [1400, 800],
  [600, 260],
];

describe('raspored', () => {
  it('širina karte na telefonu', () => {
    const widths = [320, 375, 390].map((w) => computeSpiderLayout(deal(1), w, 640).cardW);
    expect(widths).toEqual([29, 34, 36]);
  });

  it.each(SIZES)('sve karte su na ekranu %i×%i, i u izuzetno dugim kolonama', (w, h) => {
    for (const s of [deal(3), tall(5, 20), tall(5, 40), tall(5, 90)]) {
      const l = computeSpiderLayout(s, w, h);
      expect(l.cards.filter(Boolean)).toHaveLength(104);
      for (const p of l.cards) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x + l.cardW).toBeLessThanOrEqual(w);
        expect(p.y + l.cardH).toBeLessThanOrEqual(h + 0.01);
      }
    }
  });

  it('gornji red se ne preklapa, ni s 8 nizova i 5 paketa', () => {
    for (const [w, h] of SIZES) {
      const l = computeSpiderLayout(deal(1), w, h);
      expect(l.info.w).toBeGreaterThan(l.cardW * 4);
      expect(l.info.x).toBeGreaterThan(l.completed.x + l.cardW + 7 * Math.round(l.cardW * 0.25));
      expect(l.info.x + l.info.w).toBeLessThan(l.stock.x);
    }
  });

  it('na 320×400 se vide sve oznake u koloni s 5 zatvorenih i 20 otvorenih karata', () => {
    const { cardW, cardH } = computeSpiderLayout(deal(1), 320, 400);
    const room = 400 - 6 - cardH - (6 + cardH + 10);
    for (let run = 1; run <= 13; run++) {
      const steps = spiderSteps(5, 20 - run, run, cardW, cardH, room);
      expect(steps.fixedStep).toBeGreaterThanOrEqual(cardW * LABEL - 0.01);
      expect(steps.runStep).toBeGreaterThanOrEqual(cardW * LABEL - 0.01);
    }
  });

  it('prvo sabija zatvorene, pa nepomične karte, pa niz', () => {
    const free = spiderSteps(5, 6, 5, 30, 42, 1000);
    const a = spiderSteps(5, 6, 5, 30, 42, 195);
    expect(a.downStep).toBeLessThan(free.downStep);
    expect([a.fixedStep, a.runStep]).toEqual([free.fixedStep, free.runStep]);
    const b = spiderSteps(5, 6, 5, 30, 42, 180);
    expect(b.fixedStep).toBeLessThan(free.fixedStep);
    expect(b.runStep).toBe(free.runStep);
  });

  it('potamnjuje samo karte koje se ne mogu uzeti', () => {
    const s = tall(0, 3);
    s.columns[0].up = [0, 8, 7]; // A 9 8
    s.completed = [Array.from({ length: 104 }, (_, i) => i).filter((c) => ![0, 7, 8].includes(c))];
    const l = computeSpiderLayout(s, 375, 640);
    expect([0, 8, 7].map((c) => l.cards[c].dim)).toEqual([true, false, false]);
  });

  it('s dvije boje potamni i kartu druge boje iznad niza', () => {
    const s = tall(0, 3);
    // 9 pik (komplet 0), 8 srce (komplet 1), 7 srce (komplet 3).
    s.columns[0].up = [8, 20, 45];
    s.completed = [Array.from({ length: 104 }, (_, i) => i).filter((c) => ![8, 20, 45].includes(c))];
    expect(computeSpiderLayout(s, 375, 640).cards[8].dim).toBe(false); // jedna boja: sve je niz
    const l = computeSpiderLayout({ ...s, suits: 2 }, 375, 640);
    expect([8, 20, 45].map((c) => l.cards[c].dim)).toEqual([true, false, false]);
    expect(spiderHitTest({ ...s, suits: 2 }, l, l.cards[8].x + 3, l.cards[8].y + 2)).toMatchObject({ fixed: true });
  });
});

describe('dodir', () => {
  // Kolona 3 ima A 9 8; svaka karta je samo na jednom mjestu.
  const s = deal(1);
  s.completed = [s.columns.flatMap((c, i) => (i === 0 ? [] : [...c.down, ...c.up]))];
  s.columns = s.columns.map((c, i) => (i === 0 ? c : { down: [], up: [] }));
  const pick = (rank: number) => {
    const at = s.completed[0].findIndex((c) => c % 13 === rank);
    return s.completed[0].splice(at, 1)[0];
  };
  const [ace, nine, eight] = [pick(0), pick(8), pick(7)];
  s.columns[3] = { down: [], up: [ace, nine, eight] };
  const l = computeSpiderLayout(s, 320, 400);

  it('cijeli špil dijeli, a prazan ne radi ništa', () => {
    expect(spiderHitTest(s, l, l.stock.x + 1, l.stock.y + 5)).toEqual({ p: 'stock' });
    expect(spiderHitTest(s, l, l.stock.x + l.stock.w - 1, l.stock.y + 5)).toEqual({ p: 'stock' });
    const empty = { ...s, stock: [] };
    expect(spiderHitTest(empty, l, l.stock.x + 1, l.stock.y + 5)).toBeNull();
  });

  it('uzima vidljivi dio karte i sve ispod nje, a potamnjenu ne', () => {
    const x = l.columns[3].x + 5;
    expect(spiderHitTest(s, l, x, l.cards[eight].y + 5)).toEqual({
      p: 'cards',
      source: { i: 3, count: 1 },
      cards: [eight],
    });
    expect(spiderHitTest(s, l, x, l.cards[nine].y + 2)).toEqual({
      p: 'cards',
      source: { i: 3, count: 2 },
      cards: [nine, eight],
    });
    expect(spiderHitTest(s, l, x, l.cards[ace].y + 2)).toMatchObject({ cards: [ace], fixed: true });
  });

  it('razmak pripada bližoj koloni', () => {
    const y = l.cards[eight].y + 5;
    const edge = l.columns[3].x + l.cardW;
    expect(spiderHitTest(s, l, edge + 0.9, y)).toMatchObject({ source: { i: 3 } });
    expect(spiderHitTest(s, l, l.columns[3].x - 0.9, y)).toMatchObject({ source: { i: 3 } });
    expect(l.zones[3].x + l.zones[3].w).toBeCloseTo(l.zones[4].x);
  });

  it('zatvorene karte, prazne kolone i prostor ispod karata nisu dodir', () => {
    const hidden = s.columns[0].down[0];
    expect(spiderHitTest(s, l, l.columns[0].x + 5, l.cards[hidden].y + 0.5)).toBeNull();
    expect(spiderHitTest(s, l, l.columns[0].x + 5, 395)).toBeNull();
    const t = tall(0, 1);
    const tl = computeSpiderLayout(t, 320, 400);
    expect(spiderHitTest(t, tl, tl.columns[5].x + 5, tl.columns[5].y + 5)).toBeNull();
  });
});
