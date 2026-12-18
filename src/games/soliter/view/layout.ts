import { CARD_COUNT, SUITS } from '../logic/cards';
import { COLUMNS, drawOf, type Source, type State } from '../logic/game';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CardPos {
  x: number;
  y: number;
  z: number;
  up: boolean;
  /** Karta tačno na drugoj karti: bez sjene, da se sjene u hrpi ne saberu. */
  flat?: boolean;
  /** Otvorena karta koja se trenutno ne može uzeti (samo Spider). */
  dim?: boolean;
}

export interface Layout {
  cardW: number;
  cardH: number;
  /** Položaj svake karte (indeks = karta). */
  cards: CardPos[];
  foundations: Rect[];
  waste: Rect;
  stock: Rect;
  columns: Rect[];
}

const MAX_CARD_W = 92;
const RATIO = 1.42;
const PAD = 6;
const MIN_DOWN_STEP = 2;
/** Po tri: toliko gornjih karata otvorene hrpe se vidi lepezom ulijevo. */
export const FAN = 3;

/** Razmaci u koloni: ako ne stane, prvo se sabijaju zatvorene karte, pa otvorene. */
export function columnSteps(down: number, up: number, cardH: number, room: number) {
  let downStep = cardH * 0.16;
  let upStep = cardH * 0.32;
  const gaps = Math.max(0, up - 1);
  if (down * downStep + gaps * upStep > room) {
    if (down > 0) {
      downStep = Math.max(MIN_DOWN_STEP, Math.min(downStep, (room - gaps * upStep) / down));
    }
    if (gaps > 0) {
      upStep = Math.max(0, Math.min(upStep, (room - down * downStep) / gaps));
    }
  }
  return { downStep, upStep };
}

export function computeLayout(s: State, width: number, height: number): Layout {
  const gap = width < 420 ? 4 : 10;
  const byWidth = (width - 2 * PAD - (COLUMNS - 1) * gap) / COLUMNS;
  // Toliko visoka karta da se i u najdužoj koloni (6 + 13) vide sve oznake. Na niskom
  // ekranu (položen telefon) karta je ipak veća, a najduže kolone se jače sabijaju.
  const readableH = (height - 34) / 5.5;
  const byHeight = Math.max(readableH, Math.min(84, height * 0.28)) / RATIO;
  const cardW = Math.max(16, Math.floor(Math.min(MAX_CARD_W, byWidth, byHeight)));
  const cardH = Math.round(cardW * RATIO);
  const left = Math.round((width - COLUMNS * cardW - (COLUMNS - 1) * gap) / 2);
  const tableauY = PAD + cardH + 10;
  const room = Math.max(0, height - PAD - cardH - tableauY);
  const slot = (i: number, y: number): Rect => ({
    x: left + i * (cardW + gap),
    y,
    w: cardW,
    h: cardH,
  });

  const foundations = Array.from({ length: SUITS }, (_, i) => slot(i, PAD));
  const waste = slot(5, PAD);
  const stock = slot(6, PAD);
  const columns = Array.from({ length: COLUMNS }, (_, i) => slot(i, tableauY));

  const cards: CardPos[] = new Array(CARD_COUNT);
  const pile = (ids: number[], r: Rect, up: boolean) =>
    ids.forEach((c, k) => {
      cards[c] = { x: r.x, y: r.y, z: k + 1, up, flat: k > 0 };
    });
  pile(s.stock, stock, false);
  pile(s.waste, waste, true);
  if (drawOf(s) === 3) {
    // Gornja karta ostaje na mjestu hrpe, a ispod nje se vide još dvije, ulijevo (do baza).
    const step = (cardW + gap) / 2;
    const n = s.waste.length;
    s.waste.forEach((c, k) => {
      const fromTop = Math.min(FAN - 1, n - 1 - k);
      cards[c] = { ...cards[c], x: waste.x - fromTop * step, flat: k > 0 && fromTop === FAN - 1 };
    });
  }
  s.foundations.forEach((f, i) => pile(f, foundations[i], true));
  s.columns.forEach((col, i) => {
    const { downStep, upStep } = columnSteps(col.down.length, col.up.length, cardH, room);
    const { x } = columns[i];
    let y = tableauY;
    let z = 1;
    for (const c of col.down) {
      cards[c] = { x, y, z: z++, up: false };
      y += downStep;
    }
    for (const c of col.up) {
      cards[c] = { x, y, z: z++, up: true };
      y += upStep;
    }
  });
  return { cardW, cardH, cards, foundations, waste, stock, columns };
}

export const inside = (r: Rect, x: number, y: number) =>
  x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/** Površina preklapanja dva pravougaonika. */
export function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export type Hit = { p: 'stock' } | { p: 'cards'; source: Source; cards: number[] };

/** Šta je pod prstom? Računa se iz rasporeda, pa animacije ne smetaju. */
export function hitTest(s: State, l: Layout, x: number, y: number): Hit | null {
  if (inside(l.stock, x, y)) return { p: 'stock' };
  // Uzima se samo gornja karta otvorene hrpe (po tri je ona na mjestu hrpe, desno u lepezi).
  if (inside(l.waste, x, y)) {
    const cards = s.waste.slice(-1);
    return cards.length ? { p: 'cards', source: { p: 'waste' }, cards } : null;
  }
  for (let suit = 0; suit < SUITS; suit++) {
    if (!inside(l.foundations[suit], x, y)) continue;
    const cards = s.foundations[suit].slice(-1);
    return cards.length ? { p: 'cards', source: { p: 'foundation', suit }, cards } : null;
  }
  for (let i = 0; i < COLUMNS; i++) {
    const up = s.columns[i].up;
    for (let k = up.length - 1; k >= 0; k--) {
      const pos = l.cards[up[k]];
      if (!inside({ x: pos.x, y: pos.y, w: l.cardW, h: l.cardH }, x, y)) continue;
      return { p: 'cards', source: { p: 'column', i, count: up.length - k }, cards: up.slice(k) };
    }
  }
  return null;
}
