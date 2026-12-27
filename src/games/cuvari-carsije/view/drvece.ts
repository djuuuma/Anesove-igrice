/**
 * Drveće: krošnja od sitnih listova-kartica s normalama od središta (izgleda kao mekana lopta lišća, a
 * nema oštrih kugli). Sve krošnje su jedna mreža i njišu se na vjetru (`LIST` u `materijal.ts`).
 */
import * as THREE from 'three';
import { M, hsh, mesh, tex, valjak } from './kit';
import { zakrpi } from './materijal';

export type Drvo = [x: number, z: number, velicina: number, y?: number];

let list: THREE.CanvasTexture | null = null;
const teksturaLista = () => (list ??= tex(128, 128, (g) => {
  g.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 52; i++) {
    const a = hsh(i) * 6.28, r = Math.sqrt(hsh(i + 7)) * 50, l = 150 + hsh(i + 2) * 105;
    g.fillStyle = `rgb(${l},${l},${l * 0.94})`; g.save(); g.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); g.rotate(a * 3);
    g.beginPath(); g.ellipse(0, 0, 12, 6.5, 0, 0, 7); g.fill(); g.restore();
  }
}, false));

const BOJE = ['#5f8f3a', '#79a346', '#4d7f3c', '#8da548', '#6d9a3c', '#a08f3e'];

/** Krošnje koje se smanje kad zaklanjaju toranj. */
export class Krosnje {
  private puno: Float32Array;
  private sad: number[];
  readonly mreza: THREE.Mesh;

  constructor(private drvece: Drvo[], private listova: number) {
    this.mreza = krosnje(drvece, listova, true);
    this.puno = (this.mreza.geometry.getAttribute('position').array as Float32Array).slice();
    this.sad = drvece.map(() => 1);
  }

  /** `tornjevi`: gdje stoje. Kamera gleda s juga, pa toranj zaklanja drvo koje je ispred njega. */
  osvjezi(tornjevi: readonly { x: number; z: number }[], dt: number): void {
    const A = this.mreza.geometry.getAttribute('position') as THREE.BufferAttribute, P = A.array as Float32Array, n = this.listova * 12;
    let promjena = false;
    this.drvece.forEach(([x, z, s, y = 0], i) => {
      const smeta = tornjevi.some((t) => Math.abs(t.x - x) < 5 + 3.3 * s && z - t.z > -4 && z - t.z < 15);
      const cilj = smeta ? 0.5 : 1, bilo = this.sad[i];
      if (bilo === cilj) return;
      const f = Math.abs(cilj - bilo) < 0.01 ? cilj : bilo + (cilj - bilo) * Math.min(1, dt * 8), cy = y + 3.4 * s;
      this.sad[i] = f; promjena = true;
      for (let k = i * n; k < (i + 1) * n; k += 3) { P[k] = x + (this.puno[k] - x) * f; P[k + 1] = cy + (this.puno[k + 1] - cy) * f; P[k + 2] = z + (this.puno[k + 2] - z) * f; }
    });
    if (promjena) A.needsUpdate = true;
  }
}

/** Krošnje: `listova` kartica po stablu. */
export function krosnje(drvece: Drvo[], listova: number, sjenke: boolean): THREE.Mesh {
  const P: number[] = [], N: number[] = [], UV: number[] = [], C: number[] = [], I: number[] = [], c = new THREE.Color();
  const n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  drvece.forEach(([x, z, s, y = 0], i) => {
    const R = 3.3 * s, y0 = y + 5.3 * s, visok = 0.75 + hsh(i + 0.3) * 0.35, v = (listova > 50 ? 1.3 : 1.9) * s, k0 = Math.floor(hsh(i * 3.7 + 1) * BOJE.length);
    for (let k = 0; k < listova; k++) {
      const u = 1 - (2 * (k + 0.5)) / listova, f = k * 2.39996 + i, q = Math.sqrt(1 - u * u);
      n.set(q * Math.cos(f), u, q * Math.sin(f));
      const rr = R * (0.72 + 0.34 * hsh(k * 3 + i));
      const cx = x + n.x * rr, cy = y0 + n.y * rr * visok, cz = z + n.z * rr;
      t1.set(-n.z, 0.2 + hsh(k) * 0.5, n.x).normalize(); t2.copy(n).cross(t1).normalize();
      c.set(BOJE[k0]).multiplyScalar(0.5 + 0.8 * ((n.y + 1) / 2) + hsh(k + i) * 0.22);
      const b = P.length / 3;
      for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        P.push(cx + (t1.x * a + t2.x * d) * v, cy + (t1.y * a + t2.y * d) * v, cz + (t1.z * a + t2.z * d) * v);
        N.push(n.x, n.y * 0.7 + 0.5, n.z); UV.push((a + 1) / 2, (d + 1) / 2); C.push(c.r, c.g, c.b);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const ms = new THREE.Mesh(g, zakrpi(new THREE.MeshStandardMaterial({ map: teksturaLista(), alphaTest: 0.5, vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 'list'));
  ms.castShadow = sjenke; ms.receiveShadow = true;
  return ms;
}

/** Deblo s dvije grane (ide u spojeni nepokretni grad). */
export function deblo(s: number): THREE.Group {
  const g = new THREE.Group(), kora = M('#6b4a2f', { roughness: 0.95 });
  mesh(valjak(0.2, 0.42, 4.2, 6), kora, 0, 2.1, 0, g);
  for (const sx of [-1, 1]) { const b = mesh(valjak(0.08, 0.16, 2.2, 5), kora, sx * 0.55, 4.1, 0, g); b.rotation.z = -sx * 0.7; }
  g.scale.setScalar(s);
  return g;
}
