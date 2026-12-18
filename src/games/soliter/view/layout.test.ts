import { describe, expect, it } from 'vitest';
import { deal, type State } from '../logic/game';
import { columnSteps, computeLayout, hitTest, overlap } from './layout';

/** Najduža moguća kolona: 6 zatvorenih i 13 otvorenih karata. */
function longest(): State {
  const s = deal(1);
  const cards = Array.from({ length: 52 }, (_, i) => i);
  return {
    ...s,
    stock: cards.slice(19),
    columns: s.columns.map((_, i) =>
      i === 6 ? { down: cards.slice(0, 6), up: cards.slice(6, 19) } : { down: [], up: [] },
    ),
  };
}

describe('raspored', () => {
  // Visine su prostor za karte: ekran bez zaglavlja, bodova i dugmadi.
  it.each([
    [320, 400],
    [375, 640],
    [768, 850],
    [1400, 800],
    [600, 260],
  ])('kolona od 19 karata staje na %i×%i', (w, h) => {
    const l = computeLayout(longest(), w, h);
    for (const p of l.cards) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + l.cardW).toBeLessThanOrEqual(w);
      expect(p.y + l.cardH).toBeLessThanOrEqual(h + 0.01);
    }
    expect(l.cards[18].y).toBeGreaterThan(l.cards[6].y);
  });

  it('na telefonu od 320 px karta je široka oko 40 px, a oznake ostaju vidljive', () => {
    const l = computeLayout(longest(), 320, 400);
    expect(l.cardW).toBeGreaterThanOrEqual(38);
    expect(l.cards[8].y - l.cards[7].y).toBeGreaterThanOrEqual(14);
  });

  it.each([
    [375, 640],
    [768, 850],
    [1280, 630],
  ])('oznake u najdužoj koloni su cijele na %i×%i', (w, h) => {
    const l = computeLayout(longest(), w, h);
    // Visina oznake u uglu (soliter.css): 0,4 širine karte.
    expect(l.cards[8].y - l.cards[7].y).toBeGreaterThanOrEqual(l.cardW * 0.4);
  });

  it('prvo sabija zatvorene karte', () => {
    const full = columnSteps(6, 5, 100, 1000);
    const tight = columnSteps(6, 5, 100, 180);
    expect(tight.upStep).toBe(full.upStep);
    expect(tight.downStep).toBeLessThan(full.downStep);
  });
});

describe('tri karte', () => {
  it('gornje tri karte otvorene hrpe su lepeza ulijevo, a gornja je na mjestu hrpe', () => {
    const s = { ...deal(1, 3), waste: [] as number[] };
    s.waste = s.stock.splice(0, 5);
    const l = computeLayout(s, 360, 600);
    const xs = s.waste.map((c) => l.cards[c].x);
    const step = l.waste.x - l.cards[s.waste[3]].x;
    expect(xs[4]).toBe(l.waste.x);
    expect(step).toBeGreaterThan(l.cardW / 3);
    expect(xs).toEqual([2, 2, 2, 1, 0].map((k) => l.waste.x - k * step));
    // Lepeza ne prelazi na baze.
    expect(xs[0]).toBeGreaterThanOrEqual(l.foundations[3].x + l.cardW);
    expect(l.cards[s.waste[4]].z).toBeGreaterThan(l.cards[s.waste[3]].z);
    // Uzima se samo gornja karta.
    expect(hitTest(s, l, l.waste.x + 3, l.waste.y + 3)).toEqual({
      p: 'cards',
      source: { p: 'waste' },
      cards: [s.waste[4]],
    });
    expect(hitTest(s, l, xs[3] + 2, l.waste.y + 3)).toBeNull();
  });

  it('s manje od tri karte lepeza je kraća, a Klasični je bez lepeze', () => {
    const s = { ...deal(1, 3), waste: [] as number[] };
    s.waste = s.stock.splice(0, 2);
    const l = computeLayout(s, 360, 600);
    expect(l.cards[s.waste[1]].x).toBe(l.waste.x);
    expect(l.cards[s.waste[0]].x).toBeLessThan(l.waste.x);
    const { draw: _, ...one } = s;
    const k = computeLayout(one, 360, 600);
    expect(s.waste.map((c) => k.cards[c].x)).toEqual([k.waste.x, k.waste.x]);
  });
});

describe('dodir', () => {
  it('nalazi špil, dio niza i vidljivi dio karte', () => {
    const s = longest();
    const l = computeLayout(s, 375, 640);
    expect(hitTest(s, l, l.stock.x + 3, l.stock.y + 3)).toEqual({ p: 'stock' });
    const pos = l.cards[10];
    expect(hitTest(s, l, pos.x + 5, pos.y + 2)).toEqual({
      p: 'cards',
      source: { p: 'column', i: 6, count: 9 },
      cards: [10, 11, 12, 13, 14, 15, 16, 17, 18],
    });
  });

  it('zatvorene karte i prazna mjesta se ne mogu uzeti', () => {
    const s = longest();
    const l = computeLayout(s, 375, 640);
    expect(hitTest(s, l, l.cards[0].x + 5, l.cards[0].y + 1)).toBeNull();
    expect(hitTest(s, l, l.waste.x + 3, l.waste.y + 3)).toBeNull();
    expect(hitTest(s, l, l.foundations[0].x + 3, l.foundations[0].y + 3)).toBeNull();
    expect(hitTest(s, l, l.columns[0].x + 3, l.columns[0].y + 3)).toBeNull();
  });

  it('preklapanje', () => {
    const r = { x: 0, y: 0, w: 10, h: 10 };
    expect(overlap(r, { x: 5, y: 5, w: 10, h: 10 })).toBe(25);
    expect(overlap(r, { x: 10, y: 0, w: 5, h: 5 })).toBe(0);
  });
});
