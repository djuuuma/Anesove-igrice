/**
 * Raspored mape (čista računica, s testovima). Jedinice su „tačke mape“: širina 375, a ekran ih
 * skalira na svoju širinu. Svijet 0 (vrt) je na dnu, svemir na vrhu.
 */
export const MAP_W = 375;
export const STEP = 54;
/** Prostor ispod prve stanice svijeta, za natpis svijeta. */
export const GAP = 190;
export const WORLD_H = 1230;
/** Prostor iznad zadnjeg svijeta (zvijezda na kraju puta). */
export const TOP = 190;
export const PER_WORLD = 20;

export const mapHeight = (worlds: number) => TOP + worlds * WORLD_H;
/** Donja ivica svijeta `w`. */
export const bottomOf = (w: number, worlds: number) => mapHeight(worlds) - w * WORLD_H;

/** Stanica n (od 0): vijuga s tri koraka u svaku stranu, pa se susjedne nikad ne preklapaju. */
export function stopAt(n: number, worlds: number): [number, number] {
  const i = n % PER_WORLD;
  return [187 + 118 * Math.sin(((30 + 60 * i) * Math.PI) / 180), bottomOf(Math.floor(n / PER_WORLD), worlds) - GAP - i * STEP];
}

export const stopPoints = (count: number, worlds: number) => Array.from({ length: count }, (_, n) => stopAt(n, worlds));

/** Dio staze od stanice n do n+1 (Catmull–Rom kao kubna kriva). */
export function segment(pts: [number, number][], n: number): string {
  const [a, b, c, d] = [pts[Math.max(0, n - 1)], pts[n], pts[n + 1], pts[Math.min(pts.length - 1, n + 2)]];
  const q = (p: number[], k: number[], s: number) => [p[0] + (k[0] * s) / 6, p[1] + (k[1] * s) / 6].map((v) => v.toFixed(1)).join(' ');
  return `C${q(b, [c[0] - a[0], c[1] - a[1]], 1)} ${q(c, [d[0] - b[0], d[1] - b[1]], -1)} ${c.map((v) => v.toFixed(1)).join(' ')}`;
}

/** Staza od stanice `from` do stanice `to`. */
export function trail(pts: [number, number][], from: number, to: number): string {
  let d = `M${pts[from][0].toFixed(1)} ${pts[from][1].toFixed(1)}`;
  for (let n = from; n < to; n++) d += segment(pts, n);
  return d;
}
