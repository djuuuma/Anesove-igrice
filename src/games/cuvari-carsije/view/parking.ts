/**
 * Veliki pauk i tornjevi na parkingu: podignut toranj odleti na platformu bossa i vozi se na njoj dok
 * boss ne uzme sljedeći, a na njegovom mjestu ostane plavi znak „P“ s cijenom (dodir otvara panel).
 * Pred sam zahvat oko tornja koji je na redu steže se narandžast krug.
 */
import * as THREE from 'three';
import { CIJENA_PARKINGA, PROTIVNICI } from '../data/protivnici';
import { zaParking } from '../logic/igra';
import type { Stanje, Toranj } from '../logic/types';
import { M, RB, mesh, naljepnica, sitno, textTex, uzDetalj, valjak } from './kit';
import { type Krugovi, OBLIK } from './krugovi';
import type { Protivnici } from './protivnici';
import { type Gomila, MIRUJE, type Model, spoji } from './spoji';
import { kljucTornja, napraviToranj } from './tornjevi';

/** Koliko traje let na platformu (s) i koliko prije zahvata se krug steže. */
const LET = 1.1, NAJAVA = 3;
/** Sredina platforme u jedinicama modela bossa i veličina tornja na njoj. */
const PLATFORMA = new THREE.Vector3(0, 1.41, -1.55), NA_PLATFORMI = 0.66;
const ZNAK = 'znak-parking';
const _g = new THREE.Matrix4(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _k = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/** Saobraćajni znak „P“ okrenut kameri, a ispod njega cijena. */
function znakParking(): Model {
  const g = new THREE.Group();
  mesh(valjak(0.22, 0.26, 5.4, 8), M('#d9dee3', { metalness: 0.4 }), 0, 2.7, 0, g);
  mesh(valjak(1.1, 1.3, 0.35, 12), M('#4a4f57'), 0, 0.17, 0, g);
  const p = new THREE.Group(); p.position.set(0, 8, 0); p.rotation.x = -0.5; g.add(p);
  mesh(RB(6.2, 6.2, 0.5, 0.2), M('#ffffff', { roughness: 0.4 }), 0, 0, 0, p);
  mesh(RB(5.6, 5.6, 0.56, 0.2), M('#1c5fe0', { roughness: 0.4 }), 0, 0, 0, p);
  sitno(mesh(new THREE.PlaneGeometry(5.2, 5.2), naljepnica(textTex('P', 96, 96, null, '#ffffff', 92), '#1c5fe0'), 0, 0, 0.29, p));
  mesh(RB(8.4, 2.6, 0.5, 0.2), M('#ffd21f', { roughness: 0.4 }), 0, -4.4, 0.1, p);
  sitno(mesh(new THREE.PlaneGeometry(8, 2), naljepnica(textTex(`${CIJENA_PARKINGA} KM`, 256, 64, null, '#1d1d1b', 60), '#ffd21f'), 0, -4.4, 0.36, p));
  return spoji(g);
}

interface Let { od: number; t: number; x: number; z: number }

export class Parking {
  private odneseni = new Map<number, Let>();

  constructor(private gomila: Gomila, private krugovi: Krugovi, private protivnici: Protivnici) { gomila.dodaj(ZNAK, uzDetalj(0.5, znakParking), true, 4, { ivica: '#fff2d2' }); }

  /** Boss `od` je upravo podigao toranj. */
  odnio(od: number, tw: Toranj): void {
    // na platformu stane jedan: onaj od prije je već na parkingu
    for (const l of this.odneseni.values()) if (l.od === od) l.od = 0;
    this.odneseni.set(tw.id, { od, t: 0, x: tw.x, z: tw.z });
  }

  crtaj(st: Stanje, t: number, dt: number): void {
    for (const p of st.protivnici) {
      const o = PROTIVNICI[p.vrsta].odnosi;
      if (!o || p.tajmer > NAJAVA) continue;
      const tw = zaParking(st, p, o), u = p.tajmer / NAJAVA;
      if (tw) this.krugovi.postavi(tw.x, tw.z, 7.5 + u * 7, '#ff6a1a', 0.7 + Math.sin(t * 12) * 0.3, OBLIK.isprekidan, 0.38);
    }
    for (const tw of st.tornjevi) {
      if (!tw.odnesen) { this.odneseni.delete(tw.id); continue; }
      let l = this.odneseni.get(tw.id);
      if (!l) { l = { od: 0, t: LET, x: tw.x, z: tw.z }; this.odneseni.set(tw.id, l); }
      l.t += dt;
      const s = 1 + Math.sin(t * 3 + tw.id) * 0.04;
      this.krugovi.postavi(tw.x, tw.z, 7.2, '#ff9a3c', 0.9, OBLIK.isprekidan, 0.36);
      this.gomila.postavi(ZNAK, _m.compose(_p.set(tw.x, 0, tw.z), _q.identity(), _s.setScalar(s * Math.min(1, l.t * 3))));
      const b = l.od ? this.protivnici.poza(l.od) : null;
      if (b) this.nosi(tw, l, b, t); else l.od = 0; // boss je pao ili prošao: toranj je na parkingu
    }
    if (this.odneseni.size) for (const id of this.odneseni.keys()) if (!st.tornjevi.some((x) => x.id === id)) this.odneseni.delete(id);
  }

  /** Toranj u zraku ili na platformi bossa. */
  private nosi(tw: Toranj, l: Let, b: { x: number; y: number; z: number; ugao: number; skala: number }, t: number): void {
    const model = napraviToranj(tw.vrsta, tw.grane), kljuc = kljucTornja(tw.vrsta, tw.grane);
    const u = Math.min(1, l.t / LET), v = u * u * (3 - 2 * u), njise = u < 1 ? Math.sin(l.t * 11) * 0.16 * (1 - u) : Math.sin(t * 9) * 0.015;
    _q.setFromEuler(_e.set(0, b.ugao, 0));
    _p.copy(PLATFORMA).multiplyScalar(b.skala).applyQuaternion(_q);
    _p.set(l.x + (b.x + _p.x - l.x) * v, (b.y + _p.y) * v + Math.sin(Math.PI * v) * 12, l.z + (b.z + _p.z - l.z) * v);
    _k.identity().slerp(_q, v).multiply(new THREE.Quaternion().setFromEuler(_e.set(njise, 0, njise * 0.7)));
    _g.compose(_p, _k, _s.setScalar(model.skala * (1 + (NA_PLATFORMI - 1) * v)));
    this.gomila.postavi(`T:${kljuc}:s`, _g, MIRUJE);
    if (model.okret && model.okretM) this.gomila.postavi(`T:${kljuc}:t`, _m.multiplyMatrices(_g, model.okretM), { ...MIRUJE, faza: t * 2, rukaL: -2.4 + Math.sin(t * 13) * 0.3, rukaD: -2.4 + Math.cos(t * 13) * 0.3 }); // maše rukama
  }

  ocisti(): void { this.odneseni.clear(); }
}
