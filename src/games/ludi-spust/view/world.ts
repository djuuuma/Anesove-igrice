import * as THREE from 'three';
import { S_MIN } from '../logic/constants';
import type { Level } from '../logic/level';
import { clamp } from '../logic/math';
import { trackAt } from '../logic/track';
import { krov } from './krovovi';
import { bala, jelka, kamen, kiosk, rampa, sanduk, snjesko } from './models';
import { buildEnvironment } from './okolina';
import { THEMES } from './svjetovi';
import { makeSitnice } from './sitnice';
import { CH, STREET_EASE, STREET_H, STREET_HALF, buildTerrain, makeGround, onRoad, wpos, type Ground } from './teren';
import { atlasTex, atlasUV } from './textures';
import { BIJELO, Batch, K, T, hash2, placer, plohe, rng, type Shapes } from './util3d';
import { bojaVozila, vozilo } from './vozila';
import { KROVOVI, makeZgrade, type Chunk } from './zgrade';

/**
 * Svijet oko staze: nebo, teren (`teren.ts`), okolina svijeta (`okolina.ts`), planine, prepreke,
 * rampe, praćka i transparenti. Sve nepokretno je spojeno u mreže po 120 m staze (`dioStaze`), a sve
 * slike (natpisi, ćilimi, transparenti) u jednu mrežu. Kovanice, ubrzivači i pokretne prepreke su u
 * `items.ts`.
 */

export const SUN_DIR = new THREE.Vector3(-0.55, 0.78, 0.32).normalize();
interface ChunkMeshes { s0: number; meshes: THREE.Mesh[] }

/** Mreža dijela staze (CH m) je složena od komada po ovoliko metara; crtaju se samo komadi u vidnom polju. */
const KOMAD = 20;
/** Do kuda (s) se crta okolina; dalje je sve u magli. Postavlja `cull`. */
const vidljivoDo = { s: Infinity };
interface Komad { b: Batch; s0: number; sjena: boolean }

const _pm = new THREE.Matrix4();
const _fr = new THREE.Frustum();

/**
 * Jedna mreža od komada: prije crtanja se odredi neprekidan niz komada koje vidi kamera, a u
 * prolazu za sjene niz koji pada u sjenu sunca (samo komadi sa `sjena`). Tako jedan poziv crta samo
 * ono što treba, bez dodatnih mreža.
 */
function dioStaze(komadi: readonly Komad[], mat: THREE.Material): THREE.Mesh {
  const puni = komadi.filter((k) => k.b.p.length > 0);
  const geo = Batch.spoji(puni.map((k) => k.b)), m = new THREE.Mesh(geo, mat);
  const poz = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(), kutija = new THREE.Box3();
  let start = 0;
  const niz = puni.map((k) => {
    const o = { start, kraj: start + k.b.p.length / 3, s0: k.s0, sjena: k.sjena, kugla: new THREE.Sphere() };
    kutija.makeEmpty();
    for (let i = start; i < o.kraj; i++) kutija.expandByPoint(v.fromBufferAttribute(poz, i));
    kutija.getBoundingSphere(o.kugla);
    start = o.kraj;
    return o;
  });
  const postavi = (cam: THREE.Camera, sjena: boolean) => {
    _fr.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let a = -1, b = 0;
    for (const k of niz) {
      if (sjena ? !k.sjena : k.s0 > vidljivoDo.s) continue;
      if (!_fr.intersectsSphere(k.kugla)) continue;
      if (a < 0) a = k.start;
      b = k.kraj;
    }
    geo.setDrawRange(Math.max(0, a), a < 0 ? 0 : b - a);
  };
  m.onBeforeRender = (_r, _s, cam) => postavi(cam, false);
  m.onBeforeShadow = (_r, _o, _c, cam) => postavi(cam, true);
  m.onAfterRender = m.onAfterShadow = () => geo.setDrawRange(0, Infinity);
  return m;
}

/** Sve slike iz `atlasTex` u jednoj mreži; `dodaj` = jedinična ploha okrenuta prema −x. */
class Slike {
  /** Slike koje malo svijetle (table, transparenti) i, posebno, grafiti: oni moraju biti iste boje kao beton. */
  private vrste = [{ p: [] as number[], uv: [] as number[] }, { p: [] as number[], uv: [] as number[] }];

  dodaj = (ime: string, m: THREE.Matrix4): void => {
    const e = m.elements, [u0, v0, u1, v1] = atlasUV(ime), { p, uv } = this.vrste[/^g\d/.test(ime) ? 1 : 0];
    for (const [y, z, u, v] of [[-0.5, -0.5, u0, v0], [-0.5, 0.5, u1, v0], [0.5, 0.5, u1, v1], [-0.5, -0.5, u0, v0], [0.5, 0.5, u1, v1], [0.5, -0.5, u0, v1]]) {
      p.push(-0.5 * e[0] + e[4] * y + e[8] * z + e[12], -0.5 * e[1] + e[5] * y + e[9] * z + e[13], -0.5 * e[2] + e[6] * y + e[10] * z + e[14]);
      uv.push(u, v);
    }
  };

  mreze(): THREE.Mesh[] {
    const map = atlasTex();
    return this.vrste.flatMap(({ p, uv }, i) => {
      if (!p.length) return [];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial(i ? { map } : { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.3 }));
      m.receiveShadow = true;
      return [m];
    });
  }
}

/** Materijali svijeta (jedan po vrsti, za cijeli nivo): obične plohe, ono što svijetli i sjajni lak vozila. */
export interface WorldMaterials {
  matLit: THREE.Material;
  matGlow: THREE.Material;
  matAuto: THREE.Material;
}

export interface World {
  ground: Ground;
  /** Dva stupa praćke (vrhovi, gdje se veže uže). */
  posts: [THREE.Vector3, THREE.Vector3];
  sky: THREE.Object3D;
  /** Mjesta (`s`) gdje nešto iz okoline prelazi preko staze. */
  preko: readonly number[];
  /** Prikaži samo dijelove svijeta blizu `s` (dalje ionako sakriva magla). */
  cull(s: number): void;
}

export function buildWorld(scene: THREE.Object3D, level: Level, GEO: Shapes, { matLit, matGlow, matAuto }: WorldMaterials): World {
  const TR = level.track;
  const theme = THEMES[level.world];
  const ground = makeGround(level);
  const roads = onRoad(level);
  const onStreet = (s: number, pad = 0) => roads.some((m) => Math.abs(s - m.s) < STREET_HALF + STREET_EASE + pad);
  const at = (s: number) => trackAt(TR, s);
  // komadi po KOMAD metara: `blizu` bacaju sjenu, `dalje` (brda daleko od staze) ne
  const blizu: Chunk[] = [], dalje: Chunk[] = [];
  const chunk = (s: number, daleko = false): Chunk => {
    const i = clamp(Math.floor((s - S_MIN) / KOMAD), 0, 999);
    const b = (blizu[i] ??= { lit: new Batch(), glow: new Batch(), auta: new Batch(true) });
    return daleko ? (dalje[i] ??= { lit: new Batch(), glow: b.glow, auta: b.auta }) : b;
  };
  const slike = new Slike();
  const baseAt = (s: number, u: number, h: number, flip = false, tilt = false, sc = 1): THREE.Matrix4 => {
    const f = at(s);
    return T(f.x + f.rightX * u, f.y + h, f.z + f.rightZ * u, -f.heading + (flip ? Math.PI : 0), sc, sc, sc, tilt ? -Math.atan(f.grade) : 0);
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

  // ---------- teren: led, nasipi, brda (i rijeka) ----------
  buildTerrain(scene, level, ground, matLit, addToChunk);

  // ---------- okolina svijeta ----------
  const preko: number[] = [];
  buildEnvironment({
    preko, level, TR, ground, GEO, chunk, baseAt, onStreet, natpis: slike.dodaj,
    Z: makeZgrade(GEO, theme.windows, slike.dodaj), M: makeSitnice(GEO, slike.dodaj),
    wpos: (s, u, h, v) => wpos(TR, s, u, h, v),
  });

  // šine na ulici kojom prolazi tramvaj (ulica se spušta sa stazom, pa svaka šina ima svoju visinu)
  for (const m of roads) {
    if (m.type !== 'tramvaj') continue;
    const y0 = at(m.s).y;
    for (const dz of [-0.72, 0.72]) for (const side of [-1, 1]) {
      const put = placer(chunk(m.s).lit, baseAt(m.s, side * 26, STREET_H + at(m.s - dz).y - y0 + 0.04));
      put(GEO.blok, '#5b6068', 0, 0, dz, 42, 0.12, 0.1);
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
        case 'sanduk': sanduk(put, GEO, 0, (r() - 0.5) * 0.3); break;
        case 'sanduk2':
          sanduk(put, GEO, 0, (r() - 0.5) * 0.2);
          sanduk(put, GEO, 1.04, (r() - 0.5) * 0.5);
          break;
        case 'kiosk': kiosk(put, GEO); break;
        case 'kamen': kamen(put, GEO); break;
        case 'jelka': jelka(put, GEO); break;
        case 'bala': bala(put, GEO); break;
        default:
          vozilo(placer(chunk(o.s).auta, baseAt(o.s, o.x, ground(o.x, o.s), false, true)), GEO, o.type, bojaVozila(o.type, r()));
      }
    }
    for (const rp of level.ramps) rampa(placer(chunk(rp.s).lit, baseAt(rp.s, rp.x, ground(rp.x, rp.s), false, true)), GEO);
  }

  // ---------- praćka na startu ----------
  const posts = [-1.75, 1.75].map((u) => wpos(TR, level.start + 0.35, u, 1.18)) as [THREE.Vector3, THREE.Vector3];
  for (const u of [-1.75, 1.75]) {
    const put = placer(chunk(level.start).lit, baseAt(level.start + 0.35, u, 0));
    put(GEO.stub8, '#6a4630', 0, 0.5, 0, 0.28, 1.4, 0.28);
    put(GEO.cyl, K.bordo, 0, 1.0, 0, 0.36, 0.14, 0.36);
    put(GEO.cyl, K.oker, 0, 1.13, 0, 0.36, 0.08, 0.36);
    put(GEO.kapa, BIJELO, 0, 1.18, 0, 0.36, 0.14, 0.36);
  }

  // ---------- transparenti: start i cilj ----------
  const luk = (s: number, slika: string) => {
    const base = baseAt(s, 0, 0), lit = placer(chunk(s).lit, base);
    for (const sd of [-1, 1]) {
      const u = sd * 5.8, dno = ground(u, s) - 0.8;
      lit(GEO.zid, '#6a4630', u, (dno + 6.7) / 2, 0, 0.45, 6.7 - dno, 0.45);
    }
    lit(GEO.box, '#6a4630', 0, 6.9, 0, 12.4, 0.4, 0.5);
    krov(plohe(chunk(s).lit, base), rng(3), { oblik: 'dvovodni', os: 'x', x: 0, y: 7.08, z: 0, D: 13.4, W: 1.8, H: 0.8, boja: KROVOVI[0], snijeg: 0.72, deb: 0.12, n: 5, zabat: { boja: '#6a4630', kraj: 0.4, strana: 0.3 } });
    // natpis visi ispod grede, s obje strane
    for (const sz of [1, -1]) slike.dodaj(slika, T(0, 5.8, 0, (sz * Math.PI) / 2, 0.12, 1.75, 8).premultiply(base));
    for (const sd of [-1, 1]) lit(GEO.box, '#6a4630', sd * 4.05, 5.8, 0, 0.1, 1.85, 0.16);
  };
  luk(level.start + 20, 'start');
  luk(level.finish, 'cilj');

  // ---------- gotove mreže po dijelovima staze ----------
  scene.add(...slike.mreze());
  const N = CH / KOMAD;
  for (let i = 0; i * N < Math.max(blizu.length, dalje.length); i++) {
    const po = (niz: Chunk[], vrsta: 'lit' | 'glow' | 'auta', sjena: boolean): Komad[] => {
      const r: Komad[] = [];
      for (let k = i * N; k < (i + 1) * N; k++) if (niz[k]) r.push({ b: niz[k][vrsta], s0: S_MIN + k * KOMAD, sjena });
      return r;
    };
    // `blizu` ide obrnutim redom: tako je niz „od Pahuljka do kraja dijela“ neprekidan preko obje grupe
    const vrste: [Komad[], THREE.Material, boolean][] = [
      [[...po(dalje, 'lit', false), ...po(blizu, 'lit', true).reverse()], matLit, true],
      [po(blizu, 'auta', true), matAuto, true],
      [po(blizu, 'glow', false), matGlow, false],
    ];
    for (const [komadi, mat, sjena] of vrste) {
      if (!komadi.some((k) => k.b.p.length)) continue;
      const m = dioStaze(komadi, mat);
      m.castShadow = m.receiveShadow = sjena;
      scene.add(m);
      addToChunk(i, m);
    }
  }
  const groups: ChunkMeshes[] = [];
  meshesByChunk.forEach((meshes, i) => meshes && groups.push({ s0: S_MIN + i * CH, meshes }));
  const domet = Math.min(420, theme.fogFar + 60);

  return {
    ground,
    posts,
    sky,
    preko,
    cull(s) {
      vidljivoDo.s = s + domet;
      for (const g of groups) {
        const vis = g.s0 + CH > s - 140 && g.s0 < s + 420;
        for (const m of g.meshes) m.visible = vis;
      }
    },
  };
}
