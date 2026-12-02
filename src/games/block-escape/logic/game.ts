import { OUT } from './level';
import type { Barrier, Level, Move, Pos, State } from './types';

const FREE = -1;
const WALL = -2;
/** Koraci od jednog polja koje blok smije napraviti (blok na šini samo po svojoj osi). */
export const STEPS: Record<'h' | 'v' | 'all', Pos[]> = {
  h: [[0, -1], [0, 1]],
  v: [[-1, 0], [1, 0]],
  all: [[-1, 0], [1, 0], [0, -1], [0, 1]],
};

export function initialState(level: Level): State {
  return {
    pos: level.blocks.map((b) => b.start),
    colors: level.blocks.map((b) => b.color),
    doorTurn: level.doors.map(() => 0),
  };
}

export const exitedCount = (s: State) => s.pos.reduce((n, p) => n + (p ? 0 : 1), 0);
export const isSolved = (s: State) => s.pos.every((p) => p === null);
export const doorColor = (level: Level, s: State, door: number) => {
  const { colors } = level.doors[door];
  return colors[s.doorTurn[door] % colors.length];
};
export const blockIndex = (level: Level, id: string) => level.blocks.findIndex((b) => b.id === id);

export function isOpen(level: Level, s: State, b: Barrier): boolean {
  if ('after' in b.opens) return exitedCount(s) >= b.opens.after;
  return s.pos[blockIndex(level, b.opens.block)] === null;
}

/** Mreža zauzetosti: FREE, WALL (van table ili zatvorena prepreka) ili broj bloka. */
export function grid(level: Level, s: State): Int16Array {
  const g = new Int16Array(level.rows * level.cols);
  level.floor.forEach((f, i) => { g[i] = f ? FREE : WALL; });
  for (const b of level.barriers) if (!isOpen(level, s, b)) for (const [r, c] of b.cells) g[r * level.cols + c] = WALL;
  s.pos.forEach((p, i) => {
    if (p) for (const [r, c] of level.blocks[i].shape) g[(p[0] + r) * level.cols + p[1] + c] = i;
  });
  return g;
}

/** Da li blok `i` može stati na `p` (ne računajući sebe). */
export function fits(level: Level, g: Int16Array, i: number, p: Pos): boolean {
  return level.blocks[i].shape.every(([dr, dc]) => {
    const r = p[0] + dr, c = p[1] + dc;
    if (r < 0 || c < 0 || r >= level.rows || c >= level.cols) return false;
    const v = g[r * level.cols + c];
    return v === FREE || v === i;
  });
}

/**
 * Sva polja do kojih blok stiže jednim prevlačenjem (uključujući ono na kojem stoji), korak po
 * korak kroz slobodna polja. Blok na šini ide samo po svojoj osi.
 */
export function reachable(level: Level, s: State, i: number, g = grid(level, s)): Pos[] {
  const start = s.pos[i];
  if (!start) return [];
  const steps = STEPS[level.blocks[i].axis ?? 'all'], seen = new Set([start[0] * 64 + start[1]]), out: Pos[] = [start];
  for (let k = 0; k < out.length; k++) {
    const [r, c] = out[k];
    for (const [dr, dc] of steps) {
      const n: Pos = [r + dr, c + dc], key = n[0] * 64 + n[1];
      if (!seen.has(key) && fits(level, g, i, n)) { seen.add(key); out.push(n); }
    }
  }
  return out;
}

/**
 * Vrata kroz koja blok `i` može izaći sa položaja `at`. Uslovi: boja vrata je boja bloka, cijeli
 * blok staje u otvor, šina (ako je ima) ide prema vratima, a svako polje bloka do vrata prelazi
 * samo preko slobodnog poda ili vlastitih polja.
 */
export function exitDoors(level: Level, s: State, i: number, at: Pos, g = grid(level, s)): number[] {
  const block = level.blocks[i], out: number[] = [];
  for (const door of level.doors) {
    if (doorColor(level, s, door.index) !== s.colors[i]) continue;
    const vertical = door.side === 'up' || door.side === 'down';
    if (block.axis && (block.axis === 'v') !== vertical) continue;
    const [or, oc] = OUT[door.side];
    // ivica: red (gore/dolje) ili kolona (lijevo/desno) na kojoj su vrata
    const edge = vertical ? door.cells[0][0] : door.cells[0][1];
    const lo = vertical ? door.cells[0][1] : door.cells[0][0], hi = lo + door.cells.length - 1;
    const ok = block.shape.every(([dr, dc]) => {
      let r = at[0] + dr, c = at[1] + dc;
      const along = vertical ? c : r;
      if (along < lo || along > hi) return false;
      // polje mora biti s unutrašnje strane ivice, pa se kreće prema njoj
      if ((vertical ? (r - edge) * or : (c - edge) * oc) > 0) return false;
      for (;;) {
        const v = g[r * level.cols + c];
        if (v !== FREE && v !== i) return false;
        if ((vertical ? r : c) === edge) return true;
        r += or; c += oc;
      }
    });
    if (ok) out.push(door.index);
  }
  return out;
}

const same = (a: Pos, b: Pos) => a[0] === b[0] && a[1] === b[1];

/** Svi dozvoljeni potezi: pomjeranje na svako drugo dostupno polje i svaki mogući izlazak. */
export function legalMoves(level: Level, s: State): Move[] {
  const g = grid(level, s), out: Move[] = [];
  s.pos.forEach((p, i) => {
    if (!p) return;
    const id = level.blocks[i].id;
    for (const to of reachable(level, s, i, g)) {
      if (!same(to, p)) out.push({ t: 'move', block: id, to });
      for (const door of exitDoors(level, s, i, to, g)) out.push({ t: 'exit', block: id, from: to, door });
    }
  });
  return out;
}

/**
 * Odigraj potez; vraća novo stanje (ulaz se ne mijenja) ili `null` za nedozvoljen potez.
 * Redoslijed: izlazak, zatim (iz stanja) brojači i kapije, pa boja tih vrata. Ako blok nije
 * izašao, provjerava se boja na podu.
 */
export function applyMove(level: Level, s: State, m: Move): State | null {
  const i = blockIndex(level, m.block), p = s.pos[i];
  if (i < 0 || !p) return null;
  const g = grid(level, s), target = m.t === 'move' ? m.to : m.from;
  if (!Array.isArray(target) || !reachable(level, s, i, g).some((q) => same(q, target))) return null;
  const pos = [...s.pos], colors = [...s.colors], doorTurn = [...s.doorTurn];
  if (m.t === 'exit') {
    if (!exitDoors(level, s, i, m.from, g).includes(m.door)) return null;
    pos[i] = null;
    if (level.doors[m.door].colors.length > 1) doorTurn[m.door]++;
  } else {
    if (same(m.to, p)) return null;
    pos[i] = m.to;
    const paint = level.paint;
    if (paint && level.blocks[i].shape.some(([dr, dc]) => paint.cells.some(([r, c]) => r === m.to[0] + dr && c === m.to[1] + dc))) colors[i] = paint.color;
  }
  return { pos, colors, doorTurn };
}

/** Ponovi poteze od početka; `null` ako je neki nedozvoljen. */
export function replay(level: Level, moves: readonly Move[], from: State = initialState(level)): State | null {
  let s: State | null = from;
  for (const m of moves) {
    s = applyMove(level, s, m);
    if (!s) return null;
  }
  return s;
}
