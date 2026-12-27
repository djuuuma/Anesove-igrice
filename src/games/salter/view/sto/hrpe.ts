import * as THREE from 'three';
import type { Materijali } from '../materijali';
import { Slucaj } from '../alat';
import { SERIF } from './list';
import { NA_HRPI, PAPIR_H, PAPIR_W, type Poza } from './papir';

const K = NA_HRPI;
const DEB = 0.027;
const W = PAPIR_W * K;
const H = PAPIR_H * K;
/** Na ovoliko gotovih papira hrpa se nagne i bude odnesena. */
const PUNA = 100;
const MAX = PUNA + 44;

/** List: gornja strana je sitan obrazac, bočne strane uzmu goli rub iste slike (jedan materijal). */
function list(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(W, DEB, H);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    if (n.getY(i) > 0.5) uv.setXY(i, 0.06 + uv.getX(i) * 0.94, uv.getY(i));
    else uv.setXY(i, 0.02, 0.1 + uv.getY(i) * 0.8);
  }
  return g;
}

const slika = (naslov: string, pecat: boolean) => (g: CanvasRenderingContext2D, w: number, h: number, r: Slucaj) => {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fbf4e2';
  g.fillRect(w * 0.06, 0, w, h);
  g.translate(w * 0.06, 0);
  const s = (w * 0.94) / 380;
  g.scale(s, s);
  g.fillStyle = '#2b2622';
  g.fillRect(24, 26, 26, 32);
  g.fillRect(62, 30, 130, 8);
  g.fillRect(62, 46, 100, 6);
  g.textAlign = 'center';
  g.font = `700 40px ${SERIF}`;
  g.fillText(naslov, 190, 122);
  g.fillRect(100, 140, 180, 7);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#4a423a';
    g.fillRect(24, 190 + i * 38, 70, 6);
    g.fillStyle = '#23408f';
    g.fillRect(110, 184 + i * 38, r.od(110, 210), 5);
    g.fillStyle = '#8d8272';
    g.fillRect(108, 198 + i * 38, 246, 1.5);
  }
  if (pecat) {
    g.strokeStyle = g.fillStyle = '#4b3a8c';
    g.globalAlpha = 0.85;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(272, 392, 50, 0, 7);
    g.stroke();
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(272, 392, 32, 0, 7);
    g.stroke();
    g.fillRect(258, 380, 28, 24);
  }
};

/** Pošalji kartici samo dio niza koji je u upotrebi. */
const salji = (a: THREE.InstancedBufferAttribute, n: number) => {
  a.clearUpdateRanges();
  a.addUpdateRange(0, n * a.itemSize);
  a.needsUpdate = true;
};

/**
 * Dvije hrpe na stolu: lijevo gotovi papiri, desno ulazni (raste iz `Stanje.hrpa`). U nizu za karticu je
 * gornji papir prvi: ostali se tada vide samo po rubu, pa se samo rub i crta.
 */
export class Hrpe {
  readonly grupa = new THREE.Group();
  private gotovi: THREE.InstancedMesh;
  private ulaz: THREE.InstancedMesh;
  private geo = list();
  private r = new Slucaj(5);
  private broj = 0;
  private stara = 0;
  private tOdnosi = -1;
  private x = new Float32Array(MAX);
  private z = new Float32Array(MAX);
  private ug = new Float32Array(MAX);
  /** Boja svakog papira, od najdonjeg. */
  private boje = new Float32Array(MAX * 3);
  private brUlaz = -1;
  private o = new THREE.Object3D();
  private vrhP: Poza = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private ulazP: Poza = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  /** Zadnji papir s vrha treba skloniti (hrpa odlazi). */
  onOdnosi: (() => void) | null = null;

  constructor(mat: Materijali, private L: THREE.Vector3, private D: THREE.Vector3) {
    const m = (k: string, naslov: string, p: boolean) => mat.alat.materijal(`kanc-list-${k}`, () => new THREE.MeshStandardMaterial({
      map: mat.alat.tekstura(`list-${k}`, 405, 495, slika(naslov, p)), roughness: 0.9, envMapIntensity: 0.6,
    }));
    this.gotovi = new THREE.InstancedMesh(this.geo, m('gotov', 'RIJEŠENO', true), MAX);
    this.ulaz = new THREE.InstancedMesh(this.geo, m('ulaz', 'ZAHTJEV', false), MAX);
    const c = new THREE.Color();
    const boje = ['#fff8e8', '#f3e7ca', '#fffdf4', '#ece0c0', '#e6eadb', '#f2d9cd', '#fff8e8', '#e3e6ee'];
    for (const [i, m] of [[this.gotovi, L], [this.ulaz, D]] as const) {
      i.castShadow = i.receiveShadow = true;
      i.boundingSphere = new THREE.Sphere(new THREE.Vector3(m.x, 1.5, m.z), 3.6);
      i.setColorAt(0, c);
      this.grupa.add(i);
    }
    for (let k = 0; k < MAX; k++) c.set(this.r.iz(boje)).toArray(this.boje, k * 3);
    // Ulazna hrpa ima samo dodirnu sjenu: stoji iza pečata i u sjeni mačke.
    this.ulaz.castShadow = false;
    this.novaUlazna(12);
  }

  /** Bez animacije: tako je zatečeno. */
  postavi(broj: number) {
    this.broj = 0;
    this.stara = 0;
    this.tOdnosi = -1;
    const n = broj % PUNA;
    for (let i = 0; i < n; i++) this.dodaj();
    this.upisi(0);
  }

  private dodaj() {
    const i = this.stara + this.broj;
    if (i >= MAX) return;
    // Svaka desetina je malo zakrenuta, kao da ju je neko poravnao o sto.
    const s = Math.sin(Math.floor(this.broj / 9) * 2.4) * 0.07;
    this.x[i] = s + this.r.od(-0.07, 0.07);
    this.z[i] = this.r.od(-0.09, 0.09);
    this.ug[i] = s * 0.5 + this.r.od(-0.07, 0.07);
    this.broj++;
  }

  private matrica(i: number, visina: number, nagib: number, bjezi: number) {
    const f = i / PUNA;
    const o = this.o;
    o.position.set(
      this.L.x + this.x[i]! - nagib * f * f * 1.9 - bjezi * (1 + f * 0.7), this.L.y + DEB / 2 + visina * DEB - nagib * f * f * 0.35,
      this.L.z + this.z[i]! + nagib * f * f * 0.25,
    );
    o.rotation.set(0, this.ug[i]! + bjezi * f * 0.05, nagib * f * 0.3);
    o.updateMatrix();
    this.upisiU(this.gotovi, this.stara + this.broj - 1 - i, i);
  }

  /** Papir `i` (od najdonjeg) na mjesto `k` u nizu, s matricom iz `o`. */
  private upisiU(m: THREE.InstancedMesh, k: number, i: number) {
    m.setMatrixAt(k, this.o.matrix);
    for (let q = 0; q < 3; q++) m.instanceColor!.array[k * 3 + q] = this.boje[i * 3 + q]!;
  }

  private posalji(m: THREE.InstancedMesh, n: number) {
    m.count = n;
    salji(m.instanceMatrix, n);
    salji(m.instanceColor!, n);
  }

  private upisi(od: number) {
    const uk = this.stara + this.broj;
    for (let i = od; i < uk; i++) this.matrica(i, i < this.stara ? i : i - this.stara, i < this.stara ? 0 : this.nagib(), 0);
    this.posalji(this.gotovi, uk);
  }

  /** Hrpa se pred kraj polako naginje. */
  private nagib(): number {
    return Math.max(0, (this.broj - 72) / 28) ** 1.5 * 0.55;
  }

  vrh = (): Poza => {
    const f = this.broj / PUNA;
    const n = this.nagib();
    this.vrhP.p.set(this.L.x - n * f * f * 1.9, this.L.y + (this.broj + 1) * DEB - n * f * f * 0.35, this.L.z);
    this.vrhP.q.setFromAxisAngle(OSZ, n * f * 0.3);
    return this.vrhP;
  };

  stigao = () => {
    if (this.stara + this.broj >= MAX - 1) return;
    this.dodaj();
    if (this.broj > 72) this.upisi(this.stara);
    else {
      const uk = this.stara + this.broj;
      this.gotovi.instanceMatrix.array.copyWithin(16, 0, (uk - 1) * 16);
      this.gotovi.instanceColor!.array.copyWithin(3, 0, (uk - 1) * 3);
      this.matrica(uk - 1, this.broj - 1, 0, 0);
      this.posalji(this.gotovi, uk);
    }
    if (this.broj >= PUNA && this.tOdnosi < 0) {
      this.stara = this.broj;
      this.broj = 0;
      this.tOdnosi = 0;
      this.onOdnosi?.();
    }
  };

  /** Ulazna hrpa: nekoliko stalnih papira i još onoliko koliko je predmeta iz odsutnosti. */
  hrpa(n: number) {
    const broj = 12 + Math.min(96, Math.ceil(n * 0.42));
    if (broj !== this.brUlaz) this.novaUlazna(broj);
  }

  private novaUlazna(n: number) {
    const o = this.o;
    const r = new Slucaj(9);
    for (let i = 0; i < n; i++) {
      const f = i / 108;
      o.position.set(this.D.x + r.od(-0.1, 0.1) + Math.sin(i * 0.11) * 0.1 * (n / 40), this.D.y + DEB / 2 + i * DEB, this.D.z + r.od(-0.1, 0.1) + f * 0.12);
      o.rotation.set(0, r.od(-0.08, 0.08) - 0.05, 0);
      o.updateMatrix();
      this.upisiU(this.ulaz, n - 1 - i, i);
    }
    this.brUlaz = n;
    this.posalji(this.ulaz, n);
  }

  izvor = (): Poza => {
    this.ulazP.p.set(this.D.x, this.D.y + this.brUlaz * DEB + 0.1, this.D.z);
    this.ulazP.q.setFromAxisAngle(OSY, -0.08);
    return this.ulazP;
  };

  /** Pun svežanj upravo odlazi sa stola. */
  get odlazi(): boolean {
    return this.tOdnosi >= 0;
  }

  crtaj(dt: number) {
    if (this.tOdnosi < 0) return;
    this.tOdnosi += dt;
    // 0–0,45 s se nagne, zatim cijela klizne lijevo sa stola.
    const a = Math.min(1, this.tOdnosi / 0.45);
    const b = Math.max(0, this.tOdnosi - 0.38);
    for (let i = 0; i < this.stara; i++) this.matrica(i, i, 0.55 + a * a * 0.75, b * b * 9);
    if (this.tOdnosi > 1.25) {
      this.x.copyWithin(0, this.stara, this.stara + this.broj);
      this.z.copyWithin(0, this.stara, this.stara + this.broj);
      this.ug.copyWithin(0, this.stara, this.stara + this.broj);
      this.boje.copyWithin(0, this.stara * 3, (this.stara + this.broj) * 3);
      this.stara = 0;
      this.tOdnosi = -1;
      this.upisi(0);
    } else this.posalji(this.gotovi, this.stara + this.broj);
  }

  unisti() {
    this.geo.dispose();
    this.gotovi.dispose();
    this.ulaz.dispose();
  }
}

const OSZ = new THREE.Vector3(0, 0, 1);
const OSY = new THREE.Vector3(0, 1, 0);
