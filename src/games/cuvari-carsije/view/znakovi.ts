/**
 * Znakovi dodataka „U civilu“ (velike sunčane naočale) i „S termosicom“ (termosica) na svakom protivniku.
 * Isti znak se samo postavi na drugo mjesto (`ZNAKOVI`), pa nov protivnik ovdje dobije svoj red.
 * Naočale su nagnute prema nebu: kamera gleda odozgo, pa se vide i kad protivnik ide od nje.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VrstaProtivnika } from '../logic/types';
import { M, glossBlack, kugla, mesh, sitno, uzDetalj, valjak } from './kit';
import { type Model, spoji } from './spoji';

/** Mjesto znaka na modelu, u jedinicama modela, i njegova veličina. */
type Mjesto = readonly [x: number, y: number, z: number, skala: number];
interface Mjesta { naocale: readonly Mjesto[]; termosica: readonly Mjesto[] }

export const ZNAK = { naocale: 'znak-naocale', termosica: 'znak-termosica' } as const;
export type Znak = keyof typeof ZNAK;

const TERMOS: Mjesto = [0.3, 1.52, -0.36, 1];
/** Gdje koji protivnik nosi znak. SIPA već ima naočale i proziran model. */
export const ZNAKOVI: Record<VrstaProtivnika, Mjesta> = {
  parking: { naocale: [[0, 1.8, 0.24, 1.15]], termosica: [TERMOS] },
  patrola: { naocale: [[-0.4, 1.82, 0.26, 0.84], [0.4, 1.82, 0.11, 0.84]], termosica: [[0, 1.6, -0.42, 1]] },
  saobracajac: { naocale: [[0, 1.8, 0.28, 1.15]], termosica: [TERMOS] },
  sipa: { naocale: [], termosica: [TERMOS] },
  dezurni: { naocale: [[0, 1.8, 0.28, 1.15]], termosica: [[-0.42, 1.52, -0.2, 0.9]] },
  specijalci: { naocale: [[0, 2.32, 0.42, 1.5]], termosica: [[0.66, 1.75, -0.45, 1.1]] },
  sef: { naocale: [[0, 1.84, 0.36, 1.2]], termosica: [TERMOS] },
  komandir: { naocale: [[0, 1.86, 0.32, 1.15]], termosica: [TERMOS] },
  dron: { naocale: [[0, 0.32, 0.3, 0.95]], termosica: [[0, 0.55, -0.24, 0.75]] },
  helikopter: { naocale: [[0, 0.72, 1.7, 1.7]], termosica: [[0, 1.05, -1.7, 1.2]] },
  pauk: { naocale: [[0, 2.85, 3.2, 2.2]], termosica: [[0.72, 3.4, 2, 1.7]] },
  marica: { naocale: [[0, 2.75, 2.3, 2.2]], termosica: [[0, 3.35, -1.2, 1.9]] },
  kolona: { naocale: [[0, 2.2, 2.2, 2.1]], termosica: [[0, 2.95, -1.6, 1.8]] },
  'veliki-pauk': { naocale: [[0, 3.35, 3.6, 2.5]], termosica: [[1, 4, 1.6, 1.9]] },
  dzip: { naocale: [[0, 2.95, 1.05, 2.1]], termosica: [[0, 3.65, -1.3, 1.7]] },
};

/** Termosica visoka oko 1; istu, samo svoju, nosi i Dežurni. */
export function termosica(): THREE.Group {
  const g = new THREE.Group(), srebro = M('#c9d1da', { metalness: 0.45, roughness: 0.3 }), crvena = () => M('#c8312b');
  mesh(valjak(0.27, 0.27, 0.95, 18), srebro, 0, 0, 0, g);
  for (const y of [-0.3, 0.3]) sitno(mesh(valjak(0.276, 0.276, 0.1, 18, 1, true), crvena(), 0, y, 0, g));
  mesh(valjak(0.13, 0.25, 0.16, 16), srebro, 0, 0.55, 0, g);
  mesh(valjak(0.2, 0.16, 0.22, 16), crvena(), 0, 0.73, 0, g);
  return g;
}

/** Sunčane naočale široke 1: crna stakla u debelom svijetlom okviru, da se vide i na tamnom i na svijetlom. */
function naocale(): THREE.Group {
  const g = new THREE.Group(), n = new THREE.Group(); n.rotation.x = -0.95; g.add(n);
  const okvir = () => M('#fff1cf', { roughness: 0.45 });
  const krug = (r: number, h: number, mat: THREE.Material, x: number, z: number) => { const m = mesh(valjak(r, r, h, 16), mat, x, 0, z, n); m.rotation.x = Math.PI / 2; m.scale.z = 0.84; };
  for (const s of [-1, 1]) {
    krug(0.29, 0.08, okvir(), s * 0.3, 0);
    krug(0.225, 0.1, glossBlack(), s * 0.3, 0.01);
    sitno(mesh(new THREE.BoxGeometry(0.05, 0.2, 0.01), M('#dff1ff', { emissive: '#9fc4dc', emissiveIntensity: 0.4 }), s * 0.3 - 0.07, 0.03, 0.064, n)).rotation.z = -0.5;
    mesh(new THREE.BoxGeometry(0.05, 0.06, 0.36), okvir(), s * 0.56, 0.08, -0.18, n);
  }
  mesh(kugla(0.05, 8, 6), okvir(), 0, 0.06, 0, n).scale.x = 1.6;
  return g;
}

export const napraviZnakove = (detalj = 0.6): Map<Znak, Model> => uzDetalj(detalj, () => {
  const t = termosica(); t.rotation.set(-0.2, 0, -0.16);
  t.scale.setScalar(0.92);
  const g = new THREE.Group(); g.add(t);
  return new Map([['naocale', spoji(naocale(), { sitno: 0.25 })], ['termosica', spoji(g)]]);
});

/** Isti model, sav proziran: protivnik u civilu dok ga neki toranj ne otkrije. */
export function providan(m: Model, alfa = 0.6): Model {
  const dijelovi = [m.n, m.p].filter((g): g is THREE.BufferGeometry => !!g);
  const p = mergeGeometries(dijelovi), b = p.getAttribute('color');
  for (let i = 0; i < b.count; i++) b.setW(i, b.getW(i) * alfa);
  return { n: null, p, sjenka: 0, obris: 0 };
}
