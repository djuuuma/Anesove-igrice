/**
 * Prevlačenje bloka (čista računica, s testovima). Blok prati prst korak po korak kroz slobodna
 * polja i ide dalje samo dok se tako približava prstu: brz pokret ne preskače zid, a blok sam ne
 * obilazi prepreku. Na uglu prvo pokuša osu na kojoj je prst dalje.
 */
import { exitDoors, fits, grid, STEPS } from '../logic/game';
import { OUT } from '../logic/level';
import type { Level, Pos, State } from '../logic/types';

/** Koliko blok mora preći preko ivice vrata da izađe (u poljima). */
export const EXIT_PULL = 0.35;

export interface DragFrame {
  /** Polje na kojem bi blok stao da je pušten sada. */
  cur: Pos;
  /** Prikaz (može biti između polja i iza ivice kod izlaska). */
  view: [number, number];
  /** Vrata kroz koja blok može izaći s `cur` (svijetle dok se vuče). */
  canExit: number[];
  /** Vrata kroz koja bi blok izašao da je pušten sada. */
  exit: number | null;
}

/** Koliko polja blok još ima do ivice vrata (0 = već je na njoj). */
function toEdge(level: Level, i: number, at: Pos, door: number): number {
  const d = level.doors[door], shape = level.blocks[i].shape, [or, oc] = OUT[d.side];
  const vertical = or !== 0, edge = vertical ? d.cells[0][0] : d.cells[0][1];
  const front = Math.max(...shape.map(([r, c]) => (vertical ? (at[0] + r) * or : (at[1] + c) * oc)));
  return Math.max(0, front - (vertical ? edge * or : edge * oc));
}

/**
 * `start` = gdje je blok bio na početku prevlačenja, `cur` = gdje je sada, `want` = gdje bi bio da
 * prati prst tačno (u poljima, može biti između polja).
 */
export function dragFrame(level: Level, s: State, i: number, cur: Pos, want: [number, number]): DragFrame {
  const g = grid(level, s), steps = STEPS[level.blocks[i].axis ?? 'all'];
  const allowed = (dr: number, dc: number) => steps.some(([a, b]) => a === dr && b === dc);
  let p: Pos = cur;
  for (let k = 0; k < 64; k++) {
    const dr = want[0] - p[0], dc = want[1] - p[1];
    const order: Pos[] = Math.abs(dr) >= Math.abs(dc) ? [[Math.sign(dr), 0], [0, Math.sign(dc)]] : [[0, Math.sign(dc)], [Math.sign(dr), 0]];
    let moved = false;
    for (const [sr, sc] of order) {
      if ((sr === 0 && sc === 0) || (sr !== 0 && Math.abs(dr) < 0.5) || (sc !== 0 && Math.abs(dc) < 0.5) || !allowed(sr, sc)) continue;
      const n: Pos = [p[0] + sr, p[1] + sc];
      if (fits(level, g, i, n)) { p = n; moved = true; break; }
    }
    if (!moved) break;
  }
  const canExit = exitDoors(level, s, i, p, g);
  // izlazak: prst vuče blok preko ivice vrata
  for (const door of canExit) {
    const [or, oc] = OUT[level.doors[door].side];
    const pull = (want[0] - p[0]) * or + (want[1] - p[1]) * oc, dist = toEdge(level, i, p, door);
    if (pull > 0.05) {
      const shown = Math.min(pull, dist + 1.6);
      return { cur: p, view: [p[0] + or * shown, p[1] + oc * shown], canExit, exit: pull >= dist + EXIT_PULL ? door : null };
    }
  }
  // inače blok malo prati prst prema sljedećem polju (ili samo malo, ako je ono zauzeto)
  const dr = want[0] - p[0], dc = want[1] - p[1], vertical = Math.abs(dr) >= Math.abs(dc);
  const sr = vertical ? Math.sign(dr) : 0, sc = vertical ? 0 : Math.sign(dc), delta = vertical ? dr : dc;
  const free = (sr || sc) && allowed(sr, sc) && fits(level, g, i, [p[0] + sr, p[1] + sc]);
  const lean = Math.max(-1, Math.min(1, delta)) * (free ? 0.45 : 0.1);
  return { cur: p, view: [p[0] + (vertical ? lean : 0), p[1] + (vertical ? 0 : lean)], canExit, exit: null };
}
