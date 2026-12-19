import * as THREE from 'three';
import type { SledId } from '../logic/sleds';
import { K, Materials, UGALJ, mesh } from './util3d';

/** Visina Pahuljkovog tijela iznad leda na svakom sanjkalu. */
export const SLED_Y: Record<SledId, number> = {
  najlon: 0.04, tepsija: 0.1, lavor: 0.08, drvene: 0.27, guma: 0.36, bob: 0.2, raketa: 0.27,
};

/** Boja kape i šala uz svako sanjkalo. */
export const SLED_COLOR: Record<SledId, string> = {
  najlon: K.bordo, tepsija: '#2f5d8a', lavor: '#2f6d4f', drvene: K.bakar, guma: '#3b3f47', bob: '#22808c', raketa: '#d0672a',
};

/** Plamen iz raketa (prikaz ga pali dok raketa gura). */
export const FLAME = 'plamen';

/**
 * Model sanjkala (sprijeda je −z, širina oko 1,1 m). Svaki poziv pravi nove geometrije, pa ih
 * `disposeTree` smije osloboditi.
 */
export function makeSledModel(type: SledId, mats: Materials): THREE.Group {
  const g = new THREE.Group();
  const L = (c: string, o?: THREE.MeshLambertMaterialParameters) => mats.lam(c, o);
  const box = () => new THREE.BoxGeometry(1, 1, 1);
  const wooden = () => {
    const run = L('#3e2a1c'), slat = L('#a8703f'), beam = L('#8a5a33');
    for (const sx of [-1, 1]) {
      g.add(mesh(box(), run, sx * 0.36, 0.035, 0.05, 0.07, 0.07, 1.4));
      g.add(mesh(new THREE.TorusGeometry(0.16, 0.035, 5, 10, Math.PI), run, sx * 0.36, 0.19, -0.65, 1, 1, 1, 0, Math.PI / 2));
      for (const z of [-0.42, 0.42]) g.add(mesh(box(), run, sx * 0.36, 0.13, z, 0.06, 0.16, 0.06));
      g.add(mesh(box(), beam, sx * 0.38, 0.21, 0, 0.07, 0.07, 1.25));
    }
    for (let z = -0.52; z <= 0.53; z += 0.26) g.add(mesh(box(), slat, 0, 0.24, z, 0.86, 0.05, 0.2));
  };
  switch (type) {
    case 'najlon': {
      const blue = L('#3f6fb0'), white = L('#e9eef5');
      g.add(mesh(box(), blue, 0, 0.02, 0, 1.05, 0.03, 1.35));
      g.add(mesh(box(), blue, 0, 0.12, -0.78, 1.05, 0.03, 0.36, 0.62));
      for (const x of [-0.34, -0.1, 0.14, 0.38]) {
        g.add(mesh(box(), white, x, 0.025, 0, 0.1, 0.03, 1.33));
        g.add(mesh(box(), white, x, 0.125, -0.78, 0.1, 0.032, 0.34, 0.62));
      }
      break;
    }
    case 'tepsija':
      g.add(mesh(new THREE.CylinderGeometry(0.66, 0.58, 0.1, 22), L('#cfd4da'), 0, 0.05, 0));
      g.add(mesh(new THREE.TorusGeometry(0.64, 0.045, 6, 26), L('#9ea4ad'), 0, 0.1, 0, 1, 1, 1, Math.PI / 2));
      g.add(mesh(new THREE.TorusGeometry(0.38, 0.012, 4, 22), L('#f1f3f6'), 0, 0.102, 0, 1, 1, 1, Math.PI / 2));
      break;
    case 'lavor': {
      const plastic = L('#c84a3a', { side: THREE.DoubleSide });
      g.add(mesh(new THREE.CylinderGeometry(0.7, 0.52, 0.34, 20, 1, true), plastic, 0, 0.19, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.52, 0.5, 0.04, 20), L('#b23f31'), 0, 0.02, 0));
      g.add(mesh(new THREE.TorusGeometry(0.7, 0.04, 6, 24), L('#e06a57'), 0, 0.36, 0, 1, 1, 1, Math.PI / 2));
      break;
    }
    case 'drvene':
      wooden();
      g.add(mesh(new THREE.TorusGeometry(0.3, 0.02, 4, 12, Math.PI), L(K.bakar), 0, 0.2, -0.62, 1, 1, 1, Math.PI / 2 + 0.3));
      break;
    case 'guma': {
      const rubber = L('#2b2c30');
      g.add(mesh(new THREE.TorusGeometry(0.56, 0.24, 8, 22), rubber, 0, 0.24, 0, 1, 1, 1, Math.PI / 2));
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        g.add(mesh(box(), L('#1d1e21'), Math.sin(a) * 0.8, 0.24, Math.cos(a) * 0.8, 0.1, 0.36, 0.16, 0, a));
      }
      g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 16), L('#8a8f96'), 0, 0.2, 0));
      break;
    }
    case 'bob': {
      const shell = L('#2a6f9e'), stripe = L(K.krem);
      g.add(mesh(box(), shell, 0, 0.2, 0.12, 0.92, 0.3, 1.3));
      g.add(mesh(new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), shell, 0, 0.2, -0.53, 1, 0.9, 0.35, -Math.PI / 2));
      g.add(mesh(box(), stripe, 0, 0.36, 0.12, 0.2, 0.02, 1.3));
      for (const sx of [-1, 1]) {
        g.add(mesh(box(), L(UGALJ), sx * 0.4, 0.03, 0, 0.06, 0.06, 1.6));
        g.add(mesh(box(), stripe, sx * 0.465, 0.24, 0.3, 0.02, 0.12, 0.5));
      }
      break;
    }
    case 'raketa': {
      wooden();
      const tube = L('#8c949c'), nose = L(K.bordo);
      for (const sx of [-1, 1]) {
        g.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.9, 10), tube, sx * 0.46, 0.42, 0.35, 1, 1, 1, Math.PI / 2));
        g.add(mesh(new THREE.ConeGeometry(0.13, 0.26, 10), nose, sx * 0.46, 0.42, -0.23, 1, 1, 1, -Math.PI / 2));
        g.add(mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.1, 10), L(UGALJ), sx * 0.46, 0.42, 0.84, 1, 1, 1, Math.PI / 2));
        // plamen ima svoje materijale (nisu iz keša), pa ih `disposeSled` oslobađa
        const fl = mesh(new THREE.ConeGeometry(0.12, 0.7, 10), new THREE.MeshBasicMaterial({ color: '#ffb347' }), sx * 0.46, 0.42, 1.22, 1, 1, 1, Math.PI / 2);
        fl.add(mesh(new THREE.ConeGeometry(0.06, 0.4, 8), new THREE.MeshBasicMaterial({ color: '#fff1c4' }), 0, 0.12, 0));
        fl.castShadow = false;
        fl.name = FLAME;
        fl.visible = false;
        g.add(fl);
      }
      break;
    }
  }
  return g;
}

/** Oslobodi model sanjkala: geometrije i vlastite materijale plamena (materijali iz keša ostaju). */
export function disposeSled(g: THREE.Object3D): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    if (m.material instanceof THREE.MeshBasicMaterial) m.material.dispose();
  });
}
