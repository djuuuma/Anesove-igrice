/* Provjera vrijednosti iz zapisa: pokvareno polje dobije početnu vrijednost, a ostatak ostane igraču. */

export const obj = (x: unknown): Record<string, unknown> => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
export const broj = (x: unknown, zadano: number, min = 0, max = Number.MAX_VALUE) =>
  (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : zadano);
export const cio = (x: unknown, zadano: number, min = 0, max = 1e9) => Math.floor(broj(x, zadano, min, max));
export const jedanOd = <T extends string>(x: unknown, spisak: readonly T[]): T | null => (spisak.includes(x as T) ? (x as T) : null);
/** Podskup spiska, svaki najviše jednom, redom kako je upisan. */
export const podskup = <T extends string>(x: unknown, spisak: readonly T[]): T[] =>
  (Array.isArray(x) ? [...new Set(x)].filter((y): y is T => spisak.includes(y as T)) : []);
