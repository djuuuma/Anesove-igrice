import * as THREE from 'three';
import type { NabavkaId } from '../../ugovor';
import { KIOSK, KLIMA, SKENER } from './nabavka';

const TRAKA = 9;
const BOJE_TRAKA = ['#d9452f', '#e8b23a', '#3f8f74', '#e9e2d0'];

/** Dio zajedničke mreže koji se svaki kadar pomjeri na procesoru (malo tačaka, jedan poziv crtanja). */
interface Dio {
  od: number;
  oblik: Float32Array;
  vidi: boolean;
}

/** Sve kupljeno što se miče: trake na klimi, svjetlo skenera, kiosk koji učitava i muha koja je tu besplatno. */
export class Oprema {
  readonly grupa: THREE.Mesh;
  private p: THREE.BufferAttribute;
  private b: THREE.BufferAttribute;
  private mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private skener: Dio;
  private kiosk: Dio;
  private muha: Dio;
  private klima = false;
  private o = new THREE.Object3D();
  private v = new THREE.Vector3();
  private odMuhe = 0;
  private sjedi = false;
  private let3 = new THREE.Vector3(1, 5, 1);
  private cilj = new THREE.Vector3();

  constructor(private papir: THREE.Vector3) {
    const oblici: THREE.BufferGeometry[] = [
      new THREE.BoxGeometry(0.1, 0.02, 1.02), new THREE.TorusGeometry(0.18, 0.045, 5, 16, 4.6), new THREE.SphereGeometry(0.055, 6, 5).scale(1, 0.75, 1.5),
    ];
    const boje = ['#a6ffcb', '#ffd35c', '#17120f'];
    const nT = BOJE_TRAKA.length * TRAKA * 2;
    const uk = nT + oblici.reduce((z, g) => z + g.attributes.position!.count, 0);
    const bo = new Float32Array(uk * 3);
    const i: number[] = [];
    BOJE_TRAKA.forEach((_, k) => {
      for (let j = 1; j < TRAKA; j++) {
        const v = (k * TRAKA + j) * 2;
        i.push(v - 2, v - 1, v, v, v - 1, v + 1);
      }
    });
    let od = nT;
    const dijelovi = oblici.map((g, k): Dio => {
      const n = g.attributes.position!.count;
      B.set(boje[k]!);
      for (let q = 0; q < n; q++) B.toArray(bo, (od + q) * 3);
      for (const q of g.index!.array) i.push(q + od);
      const d = { od, oblik: g.attributes.position!.array as Float32Array, vidi: k === 2 };
      od += n;
      g.dispose();
      return d;
    });
    [this.skener, this.kiosk, this.muha] = dijelovi as [Dio, Dio, Dio];
    const g = new THREE.BufferGeometry();
    this.p = new THREE.BufferAttribute(new Float32Array(uk * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.b = new THREE.BufferAttribute(bo, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.p);
    g.setAttribute('color', this.b);
    g.setIndex(i);
    this.grupa = new THREE.Mesh(g, this.mat);
    this.grupa.frustumCulled = false;
  }

  postavi(ima: ReadonlySet<NabavkaId>) {
    this.klima = ima.has('klima');
    this.skener.vidi = ima.has('skeniranje');
    this.kiosk.vidi = ima.has('e-uprava');
    // Sve što nije kupljeno skupi se u jednu tačku.
    (this.p.array as Float32Array).fill(0);
  }

  /** Na svaki udarac muha odleti s papira. */
  udarac() {
    if (this.sjedi) this.odMuhe = 0;
    this.sjedi = false;
  }

  private upisi(d: Dio) {
    if (!d.vidi) return;
    this.o.updateMatrix();
    for (let q = 0; q < d.oblik.length; q += 3) this.v.fromArray(d.oblik, q).applyMatrix4(this.o.matrix).toArray(this.p.array, d.od * 3 + q);
  }

  crtaj(dt: number, t: number) {
    if (this.klima) this.trake(t);
    this.o.scale.setScalar(1);
    this.o.position.set(SKENER.x + Math.sin(t * 1.6) * 0.78, SKENER.y, SKENER.z);
    this.o.rotation.set(0, 0, 0);
    this.upisi(this.skener);
    // Učitava se odavno; pred kraj kruga uvijek malo zastane.
    const f = (t * 0.4) % 1;
    this.o.position.set(KIOSK.x - 0.06, KIOSK.y + 0.02, KIOSK.z + 0.34);
    this.o.rotation.set(-0.12, -0.22, -(f < 0.8 ? f / 0.8 : 1) * Math.PI * 2);
    this.upisi(this.kiosk);
    this.muhaLeti(dt, t);
    this.upisi(this.muha);
    this.p.needsUpdate = true;
  }

  private trake(t: number) {
    for (let k = 0; k < BOJE_TRAKA.length; k++) {
      const x0 = KLIMA.x - 1.15 + k * 0.72;
      B.set(BOJE_TRAKA[k]!);
      for (let j = 0; j < TRAKA; j++) {
        const f = j / (TRAKA - 1);
        const a = t * 9 + k * 1.7 - f * 5.5;
        const val = Math.sin(a) * 0.16 * f + Math.sin(t * 5.3 + k * 2.9 - f * 3) * 0.1 * f;
        const x = x0 + Math.sin(t * 3.1 + k + f * 2) * 0.09 * f;
        const y = KLIMA.y - 0.52 - f * (1.25 + (k % 2) * 0.3);
        const z = KLIMA.z + 0.62 + f * 0.75 + val;
        const v = (k * TRAKA + j) * 2;
        // Nagib prema svjetlu: val je na jednoj strani svjetliji.
        const s = 0.62 + Math.cos(a) * 0.26 * f;
        for (let q = 0; q < 2; q++) {
          this.p.setXYZ(v + q, x + (q ? 0.07 : -0.07), y, z + (q ? val * 0.3 : 0));
          this.b.setXYZ(v + q, B.r * s, B.g * s, B.b * s);
        }
      }
    }
    this.b.needsUpdate = true;
  }

  /** Kruži oko lampe, sleti na papir, pa je pečat otjera. */
  private muhaLeti(dt: number, t: number) {
    this.odMuhe += dt;
    const c = this.cilj;
    const ciklus = this.odMuhe % 26;
    const naPapir = ciklus > 15 && ciklus < 22;
    if (naPapir) c.set(this.papir.x - 1.5, this.papir.y + 0.75, this.papir.z - 2.6);
    else c.set(-2.3 + Math.sin(t * 1.3) * 1.3 + Math.sin(t * 3.7) * 0.4, 5 + Math.sin(t * 2.1) * 0.7, -1.4 + Math.cos(t * 1.7) * 0.9);
    const m = this.o;
    const pr = this.let3;
    const d = pr.distanceTo(c);
    this.sjedi = naPapir && d < 0.25;
    if (this.sjedi) {
      // Hoda po papiru u kratkim skokovima.
      const h = Math.floor(t * 0.9);
      m.position.set(c.x + Math.sin(h * 2.3) * 0.18, c.y, c.z + Math.cos(h * 1.7) * 0.14);
      m.rotation.set(0.22, h * 2.1, 0);
      return;
    }
    pr.lerp(c, Math.min(1, dt * (naPapir ? 2.6 : 4)));
    m.position.set(pr.x + Math.sin(t * 17) * 0.05, pr.y + Math.sin(t * 23) * 0.06, pr.z);
    m.rotation.set(0, Math.atan2(c.x - pr.x, c.z - pr.z), 0);
  }

  unisti() {
    this.grupa.geometry.dispose();
    this.mat.dispose();
  }
}

const B = new THREE.Color();
