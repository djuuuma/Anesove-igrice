import {
  BOOST_LEN, DS, FAST_VREF, GOLDEN_PER_LEVEL, KES_Y, PIPE_EASE, RAMP_HW, RAMP_LEN, RUNOUT, S_MIN, SLOW_VREF, VREF,
  XMAX,
} from './constants';
import { surfaceHeight, xLimit, type Pipe } from './surface';
import { buildTrack, type Piece, type Track } from './track';

/**
 * Vrste prepreka. Pri udarcu u bilo koju Pahuljko pada i nivo kreće ispočetka. Prvih pet ima svaki
 * svijet; `kiosk` je iz čaršije, `kamen` sa starog mosta, `jelka` s planine, `bala` (sijena) s bob-staze.
 */
export type ObstacleType = 'snjesko' | 'sanduk' | 'sanduk2' | 'golf' | 'kombi' | 'kiosk' | 'kamen' | 'jelka' | 'bala';

/** Veličina prepreke za sudar: pola širine, pola dužine i visina (m). Prikaz crta modele iste veličine. */
export const OBSTACLE_SIZE: Readonly<Record<ObstacleType, { hw: number; hd: number; h: number }>> = {
  snjesko: { hw: 0.55, hd: 0.5, h: 1.9 },
  sanduk: { hw: 0.55, hd: 0.55, h: 1.05 },
  sanduk2: { hw: 0.55, hd: 0.55, h: 2.1 },
  golf: { hw: 0.9, hd: 2.0, h: 1.45 },
  kombi: { hw: 1.05, hd: 2.35, h: 2.1 },
  kiosk: { hw: 1.0, hd: 1.0, h: 2.7 },
  kamen: { hw: 0.75, hd: 0.7, h: 1.15 },
  jelka: { hw: 0.75, hd: 0.75, h: 3.2 },
  bala: { hw: 1.0, hd: 0.6, h: 1.0 },
};

/** Pokretne prepreke prelaze stazu poprijeko: `auto` i `tramvaj` na raskrsnici, `skijas` na planini. */
export type MoverType = 'auto' | 'tramvaj' | 'skijas';

/** Veličina pokretne prepreke za sudar (auto stoji poprijeko, pa mu je dužina bočno). */
export const MOVER_SIZE: Readonly<Record<MoverType, { hw: number; hd: number; h: number }>> = {
  auto: { hw: 2.0, hd: 0.9, h: 1.45 },
  tramvaj: { hw: 3.4, hd: 1.25, h: 3.0 },
  skijas: { hw: 0.9, hd: 0.45, h: 1.8 },
};

/** Svijet (1 mahala, 2 čaršija, 3 stari most, 4 planina, 5 bob-staza): određuje izgled okoline. */
export type WorldId = 1 | 2 | 3 | 4 | 5;

/** Nivo kako se piše u fajlu nivoa. Sve osim prepreka može izostati. */
export interface RawLevel {
  /** Stalni ID (npr. `m-01`); na njega se vežu napredak i rezultati, ne mijenjati. */
  id: string;
  name: string;
  /** Svijet (zadano 1). */
  world?: WorldId;
  pieces: Piece[];
  /** `s` na kojem Pahuljko stoji u praćki. */
  start: number;
  /** `s` linije cilja. */
  finish: number;
  obstacles: { type: ObstacleType; s: number; x: number }[];
  /** Rampe: `s` početka rampe, `x` njene sredine. */
  ramps?: { s: number; x: number }[];
  /** Ubrzivači (strelice na ledu): `s` početka, `x` sredine. */
  boosts?: { s: number; x: number }[];
  /** Kestenovi; `y` = visina sredine kestena iznad leda (zadano KES_Y). */
  chestnuts?: { s: number; x: number; y?: number }[];
  /** Zlatni kestenovi (najviše GOLDEN_PER_LEVEL). */
  golden?: { s: number; x: number; y?: number }[];
  /** Korita (polucijev) od `from` do `to`. */
  pipes?: Pipe[];
  /**
   * Pokretne prepreke: na `s` prelaze stazu od bočnog pomaka `from` do `to` za `period` sekundi,
   * pa kreću iznova. `offset` pomjera raspored (s). Raspored teče od izbacivanja, pa je nivo uvijek isti.
   */
  movers?: { type: MoverType; s: number; from: number; to: number; period: number; offset?: number }[];
  /**
   * „Brzo“ i „sporo“ vrijeme nivoa (s) za bonus i zvjezdice. Zadano iz dužine: dužina podijeljena
   * s FAST_VREF · VREF, odnosno SLOW_VREF · VREF.
   */
  fast?: number;
  slow?: number;
}

/** Bilo šta u šta se može udariti (za događaj pada). */
export interface Hit {
  type: ObstacleType | MoverType;
  s: number;
  x: number;
}

export interface Obstacle extends Hit {
  type: ObstacleType;
  hw: number;
  hd: number;
  h: number;
}

export interface Mover extends Hit {
  type: MoverType;
  /** Put preko staze: od `from` do `to` za `period` s (`x` je isto što i `from`). */
  from: number;
  to: number;
  period: number;
  offset: number;
  hw: number;
  hd: number;
  h: number;
}

export interface Ramp {
  s: number;
  x: number;
}

export interface Boost {
  s: number;
  x: number;
}

export interface Chestnut {
  s: number;
  x: number;
  /** Visina iznad leda ispod kestena. */
  y: number;
  /** Visina iznad središnje linije staze (led ispod kestena + `y`). */
  top: number;
  golden: boolean;
}

/** Provjeren nivo s izračunatom stazom; sve liste su poredane po `s`. */
export interface Level {
  id: string;
  name: string;
  world: WorldId;
  pieces: readonly Piece[];
  start: number;
  finish: number;
  track: Track;
  obstacles: readonly Obstacle[];
  ramps: readonly Ramp[];
  boosts: readonly Boost[];
  /** Obični i zlatni kestenovi zajedno (indeks u ovoj listi je indeks u `RideState.got`). */
  chestnuts: readonly Chestnut[];
  /** Broj običnih i broj zlatnih kestenova. */
  chestnutCount: number;
  goldenCount: number;
  pipes: readonly Pipe[];
  movers: readonly Mover[];
  /** Do ovog vremena je vožnja „brza“ (puni bonus, uslov za ★★★); od `slow` nema bonusa. */
  fast: number;
  slow: number;
}

export class LevelError extends Error {}

/** Iza praćke treba mjesta za kameru i zatezanje. */
const START_MIN = S_MIN + 20;
/** Najkraća vožnja od starta do cilja. */
const MIN_LENGTH = 100;
/** Prepreka ne smije biti preblizu startu ni iza cilja. */
const OBSTACLE_AFTER_START = 15;
/** Od rampe do cilja treba mjesta za skok. */
const RAMP_BEFORE_FINISH = 30;
/** Najkraće puno korito (bez prelaza). */
const PIPE_MIN = 10;
/** Pokretna prepreka ne smije biti preblizu startu (dok se kamera spušta). */
const MOVER_AFTER_START = 30;

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const byS = <T extends { s: number; x: number }>(a: T, b: T): number => a.s - b.s || a.x - b.x;

/** Provjeri nivo i izračunaj stazu. Greška je `LevelError` s porukom na bosanskom. */
export function parseLevel(raw: RawLevel): Level {
  const fail = (msg: string): never => {
    throw new LevelError(`Nivo ${raw.id || '?'}: ${msg}`);
  };
  if (!raw.id) fail('nema ID');
  const world = raw.world ?? 1;
  if (![1, 2, 3, 4, 5].includes(world)) fail('svijet mora biti od 1 do 5');
  if (!raw.pieces?.length) fail('staza nema nijedan komad');
  raw.pieces.forEach(([len, deg, gr], i) => {
    if (!finite(len) || len <= 0 || len % DS !== 0) fail(`komad ${i + 1}: dužina mora biti pozitivna i djeljiva s ${DS}`);
    if (!finite(deg) || Math.abs(deg) > 90) fail(`komad ${i + 1}: skretanje mora biti između −90° i 90°`);
    if (!finite(gr) || gr < 0 || gr > 0.4) fail(`komad ${i + 1}: strmina mora biti između 0 i 0,4`);
  });
  const track = buildTrack(raw.pieces);
  if (!finite(raw.start) || raw.start < START_MIN) fail(`start mora biti na s ≥ ${START_MIN}`);
  if (!finite(raw.finish) || raw.finish < raw.start + MIN_LENGTH) fail(`cilj mora biti bar ${MIN_LENGTH} m iza starta`);
  if (raw.finish + RUNOUT > track.end) fail(`iza cilja treba bar ${RUNOUT} m staze (staza ide do ${track.end})`);

  // korita prvo, jer od njih zavisi širina staze
  const pipes = (raw.pipes ?? []).map((p, i): Pipe => {
    const name = `korito ${i + 1}`;
    if (!finite(p.from) || !finite(p.to) || p.to - p.from < PIPE_MIN) fail(`${name}: mora biti dugo bar ${PIPE_MIN} m`);
    if (p.from - PIPE_EASE < raw.start + OBSTACLE_AFTER_START || p.to + PIPE_EASE > raw.finish) {
      fail(`${name}: s prelazom (${PIPE_EASE} m) mora biti između ${raw.start + OBSTACLE_AFTER_START} i cilja`);
    }
    return { from: p.from, to: p.to };
  });
  pipes.sort((a, b) => a.from - b.from);
  for (let i = 1; i < pipes.length; i++) {
    if (pipes[i].from - PIPE_EASE < pipes[i - 1].to + PIPE_EASE) fail(`korita ${i} i ${i + 1} se preklapaju`);
  }
  const inPipe = (s0: number, s1: number) => pipes.some((p) => s1 > p.from - PIPE_EASE && s0 < p.to + PIPE_EASE);

  const obstacles = raw.obstacles.map((o, i): Obstacle => {
    const size = OBSTACLE_SIZE[o.type];
    if (!size) fail(`prepreka ${i + 1}: nepoznata vrsta „${o.type}“`);
    if (!finite(o.s) || o.s < raw.start + OBSTACLE_AFTER_START || o.s > raw.finish) {
      fail(`prepreka ${i + 1} (${o.type}): s mora biti između ${raw.start + OBSTACLE_AFTER_START} i cilja`);
    }
    if (!finite(o.x) || Math.abs(o.x) > xLimit(pipes, o.s)) fail(`prepreka ${i + 1} (${o.type}): x mora biti unutar korita (±${XMAX})`);
    return { type: o.type, s: o.s, x: o.x, ...size };
  });
  obstacles.sort(byS);

  const ramps = (raw.ramps ?? []).map((r, i): Ramp => {
    const name = `rampa ${i + 1}`;
    if (!finite(r.s) || r.s < raw.start + OBSTACLE_AFTER_START || r.s > raw.finish - RAMP_BEFORE_FINISH) {
      fail(`${name}: s mora biti između ${raw.start + OBSTACLE_AFTER_START} i ${raw.finish - RAMP_BEFORE_FINISH}`);
    }
    if (!finite(r.x) || Math.abs(r.x) + RAMP_HW > XMAX + 1e-9) fail(`${name}: mora cijela stati u korito (|x| ≤ ${XMAX - RAMP_HW})`);
    if (inPipe(r.s, r.s + RAMP_LEN)) fail(`${name}: ne smije biti u koritu`);
    return { s: r.s, x: r.x };
  });
  ramps.sort(byS);

  const boosts = (raw.boosts ?? []).map((b, i): Boost => {
    const name = `ubrzivač ${i + 1}`;
    if (!finite(b.s) || b.s < raw.start || b.s + BOOST_LEN > raw.finish) fail(`${name}: mora biti između starta i cilja`);
    if (!finite(b.x) || Math.abs(b.x) > XMAX) fail(`${name}: x mora biti unutar korita (±${XMAX})`);
    return { s: b.s, x: b.x };
  });
  boosts.sort(byS);

  const golden = raw.golden ?? [];
  if (golden.length > GOLDEN_PER_LEVEL) fail(`najviše ${GOLDEN_PER_LEVEL} zlatna kestena`);
  const chestnut = (k: { s: number; x: number; y?: number }, isGolden: boolean, i: number): Chestnut => {
    const name = `${isGolden ? 'zlatni kesten' : 'kesten'} ${i + 1}`;
    const y = k.y ?? KES_Y;
    if (!finite(k.s) || k.s < raw.start || k.s > raw.finish) fail(`${name}: mora biti između starta i cilja`);
    if (!finite(k.x) || Math.abs(k.x) > xLimit(pipes, k.s) + 1e-9) fail(`${name}: x mora biti unutar korita`);
    if (!finite(y) || y < 0.3 || y > 6) fail(`${name}: visina mora biti između 0,3 i 6 m`);
    return { s: k.s, x: k.x, y, top: surfaceHeight(pipes, k.s, k.x) + y, golden: isGolden };
  };
  const chestnuts = [
    ...(raw.chestnuts ?? []).map((k, i) => chestnut(k, false, i)),
    ...golden.map((k, i) => chestnut(k, true, i)),
  ];
  chestnuts.sort(byS);

  const movers = (raw.movers ?? []).map((m, i): Mover => {
    const name = `pokretna prepreka ${i + 1} (${m.type})`;
    const size = MOVER_SIZE[m.type];
    if (!size) fail(`pokretna prepreka ${i + 1}: nepoznata vrsta „${m.type}“`);
    if (!finite(m.s) || m.s < raw.start + MOVER_AFTER_START || m.s > raw.finish) {
      fail(`${name}: s mora biti između ${raw.start + MOVER_AFTER_START} i cilja`);
    }
    if (!finite(m.from) || !finite(m.to) || m.from === m.to) fail(`${name}: from i to moraju biti različiti brojevi`);
    if (!finite(m.period) || m.period <= 0) fail(`${name}: period mora biti pozitivan`);
    const offset = m.offset ?? 0;
    if (!finite(offset)) fail(`${name}: offset mora biti broj`);
    if (inPipe(m.s - size.hd, m.s + size.hd)) fail(`${name}: ne smije biti u koritu`);
    return { type: m.type, s: m.s, x: m.from, from: m.from, to: m.to, period: m.period, offset, ...size };
  });
  movers.sort((a, b) => a.s - b.s);

  const len = raw.finish - raw.start;
  const fast = raw.fast ?? Math.round((len / (FAST_VREF * VREF)) * 10) / 10;
  const slow = raw.slow ?? Math.round((len / (SLOW_VREF * VREF)) * 10) / 10;
  if (!finite(fast) || !finite(slow) || fast <= 0 || slow <= fast) fail('vremena: mora biti 0 < fast < slow');

  return {
    id: raw.id, name: raw.name, world, pieces: raw.pieces, start: raw.start, finish: raw.finish, track,
    obstacles, ramps, boosts, chestnuts, chestnutCount: chestnuts.length - golden.length, goldenCount: golden.length,
    pipes, movers, fast, slow,
  };
}
