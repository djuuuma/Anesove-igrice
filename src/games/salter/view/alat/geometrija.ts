import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Alat } from './alat';

type Tacka = readonly [number, number];
type Tacka3 = readonly [number, number, number];

/** Kutija zaobljenih ivica (`r` = poluprečnik ivice). */
export const kutija = (w: number, h: number, d: number, r = 0.06) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2));

/** Tokareno tijelo glatkog profila: [poluprečnik, visina] odozdo prema gore. */
export const tokareno = (p: readonly Tacka[], segmenata = 40) =>
  new THREE.LatheGeometry(new THREE.SplineCurve(p.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(p.length * 5), segmenata);

/** Isto, s oštrim prelomima (metalni prstenovi, postolja). */
export const tokarenoOstro = (p: readonly Tacka[], segmenata = 40) =>
  new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), segmenata);

export const kugla = (r = 1, segmenata = 28) => new THREE.SphereGeometry(r, segmenata, Math.round(segmenata * 0.75));

export const valjak = (gore: number, dolje: number, h: number, segmenata = 32) => new THREE.CylinderGeometry(gore, dolje, h, segmenata);

/** Cijev kroz tačke (ruke, žice, okviri, rubovi). */
export const cijev = (tacke: readonly Tacka3[], r: number, duzina = 32, krug = 10) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tacke.map((t) => new THREE.Vector3(...t))), duzina, r, krug);

/** Mreža sa sjenom, odmah dodana roditelju. */
export function mreza(
  roditelj: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0,
): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  roditelj.add(o);
  return o;
}

/** Meka tamna mrlja ispod predmeta. Najmanje 0,01 iznad podloge, da ne treperi. */
export function dodirnaSjena(roditelj: THREE.Object3D, alat: Alat, x: number, y: number, z: number, w: number, d: number): THREE.Mesh {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), alat.uzmi('sjena'));
  s.rotation.x = -Math.PI / 2;
  s.position.set(x, y + 0.012, z);
  s.renderOrder = 1;
  roditelj.add(s);
  return s;
}

/**
 * Spoji sve nepomične mreže ispod `korijen` u jednu po materijalu (manje poziva crtanja) i vrati novu
 * grupu u koordinatama korijena. Stare geometrije se gase. Ne spaja InstancedMesh, SkinnedMesh i mreže s više materijala:
 * one se samo premjeste.
 */
export function spojiPoMaterijalu(korijen: THREE.Object3D): THREE.Group {
  korijen.updateMatrixWorld(true);
  const nazad = korijen.matrixWorld.clone().invert();
  const grupe = new Map<string, { m: THREE.Material; baca: boolean; prima: boolean; red: number; g: THREE.BufferGeometry[] }>();
  const ostalo: THREE.Object3D[] = [];
  const stare = new Set<THREE.BufferGeometry>();
  korijen.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (Array.isArray(o.material) || o instanceof THREE.InstancedMesh || o instanceof THREE.SkinnedMesh) {
      ostalo.push(o);
      return;
    }
    const izvor = o.geometry as THREE.BufferGeometry;
    const g = izvor.index ? izvor.toNonIndexed() : izvor.clone();
    stare.add(izvor);
    const m = o.material as THREE.Material;
    // Boja po vrhovima ostaje samo ako je materijal koristi; dio bez nje dobije bijelu.
    const boje = m.vertexColors;
    for (const ime of Object.keys(g.attributes))
      if (ime !== 'position' && ime !== 'normal' && ime !== 'uv' && !(boje && ime === 'color')) g.deleteAttribute(ime);
    if (boje && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 3).fill(1), 3));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2));
    g.morphAttributes = {};
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(nazad, o.matrixWorld));
    const kljuc = `${m.uuid}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}`;
    const red = grupe.get(kljuc) ?? { m, baca: o.castShadow, prima: o.receiveShadow, red: o.renderOrder, g: [] };
    red.g.push(g);
    grupe.set(kljuc, red);
  });
  const nova = new THREE.Group();
  for (const { m, baca, prima, red, g } of grupe.values()) {
    const spojena = mergeGeometries(g);
    for (const x of g) x.dispose();
    const o = new THREE.Mesh(spojena, m);
    o.castShadow = baca;
    o.receiveShadow = prima;
    o.renderOrder = red;
    nova.add(o);
  }
  for (const o of ostalo) {
    const m = new THREE.Matrix4().multiplyMatrices(nazad, o.matrixWorld);
    nova.add(o);
    m.decompose(o.position, o.quaternion, o.scale);
  }
  for (const g of stare) g.dispose();
  return nova;
}

/** Ugasi geometrije ispod čvora. Materijale i teksture gasi `Alat`. */
export function ugasiGeometrije(korijen: THREE.Object3D) {
  korijen.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) (o.geometry as THREE.BufferGeometry).dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}
