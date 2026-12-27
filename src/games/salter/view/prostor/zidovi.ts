import * as THREE from 'three';
import type { MjestoId } from '../../ugovor';
import { platno } from '../alat';
import type { Materijali } from '../materijali';
import { POLJE, Y0, type Stil } from './crtezi';

export { DONJI_ZID, stilZa, type Stil } from './crtezi';

export interface Rupa {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Ravan zid na dubini `z` s rupama za prozore. Slika se nastavlja po koordinatama svijeta. */
export function zid(mat: Materijali, mjesto: MjestoId, s: Stil, x0: number, x1: number, y0: number, y1: number, z: number, rupe: readonly Rupa[] = []): THREE.Mesh {
  const o = new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)]);
  for (const r of rupe) o.holes.push(new THREE.Path([new THREE.Vector2(r.x0, r.y0), new THREE.Vector2(r.x0, r.y1), new THREE.Vector2(r.x1, r.y1), new THREE.Vector2(r.x1, r.y0)]));
  const g = new THREE.ShapeGeometry(o);
  const p = g.attributes.position as THREE.BufferAttribute;
  const u = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / POLJE, 1 - (p.getY(i) - Y0) / POLJE);
  const m = new THREE.Mesh(g, mat.zid(mjesto, s));
  m.position.z = z;
  m.receiveShadow = true;
  return m;
}

/** Odsjaj na staklu: kose pruge i otisci prstiju (sabira se sa slikom iza). */
export function materijalOdsjaja(mat: Materijali): THREE.MeshBasicMaterial {
  return mat.alat.materijal('kanc-odsjaj', () => new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55,
    map: mat.alat.tekstura('odsjaj', 512, 512, (g, w, h, r) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      const pruge = platno(128, 128, (a) => {
        a.fillStyle = '#000';
        a.fillRect(0, 0, 128, 128);
        for (const [x, s, j] of [[6, 24, 0.2], [38, 6, 0.14], [100, 16, 0.12]] as const) {
          a.fillStyle = `rgba(225,240,245,${j})`;
          a.beginPath();
          a.moveTo(x + 42, 0);
          a.lineTo(x + 42 + s, 0);
          a.lineTo(x + s - 15, 128);
          a.lineTo(x - 15, 128);
          a.fill();
        }
      });
      // Povećana mala slika je već mekih rubova (filter: blur ne radi u svakom pregledniku).
      g.imageSmoothingQuality = 'high';
      g.drawImage(pruge, 0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        g.save();
        g.translate(r.od(40, 470), r.od(300, 490));
        g.rotate(r.od(-1, 1));
        g.strokeStyle = '#ffffff16';
        for (let q = 2; q < 13; q += 2.4) {
          g.beginPath();
          g.ellipse(0, 0, q * 0.7, q, 0, 0, 7);
          g.stroke();
        }
        g.restore();
      }
    }),
  }));
}
