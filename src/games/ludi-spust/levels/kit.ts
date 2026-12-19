import { GA, RAMP_H, RAMP_LEN, RAMP_VH, RAMP_VH2, RIDER_MID, VREF } from '../logic/constants';
import { lerp } from '../logic/math';

/** Pomoćne funkcije za pisanje nivoa (kestenovi u nizu, po putanji skoka i po zidovima korita). */

export interface Spot {
  s: number;
  x: number;
  y?: number;
}

/** Niz kestenova od (s0, x0) do (s1, x1), svakih `step` metara. */
export function line(s0: number, s1: number, x0: number, x1: number, step = 4): Spot[] {
  const out: Spot[] = [];
  for (let s = s0; s <= s1 + 0.01; s += step) out.push({ s, x: lerp(x0, x1, (s - s0) / (s1 - s0 || 1)) });
  return out;
}

/** `n` kestenova po putanji skoka s rampe koja počinje na `rampS` (pri brzini `v` m/s). */
export function arc(rampS: number, x: number, n = 6, v = 25): Spot[] {
  const vh = RAMP_VH + (RAMP_VH2 * v) / VREF;
  const out: Spot[] = [];
  for (let k = 1; k <= n; k++) {
    const t = k * 0.13;
    out.push({ s: rampS + RAMP_LEN + v * t, x, y: RAMP_H + vh * t - (GA / 2) * t * t + RIDER_MID });
  }
  return out;
}

/** Bočni pomaci kestenova u koritu: od dna uz desni zid do vrha, preko dna, uz lijevi zid. */
const ZIG = [0, 2.6, 4.3, 5.2, 4.3, 2.6, 0, -2.6, -4.3, -5.2, -4.3, -2.6];

/** Kestenovi u koritu od `s0` do `s1` (svaka 4 m), cik-cak preko oba zida; `phase` = od kojeg mjesta niza kreće. */
export function zig(s0: number, s1: number, phase = 0, step = 4): Spot[] {
  const out: Spot[] = [];
  for (let s = s0, k = phase; s <= s1 + 0.01; s += step, k++) out.push({ s, x: ZIG[((k % ZIG.length) + ZIG.length) % ZIG.length] });
  return out;
}
