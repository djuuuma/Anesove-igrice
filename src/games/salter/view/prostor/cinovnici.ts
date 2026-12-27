import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SALTERI } from '../../ugovor';
import type { Alat } from '../alat';

/** Mjesta za stolovima iza radnika: x, y, z i veličina. Prvo ona koja se vide i na uskom telefonu. */
const MJESTA_IZA: readonly (readonly [number, number, number, number])[] = [
  [3.35, -0.35, -4.7, 0.6], [-3.35, -0.35, -4.9, 0.6], [4.95, -0.3, -5, 0.6], [-4.95, -0.3, -4.8, 0.6],
  [2.45, 0.85, -6.1, 0.54], [-2.5, 0.85, -6.1, 0.54], [4.15, 0.85, -6.2, 0.54], [-4.15, 0.85, -6.2, 0.54],
  [5.8, 0.85, -6.1, 0.54], [-5.8, 0.85, -6.1, 0.54],
];

/** U Kabinetu desno stoji čelnik, pa svi sjede lijevo. */
const U_KABINETU: typeof MJESTA_IZA = MJESTA_IZA.filter(([x]) => x < 0);

/** Mjesta za `n`-tim šalterom. */
export const mjestaIza = (n: number) => (n === SALTERI.length ? U_KABINETU : MJESTA_IZA);

/** Koliko se saradnika vidi iza radnika na `n`-tom šalteru za toliki broj zaposlenih. */
export const saradnika = (broj: number, n: number): number => Math.min(mjestaIza(n).length, zaBroj(broj));
const zaBroj = (broj: number): number =>
  broj < 2 ? 0 : broj < 3 ? 1 : broj < 7 ? 2 : broj < 15 ? 4 : broj < 40 ? 6 : broj < 100 ? 8 : 10;

// Prigušene boje: saradnici su pozadina, a oko treba pasti na radnika ispred.
const ODIJELA = ['#39464f', '#532c37', '#544b31', '#30483a', '#453952', '#5c3824', '#273645', '#5e5143'];
const KOSE = ['#3a2418', '#241a16', '#8a8478', '#5b3a22', '#a9793f', '#6d6a66'];
const KOZE = ['#b48464', '#bd9476', '#a67656', '#b08064'];

const NAJVISE = MJESTA_IZA.length * 3;

/** Saradnici iza radnika: pojednostavljeni likovi, tri poziva crtanja za sve šaltere u kadru. */
export class Cinovnici {
  readonly grupa = new THREE.Group();
  private dijelovi: THREE.InstancedMesh[];
  private n = 0;
  /** Ko (šalter i mjesto za stolom) je u kojoj instanci: boje se šalju samo kad se to promijeni. */
  private ko = new Int16Array(NAJVISE).fill(-1);
  private noveBoje = false;
  private o = new THREE.Object3D();
  private m = new THREE.Matrix4();
  private g = new THREE.Matrix4();

  constructor(alat: Alat) {
    const lat = (p: [number, number][], seg: number) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), seg);
    const ruka = (s: number) => new THREE.CapsuleGeometry(0.34, 1.7, 2, 6).rotateX(1.25).rotateY(s * -0.35).translate(s * 1.35, 0.75, 1.1);
    const tijelo = mergeGeometries([
      lat([[2, -3.4], [2, 0], [1.6, 1.95], [0.85, 2.55], [0.45, 2.75]], 10).scale(1, 1, 0.66), ruka(-1), ruka(1),
    ].map((q) => q.index ? q.toNonIndexed() : q));
    const glava = new THREE.SphereGeometry(1.15, 12, 9).scale(0.92, 1.12, 0.95).translate(0, 4.2, 0);
    // Oči i usta su u istoj mreži kao kosa, samo uvijek tamni.
    const boja = (q: THREE.BufferGeometry, v: number) => {
      const n = q.index ? q.toNonIndexed() : q;
      return n.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n.attributes.position!.count * 3).fill(v), 3));
    };
    const kosa = mergeGeometries([
      new THREE.SphereGeometry(1.24, 12, 6, 0, Math.PI * 2, 0, 1.35).scale(0.94, 1.12, 1).rotateX(-0.32).translate(0, 4.3, -0.08),
      ...[-1, 1].map((s) => new THREE.SphereGeometry(0.12, 6, 5).translate(s * 0.38, 4.25, 1.02)),
      new THREE.BoxGeometry(0.5, 0.07, 0.1).translate(0, 3.72, 1),
    ].map((q, i) => boja(q, i ? 0.12 : 1)));
    this.dijelovi = [
      new THREE.InstancedMesh(tijelo, alat.materijal('cin-tijelo', () => new THREE.MeshStandardMaterial({ roughness: 0.9 })), NAJVISE),
      new THREE.InstancedMesh(glava, alat.materijal('cin-glava', () => new THREE.MeshStandardMaterial({ roughness: 0.6 })), NAJVISE),
      new THREE.InstancedMesh(kosa, alat.materijal('cin-kosa', () => new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true })), NAJVISE),
    ];
    for (const d of this.dijelovi) {
      d.frustumCulled = false;
      d.receiveShadow = true;
      d.setColorAt(0, B.set('#ffffff'));
      this.grupa.add(d);
    }
  }

  pocni() {
    this.n = 0;
  }

  /** Saradnici jednog šaltera; `tempo` 0–1 je koliko vrijedno rade. */
  dodaj(x: number, redni: number, broj: number, tempo: number, t: number) {
    const [tijelo, glava, kosa] = this.dijelovi as [THREE.InstancedMesh, THREE.InstancedMesh, THREE.InstancedMesh];
    const mjesta = mjestaIza(redni);
    for (let i = 0; i < broj && this.n < NAJVISE; i++) {
      const [mx, my, mz, s] = mjesta[i]!;
      const k = redni * 7 + i * 3;
      const f = t * (1.1 + (k % 5) * 0.17) + k;
      const o = this.o;
      const posao = Math.sin(f * 7) * 0.03 * tempo;
      o.position.set(x + mx, my + posao + Math.sin(f) * 0.012, mz);
      o.rotation.set(0.05 + posao * 0.4, mx * -0.05, Math.sin(f * 0.6) * 0.02);
      o.scale.setScalar(s);
      o.updateMatrix();
      tijelo.setMatrixAt(this.n, o.matrix);
      // Glava gleda u papir, pa okolo; bez posla klone.
      const g = this.g.makeRotationFromEuler(E.set(0.12 + (1 - tempo) * 0.28 + Math.max(0, Math.sin(f * 0.8)) * 0.16, Math.sin(f * 0.37) * 0.45, Math.sin(f * 0.5) * 0.06));
      g.setPosition(0, 0, 0);
      this.m.makeTranslation(0, 3, 0).multiply(g).multiply(T.makeTranslation(0, -3, 0)).premultiply(o.matrix);
      glava.setMatrixAt(this.n, this.m);
      kosa.setMatrixAt(this.n, this.m);
      const ko = redni * 100 + i;
      if (this.ko[this.n] !== ko) {
        this.ko[this.n] = ko;
        this.noveBoje = true;
        tijelo.setColorAt(this.n, B.set(ODIJELA[(redni * 5 + i * 3) % ODIJELA.length]!));
        glava.setColorAt(this.n, B.set(KOZE[k % KOZE.length]!));
        kosa.setColorAt(this.n, B.set(KOSE[(redni * 3 + i * 7 + (i >> 1)) % KOSE.length]!));
      }
      this.n++;
    }
  }

  gotovo() {
    for (const d of this.dijelovi) {
      d.count = this.n;
      d.visible = this.n > 0;
      if (!d.visible) continue;
      d.instanceMatrix.needsUpdate = true;
      if (d.instanceColor && this.noveBoje) d.instanceColor.needsUpdate = true;
    }
    this.noveBoje = false;
  }

  unisti() {
    for (const d of this.dijelovi) {
      d.geometry.dispose();
      d.dispose();
    }
  }
}

const B = new THREE.Color();
const E = new THREE.Euler();
const T = new THREE.Matrix4();
