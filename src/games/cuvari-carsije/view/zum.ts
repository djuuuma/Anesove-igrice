/**
 * Zum scene kao čista matematika. Kamera se ne pomjera: od punog pogleda se crta samo isječak.
 * `x` i `y` su gornji lijevi ugao isječka kao dio punog pogleda (0–1), a isječak je širok 1/z.
 */
export interface Zum { z: number; x: number; y: number }

export const NAJMANJI = 1;
export const NAJVECI = 3;
export const PUN: Readonly<Zum> = { z: 1, x: 0, y: 0 };

const izmedju = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Zum u dozvoljenom rasponu i isječak koji ne izlazi iz punog pogleda. */
export function stegni(p: Zum): Zum {
  const z = izmedju(p.z, NAJMANJI, NAJVECI), kraj = 1 - 1 / z;
  return { z, x: izmedju(p.x, 0, kraj), y: izmedju(p.y, 0, kraj) };
}

/** Novi zum oko tačke ekrana (`fx`, `fy` od 0 do 1): ono što je pod njom ostaje pod njom. */
export function zumiraj(p: Zum, z: number, fx: number, fy: number): Zum {
  const n = izmedju(z, NAJMANJI, NAJVECI);
  return stegni({ z: n, x: p.x + fx / p.z - fx / n, y: p.y + fy / p.z - fy / n });
}

/** Povuci sliku za dio ekrana (`dx`, `dy`): sadržaj ide za prstom. */
export const pomjeri = (p: Zum, dx: number, dy: number): Zum => stegni({ z: p.z, x: p.x - dx / p.z, y: p.y - dy / p.z });

/** Korak glatkog prelaza prema cilju; na kraju vrati baš cilj. */
export function prema(p: Zum, cilj: Zum, k: number): Zum {
  const n = { z: p.z + (cilj.z - p.z) * k, x: p.x + (cilj.x - p.x) * k, y: p.y + (cilj.y - p.y) * k };
  return Math.abs(n.z - cilj.z) < 0.002 && Math.abs(n.x - cilj.x) < 0.0005 && Math.abs(n.y - cilj.y) < 0.0005 ? cilj : stegni(n);
}
