/** Golubovi na trgu: kljucaju po tlu, a kad im neko priđe, dignu se, naprave krug i vrate. */
import * as THREE from 'three';
import type { Stanje } from '../logic/types';
import { mozeToranj } from '../maps/tlo';
import type { Mapa } from '../maps/types';
import { hsh, uzDetalj } from './kit';
import { type Gomila, MIRUJE, type Pokret, spoji } from './spoji';
import { pigeon } from './tornjevi';

interface Ptica { x: number; z: number; ugao: number; f: number }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const TRAJE_LET = 6;

export class Ptice {
  private jata: { x: number; z: number; let: number; ptice: Ptica[] }[] = [];
  private pokret: Pokret = { ...MIRUJE };

  constructor(private gomila: Gomila, mapa: Mapa) {
    gomila.dodaj('golub-sjedi', uzDetalj(0.6, () => spoji(pigeon(false))), true, 32);
    // na trgu kod Sebilja, inače kod dva fenjera
    const mjesta = mapa.znamenitosti.length ? mapa.znamenitosti.slice(0, 1).map((z) => [z.x + 9, z.z + 6]) : mapa.fenjeri.slice(3, 5);
    mjesta.forEach(([x, z], j) => {
      const ptice: Ptica[] = [];
      // samo na slobodno tlo: ne u zgradu, na put ni u drvo
      for (let i = 0; i < 60 && ptice.length < 9; i++) {
        const a = hsh(i + j * 90) * 6.28, r = 1 + Math.sqrt(hsh(i * 1.7 + 3 + j)) * 8, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
        if (mozeToranj(mapa, px, pz, 1.3)) ptice.push({ x: px, z: pz, ugao: hsh(i + 7) * 6.28, f: hsh(i + 11) * 6 });
      }
      this.jata.push({ x, z, let: 0, ptice });
    });
  }

  crtaj(st: Stanje, t: number, dt: number): void {
    const k = this.pokret;
    for (const j of this.jata) {
      const blizu = st.protivnici.some((p) => Math.hypot(p.x - j.x, p.z - j.z) < 15) || st.tornjevi.some((w) => Math.hypot(w.x - j.x, w.z - j.z) < 9);
      if (j.let > 0) { j.let -= dt; if (blizu && j.let < 1.2) j.let += TRAJE_LET - 2; } else if (blizu) j.let = TRAJE_LET;
      const u = TRAJE_LET - j.let, vis = j.let <= 0 ? 0 : Math.min(1, u / 1.2) * Math.min(1, j.let / 1.2), g = vis * vis * (3 - 2 * vis);
      j.ptice.forEach((p, i) => {
        Object.assign(k, MIRUJE);
        if (g > 0.001) {
          const a = t * 1.1 + i * 0.35, R = 13 + (i % 3) * 2;
          const x = p.x + (j.x + Math.sin(a) * R - p.x) * g, z = p.z + (j.z + Math.cos(a) * R - p.z) * g;
          k.faza = t * 18 + p.f; k.zamah = 0.8;
          this.gomila.postavi('golub', _m.compose(_p.set(x, 0.2 + g * (13 + (i % 4)), z), _q.setFromEuler(_e.set(0, a + Math.PI / 2, 0.25 * g, 'YXZ')), _s.setScalar(1.7)), k);
        } else {
          const kljuca = Math.max(0, Math.sin(t * 1.3 + p.f * 3)) > 0.6 ? Math.abs(Math.sin(t * 9 + p.f)) * 0.5 : 0;
          this.gomila.postavi('golub-sjedi', _m.compose(_p.set(p.x, 0.1, p.z), _q.setFromEuler(_e.set(kljuca, p.ugao + Math.sin(t * 0.4 + p.f) * 0.8, 0, 'YXZ')), _s.setScalar(1.6)));
        }
      });
    }
  }
}
