import * as THREE from 'three';
import type { Cestice } from '../cestice';
import type { Materijali } from '../materijali';

const TOPLA = new THREE.Color('#ff9a3c');
const LJUBICASTA = new THREE.Color('#6a4bff');
const ISKRA = new THREE.Color('#ffc46b');

/**
 * Zamah se vidi na samom udarcu: što je veći, iza pečata ostaje topliji trag, val ide dalje po papiru, a
 * iskre skaču. Bez ijednog slova.
 */
export class Naboj {
  readonly grupa = new THREE.Group();
  private val: THREE.Mesh;
  private trag: THREE.Mesh;
  private matVal: THREE.MeshBasicMaterial;
  private matTrag: THREE.MeshBasicMaterial;
  private t = 9;
  private jacina = 0;
  private zamah = 0;

  constructor(mat: Materijali, private c: Cestice) {
    const sjaj = (g: THREE.BufferGeometry) => {
      const m = (mat.uzmi('sjaji') as THREE.MeshBasicMaterial).clone();
      m.vertexColors = false;
      const o = new THREE.Mesh(g, m);
      o.renderOrder = 6;
      o.visible = false;
      this.grupa.add(o);
      return [o, m] as const;
    };
    [this.val, this.matVal] = sjaj(new THREE.RingGeometry(0.9, 1, 40, 1).rotateX(-Math.PI / 2));
    // Prsten nema šaru oreola, samo boju.
    this.matVal.map = null;
    [this.trag, this.matTrag] = sjaj(new THREE.PlaneGeometry(1, 1));
  }

  /** `x, y, z` je mjesto otiska u koordinatama podloge, `s` u svijetu. */
  udarac(x: number, z: number, s: THREE.Vector3, tinta: boolean) {
    this.t = 0;
    this.jacina = Math.max(this.zamah, tinta ? 0.55 : 0);
    this.val.position.set(x, 0.1, z);
    this.matVal.color.copy(tinta ? LJUBICASTA : TOPLA);
    const n = Math.round(this.zamah * 7);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 4 + Math.random() * 5;
      this.c.dodaj({
        x: s.x + Math.cos(a) * 0.9, y: s.y + 0.1, z: s.z + Math.sin(a) * 0.9, vx: Math.cos(a) * v, vy: 2.5 + Math.random() * 3.5, vz: Math.sin(a) * v,
        boja: ISKRA, a: 0.95, v0: 0.13, v1: 0.03, zivot: 0.28 + Math.random() * 0.25, tezina: 16, sjaj: true,
      });
    }
  }

  /** `p` je položaj pečata, `v` 1 = gore, 0 = na papiru. */
  crtaj(dt: number, t: number, zamah: number, p: THREE.Vector3, v: number) {
    this.zamah += (zamah - this.zamah) * Math.min(1, dt * 8);
    this.t += dt;
    const f = this.t / 0.3;
    this.val.visible = f < 1 && this.jacina > 0.05;
    if (this.val.visible) {
      const r = 1 + (1 - (1 - f) ** 2) * (0.3 + this.jacina * 0.55);
      this.val.scale.set(r, 1, r);
      this.matVal.opacity = (1 - f) ** 2 * this.jacina * 0.6;
    }
    const z = this.zamah;
    this.trag.visible = z > 0.06;
    if (this.trag.visible) {
      // Topao trag od mjesta mirovanja do papira.
      const s = 1 + Math.sin(t * 11) * 0.04;
      this.trag.position.set(p.x + (1 - v) * 0.9, p.y + 1.1 + (1 - v) * 0.9, p.z - 0.5);
      this.trag.scale.set((6.4 + (1 - v) * 1.6) * s, 8 * s, 1);
      this.trag.rotation.set(-0.35, 0, -0.25 - (1 - v) * 0.35);
      this.matTrag.color.copy(TOPLA);
      this.matTrag.opacity = z * z * 0.85;
    }
  }

  unisti() {
    for (const m of [this.val, this.trag]) m.geometry.dispose();
    this.matVal.dispose();
    this.matTrag.dispose();
  }
}
