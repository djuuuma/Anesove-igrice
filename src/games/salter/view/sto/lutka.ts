import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Gradnja } from '../gradnja';
import type { Materijali } from '../materijali';
import type { SignalPravila, Stanje } from '../../ugovor';

export type CrtajDio = (g: Gradnja) => void;
export type Trojka = readonly [number, number, number];

interface Dio {
  od: number;
  br: number;
  /** Zadnji položaj: x, y, z, uglovi i veličina. */
  zadnje: number[];
}

const POZ = new THREE.Vector3();
const UGAO = new THREE.Euler(0, 0, 0, 'YXZ');
const KVA = new THREE.Quaternion();
const VEL = new THREE.Vector3();
const MAT = new THREE.Matrix4();
const NOR = new THREE.Matrix3();
const V = new THREE.Vector3();

/**
 * Pokretni predmeti od kojih svaki ima svoj položaj, a svi su jedna mreža i jedan poziv crtanja. Dio koji se
 * pomjeri prepiše samo svoje tačke, a onaj koji stoji ne košta ništa.
 */
export class Lutka {
  readonly mreza: THREE.Mesh<THREE.BufferGeometry>;
  private p0: Float32Array;
  private n0: Float32Array;
  private c0: Float32Array;

  private constructor(mat: THREE.Material, g: THREE.BufferGeometry, private dijelovi: Dio[]) {
    const niz = (ime: string) => {
      const a = g.attributes[ime] as THREE.BufferAttribute;
      a.setUsage(THREE.DynamicDrawUsage);
      return Float32Array.from(a.array);
    };
    this.p0 = niz('position');
    this.n0 = niz('normal');
    this.c0 = niz('color');
    this.mreza = new THREE.Mesh(g, mat);
    this.mreza.name = 'lutka';
    this.mreza.frustumCulled = false;
    this.mreza.castShadow = this.mreza.receiveShadow = true;
  }

  /** Slažu se samo površine iz materijala `sve`: sličice i dodirne sjenke idu u nepomični dio stola. */
  static *napravi(mat: Materijali, crtaj: readonly CrtajDio[]): Generator<void, Lutka> {
    const geo: THREE.BufferGeometry[] = [];
    const dijelovi: Dio[] = [];
    let od = 0;
    for (const f of crtaj) {
      const g = new Gradnja(mat);
      f(g);
      const grupa = yield* g.slozi(false);
      for (const o of grupa.children as THREE.Mesh<THREE.BufferGeometry>[]) {
        if (o.name !== 'sve') {
          o.geometry.dispose();
          continue;
        }
        const br = o.geometry.attributes.position!.count;
        dijelovi.push({ od, br, zadnje: [] });
        od += br;
        geo.push(o.geometry);
      }
      yield;
    }
    const sve = mergeGeometries(geo);
    for (const g of geo) g.dispose();
    return new Lutka(mat.uzmi('sve'), sve, dijelovi);
  }

  private promijenjeno(ime: 'position' | 'normal' | 'color', d: Dio): Float32Array {
    const a = this.mreza.geometry.attributes[ime] as THREE.BufferAttribute;
    a.addUpdateRange(d.od * 3, d.br * 3);
    a.needsUpdate = true;
    return a.array as Float32Array;
  }

  /** Veličina 0 sakrije dio. */
  postavi(i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | Trojka = 1) {
    const d = this.dijelovi[i]!;
    const [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s;
    const novo = sx || sy || sz ? [x, y, z, rx, ry, rz, sx, sy, sz] : [0];
    if (novo.length === d.zadnje.length && novo.every((v, k) => Math.abs(v - d.zadnje[k]!) < 1e-4)) return;
    d.zadnje = novo;
    const p = this.promijenjeno('position', d);
    const od = d.od * 3;
    const doo = od + d.br * 3;
    if (novo.length === 1) return void p.fill(0, od, doo);
    MAT.compose(POZ.set(x, y, z), KVA.setFromEuler(UGAO.set(rx, ry, rz, 'YXZ')), VEL.set(sx || 1e-3, sy || 1e-3, sz || 1e-3));
    NOR.getNormalMatrix(MAT);
    const n = this.promijenjeno('normal', d);
    for (let k = od; k < doo; k += 3) {
      V.fromArray(this.p0, k).applyMatrix4(MAT).toArray(p, k);
      V.fromArray(this.n0, k).applyMatrix3(NOR).normalize().toArray(n, k);
    }
  }

  /** Množi osnovnu boju dijela; preko 1 zasvijetli. */
  boja(i: number, b: THREE.Color) {
    const d = this.dijelovi[i]!;
    const c = this.promijenjeno('color', d);
    for (let k = d.od * 3; k < (d.od + d.br) * 3; k += 3) {
      c[k] = this.c0[k]! * b.r;
      c[k + 1] = this.c0[k + 1]! * b.g;
      c[k + 2] = this.c0[k + 2]! * b.b;
    }
  }

  unisti() {
    this.mreza.geometry.dispose();
  }
}

/** Opruga: odskoči i smiri se. */
export class Opruga {
  v = 0;
  constructor(public x = 0) {}
  ka(cilj: number, dt: number, krutost = 170, trenje = 15) {
    // Kad je kadrova malo, korak se podijeli da opruga ne podivlja.
    for (let n = Math.ceil(dt * 90), h = dt / n; n > 0; n--) {
      this.v += ((cilj - this.x) * krutost - this.v * trenje) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  mirna(cilj: number) {
    return Math.abs(this.x - cilj) < 0.004 && Math.abs(this.v) < 0.03;
  }
}

/** Ono što predmeti znaju o sobi oko sebe. */
export interface Okolnosti {
  /** Boja svjetla iza prozora: stakla i roletna su njime obasjani s leđa. */
  readonly dan: THREE.Color;
  /** 0–1. */
  vjetar: number;
  /** Pečat je upravo udario (0–1). */
  udarac: number;
}

/** Jedan predmet: koji su mu dijelovi i kako se miču. */
export abstract class Predmet {
  abstract readonly dijelovi: readonly CrtajDio[];
  private lutka!: Lutka;
  private od = 0;
  /** U toku je kretanje koje traži pun broj kadrova. */
  miceSe = false;

  vezi(l: Lutka, od: number) {
    this.lutka = l;
    this.od = od;
  }
  protected postavi(i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | Trojka = 1) {
    this.lutka.postavi(this.od + i, x, y, z, rx, ry, rz, s);
  }
  protected boja(i: number, b: THREE.Color) {
    this.lutka.boja(this.od + i, b);
  }

  primijeni(_s: Stanje): void {}
  signal(_s: SignalPravila): void {}
  abstract crtaj(dt: number, t: number, o: Okolnosti): void;
}
