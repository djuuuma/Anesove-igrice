import type { Mapa, Put } from '../maps/types';

/**
 * Put kojim protivnici idu: položaj po pređenom putu `s`. Protivnici se pojave malo prije
 * vidljivog dijela (dolaze iz grada) i oduzmu živote malo poslije njega (odu u grad).
 */
export const VAN_EKRANA = 15;

export interface Staza {
  tacke: [number, number][];
  /** Zbir dužina do svake tačke (m). */
  duz: number[];
  /** Gdje se protivnik pojavi i gdje prođe (m duž puta). */
  pocetak: number;
  kraj: number;
  /** Dijelovi puta ispod krova [od, do] (m). */
  natkriveno: [number, number][];
}

export function napraviStazu(p: Put): Staza {
  const duz = [0];
  for (let i = 1; i < p.tacke.length; i++) duz.push(duz[i - 1] + Math.hypot(p.tacke[i][0] - p.tacke[i - 1][0], p.tacke[i][1] - p.tacke[i - 1][1]));
  const L = duz[duz.length - 1];
  return { tacke: p.tacke, duz, pocetak: Math.max(0, p.jezgro[0] - VAN_EKRANA), kraj: Math.min(L, p.jezgro[1] + VAN_EKRANA), natkriveno: p.natkriveno ?? [] };
}

const staze = new WeakMap<Mapa, Staza[]>();
/** Staze mape (računaju se jednom po mapi). */
export function stazeMape(m: Mapa): Staza[] {
  let s = staze.get(m);
  if (!s) { s = m.putevi.map(napraviStazu); staze.set(m, s); }
  return s;
}

/** Je li mjesto s na putu ispod krova (pravilo „Natkriveno“). */
export function podKrovom(st: Staza, s: number): boolean {
  for (const [od, doo] of st.natkriveno) if (s >= od && s <= doo) return true;
  return false;
}

/** Koliko je (x, z) daleko od puta ispod krova (m); Infinity na mapi bez krova. */
export function doKrova(staze: Staza[], x: number, z: number): number {
  let d = Infinity;
  for (const st of staze) if (st.natkriveno.length) st.tacke.forEach(([a, b], i) => { if (podKrovom(st, st.duz[i])) d = Math.min(d, Math.hypot(a - x, b - z)); });
  return d;
}

/** Položaj i smjer na udaljenosti s od početka puta (s se ograniči na dužinu puta). */
export function polozaj(st: Staza, s: number): { x: number; z: number; ugao: number } {
  const { tacke: t, duz } = st;
  const L = duz[duz.length - 1];
  const d = Math.max(0, Math.min(L, s));
  let lo = 1, hi = t.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (duz[mid] < d) lo = mid + 1; else hi = mid; }
  const i = lo, sl = duz[i] - duz[i - 1] || 1, u = (d - duz[i - 1]) / sl;
  const dx = t[i][0] - t[i - 1][0], dz = t[i][1] - t[i - 1][1];
  return { x: t[i - 1][0] + dx * u, z: t[i - 1][1] + dz * u, ugao: Math.atan2(dx, dz) };
}
