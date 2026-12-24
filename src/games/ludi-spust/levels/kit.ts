import { GA, RAMP_H, RAMP_LEN, RAMP_VH, RAMP_VH2, RIDER_MID, VREF } from '../logic/constants';
import { lerp } from '../logic/math';

/** Pomoćne funkcije za pisanje nivoa (kovanice u nizu, u polju, po putanji skoka i po zidovima korita). */

export interface Spot {
  s: number;
  x: number;
  y?: number;
}

/** Niz kovanica od (s0, x0) do (s1, x1), svakih `step` metara; `y` = visina (zadano pri ledu). */
export function line(s0: number, s1: number, x0: number, x1: number, step = 4, y?: number): Spot[] {
  const out: Spot[] = [];
  for (let s = s0; s <= s1 + 0.01; s += step) {
    const x = lerp(x0, x1, (s - s0) / (s1 - s0 || 1));
    out.push(y === undefined ? { s, x } : { s, x, y });
  }
  return out;
}

/** Brzina uvis pri skoku s rampe brzinom `v`. */
const jumpVh = (v: number): number => RAMP_VH + (RAMP_VH2 * v) / VREF;

/** Visina iznad leda na `d` metara iza kraja rampe, pri skoku brzinom `v` (ispod 0 = već je doskočio). */
export function jumpHeight(v: number, d: number): number {
  const t = d / v;
  return RAMP_H + jumpVh(v) * t - (GA / 2) * t * t;
}

/** Koliko metara iza kraja rampe se doskoči pri brzini `v`. */
export function jumpLength(v: number): number {
  const vh = jumpVh(v);
  return (v * (vh + Math.sqrt(vh * vh + 2 * GA * RAMP_H))) / GA;
}

/** `n` kovanica po putanji skoka s rampe koja počinje na `rampS` (pri brzini `v` m/s). */
export function arc(rampS: number, x: number, n = 6, v = 25): Spot[] {
  const out: Spot[] = [];
  for (let k = 1; k <= n; k++) {
    const d = v * k * 0.13;
    out.push({ s: rampS + RAMP_LEN + d, x, y: jumpHeight(v, d) + RIDER_MID });
  }
  return out;
}

/** Polje kovanica od `s0` do `s1` preko cijele staze (za magnet): redovi po tri, pa po dvije. */
export function field(s0: number, s1: number, step = 6): Spot[] {
  const out: Spot[] = [];
  for (let s = s0, k = 0; s <= s1 + 0.01; s += step, k++) for (const x of k % 2 ? [-1.6, 1.6] : [-3.2, 0, 3.2]) out.push({ s, x });
  return out;
}

/** Bočni pomaci kovanica u koritu: od dna uz desni zid do vrha, preko dna, uz lijevi zid. */
const ZIG = [0, 2.6, 4.3, 5.2, 4.3, 2.6, 0, -2.6, -4.3, -5.2, -4.3, -2.6];

/** Kovanice u koritu od `s0` do `s1` (svaka 4 m), cik-cak preko oba zida; `phase` = od kojeg mjesta niza kreće. */
export function zig(s0: number, s1: number, phase = 0, step = 4): Spot[] {
  const out: Spot[] = [];
  for (let s = s0, k = phase; s <= s1 + 0.01; s += step, k++) out.push({ s, x: ZIG[((k % ZIG.length) + ZIG.length) % ZIG.length] });
  return out;
}
