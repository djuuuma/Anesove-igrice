/**
 * Spajanje modela u jednu mrežu i „gomila“: isti modeli se crtaju zajedno (InstancedMesh), a noge, ruke,
 * točkovi i krila se pokreću u sjenčaru (`materijal.ts`). Boja, sjaj, hrapavost i metal izvornih
 * materijala prelaze u tjemena, a slike u atlas, pa svaki model ima najviše dva crteža:
 * neproziran i proziran dio.
 */
import * as THREE from 'three';
import { BIJELO, uAtlasu } from './atlas';
import { uGuzvi } from './kit';
import { DIO, DRUGI, KANAL, obris, zajednicki } from './materijal';

type Mat = THREE.MeshStandardMaterial;

/** Dio modela koji se miče oko svog ishodišta (`DIO`); `drugi` = drugi lik u paru, s drugim korakom. */
export interface Zglob { o: THREE.Object3D; dio: number; drugi?: boolean }

export interface Model {
  n: THREE.BufferGeometry | null;
  p: THREE.BufferGeometry | null;
  /** Neprozirni dio je poredan: krupni dijelovi, srednji, pa sitni. Prvih `sjenka` indeksa baca sjenku, a prvih `obris` ima obris. */
  sjenka: number;
  obris: number;
}

/** Koliko trouglova nacrta jedna instanca modela sa sjenkom i obrisom. */
export const trouglova = (m: Model): number => ((m.n?.index?.count ?? 0) + (m.p?.index?.count ?? 0) + m.sjenka + m.obris) / 3;

/** Skupljač tjemena i trouglova jednog spojenog dijela. */
class Kanta {
  poz: number[] = []; nor: number[] = []; uv: number[] = []; boja: number[] = []; sjaj: number[] = []; svo: number[] = []; zgl: number[] = [];
  krupno: number[] = []; srednje: number[] = []; sitno: number[] = [];
  get n() { return this.poz.length / 3; }
  geo(): THREE.BufferGeometry | null {
    if (!this.poz.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.poz), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint16Array(this.boja), 4, true));
    g.setAttribute('sjaj', new THREE.BufferAttribute(new Uint8Array(this.sjaj), 4, true));
    g.setAttribute('svojstva', new THREE.BufferAttribute(new Uint8Array(this.svo), 4, true));
    g.setAttribute('zglob', new THREE.BufferAttribute(new Float32Array(this.zgl), 4));
    const idx = this.krupno.concat(this.srednje, this.sitno);
    g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
    return g;
  }
}

const _v = new THREE.Vector3(), _nm = new THREE.Matrix3(), _mt = new THREE.Matrix4();
const u16 = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 65535);
const u8 = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255);

/** Dodaj jednu grupu trouglova (jedan izvorni materijal) u kantu. */
function dodaj(K: Kanta, g: THREE.BufferGeometry, od: number, broj: number, mat: Mat, m: THREE.Matrix4, z: [number, number, number, number], idx: number[]): void {
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), UV = g.getAttribute('uv'), I = g.index;
  _nm.getNormalMatrix(m);
  const obrnut = m.determinant() < 0;
  const map = mat.map, mj = map ? uAtlasu(map) : null;
  const ru = map?.repeat.x ?? 1, rv = map?.repeat.y ?? 1, ou = map?.offset.x ?? 0, ov = map?.offset.y ?? 0;
  const c = mat.color, e = mat.emissive;
  const boja = [u16(c.r), u16(c.g), u16(c.b), u16(mat.transparent ? mat.opacity : 1)];
  const jak = e.r + e.g + e.b > 0 ? mat.emissiveIntensity : 0;
  const sjaj = [u8(e.r), u8(e.g), u8(e.b), u8(jak / 4)];
  const svo = [u8(mat.roughness), u8(mat.metalness), (mat.userData.kanal as number | undefined) ?? KANAL.stalno, mat.userData.naljepnica ? 255 : 0];
  const tjeme = (i: number, okreni: boolean, du: number, dv: number): number => {
    const k = K.n;
    _v.fromBufferAttribute(P, i).applyMatrix4(m); K.poz.push(_v.x, _v.y, _v.z);
    if (N) _v.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); else _v.set(0, 1, 0);
    if (okreni) _v.negate();
    K.nor.push(_v.x, _v.y, _v.z);
    if (mj && UV) {
      const a = Math.min(1, Math.max(0, UV.getX(i) * ru + ou - du)), b = Math.min(1, Math.max(0, UV.getY(i) * rv + ov - dv));
      K.uv.push(mj.u + a * mj.w, mj.v + b * mj.h);
    } else K.uv.push(BIJELO[0], BIJELO[1]);
    K.boja.push(...boja); K.sjaj.push(...sjaj); K.svo.push(...svo); K.zgl.push(...z);
    return k;
  };
  // slika koja se ponavlja: svaki trougao u svoje polje (atlas se ne može ponavljati)
  let ponavlja = false;
  if (mj && UV) for (let q = od; q < od + broj && !ponavlja; q++) { const i = I ? I.getX(q) : q, a = UV.getX(i) * ru + ou, b = UV.getY(i) * rv + ov; ponavlja = a < -0.001 || a > 1.001 || b < -0.001 || b > 1.001; }
  const strane = mat.side === THREE.DoubleSide ? [false, true] : [false];
  for (const okreni of strane) {
    const novo = new Map<number, number>();
    for (let q = od; q + 2 < od + broj; q += 3) {
      const t = [0, 1, 2].map((k) => (I ? I.getX(q + k) : q + k));
      let r: number[];
      if (ponavlja) {
        const du = Math.floor(Math.min(...t.map((i) => UV.getX(i) * ru + ou)) + 0.001), dv = Math.floor(Math.min(...t.map((i) => UV.getY(i) * rv + ov)) + 0.001);
        r = t.map((i) => tjeme(i, okreni, du, dv));
      } else r = t.map((i) => { let k = novo.get(i); if (k === undefined) { k = tjeme(i, okreni, 0, 0); novo.set(i, k); } return k; });
      if (okreni !== obrnut) idx.push(r[0], r[2], r[1]); else idx.push(r[0], r[1], r[2]);
    }
  }
}

/**
 * Spoji sve mreže ispod `root` (bez onih ispod `preskoci`). Geometrija je u prostoru `root`-a.
 * `sitno`: dijelovi manjeg poluprečnika ne bacaju sjenku. U modelu za gužvu ti dijelovi nemaju ni obris, sjenku bacaju
 * samo najkrupniji (trup, kapa, noge), a najsitnijih (dugme, usta) nema.
 */
export function spoji(root: THREE.Object3D, o: { preskoci?: Set<THREE.Object3D>; zglobovi?: Zglob[]; sitno?: number } = {}): Model {
  const prag = o.sitno ?? 0, lako = uGuzvi(), zaSjenku = prag * (lako ? 1.65 : 1), zaObris = lako ? prag : 0;
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const N = new Kanta(), P = new Kanta();
  const velicina = (m: THREE.Mesh) => {
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    return m.geometry.boundingSphere!.radius * _mt.multiplyMatrices(inv, m.matrixWorld).getMaxScaleOnAxis();
  };
  const premalo = (m: THREE.Mesh) => lako && !m.castShadow && velicina(m) < prag * 0.27;
  const zg = new Map((o.zglobovi ?? []).map((z) => [z.o, z]));
  const obidji = (ob: THREE.Object3D, zglob: [number, number, number, number]) => {
    if (o.preskoci?.has(ob)) return;
    const z = zg.get(ob);
    if (z) { _v.setFromMatrixPosition(_mt.multiplyMatrices(inv, ob.matrixWorld)); zglob = [_v.x, _v.y, _v.z, z.dio + (z.drugi ? DRUGI : 0)]; }
    const m = ob as THREE.Mesh;
    if (m.isMesh && !premalo(m)) {
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as Mat[];
      const g = m.geometry, ukupno = g.index ? g.index.count : g.getAttribute('position').count;
      const M = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
      const r = velicina(m);
      const grupe = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count: ukupno, materialIndex: 0 }];
      for (const gr of grupe) {
        const mat = mats[gr.materialIndex ?? 0];
        const K = mat.transparent && mat.opacity < 1 ? P : N;
        dodaj(K, g, gr.start, Math.min(gr.count, ukupno - gr.start), mat, M, zglob, !m.castShadow || r < zaObris ? K.sitno : r < zaSjenku ? K.srednje : K.krupno);
      }
    }
    for (const c of ob.children) obidji(c, zglob);
  };
  obidji(root, [0, 0, 0, DIO.nista]);
  return { n: N.geo(), p: P.geo(), sjenka: N.krupno.length, obris: N.krupno.length + N.srednje.length };
}

/** Spojen model kao obične mreže u novoj grupi (sličice, duh tornja, grad). */
export function kaoGrupa(m: Model, sjenke = true): THREE.Group {
  const g = new THREE.Group(), Z = zajednicki();
  if (m.n) { const a = new THREE.Mesh(m.n, Z.n); a.castShadow = sjenke; a.receiveShadow = true; g.add(a); }
  if (m.p) { const a = new THREE.Mesh(m.p, Z.p); a.receiveShadow = true; g.add(a); }
  return g;
}

// ---------------- gomila ----------------

/** Sloj koji vidi samo svjetlo: pojednostavljena tijela koja bacaju sjenku. */
export const SLOJ_SJENKE = 1;

/** Boja obrisa oko modela i (ako treba) siluete koja se vidi kroz kuće. */
export interface Obris { ivica: string; kroz?: string }

interface Stavka { model: Model; sjenka: boolean; obris?: Obris; mreze: THREE.InstancedMesh[]; m: Float32Array; boja: Float32Array; a: Float32Array; b: Float32Array; attr: THREE.InstancedBufferAttribute[]; n: number; kap: number }

/** Osam brojeva pokreta jedne instance (vidi `ZGLOBOVI` u `materijal.ts`). */
export interface Pokret { faza: number; zamah: number; okret: number; rukaD: number; bljesak: number; led: number; pad: number; rukaL: number }
export const MIRUJE: Readonly<Pokret> = { faza: 0, zamah: 0, okret: 0, rukaD: 0, bljesak: 0, led: 0, pad: 0, rukaL: 0 };

const BIJELA = new THREE.Color(1, 1, 1);

/** Svi modeli koji se ponavljaju: po jedna InstancedMesh (i jedna za sjenku) za svaki model. */
export class Gomila {
  private stavke = new Map<string, Stavka>();
  readonly grupa = new THREE.Group();

  constructor(scene: THREE.Scene) { scene.add(this.grupa); }

  ima(kljuc: string): boolean { return this.stavke.has(kljuc); }

  dodaj(kljuc: string, model: Model, sjenka = true, kap = 16, ob?: Obris): void {
    if (!this.stavke.has(kljuc)) this.stavke.set(kljuc, this.napravi(model, sjenka, kap, ob));
  }

  private napravi(model: Model, sjenka: boolean, kap: number, ob?: Obris): Stavka {
    const Z = zajednicki();
    const nova = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(kap * n), n).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const mat = nova(16), boja = nova(3), iA = nova(4), iB = nova(4);
    const geo = (izvor: THREE.BufferGeometry, do_?: number) => {
      const g = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(izvor.attributes)) g.setAttribute(k, a);
      g.setIndex(izvor.index); g.setAttribute('iA', iA); g.setAttribute('iB', iB);
      if (do_ !== undefined) g.setDrawRange(0, do_);
      return g;
    };
    const mreza = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const im = new THREE.InstancedMesh(g, m, 0);
      im.instanceMatrix = mat; im.instanceColor = boja; im.frustumCulled = false; im.visible = false; im.receiveShadow = true;
      this.grupa.add(im);
      return im;
    };
    const mreze: THREE.InstancedMesh[] = [];
    if (model.n) {
      const glavna = mreza(geo(model.n), Z.n);
      // poslije grada, da silueta (`kroz`) ispod nje zna šta je sakriveno
      glavna.renderOrder = 1; mreze.push(glavna);
      if (sjenka && model.sjenka) {
        const s = mreza(geo(model.n, model.sjenka), Z.n);
        s.layers.set(SLOJ_SJENKE); s.castShadow = true; s.customDepthMaterial = Z.dubina;
        mreze.push(s);
      }
      if (ob) {
        const do_ = model.obris || undefined;
        // obris poslije siluete: inače bi se silueta šrafirala i preko obrisa susjednog lika
        const iv = mreza(geo(model.n, do_), obris(ob.ivica)); iv.renderOrder = 0.7; mreze.push(iv);
        if (ob.kroz) { const k = mreza(geo(model.n, do_), obris(ob.kroz, true)); k.renderOrder = 0.5; mreze.push(k); }
      }
    }
    if (model.p) mreze.push(mreza(geo(model.p), Z.p));
    return { model, sjenka, obris: ob, mreze, m: mat.array as Float32Array, boja: boja.array as Float32Array, a: iA.array as Float32Array, b: iB.array as Float32Array, attr: [mat, boja, iA, iB], n: 0, kap };
  }

  private povecaj(kljuc: string, s: Stavka): Stavka {
    const v = this.napravi(s.model, s.sjenka, s.kap * 2, s.obris);
    v.m.set(s.m); v.boja.set(s.boja); v.a.set(s.a); v.b.set(s.b); v.n = s.n;
    for (const im of s.mreze) this.grupa.remove(im);
    this.stavke.set(kljuc, v);
    return v;
  }

  pocni(): void { for (const s of this.stavke.values()) s.n = 0; }

  /** Postavi jednu instancu: matrica, pokret i boja kojom se množi. */
  postavi(kljuc: string, m: THREE.Matrix4, p: Readonly<Pokret> = MIRUJE, boja: THREE.Color = BIJELA): void {
    let s = this.stavke.get(kljuc);
    if (!s) return;
    if (s.n >= s.kap) s = this.povecaj(kljuc, s);
    const i = s.n++, q = i * 4;
    s.m.set(m.elements, i * 16);
    s.boja[i * 3] = boja.r; s.boja[i * 3 + 1] = boja.g; s.boja[i * 3 + 2] = boja.b;
    s.a[q] = p.faza; s.a[q + 1] = p.zamah; s.a[q + 2] = p.okret; s.a[q + 3] = p.rukaD;
    s.b[q] = p.bljesak; s.b[q + 1] = p.led; s.b[q + 2] = p.pad; s.b[q + 3] = p.rukaL;
  }

  zavrsi(): void {
    for (const s of this.stavke.values()) {
      for (const im of s.mreze) { im.count = s.n; im.visible = s.n > 0; }
      if (s.n) for (const a of s.attr) a.needsUpdate = true;
    }
  }

  dispose(): void { this.grupa.removeFromParent(); this.stavke.clear(); }
}
