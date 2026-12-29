/** Zajedničko za oba načina crtanja: staklo (WebGL2) i rezerva (obično platno). Mjere su u CSS pikselima ekrana. */
import type { Vrsta } from '../vrste';

export interface Crtani {
  x: number;
  y: number;
  r: number;
  vrsta: Vrsta;
  /** Okrenutost: matrica 3 × 3. */
  o: Float32Array;
}

export interface Crtac {
  velicina(w: number, h: number, gustina: number): void;
  /** Nacrtano tlo; crtač ga pamti do sljedećeg. */
  tlo(slika: HTMLCanvasElement): void;
  crtaj(klikeri: readonly Crtani[]): void;
  /** Koraka kroz staklo po tački (manje = brže). */
  koraka: number;
  unisti(): void;
}

/** Najviše klikera u jednom kadru: 24 u kesi i jedan veliki, ili 14 + 2 u igri. */
export const NAJVISE = 40;

/** Početna okrenutost, da dva ista klikera ne izgledaju isto. */
export function okret(a: number, b: number, g: number): Float32Array {
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
  return new Float32Array([ca * cb, sa * cb, -sb, ca * sb * sg - sa * cg, sa * sb * sg + ca * cg, cb * sg, ca * sb * cg + sa * sg, sa * sb * cg - ca * sg, cb * cg]);
}

/** Okreni kliker onoliko koliko se otkotrljao za (dx, dy). */
export function kotrljaj(m: Crtani, dx: number, dy: number): void {
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-4) return;
  const u = d / m.r, s = Math.sin(u), q = Math.cos(u), t = 1 - q, x = -dy / d, y = dx / d, o = m.o;
  for (let i = 0; i < 9; i += 3) {
    const a = o[i]!, b = o[i + 1]!, e = o[i + 2]!;
    o[i] = (t * x * x + q) * a + t * x * y * b + s * y * e;
    o[i + 1] = t * x * y * a + (t * y * y + q) * b - s * x * e;
    o[i + 2] = -s * y * a + s * x * b + q * e;
  }
}
