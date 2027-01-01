/**
 * Velike šahovske figure (toranj Šahisti): modeli za toranj i za put, i njihov prikaz na putu. Figura padne s visine na
 * svoje mjesto, zanjiše se kad je neko pogodi, a na kraju se prevrne. Dama šeta putem, a za „Šah-mat“ s neba padne kralj.
 * Gdje su figure, zna logika; ovdje se samo crtaju.
 */
import * as THREE from 'three';
import { polozajDame } from '../logic/igra';
import { polozaj, stazeMape } from '../logic/put';
import { statTornja, statistika } from '../logic/statistika';
import type { Figura, Stanje, Toranj } from '../logic/types';
import { type Cestice, SLIKA } from './cestice';
import { M, gold, kapsula, kugla, kupa, mesh, obruc, sitno, strug, uzDetalj, valjak } from './kit';
import { type Krugovi, OBLIK } from './krugovi';
import { type Gomila, MIRUJE, spoji } from './spoji';

export const VRSTE_FIGURA = ['pjesak', 'top', 'lovac', 'skakac', 'dama', 'kralj'] as const;
export type VrstaFigure = (typeof VRSTE_FIGURA)[number];

const bijelo = () => M('#f6ead0', { roughness: 0.4 });
const crno = () => M('#3a2a2c', { roughness: 0.4 });

/** Okruglo tijelo figure iz profila [poluprečnik, visina]. */
const tijelo = (g: THREE.Object3D, mat: THREE.Material, profil: [number, number][]) => mesh(strug(profil), mat, 0, 0, 0, g);

/** Figura visoka oko 1 (pješak) do 1,6 (dama), stoji na y = 0 i gleda prema +z. */
export function figura(vrsta: VrstaFigure, tamna = false): THREE.Group {
  const g = new THREE.Group(), m = tamna ? crno() : bijelo();
  const stopa: [number, number][] = [[0.38, 0], [0.38, 0.1], [0.24, 0.24]];
  switch (vrsta) {
    case 'pjesak':
      tijelo(g, m, [...stopa, [0.14, 0.55], [0.25, 0.62], [0.12, 0.7]]);
      mesh(kugla(0.22, 14, 10), m, 0, 0.84, 0, g);
      break;
    case 'top':
      tijelo(g, m, [...stopa, [0.21, 0.72], [0.34, 0.84], [0.34, 1.0], [0, 1.0]]);
      for (let k = 0; k < 5; k++) { const a = (k * Math.PI * 2) / 5, b = mesh(new THREE.BoxGeometry(0.2, 0.17, 0.12), m, Math.sin(a) * 0.27, 1.08, Math.cos(a) * 0.27, g); b.rotation.y = a; }
      break;
    case 'lovac':
      tijelo(g, m, [...stopa, [0.14, 0.72], [0.26, 0.8], [0.14, 0.88]]);
      mesh(kugla(0.23, 14, 10), m, 0, 1.08, 0, g).scale.y = 1.35;
      mesh(kugla(0.07, 8, 6), m, 0, 1.43, 0, g);
      sitno(mesh(new THREE.BoxGeometry(0.06, 0.26, 0.2), tamna ? bijelo() : crno(), 0.09, 1.18, 0.14, g)).rotation.z = -0.6;
      break;
    case 'skakac': {
      tijelo(g, m, [...stopa, [0.24, 0.36], [0, 0.36]]);
      // konjska glava iz profila: [naprijed, gore]
      const p: [number, number][] = [[-0.22, 0.3], [0.24, 0.3], [0.13, 0.62], [0.42, 0.66], [0.46, 0.82], [0.22, 1.05], [0.12, 1.28], [0.02, 1.12], [-0.2, 0.98], [-0.31, 0.68]];
      const o = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.26, bevelEnabled: false });
      const k = mesh(o, m, -0.13, 0, 0, g); k.rotation.y = -Math.PI / 2; k.position.x = 0.13;
      const oko = tamna ? bijelo() : crno();
      for (const s of [-1, 1]) sitno(mesh(kugla(0.045, 8, 6), oko, s * 0.13, 0.94, 0.17, g));
      for (let i = 0; i < 3; i++) sitno(mesh(new THREE.BoxGeometry(0.1, 0.13, 0.14), oko, 0, 1.0 - i * 0.2, -0.2 - i * 0.04, g));
      break;
    }
    case 'dama':
    case 'kralj': {
      tijelo(g, m, [[0.42, 0], [0.42, 0.1], [0.28, 0.26], [0.15, 0.85], [0.3, 0.95], [0.17, 1.03], [0.3, 1.34], [0, 1.34]]);
      for (const [y, r] of [[0.14, 0.41], [0.97, 0.29]]) { const o = mesh(obruc(r, 0.035, 6, 18), gold(), 0, y, 0, g); o.rotation.x = Math.PI / 2; }
      if (vrsta === 'kralj') {
        mesh(new THREE.BoxGeometry(0.09, 0.36, 0.09), gold(), 0, 1.54, 0, g); mesh(new THREE.BoxGeometry(0.26, 0.09, 0.09), gold(), 0, 1.57, 0, g);
      } else {
        for (let k = 0; k < 7; k++) { const a = (k * Math.PI * 2) / 7; mesh(kupa(0.08, 0.24, 5), gold(), Math.sin(a) * 0.25, 1.42, Math.cos(a) * 0.25, g); }
        mesh(kugla(0.13, 10, 8), M('#e0304a', { roughness: 0.3 }), 0, 1.42, 0, g);
      }
      break;
    }
  }
  return g;
}

/** Savjetnik: penzioner iz publike, jednostavan jer ih uz put može biti mnogo. Visok oko 1,8 i gleda prema +z. */
export function savjetnik(jakna = '#5f7486'): THREE.Group {
  const g = new THREE.Group(), j = M(jakna), koza = M('#e8b48c', { roughness: 0.6 });
  mesh(valjak(0.2, 0.17, 0.62, 8), M('#4a4540'), 0, 0.31, 0, g);
  mesh(kapsula(0.27, 0.34, 3, 9), j, 0, 0.95, 0, g).scale.z = 0.8;
  mesh(kugla(0.24, 11, 8), koza, 0, 1.53, 0, g);
  const kapa = mesh(valjak(0.26, 0.3, 0.1, 11), M('#39424a', { roughness: 0.9 }), 0, 1.74, 0.03, g); kapa.rotation.x = 0.1;
  sitno(mesh(kugla(0.07, 7, 5), M('#eeeae2'), 0, 1.45, 0.21, g)).scale.x = 1.9;
  // jedna ruka na leđima, druga pokazuje gdje je trebalo igrati
  const r = mesh(kapsula(0.075, 0.42, 2, 7), j, 0.3, 1.18, 0.22, g); r.rotation.x = -1.35;
  sitno(mesh(kugla(0.085, 7, 5), koza, 0.3, 1.25, 0.5, g));
  return g;
}

/** Koja figura stoji na putu, po nadogradnjama njenog tornja: jača grana odlučuje. */
export function vrstaNaPutu([a, b]: readonly [number, number]): VrstaFigure {
  if (b >= 2 && b > a) return 'skakac';
  return a >= 3 ? 'lovac' : a >= 2 ? 'top' : b >= 2 ? 'skakac' : 'pjesak';
}

const VELICINA = 4.7, DAMA = 6.6, KRALJ = 9;
/** Padne na mjesto za toliko sekundi; prevrće se; kralj za „Šah-mat“ pada, stoji i prevrne se. */
const PAD = 0.28, PREVRTANJE = 0.75, MAT = 1.5;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _n = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _osa = new THREE.Vector3();

interface Pamti { od: number; ostalo: number; udar: number; ugao: number; vrsta: VrstaFigure }

export class Figure {
  private stanja = new Map<number, Pamti>();
  private padaju: { x: number; z: number; ugao: number; vrsta: VrstaFigure; t: number }[] = [];
  private mat_: { x: number; z: number; t: number } | null = null;
  nisko = false;

  constructor(private gomila: Gomila, private krugovi: Krugovi, private c: Cestice) {
    uzDetalj(0.5, () => {
      for (const v of VRSTE_FIGURA) gomila.dodaj(`fig:${v}`, spoji(this.umotaj(figura(v, v === 'kralj'))), true, v === 'dama' || v === 'kralj' ? 2 : 12, { ivica: v === 'kralj' ? '#ffd45a' : '#4a2c1a' });
      ['#5f7486', '#8a5a4a'].forEach((b, i) => gomila.dodaj(`fig:savjetnik${i}`, spoji(this.umotaj(savjetnik(b))), false, 12));
    });
  }

  private umotaj(g: THREE.Object3D): THREE.Group { const o = new THREE.Group(); o.add(g); return o; }

  /** Figura je udarila posljednjeg: prevrne se, osim kad je skočila dalje (tada leti kao projektil). */
  pala(id: number, x: number, z: number, skocila: boolean): void {
    const a = this.stanja.get(id);
    if (a && !skocila) this.padaju.push({ x, z, ugao: a.ugao, vrsta: a.vrsta, t: 0 });
    this.prah(x, z, 5);
  }

  /** „Šah-mat“: crni kralj s neba. */
  mat(x: number, z: number): void { this.mat_ = { x, z, t: 0 }; }

  private prah(x: number, z: number, n: number): void {
    const c = this.c;
    for (let i = 0; i < (this.nisko ? n / 2 : n); i++) {
      const a = i * 2.4 + x;
      c.dodaj({ x: x + Math.sin(a), y: 0.8, z: z + Math.cos(a), vx: Math.sin(a) * 7, vz: Math.cos(a) * 7, vy: 2.5, otpor: 4, traje: 0.45, r0: 0.9, r1: 2.3, boja: '#efe2c6', slika: SLIKA.prah, a: 0.75 });
    }
  }

  private stavi(kljuc: string, x: number, y: number, z: number, ugao: number, v: number, nagib = 0, sy = 1): void {
    _q.setFromEuler(_e.set(0, ugao, 0));
    if (nagib) _q.premultiply(_n.setFromAxisAngle(_osa.set(Math.cos(ugao), 0, -Math.sin(ugao)), nagib)); // naprijed, oko svoje stope
    this.gomila.postavi(`fig:${kljuc}`, _m.compose(_p.set(x, y, z), _q, _s.set(v * (2 - sy), v * sy, v * (2 - sy))), MIRUJE);
  }

  crtaj(st: Stanje, t: number, dt: number, odabran: number | null): void {
    const tornjevi = new Map(st.tornjevi.map((w) => [w.id, w])), zivi = new Set<number>();
    for (const g of st.figure) { zivi.add(g.id); this.jedna(st, g, tornjevi.get(g.toranj), t, dt, odabran); }
    for (const id of this.stanja.keys()) if (!zivi.has(id)) this.stanja.delete(id);
    for (const w of st.tornjevi) if (!w.odnesen) this.dama(st, w, t, dt);

    this.padaju = this.padaju.filter((p) => (p.t += dt) < PREVRTANJE);
    for (const p of this.padaju) {
      const u = p.t / PREVRTANJE, pad = Math.min(1, u * 1.9), kraj = Math.min(1, (1 - u) * 4);
      this.stavi(p.vrsta, p.x, 0, p.z, p.ugao, VELICINA * kraj, -Math.PI * 0.5 * pad * pad);
    }
    const k = this.mat_;
    if (k) {
      const prije = k.t; k.t += dt;
      const u = Math.min(1, k.t / 0.25);
      if (prije < 0.25 && k.t >= 0.25) this.prah(k.x, k.z, 18);
      const pao = Math.max(0, Math.min(1, (k.t - 0.55) / 0.4));
      this.krugovi.postavi(k.x, k.z, 5 + 9 * u, '#ffd45a', 1 - k.t / MAT, OBLIK.prsten, 0.45);
      this.stavi('kralj', k.x, 46 * (1 - u * u), k.z, 0.5, KRALJ * Math.min(1, (MAT - k.t) * 5), Math.PI * 0.5 * pao * pao);
      if (k.t >= MAT) this.mat_ = null;
    }
  }

  private jedna(st: Stanje, g: Figura, tw: Toranj | undefined, t: number, dt: number, odabran: number | null): void {
    if (!tw) return;
    const vrsta = vrstaNaPutu(tw.grane);
    let a = this.stanja.get(g.id);
    if (!a) {
      // gleda prema onima koji dolaze
      a = { od: 0, ostalo: g.ostalo, udar: 0, ugao: polozaj(stazeMape(st.mapa)[g.put], g.s).ugao + Math.PI, vrsta };
      this.stanja.set(g.id, a);
    }
    a.vrsta = vrsta;
    const prije = a.od; a.od += dt;
    if (g.ostalo < a.ostalo) { a.ostalo = g.ostalo; a.udar = 0.4; }
    a.udar = Math.max(0, a.udar - dt);
    const u = Math.min(1, a.od / PAD), slijece = a.od - PAD;
    if (prije < PAD && slijece >= 0 && dt > 0) this.prah(g.x, g.z, 4);
    const o = slijece >= 0 && slijece < 0.4 ? Math.exp(-9 * slijece) * Math.cos(slijece * 26) * 0.28 : 0;
    this.stavi(vrsta, g.x, 15 * (1 - u * u), g.z, a.ugao, VELICINA, a.udar > 0 ? Math.sin(a.udar * 40) * a.udar * 0.7 : 0, 1 - o);
    this.krugovi.postavi(g.x, g.z, 2.9, odabran === tw.id ? '#ffd45a' : '#fff3d6', odabran === tw.id ? 1 : 0.6, OBLIK.prsten, 0.34);
    if (statTornja(tw).savjetnici && u >= 1) {
      // stoji uz rub puta, pa maše rukom prema figuri
      const strana = g.id % 2 ? 1 : -1, x = g.x + Math.cos(a.ugao) * 3.7 * strana, z = g.z - Math.sin(a.ugao) * 3.7 * strana;
      this.stavi(`savjetnik${g.id % 2}`, x, Math.abs(Math.sin(t * 4 + g.id)) * 0.25, z, Math.atan2(g.x - x, g.z - z) + Math.sin(t * 3 + g.id * 2) * 0.25, 3.5 * Math.min(1, slijece * 5));
    }
  }

  /** Dama poskakuje putem; iza nje ostaju zlatne iskre. */
  private dama(st: Stanje, tw: Toranj, t: number, dt: number): void {
    const d = statistika('sahisti', tw.grane).dama;
    if (tw.vrsta !== 'sahisti' || !d || st.faza !== 'talas') return;
    const q = polozajDame(st, tw, d.brzina), hod = t * 7 + tw.id, c = this.c;
    this.krugovi.postavi(q.x, q.z, d.domet, '#ffd45a', 0.95, OBLIK.prsten, 0.36);
    this.krugovi.postavi(q.x, q.z, 3.6, '#1c1420', 0.45, OBLIK.sjenka, 0.34);
    this.stavi('dama', q.x, Math.abs(Math.sin(hod)) * 1.1, q.z, q.ugao, DAMA, Math.sin(hod * 2) * 0.07);
    if (dt > 0 && !this.nisko && c.r() > 0.72) c.dodaj({ x: q.x + (c.r() - 0.5) * 3, y: 1 + c.r() * 7, z: q.z + (c.r() - 0.5) * 3, vy: 2, traje: 0.7, r0: 0.8, r1: 0.1, boja: '#ffe08a', slika: SLIKA.zvijezda, sjaj: 0.9, vokret: 5 });
  }

  ocisti(): void { this.stanja.clear(); this.padaju = []; this.mat_ = null; }
}
