/** Male matematičke pomoćne funkcije (bez DOM-a, iste u logici i prikazu). */

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Glatki prelaz 0 → 1 (smoothstep), za t izvan [0, 1] vraća 0 odnosno 1. */
export const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

/** Približavanje vrijednosti cilju neovisno o dužini koraka (eksponencijalno prigušenje). */
export const damp = (a: number, b: number, rate: number, dt: number): number => lerp(a, b, 1 - Math.exp(-rate * dt));
