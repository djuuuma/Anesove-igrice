import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MjestoId } from '../../ugovor';

/**
 * Oblik kroz koji sunce uđe u sobu. Vidi ga samo svjetlo, pa svako mjesto baca svoju šaru po stolu i papiru, a
 * nijedan piksel ne košta više nego prije. Tri okna su u širinu i tri u visinu.
 */
export type Sara = MjestoId | 'roletna';

const STUPCI = [-4.1, 0.5, 5.1] as const;
const REDOVI = [0.9, 4.9, 8.9] as const;
const SIR = 4;
const VIS = 3.6;
const PI = Math.PI;

type Tacke = readonly (readonly [number, number])[];

export function saraProzora(sta: Sara): THREE.BufferGeometry {
  const o = new THREE.Shape([[-26, -9], [26, -9], [26, 26], [-26, 26]].map(([x, y]) => new THREE.Vector2(x, y)));
  const rupa = (t: Tacke) => o.holes.push(new THREE.Path(t.map(([x, y]) => new THREE.Vector2(x, y))));
  const pravo = (x0: number, y0: number, x1: number, y1: number) => rupa([[x0, y0], [x0, y1], [x1, y1], [x1, y0]]);
  const preko: THREE.BufferGeometry[] = [];

  for (const x of STUPCI)
    REDOVI.forEach((y, red) => {
      if (sta === 'visoko') {
        // Sitna okna pendžera.
        for (const a of [-1, 1]) for (const b of [0, 1]) pravo(x + a - 0.9, y + b * 1.85, x + a + 0.9, y + b * 1.85 + 1.62);
      } else if (sta === 'roletna' && red > 0) {
        for (let k = 0; k < 5; k++) pravo(x - SIR / 2, y + k * 0.74, x + SIR / 2, y + k * 0.74 + 0.36);
      } else if (red === 2 && (sta === 'banja-luka' || sta === 'sarajevo')) {
        // Luk: lepeza ili polja vitraža.
        const n = sta === 'sarajevo' ? 6 : 5;
        for (let k = 0; k < n; k++) {
          const [u0, u1] = [(k / n) * PI + 0.05, ((k + 1) / n) * PI - 0.05];
          const na = (r: number, u: number) => [x + Math.cos(u) * r, y + Math.sin(u) * r * 1.35] as const;
          rupa([na(0.75, u0), na(2, u0), na(2.02, (u0 + u1) / 2), na(2, u1), na(0.75, u1)]);
        }
      } else pravo(x - SIR / 2, y, x + SIR / 2, y + VIS);
    });
  const okvir = new THREE.ShapeGeometry(o);
  if (sta !== 'trebinje') return okvir;

  // Loza preko prozora: listovi bacaju sjenku između okana.
  let z = 5;
  const r = () => ((z = (z * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 40; k++) {
    const v = 0.34 + r() * 0.4;
    const list = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
      const q = i % 2 ? 0.62 : 1;
      return new THREE.Vector2(Math.cos((i / 10) * PI * 2) * v * q, Math.sin((i / 10) * PI * 2) * v * q);
    }));
    const g = new THREE.ShapeGeometry(list);
    // Gušće gore i po stranama, sredina ostaje čista da se papir čita.
    const gore = r() ** 0.55;
    g.rotateZ(r() * 6).translate(-7 + r() * 15, 2.2 + gore * 10.4, 0);
    preko.push(g);
  }
  const sve = mergeGeometries([okvir, ...preko]);
  for (const g of [okvir, ...preko]) g.dispose();
  return sve;
}
