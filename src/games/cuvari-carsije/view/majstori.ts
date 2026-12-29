/**
 * Crtanje tornjeva: okretanje prema meti, zamah ruke, dim s roštilja, golubovi u letu, odskok pri
 * postavljanju i bljesak nadogradnje. Isti tornjevi s istim nadogradnjama crtaju se zajedno.
 */
import * as THREE from 'three';
import type { Stanje, Toranj, VrstaTornja } from '../logic/types';
import { type Cestice, SLIKA } from './cestice';
import { hsh } from './kit';
import { U } from './materijal';
import { type Krugovi, OBLIK } from './krugovi';
import { type Gomila, MIRUJE, type Pokret } from './spoji';
import { BOJA_TORNJA, type ModelTornja, golubModel, kljucTornja, napraviToranj } from './tornjevi';

interface Pamti { model: ModelTornja; kljuc: string; ugao: number; zamah: number; /** Sekunde od postavljanja ili nadogradnje. */ od: number; novi: boolean; iskra: number; faza: number }

const ZAMAH = 0.32;
const OBRIS = '#fff2d2';
const _m = new THREE.Matrix4(), _g = new THREE.Matrix4(), _r = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/** Iz čega se šta diže (u prostoru okretnog dijela, prije uvećanja): roštilj, šporet. */
const PARA: Partial<Record<VrstaTornja, { x: number; y: number; z: number; boja: string; svakih: number; r: number; nepokretno?: boolean }>> = {
  cevabdzija: { x: 0, y: 1.2, z: 0.55, boja: '#e4ded6', svakih: 0.2, r: 1 },
  sebilj: { x: 0, y: 1.2, z: 3.8, boja: '#bfe9f7', svakih: 0.5, r: 0.5, nepokretno: true },
};

export class Majstori {
  private stanja = new Map<number, Pamti>();
  private pokret: Pokret = { ...MIRUJE };
  private svjetlina = new THREE.Color();
  nisko = false;

  constructor(private gomila: Gomila, private krugovi: Krugovi, private cestice: Cestice) { gomila.dodaj('golub', golubModel(), true, 48); }

  /** Toranj je bacio nešto. */
  napad(id: number): void { const a = this.stanja.get(id); if (a) a.zamah = ZAMAH; }

  /** Suvenirnicama je stigla zarada: zlatni bljesak, prsten i odskok. */
  zarada(st: Stanje): void {
    for (const tw of st.tornjevi) {
      const a = this.stanja.get(tw.id);
      if (tw.vrsta === 'suvenirnica' && a) { a.od = 0; a.novi = false; this.docek(tw, false); }
    }
  }

  crtaj(st: Stanje, t: number, dt: number, stvarno: number): void {
    // tornjevi su malo svjetliji od svega oko sebe, noću i više
    this.svjetlina.setScalar(1.1 + U.uNoc.value * 0.45);
    const zivi = new Set<number>();
    for (const tw of st.tornjevi) { zivi.add(tw.id); this.toranj(tw, t, dt, stvarno); }
    for (const id of this.stanja.keys()) if (!zivi.has(id)) this.stanja.delete(id);
  }

  private toranj(tw: Toranj, t: number, dt: number, stvarno: number): void {
    const kljuc = kljucTornja(tw.vrsta, tw.grane);
    let a = this.stanja.get(tw.id);
    if (!a || a.kljuc !== kljuc) {
      const model = napraviToranj(tw.vrsta, tw.grane), ob = { ivica: OBRIS, kroz: BOJA_TORNJA[tw.vrsta] };
      this.gomila.dodaj(`T:${kljuc}:s`, model.stat, true, 4, ob);
      if (model.okret) this.gomila.dodaj(`T:${kljuc}:t`, model.okret, true, 4, ob);
      const novi = !a;
      a = { model, kljuc, ugao: a?.ugao ?? Math.atan2(-tw.x, -tw.z), zamah: 0, od: 0, novi, iskra: 0, faza: hsh(tw.id) * 6 };
      this.stanja.set(tw.id, a);
      this.docek(tw, novi);
    }
    a.od += stvarno;
    if (tw.punjenje > 0 || tw.vrsta === 'golubar') { const d = ((((tw.ugao - a.ugao) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI; a.ugao += d * Math.min(1, dt * 10); }
    const u = a.zamah > 0 ? 1 - a.zamah / ZAMAH : 0, zam = Math.sin(Math.PI * u);
    a.zamah = Math.max(0, a.zamah - dt);

    // odskok: padne na mjesto i spljošti se, ili (nadogradnja) kratko naraste
    let sy = 1, sx = 1, y = 0;
    const v = a.od / 0.45;
    if (v < 1) {
      const o = Math.exp(-3.5 * v) * Math.cos(v * 13);
      if (a.novi) { sy = 1 - o * 0.3; sx = 1 + o * 0.16; y = Math.max(0, 1 - v * 5) * 5; } else { sy = 1 + o * 0.14; sx = 1 + o * 0.1; }
    }
    const S = a.model.skala, omama = tw.omamljen > 0;
    _g.compose(_p.set(tw.x, y, tw.z), _q.identity(), _s.set(S * sx, S * sy, S * sx));
    this.gomila.postavi(`T:${kljuc}:s`, _g, MIRUJE, this.svjetlina);
    if (a.model.okret && a.model.okretM) {
      const k = this.pokret; Object.assign(k, MIRUJE);
      k.faza = t * 1.8 + a.faza; k.rukaL = Math.sin(t * 1.7 + a.faza) * 0.1;
      // ruka se zabaci pa izbaci naprijed
      k.rukaD = a.zamah > 0 ? -2.6 * Math.sin(Math.PI * Math.min(1, u * 1.15)) : Math.sin(t * 2.1 + a.faza) * 0.12;
      // Harmonikaš drži harmoniku objema rukama, pa se samo njiše u ritmu
      const svira = tw.vrsta === 'harmonikas';
      if (svira) { k.rukaL = Math.sin(t * 5 + a.faza) * 0.14; k.rukaD = -k.rukaL; }
      const skok = tw.vrsta === 'nana' ? zam * 0.55 : tw.vrsta === 'cevabdzija' ? zam * 0.05 : zam * 0.12;
      _r.compose(_p.set(0, skok, 0), _q.setFromEuler(_e.set(tw.vrsta === 'nana' ? zam * 0.22 : 0, a.ugao, omama ? Math.sin(t * 30) * 0.06 : svira ? Math.sin(t * 2.5 + a.faza) * 0.07 : 0, 'YXZ')), _s.setScalar(1));
      _m.multiplyMatrices(_g, a.model.okretM).multiply(_r);
      this.gomila.postavi(`T:${kljuc}:t`, _m, k, this.svjetlina);
    } else _m.copy(_g);
    // golubovi u krugu iznad golubarnika
    for (let i = 0; i < a.model.golubova; i++) {
      const f = t * 0.9 + (i * Math.PI * 2) / a.model.golubova, r = 8.5 + Math.sin(t * 0.7 + i * 2) * 1.6, k = this.pokret;
      Object.assign(k, MIRUJE); k.faza = t * 15 + i * 1.7; k.zamah = Math.sin(t * 0.8 + i * 1.3) > 0.55 ? 0.12 : 0.75;
      _r.compose(_p.set(tw.x + Math.sin(f) * r, 19.5 + Math.sin(t * 2 + i) * 1.4, tw.z - 0.8 + Math.cos(f) * r), _q.setFromEuler(_e.set(0, f + Math.PI / 2, 0.3, 'YXZ')), _s.setScalar(2.2));
      this.gomila.postavi('golub', _r, k);
    }
    // dok Harmonikaš svira, iznad harmonike se dižu note
    if (tw.vrsta === 'harmonikas' && tw.punjenje > 0) for (let i = 0; i < 3; i++) {
      const f = (t * 0.55 + i / 3) % 1, w = t * 1.6 + i * 2.1;
      _r.compose(_p.set(tw.x + Math.sin(w) * (3 + f * 3), 8 + f * 9, tw.z + 1 + Math.cos(w) * 2), _q.setFromEuler(_e.set(0, Math.sin(t * 3 + i) * 0.5, 0, 'YXZ')), _s.setScalar(1.5 * Math.sin(Math.PI * Math.min(1, f * 1.15 + 0.05))));
      this.gomila.postavi('pr:nota', _r);
    }
    // „Krug od bakra“: tacne se vrte i kruže oko Kazandžije
    for (let i = 0; i < a.model.tacni; i++) {
      const f = -t * 2.6 + (i * Math.PI * 2) / a.model.tacni, r = 12.5 + Math.sin(t * 2.2 + i * Math.PI) * 2;
      _r.compose(_p.set(tw.x + Math.sin(f) * r, 4.6 + Math.sin(t * 3 + i * 2) * 0.7, tw.z + Math.cos(f) * r), _q.setFromEuler(_e.set(0.22, t * 13 + i, 0, 'YXZ')), _s.setScalar(1.25));
      this.gomila.postavi('pr:tacna', _r);
    }
    if (this.nisko) this.krugovi.postavi(tw.x + 1, tw.z + 0.8, S * 6.2, '#1c1420', 0.5, OBLIK.sjenka, 0.3);
    // para i dim
    const pr = PARA[tw.vrsta];
    if (pr && dt > 0 && (a.iskra -= dt) <= 0) {
      a.iskra = pr.svakih * (this.nisko ? 2.5 : 1) * (0.8 + this.cestice.r() * 0.5);
      const c = this.cestice, M = pr.nepokretno ? _g : _m; _p.set(pr.x + (c.r() - 0.5) * 0.7, pr.y, pr.z).applyMatrix4(M);
      if (tw.vrsta === 'cevabdzija') {
        c.dodaj({ x: _p.x, y: _p.y, z: _p.z, vx: 0.8, vy: 4.2, otpor: 0.5, traje: 1.5, r0: 0.6 * pr.r, r1: 2.6 * pr.r, boja: pr.boja, slika: SLIKA.dim, a: 0.5, vokret: 0.4 });
        if (a.zamah > 0 || tw.grane[1] > 0) c.dodaj({ x: _p.x, y: _p.y, z: _p.z, vx: (c.r() - 0.5) * 4, vy: 5, vz: (c.r() - 0.5) * 4, g: 6, traje: 0.6, r0: 0.35, r1: 0.1, boja: '#ff9a3a', slika: SLIKA.iskra, sjaj: 1 });
      } else c.dodaj({ x: _p.x, y: _p.y, z: _p.z, vx: (c.r() - 0.5) * 2, vy: 2.5, g: 14, traje: 0.5, r0: pr.r, r1: pr.r * 0.6, boja: pr.boja, slika: SLIKA.kap, okret: 0, a: 0.8 });
    }
  }

  /** Prašina kad se toranj spusti; zvjezdice i prsten kad se nadogradi. */
  private docek(tw: Toranj, novi: boolean): void {
    const c = this.cestice, n = this.nisko ? 7 : 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, r = 6.5;
      if (novi) c.dodaj({ x: tw.x + Math.sin(a) * r, y: 0.7, z: tw.z + Math.cos(a) * r, vx: Math.sin(a) * 9, vz: Math.cos(a) * 9, vy: 1.5, otpor: 3.5, t: -0.12, traje: 0.7, r0: 1.1, r1: 3.2, boja: '#e9dcc4', slika: SLIKA.prah, a: 0.85 });
      else c.dodaj({ x: tw.x + Math.sin(a) * r * 0.8, y: 1 + c.r() * 7, z: tw.z + Math.cos(a) * r * 0.8, vx: Math.sin(a) * 5, vz: Math.cos(a) * 5, vy: 11 + c.r() * 8, g: 18, traje: 0.95, r0: 1.1, r1: 0.3, boja: i % 3 ? '#ffd45a' : '#fff4c8', slika: i % 2 ? SLIKA.zvijezda : SLIKA.iskra, vokret: 5, sjaj: 0.55 });
    }
  }

  /** Svjetlo na tlu oko svakog tornja u boji vrste (zasvijetli kad baci) i prsten nadogradnje koji se širi. */
  prstenovi(st: Stanje): void {
    for (const tw of st.tornjevi) {
      const a = this.stanja.get(tw.id), u = a ? a.zamah / ZAMAH : 0;
      this.krugovi.postavi(tw.x, tw.z, 15, '#ffeec4', 0.42, OBLIK.sjenka, 0.3);
      this.krugovi.postavi(tw.x, tw.z, 8.6 + u * 1.6, BOJA_TORNJA[tw.vrsta], tw.omamljen > 0 ? 0.25 : 0.75 + u * 0.5, OBLIK.prsten, 0.36);
      if (a && !a.novi && a.od < 0.6) { const u = a.od / 0.6; this.krugovi.postavi(tw.x, tw.z, 5 + 9 * Math.sqrt(u), '#ffd45a', 0.95 * (1 - u), OBLIK.prsten); }
    }
  }

  ocisti(): void { this.stanja.clear(); }
}
