import { PIPE_EASE, XMAX, XMAX_PIPE } from './constants';
import { lerp, smooth } from './math';
import { PROFILE } from './track';

/** Korito: puni polucijev od `from` do `to` (s), s prelazom od PIPE_EASE m na oba kraja. */
export interface Pipe {
  from: number;
  to: number;
}

/**
 * Presjek korita od sredine prema ivici: [bočni pomak m, visina m]. Dno je ravno do 2 m, zid se
 * savija sve strmije do ivice na ~6,1 m (visina 3 m), iza nje je ravan nasip pa pad prema terenu.
 */
export const PIPE_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [2.0, 0], [2.9, 0.1], [3.5, 0.3], [3.9, 0.5], [4.4, 0.85], [4.9, 1.3], [5.3, 1.75], [5.65, 2.25],
  [6.1, 3.0], [6.7, 3.25], [7.3, 3.25], [8.2, 2.2], [9.5, 0.72],
];

/** Visina i nagib izlomljene linije `table` na udaljenosti `a ≥ 0` od sredine. */
function tableAt(table: readonly (readonly [number, number])[], a: number): { h: number; slope: number } {
  for (let i = 1; i < table.length; i++) {
    if (a <= table[i][0]) {
      const [x0, h0] = table[i - 1];
      const [x1, h1] = table[i];
      const slope = (h1 - h0) / (x1 - x0);
      return { h: h0 + slope * (a - x0), slope };
    }
  }
  return { h: table[table.length - 1][1], slope: 0 };
}

/** Koliko je staza na `s` korito: 0 = obična staza, 1 = puno korito (glatki prelaz bez trigonometrije). */
export function pipeWeight(pipes: readonly Pipe[], s: number): number {
  let w = 0;
  for (const p of pipes) {
    const a = p.from - PIPE_EASE, b = p.to + PIPE_EASE;
    if (s <= a || s >= b) continue;
    w = Math.max(w, smooth((s - a) / PIPE_EASE) * smooth((b - s) / PIPE_EASE));
  }
  return w;
}

/** Visina leda (ili snijega) na `s`, bočno `x`, iznad središnje linije staze. */
export function surfaceHeight(pipes: readonly Pipe[], s: number, x: number): number {
  const a = Math.abs(x);
  const base = tableAt(PROFILE, a).h;
  const w = pipes.length ? pipeWeight(pipes, s) : 0;
  return w > 0 ? lerp(base, tableAt(PIPE_PROFILE, a).h, w) : base;
}

/** Nagib površine bočno (dh/dx; plus = površina se diže udesno). */
export function surfaceSlope(pipes: readonly Pipe[], s: number, x: number): number {
  const a = Math.abs(x);
  const base = tableAt(PROFILE, a).slope;
  const w = pipes.length ? pipeWeight(pipes, s) : 0;
  return Math.sign(x) * (w > 0 ? lerp(base, tableAt(PIPE_PROFILE, a).slope, w) : base);
}

/** Najveći bočni pomak na `s`: XMAX na običnoj stazi, XMAX_PIPE u koritu. */
export function xLimit(pipes: readonly Pipe[], s: number): number {
  const w = pipes.length ? pipeWeight(pipes, s) : 0;
  return w > 0 ? lerp(XMAX, XMAX_PIPE, w) : XMAX;
}
