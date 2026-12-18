import { CARD_COUNT } from '../logic/spider/cards';
import {
  COLUMNS,
  RUNS,
  runLength,
  suitsOf,
  type SpiderSource,
  type SpiderState,
} from '../logic/spider/game';
import { inside, type CardPos, type Rect } from './layout';

export interface SpiderLayout {
  cardW: number;
  cardH: number;
  cards: CardPos[];
  /** Cijela hrpa za dijeljenje (svi paketi). */
  stock: Rect;
  /** Mjesto prvog završenog niza. */
  completed: Rect;
  /** Prostor za „Etapa“ i „Potezi“ između završenih nizova i špila. */
  info: Rect;
  /** Prazna mjesta kolona. */
  columns: Rect[];
  /** Kolone s pripadajućim razmakom, do dna stola: za dodir i spuštanje karata. */
  zones: Rect[];
}

const MAX_CARD_W = 84;
const RATIO = 1.42;
const PAD = 6;
/** Veličina oznake u uglu (soliter.css → .sol-soliter-spider .sol-corner). */
export const LABEL = 0.5;
const MIN_DOWN_STEP = 2;
const MIN_UP_STEP = 4;
const PILE_STEP = 0.25;

/**
 * Razmaci u koloni. Ako ne stane, sabijaju se redom: zatvorene karte, otvorene koje se ne mogu
 * uzeti, pa niz; prvo dok se oznake još vide, a tek onda jače.
 */
export function spiderSteps(
  down: number,
  fixed: number,
  run: number,
  cardW: number,
  cardH: number,
  room: number,
) {
  const n = [down, fixed, Math.max(0, run - 1)];
  const step = [cardH * 0.14, cardH * 0.42, cardH * 0.42];
  const total = () => n.reduce((sum, count, i) => sum + count * step[i], 0);
  const shrink = (i: number, min: number) => {
    const over = total() - room;
    if (over > 0 && n[i] > 0) step[i] = Math.max(Math.min(min, step[i]), step[i] - over / n[i]);
  };
  shrink(0, MIN_DOWN_STEP);
  shrink(1, cardW * LABEL);
  shrink(2, cardW * LABEL);
  shrink(1, MIN_UP_STEP);
  shrink(2, MIN_UP_STEP);
  // Izuzetno duga kolona: sve ravnomjerno, samo da stane.
  const scale = total() > room ? Math.max(0, room) / total() : 1;
  return { downStep: step[0] * scale, fixedStep: step[1] * scale, runStep: step[2] * scale };
}

export function computeSpiderLayout(s: SpiderState, width: number, height: number): SpiderLayout {
  const gap = width < 420 ? 2 : width < 700 ? 4 : 8;
  const byWidth = (width - 2 * PAD - (COLUMNS - 1) * gap) / COLUMNS;
  const readableH = (height - 34) / 5.5;
  const byHeight = Math.max(readableH, Math.min(84, height * 0.28)) / RATIO;
  const cardW = Math.max(16, Math.floor(Math.min(MAX_CARD_W, byWidth, byHeight)));
  const cardH = Math.round(cardW * RATIO);
  const left = Math.round((width - COLUMNS * cardW - (COLUMNS - 1) * gap) / 2);
  const tableauY = PAD + cardH + 10;
  const room = Math.max(0, height - PAD - cardH - tableauY);

  const columns = Array.from({ length: COLUMNS }, (_, i) => ({
    x: left + i * (cardW + gap),
    y: tableauY,
    w: cardW,
    h: cardH,
  }));
  const zones = columns.map(({ x }) => ({
    x: x - gap / 2,
    y: tableauY - 5,
    w: cardW + gap,
    h: height - tableauY + 5,
  }));

  const cards: CardPos[] = new Array(CARD_COUNT);
  const pileStep = Math.round(cardW * PILE_STEP);

  // Paketi za dijeljenje: sljedeći je skroz lijevo i iznad ostalih.
  const right = columns[COLUMNS - 1].x;
  const packs = Math.ceil(s.stock.length / COLUMNS);
  const stockX = right - Math.max(0, packs - 1) * pileStep;
  s.stock.forEach((c, k) => {
    const fromNext = Math.floor((s.stock.length - 1 - k) / COLUMNS);
    cards[c] = {
      x: stockX + fromNext * pileStep,
      y: PAD,
      z: k + 1,
      up: false,
      flat: k % COLUMNS > 0,
    };
  });
  const stock = { x: stockX, y: PAD, w: right + cardW - stockX, h: cardH };

  // Završeni nizovi: kralj je na vrhu.
  s.completed.forEach((run, i) =>
    run.forEach((c, k) => {
      cards[c] = {
        x: left + i * pileStep,
        y: PAD,
        z: (i + 1) * run.length - k,
        up: true,
        flat: k < run.length - 1,
      };
    }),
  );
  const completed = { x: left, y: PAD, w: cardW, h: cardH };
  // Mjesto je stalno (za svih 8 nizova i 5 paketa), da se tekst ne pomjera.
  const infoX = left + cardW + (RUNS - 1) * pileStep + 4;
  const info = { x: infoX, y: PAD, w: right - 4 * pileStep - 4 - infoX, h: cardH };

  s.columns.forEach(({ down, up }, i) => {
    const run = runLength(up, suitsOf(s));
    const fixed = up.length - run;
    const steps = spiderSteps(down.length, fixed, run, cardW, cardH, room);
    const { x } = columns[i];
    let y = tableauY;
    let z = 1;
    for (const c of down) {
      cards[c] = { x, y, z: z++, up: false };
      y += steps.downStep;
    }
    up.forEach((c, k) => {
      const dim = k < fixed;
      cards[c] = { x, y, z: z++, up: true, dim };
      y += dim ? steps.fixedStep : steps.runStep;
    });
  });
  return { cardW, cardH, cards, stock, completed, info, columns, zones };
}

export type SpiderHit =
  | { p: 'stock' }
  | { p: 'cards'; source: SpiderSource; cards: number[]; fixed?: boolean };

/** Šta je pod prstom? Razmak između kolona pripada bližoj koloni. */
export function spiderHitTest(
  s: SpiderState,
  l: SpiderLayout,
  x: number,
  y: number,
): SpiderHit | null {
  if (inside(l.stock, x, y)) return s.stock.length ? { p: 'stock' } : null;
  const i = l.zones.findIndex((zone) => inside(zone, x, y));
  if (i < 0) return null;
  const { up } = s.columns[i];
  const run = runLength(up, suitsOf(s));
  for (let k = up.length - 1; k >= 0; k--) {
    const top = l.cards[up[k]].y;
    if (y < top || y > top + l.cardH) continue;
    const count = up.length - k;
    if (count > run) return { p: 'cards', source: { i, count }, cards: [up[k]], fixed: true };
    return { p: 'cards', source: { i, count }, cards: up.slice(k) };
  }
  return null;
}
