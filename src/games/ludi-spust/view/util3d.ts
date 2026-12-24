import * as THREE from 'three';
import { lerp, smooth } from '../logic/math';

/** Boje bosanske zime (iste kao u CSS-u igre). */
export const K = {
  snijeg: '#f4f1ea', led: '#a6cde1', kamen: '#8a8f96', drvo: '#7a4e2d', bakar: '#c06b2c',
  bordo: '#7d1f2c', teget: '#1f2f4a', krem: '#efe3c8', oker: '#d3a23a', cetinar: '#2f5d4a',
} as const;
export const BIJELO = '#f7f6f2';
export const TAMNO_DRVO = '#5a3b26';
export const UGALJ = '#1b2330';
export const FOG = '#e7e0d6';

/** Slučajni brojevi iz sjemena (isti svijet svaki put). */
export function rng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Glatki šum 0–1 (za brda i boje terena). */
export function noise2(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = smooth(x - xi);
  const v = smooth(y - yi);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}

/** Tačka u lokalnim koordinatama predmeta. */
export type Tacka = readonly [x: number, y: number, z: number];

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Matrica: položaj, okret (yaw, pa nagib, pa valjanje) i veličina. */
export function T(x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0): THREE.Matrix4 {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}

const ni = (g: THREE.BufferGeometry): THREE.BufferGeometry => (g.index ? g.toNonIndexed() : g);

/** Oblik od ispupčenih mnogouglova (tačke suprotno od kazaljke, gledano spolja). */
function odPloha(faces: readonly (readonly Tacka[])[]): THREE.BufferGeometry {
  const p: number[] = [];
  for (const f of faces) for (let i = 1; i < f.length - 1; i++) p.push(...f[0], ...f[i], ...f[i + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return g;
}

/** Mnogougao okrenut tako da mu normala gleda prema `d`. */
function prema(d: Tacka, f: Tacka[]): Tacka[] {
  const [a, b, c] = f, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const k = (u[1] * v[2] - u[2] * v[1]) * d[0] + (u[2] * v[0] - u[0] * v[2]) * d[1] + (u[0] * v[1] - u[1] * v[0]) * d[2];
  return k < 0 ? [a, ...f.slice(1).reverse()] : f;
}

/** Uspravna prizma s `n` strana, bez osnova (stupovi i grane: krajevi su u tlu, u zidu ili pod snijegom). */
function stub(n: number, gore = 0.5): THREE.BufferGeometry {
  const v = (i: number, y: number, r: number): Tacka => [Math.cos((i / n) * 2 * Math.PI) * r, y, Math.sin((i / n) * 2 * Math.PI) * r];
  return odPloha(Array.from({ length: n }, (_, i) =>
    prema(v(i + 0.5, 0, 1), [v(i, -0.5, 0.5), v(i + 1, -0.5, 0.5), v(i + 1, 0.5, gore), v(i, 0.5, gore)])));
}

/** Snježna gomila ili kapa: niska kupola na `n` strana, bez dna (y od 0 do 1, prečnik 1). */
function kapa(n: number): THREE.BufferGeometry {
  const v = (i: number, y: number, r: number): Tacka => [Math.cos((i / n) * 2 * Math.PI) * r, y, Math.sin((i / n) * 2 * Math.PI) * r];
  const f: Tacka[][] = [];
  for (let i = 0; i < n; i++) {
    f.push(prema(v(i + 0.5, 0.3, 1), [v(i, 0, 0.5), v(i + 1, 0, 0.5), v(i + 1, 0.62, 0.36), v(i, 0.62, 0.36)]));
    f.push(prema([0, 1, 0], [v(i, 0.62, 0.36), v(i + 1, 0.62, 0.36), [0, 1, 0]]));
  }
  return odPloha(f);
}

/**
 * Sprat četinara s `n` strana (visina i prečnik 1): zeleni dio s nazubljenim gornjim rubom i snijeg
 * koji počinje tačno na tom rubu, pa se plohe nigdje ne preklapaju. `dno` = i donja strana.
 */
function sprat(n: number, dno: boolean): { grana: THREE.BufferGeometry; snijeg: THREE.BufferGeometry } {
  const v = (i: number, t: number): Tacka => {
    const a = ((i % n) / n) * 2 * Math.PI, r = (1 - t) / 2;
    return [Math.cos(a) * r, t - 0.5, Math.sin(a) * r];
  };
  const rub = (i: number) => v(i, (i % n) % 2 ? 0.36 : 0.2);
  const strane = Array.from({ length: n }, (_, i) => i), van = (i: number) => v(i + 0.5, 0);
  const grana = strane.map((i) => prema(van(i), [v(i, 0), v(i + 1, 0), rub(i + 1), rub(i)]));
  if (dno) grana.push(prema([0, -1, 0], strane.map((i) => v(i, 0))));
  return { grana: odPloha(grana), snijeg: odPloha(strane.map((i) => prema([0, 1, 0], [rub(i), rub(i + 1), [0, 0.5, 0]]))) };
}

/**
 * Prozor okrenut prema −x: zid je na x = 0, a okvir i stakla su u istoj ravni x = −1 i ne preklapaju
 * se (dijele rubove), pa nema dvije bliske plohe koje bi treperile. `n` = broj krila.
 */
function prozorOblici(n: 1 | 2): { okvir: THREE.BufferGeometry; staklo: THREE.BufferGeometry } {
  const p = (y: number, z: number, x = -1): Tacka => [x, y, z];
  const o = 0.5, u = 0.4, m = 0.05, N: Tacka = [-1, 0, 0];
  // unutrašnji rubovi stakala po z, slijeva nadesno
  const z = n === 1 ? [-u, u] : [-u, -m, m, u];
  const okvir: Tacka[][] = [
    prema(N, [p(o, -o), p(o, o), ...z.map((q) => p(u, q)).reverse()]),
    prema(N, [p(-o, -o), p(-o, o), ...z.map((q) => p(-u, q)).reverse()]),
    prema(N, [p(-o, -o), p(o, -o), p(u, -u), p(-u, -u)]),
    prema(N, [p(-o, o), p(o, o), p(u, u), p(-u, u)]),
    // bočne strane i gornja (donja se ne vidi)
    prema([0, 0, -1], [p(-o, -o), p(o, -o), p(o, -o, 0), p(-o, -o, 0)]),
    prema([0, 0, 1], [p(-o, o), p(o, o), p(o, o, 0), p(-o, o, 0)]),
    prema([0, 1, 0], [p(o, -o), p(o, o), p(o, o, 0), p(o, -o, 0)]),
  ];
  if (n === 2) okvir.push(prema(N, [p(-u, -m), p(u, -m), p(u, m), p(-u, m)]));
  const krila = n === 1 ? [[-u, u]] : [[-u, -m], [m, u]];
  return { okvir: odPloha(okvir), staklo: odPloha(krila.map(([a, b]) => prema(N, [p(-u, a), p(u, a), p(u, b), p(-u, b)]))) };
}

const kruznica = (n: number): Tacka[] =>
  Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 2 * Math.PI) / 2, 0, Math.sin((i / n) * 2 * Math.PI) / 2]);

/** Kvadrat 1 × 1 s odsječenim uglovima (tlocrt kioska). */
const osmougao = (k: number): [number, number][] => {
  const a = 0.5 * k, b = a - 0.16;
  return [[-a, -b], [-b, -a], [b, -a], [a, -b], [a, b], [b, a], [-b, a], [-a, b]];
};
function stub8k(): THREE.BufferGeometry {
  const o = osmougao(1);
  return odPloha(o.map(([x, z], i) => {
    const [x2, z2] = o[(i + 1) % 8];
    return prema([x + x2, 0, z + z2], [[x, -0.5, z], [x2, -0.5, z2], [x2, 0.5, z2], [x, 0.5, z]]);
  }));
}
function kapa8k(): THREE.BufferGeometry {
  const o = osmougao(1), g = osmougao(0.8);
  const f = o.map(([x, z], i) => {
    const j = (i + 1) % 8;
    return prema([x + o[j][0], 0.5, z + o[j][1]], [[x, 0, z], [o[j][0], 0, o[j][1]], [g[j][0], 1, g[j][1]], [g[i][0], 1, g[i][1]]] as Tacka[]);
  });
  return odPloha([...f, prema([0, 1, 0], g.map(([x, z]): Tacka => [x, 1, z]))]);
}

/** Kutija samo s traženim stranama (oznake osa: +x −x +y −y +z −z). */
function kutija(strane: string): THREE.BufferGeometry {
  const f: Tacka[][] = [];
  for (const [ime, osa] of [['x', 0], ['y', 1], ['z', 2]] as const) for (const [znak, k] of [['+', 0.5], ['-', -0.5]] as const) {
    if (!strane.includes(znak + ime)) continue;
    const t = (a: number, b: number): Tacka => {
      const q = [0, 0, 0];
      q[osa] = k;
      q[(osa + 1) % 3] = a;
      q[(osa + 2) % 3] = b;
      return [q[0], q[1], q[2]];
    };
    const d = [0, 0, 0];
    d[osa] = k;
    f.push(prema([d[0], d[1], d[2]], [t(-0.5, -0.5), t(0.5, -0.5), t(0.5, 0.5), t(-0.5, 0.5)]));
  }
  return odPloha(f);
}

/** Osnovni oblici bez indeksa, da se mogu spajati u jednu mrežu. */
export function makeShapes() {
  const roof = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 0.5, 0);
  const A = [-0.5, 0, 0], B = [0.5, 0, 0], C = [-0.5, 0, -1], D = [0.5, 0, -1], E = [-0.5, 1, -1], F = [0.5, 1, -1];
  const wedge = new THREE.BufferGeometry();
  wedge.setAttribute('position', new THREE.Float32BufferAttribute([A, B, F, A, F, E, C, E, D, D, E, F, A, E, C, B, D, F].flat(), 3));
  const p1 = prozorOblici(1), p2 = prozorOblici(2), blizu = sprat(6, true), daleko = sprat(5, false);
  return {
    // bez skrivenih strana: zid (samo četiri strane), blok (bez dna), izboj (bez vrha i leđa, visi na
    // zidu prema −x; izboj4 = i leđa), letva (daska na zidu: lice i bočne strane), ploca (samo lice prema −x)
    zid: kutija('+x-x+z-z'), blok: kutija('+x-x+z-z+y'), izboj: kutija('-x+z-z-y'), izboj4: kutija('+x-x+z-z-y'), letva: kutija('-x+z-z'), ploca: kutija('-x'),
    // poledjina = kutija bez lica prema −x (lice je natpis)
    poledjina: kutija('+x+y-y+z-z'),
    stub3: stub(3), stub6: stub(6), stub8: stub(8),
    // krug je vodoravan (vidi se samo odozgo); stub8k i kapa8k = kvadrat s odsječenim uglovima
    krug: odPloha([prema([0, 1, 0], kruznica(8))]), stub8k: stub8k(), kapa8k: kapa8k(), panj: stub(6, 0.42), kapa: kapa(6), kvrga: kapa(4),
    okvir: p1.okvir, staklo: p1.staklo, okvir2: p2.okvir, staklo2: p2.staklo,
    grana: blizu.grana, snijeg: blizu.snijeg, grana5: daleko.grana, snijeg5: daleko.snijeg,
    okt: ni(new THREE.OctahedronGeometry(0.5)),
    box: ni(new THREE.BoxGeometry(1, 1, 1)),
    cyl: ni(new THREE.CylinderGeometry(0.5, 0.5, 1, 8)),
    cyl5: ni(new THREE.CylinderGeometry(0.5, 0.5, 1, 5)),
    cone: ni(new THREE.ConeGeometry(0.5, 1, 7)),
    cone6: ni(new THREE.ConeGeometry(0.5, 1, 6)),
    roof: ni(roof),
    ball: ni(new THREE.IcosahedronGeometry(0.5, 1)),
    ball0: ni(new THREE.IcosahedronGeometry(0.5, 0)),
    torus: ni(new THREE.TorusGeometry(0.5, 0.12, 5, 12)),
    fes: ni(new THREE.CylinderGeometry(0.15, 0.19, 0.3, 9)),
    wedge,
  };
}
export type Shapes = ReturnType<typeof makeShapes>;

/**
 * Sve nepokretno se skuplja u nekoliko velikih mreža (malo poziva za crtanje). `new Batch(true)`
 * zadržava normale oblika (glatke plohe, npr. karoserija), inače je sve ravno sjenčeno.
 */
export class Batch {
  p: number[] = [];
  c: number[] = [];
  private n: number[] = [];
  private col = new THREE.Color();
  private nm = new THREE.Matrix3();
  private nv = new THREE.Vector3();

  constructor(private smooth = false) {}

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, m: THREE.Matrix4): void {
    const a = geo.attributes.position.array;
    const e = m.elements;
    const c = this.col.set(color);
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2];
      this.p.push(
        e[0] * x + e[4] * y + e[8] * z + e[12],
        e[1] * x + e[5] * y + e[9] * z + e[13],
        e[2] * x + e[6] * y + e[10] * z + e[14],
      );
      this.c.push(c.r, c.g, c.b);
    }
    if (!this.smooth) return;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const n = geo.attributes.normal.array;
    this.nm.getNormalMatrix(m);
    for (let i = 0; i < n.length; i += 3) {
      const v = this.nv.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(this.nm).normalize();
      this.n.push(v.x, v.y, v.z);
    }
  }

  /** Ispupčen mnogougao (tačke suprotno od kazaljke, gledano spolja) u koordinatama `m`. Samo za ravno sjenčene mreže. */
  ploha(color: THREE.ColorRepresentation, pts: readonly Tacka[], m?: THREE.Matrix4): void {
    const c = this.col.set(color);
    const put = ([x, y, z]: Tacka) => {
      if (m) {
        const e = m.elements;
        this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      } else this.p.push(x, y, z);
      this.c.push(c.r, c.g, c.b);
    };
    for (let i = 1; i < pts.length - 1; i++) {
      put(pts[0]);
      put(pts[i]);
      put(pts[i + 1]);
    }
  }

  geometry(): THREE.BufferGeometry {
    return Batch.spoji([this]);
  }

  /** Jedna mreža od više njih, redom kojim su date (sve su iste vrste: glatke ili ravne). */
  static spoji(sve: readonly Batch[]): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const niz = (uzmi: (b: Batch) => number[]) => {
      const a = new Float32Array(sve.reduce((k, b) => k + uzmi(b).length, 0));
      let i = 0;
      for (const b of sve) {
        a.set(uzmi(b), i);
        i += uzmi(b).length;
      }
      return new THREE.BufferAttribute(a, 3);
    };
    g.setAttribute('position', niz((b) => b.p));
    g.setAttribute('color', niz((b) => b.c));
    if (sve[0].smooth) g.setAttribute('normal', niz((b) => b.n));
    else g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

/** put(oblik, boja, x, y, z, sx, sy, sz, ry, rx, rz) u lokalnim koordinatama predmeta. */
export type Put = (
  geo: THREE.BufferGeometry, color: THREE.ColorRepresentation,
  x: number, y: number, z: number, sx?: number, sy?: number, sz?: number, ry?: number, rx?: number, rz?: number,
) => void;

export function placer(batch: Batch, base: THREE.Matrix4): Put {
  const m = new THREE.Matrix4();
  return (geo, color, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) =>
    batch.add(geo, color, m.multiplyMatrices(base, T(x, y, z, ry, sx, sy, sz, rx, rz)));
}

/** P(boja, tačke…): ispupčen mnogougao u lokalnim koordinatama predmeta (tačke suprotno od kazaljke, gledano spolja). */
export type Ploha = (color: THREE.ColorRepresentation, ...pts: Tacka[]) => void;

export function plohe(batch: Batch, base: THREE.Matrix4): Ploha {
  return (color, ...pts) => batch.ploha(color, pts, base);
}

/** Mreža s položajem, veličinom i okretom, koja baca sjenu (za Pahuljka i sanke). */
export function mesh(
  geo: THREE.BufferGeometry, mat: THREE.Material,
  x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0,
): THREE.Mesh {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.rotation.set(rx, ry, rz);
  o.castShadow = true;
  return o;
}

/** Materijali po boji, ravno sjenčenje; ponovo koristi isti materijal za istu boju. */
export class Materials {
  private cache = new Map<string, THREE.MeshLambertMaterial>();
  lam(color: string, o: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial {
    const k = color + JSON.stringify(o);
    let m = this.cache.get(k);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
      this.cache.set(k, m);
    }
    return m;
  }
}

/** Oslobodi sve geometrije, materijale i teksture ispod objekta. */
export function disposeTree(root: THREE.Object3D): void {
  const seen = new Set<object>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry && !seen.has(m.geometry)) {
      seen.add(m.geometry);
      m.geometry.dispose();
    }
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    for (const mat of mats) {
      if (seen.has(mat)) continue;
      seen.add(mat);
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !seen.has(v)) { seen.add(v); v.dispose(); }
      mat.dispose();
    }
  });
}
