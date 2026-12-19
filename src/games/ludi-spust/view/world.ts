import * as THREE from 'three';
import { DS, S_MIN, XMAX } from '../logic/constants';
import type { Level } from '../logic/level';
import { clamp, lerp, smooth } from '../logic/math';
import { pipeWeight, surfaceHeight } from '../logic/surface';
import { trackAt, type Track, type TrackPoint } from '../logic/track';
import { AUTA, bala, golf, jelka, kamen, kiosk, kombi, rampa, sanduk, snjesko } from './models';
import { RIVER, buildEnvironment } from './okolina';
import { THEMES } from './svjetovi';
import { bannerTex, cilimTex } from './textures';
import { BIJELO, Batch, K, T, hash2, noise2, placer, rng, type Shapes } from './util3d';
import { KROVOVI, makeZgrade, type Chunk } from './zgrade';

/**
 * Svijet oko staze: nebo, teren (s koritima, poprečnim ulicama i rijekom), okolina svijeta
 * (`okolina.ts`), planine, prepreke, rampe, praćka i transparenti. Sve nepokretno je spojeno u mreže
 * po 120 m staze. Kestenovi, ubrzivači i pokretne prepreke su u `items.ts`.
 */

export const SUN_DIR = new THREE.Vector3(-0.55, 0.78, 0.32).normalize();
const CH = 120;

/** Položaj u svijetu za `s` (uz stazu), `u` (bočno) i `h` (visina iznad središnje linije). */
export function wpos(track: Track, s: number, u: number, h: number, v = new THREE.Vector3()): THREE.Vector3 {
  const f = trackAt(track, s, _fw);
  return v.set(f.x + f.rightX * u, f.y + h, f.z + f.rightZ * u);
}
const _fw: Partial<TrackPoint> = {};

/** Poprečna ulica na raskrsnici (gdje prolazi auto ili tramvaj): pola širine, prelaz i visina (m). */
const STREET_HALF = 5;
const STREET_EASE = 3;
const STREET_H = 0.12;

/** Pokretne prepreke koje voze po ulici (skijaš prelazi stazu po snijegu). */
const onRoad = (level: Level) => level.movers.filter((m) => m.type !== 'skijas');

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

interface ChunkMeshes { s0: number; meshes: THREE.Mesh[] }

export interface World {
  ground: Ground;
  /** Dva stupa praćke (vrhovi, gdje se veže uže). */
  posts: [THREE.Vector3, THREE.Vector3];
  sky: THREE.Object3D;
  /** Prikaži samo dijelove svijeta blizu `s` (dalje ionako sakriva magla). */
  cull(s: number): void;
}

export function buildWorld(scene: THREE.Object3D, level: Level, GEO: Shapes, matLit: THREE.Material, matGlow: THREE.Material): World {
  const TR = level.track;
  const theme = THEMES[level.world];
  const ground = makeGround(level);
  const roads = onRoad(level);
  const onStreet = (s: number, pad = 0) => roads.some((m) => Math.abs(s - m.s) < STREET_HALF + STREET_EASE + pad);
  const at = (s: number) => trackAt(TR, s);
  const chunks: Chunk[] = [];
  const chunk = (s: number): Chunk => {
    const i = clamp(Math.floor((s - S_MIN) / CH), 0, 99);
    return (chunks[i] ??= { lit: new Batch(), glow: new Batch() });
  };
  const baseAt = (s: number, u: number, h: number, flip = false, tilt = false, sc = 1): THREE.Matrix4 => {
    const f = at(s);
    return T(f.x + f.rightX * u, f.y + h, f.z + f.rightZ * u, -f.heading + (flip ? Math.PI : 0), sc, sc, sc, tilt ? -Math.atan(f.grade) : 0);
  };
  const maxGround = (u: number, s: number, w: number, d: number): number => {
    let m = -1e9;
    for (const du of [0, d / 2, d]) for (const ds of [-w / 2, 0, w / 2]) m = Math.max(m, ground(u + Math.sign(u) * du, s + ds));
    return m;
  };
  const meshesByChunk: THREE.Mesh[][] = [];
  const addToChunk = (i: number, m: THREE.Mesh) => (meshesByChunk[i] ??= []).push(m);

  // ---------- nebo (noću i zvijezde s mjesecom) ----------
  const sky = new THREE.Group();
  {
    const R = 1500;
    const g = new THREE.SphereGeometry(R, 32, 16);
    const p = g.attributes.position;
    const c = new Float32Array(p.count * 3);
    const top = new THREE.Color(theme.sky[0]), mid = new THREE.Color(theme.sky[1]), hor = new THREE.Color(theme.sky[2]);
    const low = new THREE.Color(theme.fog), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / R;
      if (y < 0) t.copy(hor).lerp(low, clamp(-y * 6, 0, 1));
      else if (y < 0.16) t.copy(hor).lerp(mid, y / 0.16);
      else t.copy(mid).lerp(top, Math.pow((y - 0.16) / 0.84, 0.7));
      c[i * 3] = t.r;
      c[i * 3 + 1] = t.g;
      c[i * 3 + 2] = t.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    m.renderOrder = -2;
    sky.add(m);
    if (theme.night) {
      const r = rng(31), pos: number[] = [];
      for (let k = 0; k < 900; k++) {
        const y = 0.12 + Math.pow(r(), 0.7) * 0.88, a = r() * Math.PI * 2, rr = Math.sqrt(1 - y * y) * 1400;
        pos.push(Math.cos(a) * rr, y * 1400, Math.sin(a) * rr);
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff6e0', size: 2.2, sizeAttenuation: false, fog: false, depthWrite: false }));
      stars.renderOrder = -1;
      sky.add(stars);
      const moon = new THREE.Mesh(new THREE.CircleGeometry(38, 24), new THREE.MeshBasicMaterial({ color: '#f4ecd6', fog: false, depthWrite: false }));
      moon.position.copy(SUN_DIR).multiplyScalar(1300);
      moon.lookAt(0, 0, 0);
      moon.renderOrder = -1;
      sky.add(moon);
    }
    scene.add(sky);
  }

  // ---------- teren: led, nasipi, brda (i rijeka) u mrežama po dijelovima staze ----------
  {
    const U1 = [0, 0.95, 1.0, 1.5, 1.55, 2.9, 2.95, 3.45, 3.5, 3.9, 4.4, 4.9, 5.3, 5.65, 6.1, 6.7, 7.3, 8.2, 9.5, 11.5, 14, 17, 21, 26, 32, 39, 47, 56, 66, 78];
    const UL = level.world === 3 ? [16, 18, 22, 27, 32, 36, 38, 40] : [];
    const U = [...new Set([...U1.slice(1).map((u) => -u), ...UL.map((u) => -u), ...U1])].sort((a, b) => a - b);
    const M = U.length, N = TR.n;
    const ICE = new THREE.Color('#b0d2e4'), RUT = new THREE.Color('#cfe4ee'), EDGE = new THREE.Color('#93b9d1');
    const BIN = new THREE.Color('#dde9ef'), BERM = new THREE.Color('#fbfaf7'), SNOW = new THREE.Color(K.snijeg);
    const HILL = new THREE.Color(theme.hill[0]), HILL2 = new THREE.Color(theme.hill[1]);
    const STREET = new THREE.Color('#d9d3c8'), LIP = new THREE.Color('#7fa6c0'), RIVER_ICE = new THREE.Color('#c3dce8');
    const STONE = new THREE.Color('#d7d1c6');
    const pos = new Float32Array(N * M * 3), col = new Float32Array(N * M * 3), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const s = S_MIN + i * DS, rx = Math.cos(TR.heading[i]), rz = Math.sin(TR.heading[i]);
      const pw = pipeWeight(level.pipes, s), sw = streetWeight(level, s);
      for (let j = 0; j < M; j++) {
        const u = U[j], a = Math.abs(u), k = (i * M + j) * 3;
        pos[k] = TR.x[i] + rx * u;
        pos[k + 1] = TR.y[i] + ground(u, s);
        pos[k + 2] = TR.z[i] + rz * u;
        if (a < 3.9) c.copy((a >= 0.97 && a <= 1.52) || (a >= 2.92 && a <= 3.47) ? RUT : ICE);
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
      const sl = (arr: Float32Array) => arr.slice(i0 * M * 3, (i1 + 1) * M * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(sl(pos), 3));
      g.setAttribute('color', new THREE.BufferAttribute(sl(col), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(sl(nor), 3));
      const idx: number[] = [];
      for (let i = 0; i < rows - 1; i++) {
        for (let j = 0; j < M - 1; j++) {
          const a = i * M + j, b = a + 1, cc = a + M, d = cc + 1;
          idx.push(a, b, cc, b, d, cc);
        }
      }
      g.setIndex(idx);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, matLit);
      m.receiveShadow = true;
      // teren ne baca sjenu: nasipi su niski, a u prolazu za sjene bi to bilo mnogo trouglova više
      m.castShadow = false;
      scene.add(m);
      addToChunk(ci, m);
    }
  }

  // ---------- okolina svijeta ----------
  const rugs: { s: number; side: number }[] = [];
  const Z = makeZgrade(GEO, theme.windows);
  buildEnvironment({
    level, TR, ground, GEO, Z, chunk, baseAt, maxGround, onStreet, rugs,
    wpos: (s, u, h, v) => wpos(TR, s, u, h, v),
  });

  // šine na ulici kojom prolazi tramvaj
  for (const m of roads) {
    if (m.type !== 'tramvaj') continue;
    const B = chunk(m.s);
    for (const dz of [-0.72, 0.72]) {
      for (const side of [-1, 1]) {
        const put = placer(B.lit, baseAt(m.s, side * 26, STREET_H + 0.02));
        put(GEO.box, '#5b6068', 0, 0, dz, 42, 0.05, 0.1);
      }
    }
  }

  // ---------- planine na obzoru ----------
  {
    const f = at(level.finish + 70);
    const cx = f.x + Math.sin(f.heading) * 250, cz = f.z - Math.cos(f.heading) * 250, baseY = f.y - 40;
    const r = rng(77 + level.world), pos: number[] = [], col: number[] = [];
    const rock = new THREE.Color('#8ea3b5'), rock2 = new THREE.Color('#aab8c4'), snow = new THREE.Color('#f3f2ef');
    const haze = new THREE.Color(theme.haze), t = new THREE.Color();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
    const tall = level.world === 4 ? 1.5 : 1;
    for (let k = 0; k < 24; k++) {
      const ang = f.heading - Math.PI * 0.62 + (k / 23) * Math.PI * 1.24 + (r() - 0.5) * 0.1;
      const dist = 620 + r() * 480, R = 160 + r() * 190, H = (95 + r() * 150) * tall;
      const mx = cx + Math.sin(ang) * dist, mz = cz - Math.cos(ang) * dist;
      const g = new THREE.ConeGeometry(1, 1, 7, 4), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const h = hash2(Math.round(x * 1000) + k * 7919, Math.round(z * 1000) + Math.round(y * 1000) * 31);
        const j = y > 0.49 ? 0 : (h - 0.5) * 0.3;
        p.setXYZ(i, x * (1 + j), y + (y < 0.49 && y > -0.49 ? (h - 0.5) * 0.1 : 0), z * (1 + j));
      }
      const ng = g.toNonIndexed();
      g.dispose();
      const q = ng.attributes.position;
      for (let i = 0; i < q.count; i += 3) {
        const cy = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3 + 0.5;
        const P = [0, 1, 2].map((v) => new THREE.Vector3(mx + q.getX(i + v) * R, baseY + (q.getY(i + v) + 0.5) * H, mz + q.getZ(i + v) * R));
        n.crossVectors(e1.subVectors(P[1], P[0]), e2.subVectors(P[2], P[0])).normalize();
        t.copy(cy > 0.6 ? snow : cy > 0.47 ? rock2 : rock).multiplyScalar(0.8 + 0.24 * Math.max(0, n.dot(SUN_DIR))).lerp(haze, 0.5);
        for (const v of P) {
          pos.push(v.x, v.y, v.z);
          col.push(t.r, t.g, t.b);
        }
      }
      ng.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
  }

  // ---------- prepreke i rampe ----------
  {
    const r = rng(5);
    for (const o of level.obstacles) {
      const put = placer(chunk(o.s).lit, baseAt(o.s, o.x, ground(o.x, o.s), false, true));
      switch (o.type) {
        case 'snjesko': snjesko(put, GEO); break;
        case 'golf': golf(put, GEO, AUTA[(r() * AUTA.length) | 0]); break;
        case 'kombi': kombi(put, GEO); break;
        case 'sanduk': sanduk(put, GEO, 0, (r() - 0.5) * 0.3); break;
        case 'sanduk2':
          sanduk(put, GEO, 0, (r() - 0.5) * 0.2);
          sanduk(put, GEO, 1.04, (r() - 0.5) * 0.5);
          break;
        case 'kiosk': kiosk(put, GEO); break;
        case 'kamen': kamen(put, GEO); break;
        case 'jelka': jelka(put, GEO); break;
        case 'bala': bala(put, GEO); break;
      }
    }
    for (const rp of level.ramps) rampa(placer(chunk(rp.s).lit, baseAt(rp.s, rp.x, ground(rp.x, rp.s), false, true)), GEO);
  }

  // ---------- praćka na startu ----------
  const posts = [-1.75, 1.75].map((u) => wpos(TR, level.start + 0.35, u, 1.18)) as [THREE.Vector3, THREE.Vector3];
  for (const u of [-1.75, 1.75]) {
    const put = placer(chunk(level.start).lit, baseAt(level.start + 0.35, u, 0));
    put(GEO.cyl, '#6a4630', 0, 0.6, 0, 0.28, 1.2, 0.28);
    put(GEO.cyl, K.bordo, 0, 1.0, 0, 0.32, 0.14, 0.32);
    put(GEO.cyl, K.oker, 0, 1.12, 0, 0.32, 0.08, 0.32);
    put(GEO.ball0, BIJELO, 0, 1.24, 0, 0.3, 0.12, 0.3);
  }

  // ---------- transparenti: start i cilj ----------
  const luk = (s: number, text: string) => {
    const lit = placer(chunk(s).lit, baseAt(s, 0, 0));
    for (const sd of [-1, 1]) {
      const u = sd * 5.8;
      lit(GEO.box, '#6a4630', u, ground(u, s) + 2.7, 0, 0.45, 5.4, 0.45);
    }
    lit(GEO.box, '#6a4630', 0, 5.95, 0, 12.4, 0.4, 0.5);
    lit(GEO.roof, KROVOVI[0], 0, 6.12, 0, 13.4, 1.2, 1.5);
    lit(GEO.roof, BIJELO, 0, 6.24, 0, 12.8, 1.08, 1.1);
    const mat = new THREE.MeshBasicMaterial({ map: bannerTex(text) });
    const geo = new THREE.PlaneGeometry(8, 1.75);
    const f = at(s);
    for (const flip of [0, Math.PI]) {
      const m = new THREE.Mesh(geo, mat);
      wpos(TR, s, 0, 4.95, m.position);
      m.rotation.set(0, -f.heading + flip, 0, 'YXZ');
      m.translateZ(0.03);
      scene.add(m);
    }
  };
  luk(level.start + 20, 'LUDI SPUST');
  luk(level.finish, 'CILJ');

  // ---------- ćilimi prebačeni preko ograde ----------
  {
    const mats = [new THREE.MeshLambertMaterial({ map: cilimTex(0) }), new THREE.MeshLambertMaterial({ map: cilimTex(1) })];
    const geo = new THREE.PlaneGeometry(1.35, 2.0);
    rugs.forEach((g, i) => {
      const f = at(g.s);
      const nx = g.side > 0 ? -f.rightX : f.rightX, nz = g.side > 0 ? -f.rightZ : f.rightZ;
      const m = new THREE.Mesh(geo, mats[i % 2]);
      wpos(TR, g.s, g.side * 8.78, ground(g.side * 8.9, g.s) + 0.32, m.position);
      m.rotation.set(0, Math.atan2(nx, nz), 0);
      m.receiveShadow = true;
      scene.add(m);
    });
  }

  // ---------- gotove mreže po dijelovima staze ----------
  chunks.forEach((B, i) => {
    if (!B) return;
    if (B.lit.p.length) {
      const m = new THREE.Mesh(B.lit.geometry(), matLit);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      addToChunk(i, m);
    }
    if (B.glow.p.length) {
      const m = new THREE.Mesh(B.glow.geometry(), matGlow);
      scene.add(m);
      addToChunk(i, m);
    }
  });
  const groups: ChunkMeshes[] = [];
  meshesByChunk.forEach((meshes, i) => meshes && groups.push({ s0: S_MIN + i * CH, meshes }));

  return {
    ground,
    posts,
    sky,
    cull(s) {
      for (const g of groups) {
        const vis = g.s0 + CH > s - 140 && g.s0 < s + 420;
        for (const m of g.meshes) m.visible = vis;
      }
    },
  };
}

const BIJELO_C = new THREE.Color(BIJELO);
