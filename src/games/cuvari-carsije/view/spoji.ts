/**
 * Spajanje modela u malo mreža (manje poziva crtanja) i „gomila“: isti protivnici se crtaju
 * zajedno (InstancedMesh), a noge, ruke i elise se pokreću po svakom protivniku.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface Sloj { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }

type Mat = THREE.MeshStandardMaterial;

function kljuc(m: Mat): string {
  return [
    m.map?.uuid ?? '', m.emissive?.getHexString() ?? '', m.emissiveIntensity, m.emissiveMap?.uuid ?? '',
    m.roughness, m.metalness, m.transparent ? m.opacity : 1, m.side, m.userData.oznaka ?? '',
  ].join('|');
}

function izdvoji(g: THREE.BufferGeometry, start: number, count: number, boja: THREE.Color): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const ime of ['position', 'normal', 'uv'] as const) {
    const a = g.getAttribute(ime) as THREE.BufferAttribute | undefined;
    const n = ime === 'uv' ? 2 : 3;
    const arr = a ? (a.array as Float32Array).slice(start * n, (start + count) * n) : new Float32Array(count * n);
    out.setAttribute(ime, new THREE.BufferAttribute(arr, n));
  }
  if (!g.getAttribute('normal')) out.computeVertexNormals();
  const c = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { c[i * 3] = boja.r; c[i * 3 + 1] = boja.g; c[i * 3 + 2] = boja.b; }
  out.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return out;
}

/**
 * Spoji sve mreže ispod `root` (bez onih ispod `preskoci`) u po jednu mrežu za svaku vrstu
 * materijala. Geometrija je u prostoru `root`-a, a boja materijala prelazi u boje tjemena.
 */
export function spoji(root: THREE.Object3D, preskoci: Set<THREE.Object3D> = new Set()): Sloj[] {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const kante = new Map<string, { mat: Mat; geos: THREE.BufferGeometry[] }>();
  const mt = new THREE.Matrix4();
  const obidji = (o: THREE.Object3D) => {
    if (preskoci.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh) {
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as Mat[];
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(mt.multiplyMatrices(inv, m.matrixWorld));
      const grupe = Array.isArray(m.material) && g.groups.length ? g.groups : [{ start: 0, count: g.getAttribute('position').count, materialIndex: 0 }];
      for (const gr of grupe) {
        const mat = mats[gr.materialIndex ?? 0];
        const k = kljuc(mat);
        let kanta = kante.get(k);
        if (!kanta) { kanta = { mat, geos: [] }; kante.set(k, kanta); }
        kanta.geos.push(izdvoji(g, gr.start, gr.count, mat.color));
      }
      g.dispose();
    }
    for (const c of o.children) obidji(c);
  };
  obidji(root);
  return [...kante.values()].map(({ mat, geos }) => {
    const geo = mergeGeometries(geos)!;
    for (const x of geos) x.dispose();
    const m2 = mat.clone();
    m2.color.set('#ffffff');
    m2.vertexColors = true;
    return { geo, mat: m2 };
  });
}

/** Spojeni slojevi kao obične mreže u novoj grupi. */
export function kaoGrupa(slojevi: Sloj[], sjenke = true): THREE.Group {
  const g = new THREE.Group();
  for (const s of slojevi) { const m = new THREE.Mesh(s.geo, s.mat); m.castShadow = sjenke; m.receiveShadow = true; g.add(m); }
  return g;
}

// ---------------- rig: tijelo i pokretni dijelovi ----------------

export type Anim = null | 'noga0' | 'noga1' | 'ruka0' | 'ruka1' | 'elisa';
export interface DioRiga { slojevi: Sloj[]; pivot: THREE.Matrix4; anim: Anim }
export type Rig = DioRiga[];

/** Rastavi model na nepokretno tijelo i pokretne dijelove (svaki u svom prostoru). */
export function napraviRig(root: THREE.Object3D, pokretni: { o: THREE.Object3D; anim: Anim }[] = []): Rig {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const rig: Rig = [{ slojevi: spoji(root, new Set(pokretni.map((p) => p.o))), pivot: new THREE.Matrix4(), anim: null }];
  for (const p of pokretni) rig.push({ slojevi: spoji(p.o), pivot: inv.clone().multiply(p.o.matrixWorld), anim: p.anim });
  return rig;
}

export interface Varijanta {
  osobe: { rig: Rig; pomak: THREE.Matrix4 }[];
  skala: number;
  /** Visina iznad puta (leteći). */
  visina: number;
}

interface RigUSceni { rig: Rig; mreze: THREE.InstancedMesh[][]; n: number; kap: number }

const BIJELA = new THREE.Color(1, 1, 1);
const _b = new THREE.Matrix4(), _c = new THREE.Matrix4(), _m = new THREE.Matrix4(), _a = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);

/** Svi protivnici jedne scene: po jedna InstancedMesh za svaki dio i materijal svakog modela. */
export class Gomila {
  private rigovi = new Map<Rig, RigUSceni>();
  private varijante = new Map<string, Varijanta>();
  private readonly grupa = new THREE.Group();

  constructor(scene: THREE.Scene) { scene.add(this.grupa); }

  dodaj(id: string, v: Varijanta): void {
    this.varijante.set(id, v);
    for (const o of v.osobe) if (!this.rigovi.has(o.rig)) this.rigovi.set(o.rig, this.napravi(o.rig, 16));
  }

  private napravi(rig: Rig, kap: number): RigUSceni {
    const mreze = rig.map((d) => d.slojevi.map((s) => {
      const im = new THREE.InstancedMesh(s.geo, s.mat, kap);
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(kap * 3).fill(1), 3);
      im.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.grupa.add(im);
      return im;
    }));
    return { rig, mreze, n: 0, kap };
  }

  private povecaj(r: RigUSceni): void {
    const novi = this.napravi(r.rig, r.kap * 2);
    r.mreze.forEach((dio, i) => dio.forEach((im, j) => {
      novi.mreze[i][j].instanceMatrix.array.set(im.instanceMatrix.array);
      novi.mreze[i][j].instanceColor!.array.set(im.instanceColor!.array);
      this.grupa.remove(im);
      im.dispose();
    }));
    r.mreze = novi.mreze; r.kap = novi.kap;
  }

  pocni(): void { for (const r of this.rigovi.values()) r.n = 0; }

  /**
   * Postavi jednog protivnika: položaj, smjer, faza hoda i vrijeme za elise. `boja` oboji cijelog
   * (zaleđen, gori, označen); bez nje je u svojim bojama.
   */
  postavi(id: string, x: number, y: number, z: number, ugao: number, faza: number, t: number, hoda: boolean, skala = 1, boja: THREE.Color = BIJELA): void {
    const v = this.varijante.get(id);
    if (!v) return;
    _q.setFromAxisAngle(_y, ugao);
    _s.setScalar(v.skala * skala);
    _b.compose(_p.set(x, y + v.visina, z), _q, _s);
    const zamah = hoda ? Math.sin(t * 9 + faza) * 0.55 : 0;
    for (const o of v.osobe) {
      const r = this.rigovi.get(o.rig)!;
      if (r.n >= r.kap) this.povecaj(r);
      const i = r.n++;
      const baza = _c.multiplyMatrices(_b, o.pomak);
      o.rig.forEach((d, k) => {
        const m = _a.multiplyMatrices(baza, d.pivot);
        if (d.anim) {
          const a = d.anim === 'noga0' ? zamah : d.anim === 'noga1' ? -zamah : d.anim === 'ruka0' ? -zamah * 0.7 : d.anim === 'ruka1' ? zamah * 0.7 : 0;
          m.multiply(d.anim === 'elisa' ? _m.makeRotationY(t * 25 + faza) : _m.makeRotationX(a));
        }
        for (const im of r.mreze[k]) { im.setMatrixAt(i, m); im.setColorAt(i, boja); }
      });
    }
  }

  zavrsi(): void {
    for (const r of this.rigovi.values()) for (const dio of r.mreze) for (const im of dio) { im.count = r.n; im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true; }
  }

  dispose(): void {
    for (const r of this.rigovi.values()) for (const dio of r.mreze) for (const im of dio) im.dispose();
    this.grupa.removeFromParent();
  }
}
