import * as THREE from 'three';
import { RASPORED, type MjestoId } from '../../ugovor';
import { Gradnja, type Atlas } from '../gradnja';
import type { Materijali } from '../materijali';
import type { Cestice } from '../cestice';
import { M, dzezva, fildzan } from '../predmeti';
import { jePodrum } from '../prostor/izgledi';
import type { Stil } from '../prostor/zidovi';

const ugasi = (g: THREE.Object3D) => g.traverse((o) => {
  if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
});

const NARANCASTA = '#e3924a';
const KRZNO_SVIJETLO = '#fbe9cf';

/** Mačka sklupčana na „neriješenim“ predmetima. */
function tijeloMacke(g: Gradnja) {
  g.kugla('krzno', 1, 0.12, 0.44, 0, { boja: NARANCASTA, s: [0.62, 1.28, 0.92], rz: Math.PI / 2, tama: 0.35 }, 22);
  g.kugla('krzno', 0.64, 0.88, 0.42, 0.16, { boja: NARANCASTA, s: [0.88, 1, 1], rz: Math.PI / 2, tama: 0.35 }, 18);
  g.kugla('krzno', 0.42, -0.5, 0.36, 0.35, { boja: NARANCASTA, s: [1, 0.8, 0.9], tama: 0.3 }, 14);
  g.cijev('krzno', [[1.36, 0.24, -0.2], [1.36, 0.16, 0.62], [0.72, 0.14, 1.06], [0, 0.15, 1.12], [-0.52, 0.17, 1]], 0.17, { boja: NARANCASTA, tama: 0.2 }, 18, 8);
  g.kugla('krzno', 0.18, -0.58, 0.17, 0.97, { boja: KRZNO_SVIJETLO }, 10);
  for (const x of [-0.95, -0.62]) g.kugla('krzno', 0.2, x, 0.13, 0.86, { boja: KRZNO_SVIJETLO, s: [0.85, 0.7, 1.3] }, 10);
}

function glavaMacke(g: Gradnja) {
  g.kugla('krzno', 0.53, 0, 0, 0, { boja: '#ea9d55', s: [1.1, 0.94, 0.9], rx: Math.PI / 2, tama: 0.2 }, 22);
  for (const s of [-1, 1]) {
    g.valj('krzno', 0.01, 0.21, 0.4, s * 0.31, 0.46, -0.04, { boja: '#d98238', ry: 0.78, rz: s * -0.24, tama: 0 }, 5);
    g.valj('krzno', 0.01, 0.12, 0.26, s * 0.305, 0.43, 0.075, { boja: '#e8a08c', ry: 0.78, rz: s * -0.24, tama: 0 }, 5);
    // Zatvorene oči i mustaći.
    g.cijev('krzno', [[s * 0.11, 0.075, 0.475], [s * 0.21, 0.015, 0.475], [s * 0.33, 0.075, 0.42]], 0.026, { boja: '#2a130a', tama: 0, baca: false }, 8, 5);
    g.kugla('krzno', 0.16, s * 0.1, -0.14, 0.42, { boja: KRZNO_SVIJETLO, s: [1, 0.78, 0.72] }, 12);
    for (let i = 0; i < 3; i++) g.cijev('krzno', [[s * 0.2, -0.12 + i * 0.035, 0.49], [s * 0.46, -0.13 + i * 0.075, 0.52], [s * 0.7, -0.2 + i * 0.11, 0.46]], 0.008, { boja: '#fff8ea', tama: 0, baca: false }, 5, 4);
  }
  g.kugla('krzno', 0.06, 0, -0.045, 0.52, { boja: '#b9524a', s: [1.2, 0.8, 0.8], tama: 0, baca: false }, 8);
}

/** Tacna s džezvom i fildžanom; površina kafe je u `mjesni.ts`. */
export function tacna(g: Gradnja) {
  g.tokOstro('metal', [[0, 0.03], [1.22, 0.03], [1.36, 0.17], [1.42, 0.16], [1.29, 0], [0, 0]], 0, 0, 0, { boja: M.bakar, tama: 0 }, 24);
  g.na(-0.42, 0.04, -0.05, 0, () => dzezva(g), 0.95);
  g.na(0.7, 0.04, 0.34, 0, () => fildzan(g));
  g.kut('mat', 0.2, 0.17, 0.2, 0.35, 0.12, 0.82, { boja: '#fdfaf0', ry: 0.4, ivica: 0.03 });
  g.kut('mat', 0.2, 0.17, 0.2, 0.08, 0.12, 0.88, { boja: '#fdfaf0', ry: -0.2, ivica: 0.03 });
  g.sjena(0.05, 0, 0.05, 3.7, 3.4);
}

/**
 * Kafa stoji između lampe i registratora. Gdje je tu predmet pravila, ostane samo fildžan, bliže igraču.
 * `x`, `y`, `z` i `v` su sredina fildžana i njegova veličina.
 */
export const TACNA = { x: -1.55, z: -2.75 } as const;
export interface Kafa {
  tacna: boolean;
  x: number;
  y: number;
  z: number;
  v: number;
}
const NA_TACNI: Kafa = { tacna: true, x: TACNA.x + 0.7, y: 0.04, z: TACNA.z + 0.34, v: 1 };
const SAMA: Kafa = { tacna: false, x: -2.62, y: 0, z: 6.05, v: 1.2 };
export const kafaU = (m: MjestoId): Kafa => (m === 'vares' || m === 'visoko' ? NA_TACNI : SAMA);

/** Sve što je na stolu živo: mačka, para iz kafe, sijalica koja se njiše, neonka i kapanje. */
export class Zivo {
  readonly grupa = new THREE.Group();
  private macka = new THREE.Group();
  private glava: THREE.Group;
  private mTijelo: THREE.Group;
  private sijalica: THREE.Group;
  private oreol: THREE.Mesh;
  private matOreol: THREE.MeshBasicMaterial;
  private neon: THREE.Mesh;
  private matNeon: THREE.MeshBasicMaterial;
  private njih = 0;
  private vNjih = 0;
  private trzaj = 0;
  private odPare = 0;
  private odKapi = 0;
  private podrum = true;
  /** Nema stone lampe: visi gola sijalica. */
  private gola = true;
  private gdjeKafa: Kafa = NA_TACNI;
  /** Događaj „kafa“: više pare. */
  vruce = false;
  /** 0–1: ima li struje (pao sistem ugasi neonku). */
  struja = 1;
  /** 0–1: koliko trenutno svijetli topla lampa. */
  readonly bijela = new THREE.Color('#fff4e2');
  private kap = new THREE.Color('#a9cbd6');

  constructor(mat: Materijali, atlas: Atlas, private c: Cestice) {
    const dio = (f: (g: Gradnja) => void, sjenka = true) => {
      const g = new Gradnja(mat, atlas);
      f(g);
      return g.gotovo(sjenka);
    };
    this.mTijelo = dio(tijeloMacke);
    this.glava = dio(glavaMacke, false);
    this.macka.add(this.mTijelo, this.glava);
    this.macka.position.set(3.2, 1.28, -2.3);
    this.macka.rotation.y = -0.16;
    this.sijalica = dio((g) => {
      g.valj('sat', 0.035, 0.035, 7, 0, 3.9, 0, { boja: '#241d18', tama: 0, baca: false }, 6);
      g.tokOstro('sat', [[0.08, 0.72], [0.17, 0.66], [0.19, 0.3], [0.15, 0.24], [0, 0.24]], 0, 0, 0, { boja: '#2b2320', tama: 0, baca: false }, 14);
      g.valj('metal', 0.14, 0.14, 0.18, 0, 0.18, 0, { boja: M.mesing, tama: 0, baca: false }, 14);
      g.tok('svijetli', [[0, -0.52], [0.2, -0.46], [0.32, -0.24], [0.26, -0.02], [0.13, 0.12]], 0, 0, 0, { boja: new THREE.Color('#ffe6ad').multiplyScalar(1.6) }, 18, 3);
    });
    this.sijalica.position.set(-1.75, 6.15, -1.7);
    this.matOreol = (mat.uzmi('sjaji') as THREE.MeshBasicMaterial).clone();
    this.matOreol.vertexColors = false;
    this.oreol = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.matOreol);
    this.oreol.renderOrder = 6;
    this.matNeon = new THREE.MeshBasicMaterial({ color: '#eaf6ff' });
    this.neon = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 4.6, 4, 10).rotateZ(Math.PI / 2), this.matNeon);
    this.neon.position.set(-5.4, 7.9, RASPORED.PROZOR.z + 0.6);
    this.grupa.add(this.macka, this.sijalica, this.oreol, this.neon);
  }

  /** @param macka koliko je mačka pomaknuta udesno */
  prostor(mjesto: MjestoId, stil: Stil, n: number, macka: number) {
    this.podrum = jePodrum(mjesto, stil);
    this.gola = stil === 'podrum';
    this.gdjeKafa = kafaU(mjesto);
    this.sijalica.visible = this.gola;
    // U podrumu mačka spava na suhoj strani, kasnije na sve višoj hrpi neriješenog.
    this.macka.position.set(3.2 + macka, 1.28, -2.3);
    this.neon.visible = mjesto === 'vares' && n >= 2 && n <= 3;
    this.oreol.scale.setScalar(this.gola ? 6.5 : 5.2);
    this.matOreol.color.set(this.gola ? '#ffb458' : '#ffb45c');
  }

  udarac() {
    this.trzaj = 1;
    this.vNjih += (Math.random() - 0.3) * 0.55;
  }

  /** Vraća koliko svijetli lampa i pomak sijalice (za svjetlo koje se njiše). */
  crtaj(dt: number, t: number, jacina: number, izlaz: THREE.Vector3): void {
    this.trzaj = Math.max(0, this.trzaj - dt * 2.4);
    const s = Math.sin(t * 1.5);
    this.mTijelo.scale.set(1, 1 + s * 0.028, 1 + s * 0.012);
    // Na jači udarac trzne glavom, pa nastavi spavati.
    this.glava.position.set(-0.78, 0.5 + s * 0.012 + this.trzaj * this.trzaj * 0.05, 0.62);
    this.glava.rotation.set(0.14 + s * 0.02, -0.2 + Math.sin(t * 0.21) * 0.05, 0.12 + (Math.sin(t * 0.9) > 0.985 ? 0.05 : 0));
    const kafa = this.gdjeKafa;

    this.vNjih += (-this.njih * 9 - this.vNjih * 0.55) * dt;
    this.njih += this.vNjih * dt;
    const n = this.njih * 0.28 + Math.sin(t * 0.9) * 0.018;
    this.sijalica.rotation.z = n;
    if (this.gola) {
      izlaz.set(Math.sin(n) * -0.4, 0, 0);
      this.oreol.position.set(-1.75 + Math.sin(n) * 0.2, 5.95, -1.6);
    } else {
      izlaz.set(0, 0, 0);
      this.oreol.position.set(-2.85, 3.3, -1.75);
    }
    this.matOreol.opacity = (this.gola ? 0.62 : 0.4) * jacina;
    // Neonka treperi kad joj dođe.
    const tr = Math.sin(t * 0.37) > 0.82 ? (Math.sin(t * 43) > 0.2 ? 1 : 0.25) : 1;
    this.matNeon.color.set('#eaf6ff').multiplyScalar(0.9 * tr * Math.max(0.2, this.struja));

    this.odPare += dt;
    if (!this.podrum && this.odPare > (this.vruce ? 0.05 : 0.16)) {
      this.odPare = 0;
      const d = kafa.tacna && (this.vruce || Math.random() > 0.55);
      this.c.dodaj({
        x: (d ? TACNA.x - 0.42 : kafa.x) + (Math.random() - 0.5) * 0.2, y: d ? 1.2 : kafa.y + 0.56, z: d ? TACNA.z - 0.05 : kafa.z, vx: (Math.random() - 0.5) * 0.16, vy: 0.75, vz: 0.05,
        boja: this.bijela, a: this.vruce ? 0.16 : 0.085, v0: 0.3, v1: 1.15, zivot: 2.3, tezina: -0.05,
      });
    }
    this.odKapi += dt;
    if (this.podrum && this.odKapi > 1.7) {
      this.odKapi = 0;
      this.c.dodaj({ x: -4.25, y: 5.75, z: RASPORED.PULT_Z + 1.15, boja: this.kap, a: 0.9, v0: 0.13, v1: 0.13, zivot: 0.68, tezina: 20 });
    }
  }

  unisti() {
    ugasi(this.grupa);
    this.matOreol.dispose();
    this.matNeon.dispose();
  }
}
