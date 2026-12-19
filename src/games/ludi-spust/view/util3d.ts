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

/** Osnovni oblici bez indeksa, da se mogu spajati u jednu mrežu. */
export function makeShapes() {
  const roof = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
  roof.rotateY(Math.PI / 4);
  roof.translate(0, 0.5, 0);
  const A = [-0.5, 0, 0], B = [0.5, 0, 0], C = [-0.5, 0, -1], D = [0.5, 0, -1], E = [-0.5, 1, -1], F = [0.5, 1, -1];
  const wedge = new THREE.BufferGeometry();
  wedge.setAttribute('position', new THREE.Float32BufferAttribute([A, B, F, A, F, E, C, E, D, D, E, F, A, E, C, B, D, F].flat(), 3));
  return {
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

/** Sve nepokretno se skuplja u nekoliko velikih mreža (malo poziva za crtanje). */
export class Batch {
  p: number[] = [];
  c: number[] = [];
  private col = new THREE.Color();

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
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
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
