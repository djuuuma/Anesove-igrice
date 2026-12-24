import * as THREE from 'three';
import { krov } from './krovovi';
import { BIJELO, K, T, TAMNO_DRVO, placer, plohe, type Shapes, type Tacka } from './util3d';
import type { Chunk, Natpis } from './zgrade';

/**
 * Sitnice uz stazu (drva, bunar, veš, sandučić, sanke, snježna tvrđava, klupa…): prolaze blizu
 * Pahuljka, pa daju osjećaj brzine. Lokalne koordinate kao kod zgrada: −x gleda prema stazi, z je uz
 * stazu, tlo je y = 0. Sve su niže od 2,5 m (osim stubova), da ne zaklanjaju stazu u krivini.
 */

const VES = ['#c9574a', '#e8e2d4', '#4d6f94', '#d3a23a', '#6f8f6a', '#b98aa0'];
const DRVO = ['#7a5236', '#8a6040', '#6a4630'];

const od = <X>(a: readonly X[], r: () => number): X => a[(r() * a.length) | 0];

export function makeSitnice(GEO: Shapes, natpis: Natpis) {
  const oba = (B: Chunk, base: THREE.Matrix4) => ({ lit: placer(B.lit, base), P: plohe(B.lit, base) });

  /** Složena drva pod malim krovom (krajevi cjepanica su slika); `w` = dužina uz stazu, `uz` = prema Pahuljku. */
  const drva = (B: Chunk, base: THREE.Matrix4, r: () => number, w = 2.6, uz = 1) => {
    const { lit, P } = oba(B, base);
    const m = T(-0.05, 0.5, 0, 0, 0.8, 1.35, w).premultiply(base);
    B.lit.add(GEO.poledjina, '#5e4330', m);
    natpis('drva', m);
    lit(GEO.zid, TAMNO_DRVO, -0.05, 0.5, uz * (w / 2 + 0.05), 0.12, 1.6, 0.12);
    krov(P, r, { oblik: 'jednovodni', x: 0, y: 1.14, z: 0, D: 1.25, W: w + 0.3, H: 0.3, boja: TAMNO_DRVO, snijeg: 0.92, deb: 0.16, streha: TAMNO_DRVO });
  };

  /** Bunar s krovićem, vitlom i kantom. */
  const bunar = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const { lit, P } = oba(B, base);
    lit(GEO.cyl, '#b1a999', 0, 0.2, 0, 1.7, 1.3, 1.7);
    lit(GEO.stub8, BIJELO, 0, 0.86, 0, 1.84, 0.14, 1.84);
    lit(GEO.krug, BIJELO, 0, 0.93, 0, 1.84, 1, 1.84);
    lit(GEO.krug, '#26323f', 0, 0.99, 0, 1.1, 1, 1.1);
    for (const z of [-0.8, 0.8]) lit(GEO.zid, TAMNO_DRVO, 0, 1.3, z, 0.14, 2.3, 0.14);
    lit(GEO.zid, '#7a5236', 0, 1.9, 0, 0.18, 0.18, 1.46);
    lit(GEO.stub3, '#4a4036', 0, 1.6, 0.1, 0.05, 0.6, 0.05);
    lit(GEO.stub6, '#8a8f96', 0, 1.25, 0.1, 0.34, 0.34, 0.34);
    krov(P, r, { oblik: 'dvovodni', os: 'z', x: 0, y: 2.3, z: 0, D: 1.9, W: 2.3, H: 0.75, boja: '#5b3a26', snijeg: 0.75, deb: 0.12 });
  };

  /** Veš na štriku između dva stuba, uz stazu. */
  const ves = (B: Chunk, base: THREE.Matrix4, r: () => number, w = 5) => {
    const { lit, P } = oba(B, base);
    for (const k of [-1, 1]) {
      lit(GEO.zid, TAMNO_DRVO, 0, 1.0, (k * w) / 2, 0.12, 2.8, 0.12);
      lit(GEO.zid, TAMNO_DRVO, 0, 2.3, (k * w) / 2, 0.7, 0.1, 0.1);
    }
    lit(GEO.zid, '#cfc8ba', 0, 2.24, 0, 0.03, 0.03, w);
    for (let z = -w / 2 + 0.35; z < w / 2 - 0.5;) {
      const b = 0.45 + r() * 0.5, h = 0.6 + r() * 0.6, c = od(VES, r), x = -0.06 - r() * 0.12;
      const a: Tacka = [0, 2.23, z], e: Tacka = [0, 2.23, z + b], g: Tacka = [x, 2.23 - h, z + b], d: Tacka = [x, 2.23 - h, z];
      P(c, a, d, g, e);
      P(c, a, e, g, d);
      z += b + 0.12 + r() * 0.25;
    }
  };

  /** Poštanski sandučić (žuti) na stubiću. */
  const sanducic = (B: Chunk, base: THREE.Matrix4) => {
    const { lit } = oba(B, base);
    lit(GEO.zid, '#4a4f57', 0, 0.45, 0, 0.1, 1.3, 0.1);
    lit(GEO.box, '#d8a92e', 0, 1.3, 0, 0.34, 0.5, 0.42);
    lit(GEO.ploca, '#2a3444', -0.2, 1.4, 0, 0.06, 0.05, 0.3);
    lit(GEO.kvrga, BIJELO, 0, 1.54, 0, 0.5, 0.18, 0.56, Math.PI / 4);
  };

  /** Šupa od dasaka s krovom na jednu vodu. */
  const supa = (B: Chunk, base: THREE.Matrix4, r: () => number, dub = 0) => {
    const { lit, P } = oba(B, base), c = od(DRVO, r), w = 2.4 + r() * 0.8;
    lit(GEO.zid, c, 1.0, 0.9 - dub / 2, 0, 2.0, 2.2 + dub, w);
    lit(GEO.letva, TAMNO_DRVO, -0.04, 0.95, 0.1, 0.08, 1.7, 0.95);
    krov(P, r, { oblik: 'jednovodni', x: 0.95, y: 1.95, z: 0, D: 2.7, W: w + 0.5, H: 0.7, boja: '#6a6460', snijeg: 0.88, streha: TAMNO_DRVO });
  };

  /** Drvene sanke, naslonjene na ogradu (`stoje`) ili na snijegu. */
  const sanke = (B: Chunk, base: THREE.Matrix4, r: () => number, stoje = true) => {
    const m = stoje ? base.clone().multiply(T(0, 0.62, 0, 0, 1, 1, 1, 0, 1.25)) : base.clone().multiply(T(0, 0.1, 0, r() * 3));
    const lit = placer(B.lit, m), c = od(['#a4673a', '#8d2f2f', '#3f5f7d'], r);
    for (const z of [-0.24, 0.24]) lit(GEO.zid, '#5a4030', 0, 0, z, 1.25, 0.08, 0.05);
    for (const z of [-0.14, 0, 0.14]) lit(GEO.box, c, 0, 0.16, z, 1.0, 0.04, 0.12);
  };

  /** Snježna tvrđava: zid s kruništem, grudve i zastavica. */
  const tvrdjava = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const { lit, P } = oba(B, base), c = '#eef0ee';
    lit(GEO.blok, c, -0.7, 0.3, 0, 0.5, 1.4, 3.0);
    for (const k of [-1, 1]) lit(GEO.blok, c, 0.25, 0.25, k * 1.25, 1.4, 1.2, 0.5);
    for (const z of [-1.25, -0.42, 0.42, 1.25]) lit(GEO.blok, BIJELO, -0.7, 1.16, z, 0.5, 0.34, 0.44);
    for (let k = 0; k < 4; k++) lit(GEO.kvrga, BIJELO, -1.4 - r() * 0.3, -0.05, -0.9 + k * 0.32, 0.32, 0.34, 0.32, r());
    lit(GEO.stub3, TAMNO_DRVO, 0.7, 1.1, 1.0, 0.07, 2.2, 0.07);
    P(K.bordo, [0.7, 2.15, 1.0], [0.7, 1.75, 1.0], [0.7, 1.95, 1.75]);
    P(K.bordo, [0.7, 2.15, 1.0], [0.7, 1.95, 1.75], [0.7, 1.75, 1.0]);
  };

  /** Klupa pod snijegom, okrenuta prema stazi. */
  const klupa = (B: Chunk, base: THREE.Matrix4) => {
    const { lit } = oba(B, base);
    for (const z of [-0.7, 0.7]) lit(GEO.zid, '#4a4f57', 0, 0.2, z, 0.5, 0.6, 0.08);
    lit(GEO.box, '#7a5236', 0, 0.5, 0, 0.55, 0.08, 1.8);
    lit(GEO.box, '#7a5236', 0.28, 0.85, 0, 0.07, 0.3, 1.8);
    lit(GEO.kapa, BIJELO, 0, 0.54, 0.1, 0.5, 0.18, 1.5);
  };

  /** Bure (kiseli kupus ili kišnica) s kapom snijega. */
  const bure = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const { lit } = oba(B, base);
    lit(GEO.stub8, od(['#7a5236', '#3f6a8a', '#6a4630'], r), 0, 0.4, 0, 0.72, 1.1, 0.72);
    lit(GEO.kapa, BIJELO, 0, 0.94, 0, 0.8, 0.24, 0.8);
  };

  /** Plast sijena oko kolca. */
  const plast = (B: Chunk, base: THREE.Matrix4) => {
    const { lit } = oba(B, base);
    lit(GEO.panj, '#b8954f', 0, 0.5, 0, 2.6, 2.0, 2.6);
    lit(GEO.grana, '#c4a05a', 0, 2.3, 0, 2.4, 2.6, 2.4);
    lit(GEO.snijeg, BIJELO, 0, 2.3, 0, 2.4, 2.6, 2.4);
    lit(GEO.stub3, TAMNO_DRVO, 0, 3.7, 0, 0.1, 0.9, 0.1);
  };

  /** Kiosk K67 (trafika): zaobljena kutija s velikim staklom. */
  const trafika = (B: Chunk, base: THREE.Matrix4) => {
    const { lit } = oba(B, base), glow = placer(B.glow, base), c = '#b23a2e';
    lit(GEO.stub8k, c, 0, 1.25, 0, 2.5, 2.5, 2.5);
    lit(GEO.kapa8k, BIJELO, 0, 2.5, 0, 2.5, 0.3, 2.5);
    lit(GEO.okvir2, '#e9e2d4', -1.25, 1.6, 0, 0.1, 1.2, 1.5);
    glow(GEO.staklo2, '#f0cf92', -1.25, 1.6, 0, 0.1, 1.2, 1.5);
    lit(GEO.box, '#e9e2d4', -1.42, 0.92, 0, 0.4, 0.07, 1.5);
    natpis('trafika', T(-1.25, 2.33, 0, 0, 0.12, 0.34, 1.36).premultiply(base));
  };

  /** Putokaz: stub s tablom okrenutom prema Pahuljku (`uz`). */
  const putokaz = (B: Chunk, base: THREE.Matrix4, ime: string, uz: number, w = 1.9, h = 0.48) => {
    const { lit } = oba(B, base);
    lit(GEO.zid, TAMNO_DRVO, 0, 0.9, 0, 0.13, 2.8, 0.13);
    const m = T(0, 1.95, uz * 0.12, (uz * Math.PI) / 2 - uz * 0.35, 0.08, h, w).premultiply(base);
    B.lit.add(GEO.poledjina, TAMNO_DRVO, m);
    natpis(ime, m);
    lit(GEO.kvrga, BIJELO, 0, 2.28, 0, 0.34, 0.16, 0.34);
  };

  /** Čamac izvučen na obalu, dnom gore (stari most). */
  const camac = (B: Chunk, base: THREE.Matrix4, r: () => number) => {
    const { lit, P } = oba(B, base), c = od(['#4d6f8a', '#8a5a3a', '#6f7f5f'], r);
    const g: Tacka[] = [[0, 0.75, -1.5], [0, 0.75, 1.5]], a = 0.75;
    for (const s of [1, -1]) {
      const red = (...t: Tacka[]) => (s > 0 ? t : t.reverse());
      P(c, ...red([s * a, 0, 1.3], [s * a, 0, -1.3], g[0], g[1]));
      P(c, ...red([s * a, 0, -1.3], [0, 0.1, -2.3], g[0]));
      P(c, ...red([0, 0.1, 2.3], [s * a, 0, 1.3], g[1]));
    }
    lit(GEO.kapa, BIJELO, 0, 0.66, 0, 0.7, 0.22, 2.4);
  };

  /** Sto i dvije klupice ispred kafane, s džezvom. */
  const sto = (B: Chunk, base: THREE.Matrix4) => {
    const { lit } = oba(B, base);
    lit(GEO.stub6, '#7a5236', 0, 0.3, 0, 0.2, 0.8, 0.2);
    lit(GEO.cyl, '#8a6040', 0, 0.72, 0, 1.0, 0.07, 1.0);
    lit(GEO.stub6, K.bakar, 0.1, 0.84, 0, 0.18, 0.2, 0.18);
    for (const z of [-0.8, 0.8]) lit(GEO.blok, '#6a4630', 0, 0.2, z, 0.42, 0.5, 0.42);
  };

  /** Šarene sijalice na žici između dvije tačke (svjetske koordinate), s progibom `pad`. */
  const sijalice = (B: Chunk, a: THREE.Vector3, b: THREE.Vector3, pad: number, boje: readonly string[], n = 12) => {
    const p = (t: number, v: THREE.Vector3) => v.lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - pad * 4 * t * (1 - t));
    const u = new THREE.Vector3(), v = new THREE.Vector3(), L = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z);
    for (let k = 0; k < n; k++) {
      p(k / n, u);
      p((k + 1) / n, v);
      const d = v.y - u.y, l = Math.hypot(L / n, d);
      B.lit.add(GEO.zid, '#2b2f36', T((u.x + v.x) / 2, (u.y + v.y) / 2, (u.z + v.z) / 2, ry, 0.05, 0.05, l, -Math.asin(d / l)));
      if (k) B.glow.add(GEO.okt, boje[k % boje.length], T(u.x, u.y - 0.2, u.z, ry, 0.3, 0.4, 0.3));
    }
  };

  return { drva, bunar, ves, sanducic, supa, sanke, tvrdjava, klupa, bure, plast, trafika, putokaz, camac, sto, sijalice };
}
export type Sitnice = ReturnType<typeof makeSitnice>;
