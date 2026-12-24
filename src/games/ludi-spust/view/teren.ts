import * as THREE from 'three';
import { DS, S_MIN, XMAX } from '../logic/constants';
import type { Level, WorldId } from '../logic/level';
import { clamp, lerp, smooth } from '../logic/math';
import { pipeWeight, surfaceHeight } from '../logic/surface';
import { trackAt, type Track, type TrackPoint } from '../logic/track';
import { materijalTerena } from './led';
import { RIVER } from './okolina';
import { THEMES } from './svjetovi';
import { BIJELO, K, noise2 } from './util3d';

/**
 * Teren oko staze: položaj na stazi (`wpos`), visina tla (`makeGround`, isto kao fizika) i mreža
 * leda, nasipa i brda po dijelovima od `CH` metara (`buildTerrain`).
 */

/** Dužina jednog dijela svijeta (m). */
export const CH = 120;

/** Položaj u svijetu za `s` (uz stazu), `u` (bočno) i `h` (visina iznad središnje linije). */
export function wpos(track: Track, s: number, u: number, h: number, v = new THREE.Vector3()): THREE.Vector3 {
  const f = trackAt(track, s, _fw);
  return v.set(f.x + f.rightX * u, f.y + h, f.z + f.rightZ * u);
}
const _fw: Partial<TrackPoint> = {};

/** Poprečna ulica na raskrsnici (gdje prolazi auto ili tramvaj): pola širine, prelaz i visina (m). */
export const STREET_HALF = 5;
export const STREET_EASE = 3;
export const STREET_H = 0.12;

/** Pokretne prepreke koje voze po ulici (skijaš prelazi stazu po snijegu). */
export const onRoad = (level: Level) => level.movers.filter((m) => m.type !== 'skijas');

/** Koliko je `s` na poprečnoj ulici (0–1). */
export function streetWeight(level: Level, s: number): number {
  let k = 0;
  for (const m of onRoad(level)) k = Math.max(k, smooth((STREET_HALF + STREET_EASE - Math.abs(s - m.s)) / STREET_EASE));
  return k;
}

/** Koliko je bočni pomak `u` u koritu rijeke (0–1; samo u svijetu starog mosta). */
export function riverWeight(level: Level, u: number): number {
  if (level.world !== 3 || u > RIVER.to + 5) return 0;
  const e = RIVER.to + 5 - u;
  if (u >= RIVER.to) return smooth(e / 5);
  if (u >= RIVER.from) return 1;
  return 1 - smooth((RIVER.from - u) / 6);
}

export type Ground = (u: number, s: number) => number;

/**
 * Visina terena na bočnom pomaku `u` (iznad središnje linije): led s nasipima ili korito
 * (isto kao fizika), pa brda koja se penju (sa šumom). Poprečne ulice su ravne, rijeka je niže.
 */
export function makeGround(level: Level): Ground {
  const road = onRoad(level).length > 0;
  return (u, s) => {
    const a = Math.abs(u);
    let h: number;
    if (a <= 9.5) h = surfaceHeight(level.pipes, s, u);
    else {
      const side = u < 0 ? 40 : 0;
      const e = a - 9.5;
      h = 0.72 + e * 0.11 + Math.pow(Math.max(0, a - 24), 1.35) * 0.07;
      h += (noise2(s * 0.035, a * 0.06 + side) - 0.5) * clamp((e - 6) / 14, 0, 1) * 7;
      h += (noise2(s * 0.15, a * 0.25 + side + 9) - 0.5) * clamp(e / 4, 0, 1) * 0.5;
      const rw = riverWeight(level, u);
      if (rw > 0) h = lerp(h, RIVER.bed, rw);
    }
    if (road && a > XMAX + 0.1) {
      const k = streetWeight(level, s);
      if (k > 0) h = lerp(h, STREET_H, k * smooth((a - XMAX - 0.1) / 1.2));
    }
    return h;
  };
}

const BIJELO_C = new THREE.Color(BIJELO);
/** Boja leda po svijetu: toplije svjetlo traži plavlji led da na ekranu ne ispadne sivozelen. */
const LED: Record<WorldId, string> = { 1: '#84c3ee', 2: '#9ac4da', 3: '#6db6f6', 4: '#6cb0f6', 5: '#98b6d2' };

/** Mreža terena u `scene`; `add(i, m)` prijavi mrežu dijela `i` (za sakrivanje dalekih dijelova). */
export function buildTerrain(
  scene: THREE.Object3D, level: Level, ground: Ground, _matLit: THREE.Material, add: (i: number, m: THREE.Mesh) => void,
): void {
  // teren ima svoj materijal: uzorak leda i snijega koji prolazi ispod sanki (`led.ts`)
  const mat = materijalTerena(THEMES[level.world].sky[1]);
  const TR = level.track;
  const theme = THEMES[level.world];
  // do 9,5 m su tačke tačno na prelomima presjeka (`PROFILE`, `PIPE_PROFILE`), da mreža bude ista kao tlo u fizici
  const U1 = [0, 2, 2.9, 3.5, 3.9, 4.4, 4.9, 5.3, 5.65, 6.1, 6.7, 7.3, 8.2, 9.5, 11.5, 14, 17, 21, 26, 32, 39, 47, 56, 66, 78];
  const UL = level.world === 3 ? [16, 18, 22, 27, 32, 36, 38, 40] : [];
  const U = [...new Set([...U1.slice(1).map((u) => -u), ...UL.map((u) => -u), ...U1])].sort((a, b) => a - b);
  const M = U.length, N = TR.n;
  const ICE = new THREE.Color(LED[level.world]), EDGE = ICE.clone().multiplyScalar(0.82);
  const BIN = new THREE.Color('#dde9ef'), BERM = new THREE.Color('#fbfaf7'), SNOW = new THREE.Color(K.snijeg);
  const HILL = new THREE.Color(theme.hill[0]), HILL2 = new THREE.Color(theme.hill[1]);
  const STREET = new THREE.Color('#d9d3c8'), LIP = new THREE.Color('#7fa6c0'), RIVER_ICE = new THREE.Color('#c3dce8');
  const STONE = new THREE.Color('#d7d1c6');
  const pos = new Float32Array(N * M * 3), col = new Float32Array(N * M * 3), ter = new Float32Array(N * M * 4), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const s = S_MIN + i * DS, rx = Math.cos(TR.heading[i]), rz = Math.sin(TR.heading[i]);
    const pw = pipeWeight(level.pipes, s), sw = streetWeight(level, s);
    for (let j = 0; j < M; j++) {
      const u = U[j], a = Math.abs(u), k = (i * M + j) * 3;
      pos[k] = TR.x[i] + rx * u;
      pos[k + 1] = TR.y[i] + ground(u, s);
      pos[k + 2] = TR.z[i] + rz * u;
      if (a < 3.9) c.copy(ICE);
      else if (pw > 0.5 && a < 5.9) c.copy(ICE);
      else if (pw > 0.5 && a < 6.4) c.copy(LIP);
      else if (a < 4.1) c.copy(EDGE);
      else if (a < 4.6) c.copy(BIN);
      else if (a < 8) c.copy(BERM);
      else if (level.world === 2 && a < 10.5) c.copy(STONE).lerp(SNOW, noise2(s * 0.3, a) * 0.6);
      else if (a < 18) c.copy(SNOW);
      else c.copy(HILL2).lerp(HILL, noise2(s * 0.05, a * 0.09 + (u < 0 ? 30 : 0)));
      const rw = riverWeight(level, u);
      if (rw > 0.7) c.copy(RIVER_ICE).lerp(BIJELO_C, noise2(s * 0.08, u * 0.3) * 0.35);
      if (a > 4.4 && sw > 0.5) c.copy(STREET);
      col[k] = c.r;
      col[k + 1] = c.g;
      col[k + 2] = c.b;
      const q = (i * M + j) * 4;
      ter[q] = u;
      ter[q + 1] = i * DS;
      ter[q + 2] = a < 4.1 ? 1 : a < 6 ? pw : 0;
      ter[q + 3] = a > 4.1 ? (1 - sw) * clamp((9.5 - a) / 1.5, 0, 1) : 1;
    }
  }
  const full = new THREE.BufferGeometry();
  full.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const fidx: number[] = [];
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < M - 1; j++) {
      const a = i * M + j, b = a + 1, cc = a + M, d = cc + 1;
      fidx.push(a, b, cc, b, d, cc);
    }
  }
  full.setIndex(fidx);
  full.computeVertexNormals();
  const nor = full.attributes.normal.array as Float32Array;
  full.dispose();
  // po dijelovima od CH metara (redovi se preklapaju za jedan, da nema pukotina)
  const R = CH / DS;
  for (let i0 = 0, ci = 0; i0 < N - 1; i0 += R, ci++) {
    const i1 = Math.min(N - 1, i0 + R), rows = i1 - i0 + 1;
    const sl = (arr: Float32Array, v = 3) => arr.slice(i0 * M * v, (i1 + 1) * M * v);
    // `s` od početka dijela: mali brojevi, da uzorak ne podrhtava daleko od starta
    const dio = sl(ter, 4);
    for (let q = 1; q < dio.length; q += 4) dio[q] -= i0 * DS;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(sl(pos), 3));
    g.setAttribute('color', new THREE.BufferAttribute(sl(col), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(sl(nor), 3));
    g.setAttribute('teren', new THREE.BufferAttribute(dio, 4));
    const idx: number[] = [];
    for (let i = 0; i < rows - 1; i++) {
      for (let j = 0; j < M - 1; j++) {
        const a = i * M + j, b = a + 1, cc = a + M, d = cc + 1;
        idx.push(a, b, cc, b, d, cc);
      }
    }
    g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    // teren ne baca sjenu: nasipi su niski, a u prolazu za sjene bi to bilo mnogo trouglova više
    m.castShadow = false;
    scene.add(m);
    add(ci, m);
  }
}
