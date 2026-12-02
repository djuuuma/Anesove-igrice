/** Zajedničke provjere sačuvanih zapisa. */

export const isCount = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;

export const isDuration = (x: unknown): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** JSON objekat, ili null za sve ostalo. */
export function readObject(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
