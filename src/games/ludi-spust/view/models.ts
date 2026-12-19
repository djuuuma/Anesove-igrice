import * as THREE from 'three';
import { RAMP_H, RAMP_HW, RAMP_LEN } from '../logic/constants';
import { BIJELO, Batch, K, T, TAMNO_DRVO, UGALJ, type Put, type Shapes } from './util3d';

/**
 * Modeli predmeta na stazi (iste veličine kao OBSTACLE_SIZE i MOVER_SIZE u logic/level.ts i rampa
 * iz logic/constants.ts). Crtaju se preko `put`, u lokalnim koordinatama: naprijed je −z.
 */

export const AUTA = ['#2f4a6d', '#8a2a33', '#c8962f', '#3c6b55', '#d8d2c4'];

export function snjesko(put: Put, GEO: Shapes, sc = 1): void {
  put(GEO.ball, BIJELO, 0, 0.45 * sc, 0, 1.0 * sc, 0.9 * sc, 1.0 * sc);
  put(GEO.ball, BIJELO, 0, 1.12 * sc, 0, 0.74 * sc, 0.7 * sc, 0.74 * sc);
  put(GEO.ball, BIJELO, 0, 1.62 * sc, 0, 0.52 * sc, 0.5 * sc, 0.52 * sc);
  put(GEO.fes, K.bordo, 0, 1.98 * sc, 0, sc, sc, sc);
  put(GEO.box, UGALJ, 0.1 * sc, 2.0 * sc, 0.13 * sc, 0.04 * sc, 0.2 * sc, 0.04 * sc, 0, 0.3);
  for (const x of [-0.09, 0.09]) put(GEO.box, UGALJ, x * sc, 1.69 * sc, 0.24 * sc, 0.06 * sc, 0.06 * sc, 0.04 * sc);
  put(GEO.cone, K.bakar, 0, 1.6 * sc, 0.36 * sc, 0.09 * sc, 0.26 * sc, 0.09 * sc, 0, Math.PI / 2);
  put(GEO.torus, K.oker, 0, 1.36 * sc, 0, 0.64 * sc, 0.64 * sc, 0.9 * sc, 0, Math.PI / 2);
  for (const y of [1.05, 1.22]) put(GEO.box, UGALJ, 0, y * sc, 0.37 * sc, 0.06 * sc, 0.06 * sc, 0.04 * sc);
  put(GEO.cyl5, '#4b3527', -0.52 * sc, 1.32 * sc, 0, 0.05 * sc, 0.75 * sc, 0.05 * sc, 0, 0, 0.95);
  put(GEO.cyl5, '#4b3527', 0.52 * sc, 1.32 * sc, 0, 0.05 * sc, 0.75 * sc, 0.05 * sc, 0, 0, -0.95);
}

export function golf(put: Put, GEO: Shapes, c: string): void {
  put(GEO.box, c, 0, 0.62, 0, 1.72, 0.62, 4.0);
  put(GEO.box, c, 0, 1.18, 0.35, 1.56, 0.56, 2.15);
  put(GEO.box, '#27323f', 0, 1.18, 0.35, 1.6, 0.38, 2.2);
  put(GEO.box, BIJELO, 0, 1.52, 0.35, 1.5, 0.16, 2.0);
  put(GEO.ball0, BIJELO, 0, 0.95, -1.3, 1.4, 0.2, 1.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(GEO.cyl, '#22252b', sx * 0.82, 0.32, sz * 1.25, 0.64, 0.26, 0.64, 0, 0, Math.PI / 2);
  for (const sz of [-1, 1]) put(GEO.box, '#3a3f46', 0, 0.4, sz * 2.02, 1.74, 0.22, 0.1);
  for (const sx of [-1, 1]) {
    put(GEO.box, K.krem, sx * 0.6, 0.74, -2.02, 0.32, 0.16, 0.05);
    put(GEO.box, '#b0302c', sx * 0.62, 0.76, 2.02, 0.26, 0.2, 0.05);
  }
}

export function kombi(put: Put, GEO: Shapes): void {
  put(GEO.box, '#e6dcc4', 0, 1.2, 0, 2.0, 1.7, 4.7);
  put(GEO.box, '#27323f', 0, 1.6, 0, 2.04, 0.52, 4.74);
  put(GEO.box, K.bakar, 0, 0.95, 0, 2.04, 0.18, 4.74);
  put(GEO.box, BIJELO, 0, 2.12, 0, 1.9, 0.2, 4.4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(GEO.cyl, '#22252b', sx * 0.92, 0.36, sz * 1.55, 0.72, 0.3, 0.72, 0, 0, Math.PI / 2);
  for (const sx of [-1, 1]) {
    put(GEO.box, K.krem, sx * 0.68, 0.7, -2.37, 0.34, 0.18, 0.05);
    put(GEO.box, '#b0302c', sx * 0.72, 0.7, 2.37, 0.26, 0.24, 0.05);
  }
}

export function sanduk(put: Put, GEO: Shapes, y0 = 0, ry = 0): void {
  put(GEO.box, '#9b6b43', 0, y0 + 0.52, 0, 1.04, 1.04, 1.04, ry);
  put(GEO.box, '#6f4528', 0, y0 + 0.52, 0, 1.08, 0.14, 1.08, ry);
  put(GEO.box, '#6f4528', 0, y0 + 0.52, 0, 0.14, 1.08, 1.08, ry);
  put(GEO.box, BIJELO, 0, y0 + 1.08, 0, 0.96, 0.1, 0.96, ry);
}

/** Drveni kiosk (čaršija): kućica s izlogom i krovom pod snijegom. */
export function kiosk(put: Put, GEO: Shapes): void {
  put(GEO.box, '#2f5d4a', 0, 1.15, 0, 1.9, 2.3, 1.9);
  put(GEO.box, '#e9c98d', 0, 1.35, 0.96, 1.4, 0.9, 0.04);
  put(GEO.box, K.krem, 0, 2.1, 0.97, 1.6, 0.34, 0.04);
  put(GEO.box, '#6a4630', 0, 0.85, 1.1, 1.7, 0.1, 0.35);
  put(GEO.roof, '#5b3a26', 0, 2.3, 0, 2.6, 0.5, 2.6);
  put(GEO.roof, BIJELO, 0, 2.38, 0, 2.3, 0.42, 2.3);
}

/** Kamen (stari most): sivi oblutak sa snijegom odozgo. */
export function kamen(put: Put, GEO: Shapes): void {
  put(GEO.ball0, '#8f8a84', 0, 0.5, 0, 1.5, 1.05, 1.4, 0.4);
  put(GEO.ball0, '#a29c94', 0.2, 0.45, 0.25, 0.9, 0.8, 0.8, 1.2);
  put(GEO.ball0, BIJELO, 0, 0.92, 0, 1.0, 0.36, 0.9, 0.7);
}

/** Jelka na stazi (planina): niža i šira od onih u šumi. */
export function jelka(put: Put, GEO: Shapes): void {
  put(GEO.cyl5, '#4a3324', 0, 0.35, 0, 0.3, 0.7, 0.3);
  for (let k = 0; k < 3; k++) {
    const y = 0.55 + k * 0.85, rr = 1.5 - k * 0.4, hh = 1.4;
    put(GEO.cone6, k % 2 ? '#2a5443' : '#2f5d4a', 0, y + hh / 2, 0, rr, hh, rr, k);
    put(GEO.cone6, BIJELO, 0, y + hh / 2 + 0.24, 0, rr * 0.72, hh * 0.7, rr * 0.72, k);
  }
}

/** Bala sijena (bob-staza): valjak poprijeko staze, s vezicama i snijegom. */
export function bala(put: Put, GEO: Shapes): void {
  put(GEO.cyl, '#c9a24f', 0, 0.5, 0, 1.0, 2.0, 1.2, 0, 0, Math.PI / 2);
  for (const x of [-0.55, 0.55]) put(GEO.cyl, '#8f6c2c', x, 0.5, 0, 1.03, 0.08, 1.23, 0, 0, Math.PI / 2);
  put(GEO.box, BIJELO, 0, 1.0, 0, 1.9, 0.08, 0.7);
}

/** Tramvaj (čaršija): kola od 6,8 m, krem s bordo prugom, pantograf na krovu. Gleda naprijed (−z). */
export function tramvaj(put: Put, GEO: Shapes): void {
  put(GEO.box, '#e9dcc0', 0, 1.55, 0, 2.3, 2.3, 6.8);
  put(GEO.box, K.bordo, 0, 0.75, 0, 2.34, 0.5, 6.84);
  put(GEO.box, '#27323f', 0, 1.95, 0, 2.36, 0.75, 6.4);
  for (const z of [-2.2, -0.75, 0.75, 2.2]) put(GEO.box, '#e9dcc0', 0, 1.95, z, 2.38, 0.78, 0.12);
  put(GEO.box, '#27323f', 0, 1.9, -3.42, 1.8, 0.9, 0.04);
  put(GEO.box, '#8a8f96', 0, 2.78, 0, 2.1, 0.16, 6.4);
  put(GEO.box, BIJELO, 0, 2.9, 0, 1.9, 0.1, 6.0);
  put(GEO.box, '#2b2f36', 0, 3.25, 0, 0.06, 0.7, 0.06, 0, 0.5);
  put(GEO.box, '#2b2f36', 0, 3.55, 0.3, 1.2, 0.05, 0.08);
  for (const z of [-2.4, 2.4]) put(GEO.box, '#22252b', 0, 0.35, z, 1.9, 0.5, 1.4);
  for (const sx of [-0.7, 0.7]) put(GEO.box, K.krem, sx, 0.9, -3.42, 0.3, 0.16, 0.05);
}

/** Skijaš koji prelazi stazu (planina): skije uz pravac kretanja (−z), štapovi, jakna i kapa. */
export function skijas(put: Put, GEO: Shapes, jakna: string): void {
  for (const x of [-0.16, 0.16]) {
    put(GEO.box, '#c0392b', x, 0.04, 0, 0.1, 0.05, 1.8);
    put(GEO.box, '#2b2f36', x, 0.45, 0.05, 0.16, 0.75, 0.2, 0, 0.15);
  }
  put(GEO.box, jakna, 0, 1.12, 0.1, 0.5, 0.7, 0.32, 0, 0.25);
  put(GEO.ball0, '#e8c9a8', 0, 1.6, -0.02, 0.28, 0.3, 0.28);
  put(GEO.cone, K.bordo, 0, 1.82, 0, 0.3, 0.3, 0.3);
  for (const x of [-0.36, 0.36]) put(GEO.cyl5, '#2b2f36', x, 0.7, 0.25, 0.04, 1.3, 0.04, 0, 0.3);
}

/** Drvena rampa: klin koji se diže naprijed, s prugama i rubovima. */
export function rampa(put: Put, GEO: Shapes): void {
  put(GEO.wedge, '#9a6a44', 0, 0, 0, RAMP_HW * 2, RAMP_H, RAMP_LEN);
  const a = Math.atan2(RAMP_H, RAMP_LEN);
  for (let k = 0; k < 4; k++) {
    const t = (k + 0.5) / 4;
    put(GEO.box, k % 2 ? K.oker : K.bordo, 0, t * RAMP_H + 0.02, -t * RAMP_LEN, RAMP_HW * 2 - 0.1, 0.03, 0.5, 0, a);
  }
  const L = Math.hypot(RAMP_H, RAMP_LEN);
  for (const sx of [-1, 1]) put(GEO.box, TAMNO_DRVO, sx * RAMP_HW, RAMP_H / 2, -RAMP_LEN / 2, 0.12, 0.14, L, 0, a);
}

/** Pečeni kesten (zarezan na vrhu), kao jedna geometrija za instanciranje. */
export function kestenGeo(GEO: Shapes, body: string, cut: string): THREE.BufferGeometry {
  const b = new Batch();
  b.add(GEO.ball, body, T(0, 0, 0, 0, 0.56, 0.5, 0.42));
  b.add(GEO.cone, body, T(0, 0.3, 0, 0, 0.13, 0.16, 0.11));
  for (const z of [0.19, -0.19]) for (const a of [Math.PI / 4, -Math.PI / 4]) b.add(GEO.box, cut, T(0, 0.02, z, 0, 0.34, 0.07, 0.05, 0, a));
  return b.geometry();
}
