/**
 * Crtanje protivnika: hod vezan za pređeni put, točkovi i elise, bljesak kad ih pogode, led i vatra,
 * skidanje sloja (kapa i glavni predmet odlete, a sljedeći iskoči), pad (kapa odleti, vozilo se prevrne) i trake
 * zdravlja. Stanje logike se samo čita.
 */
import * as THREE from 'three';
import { PROTIVNICI, zdravljeSloja } from '../data/protivnici';
import { nevidljiv } from '../logic/mete';
import type { Stanje, VrstaProtivnika } from '../logic/types';
import type { Mapa } from '../maps/types';
import { type Cestice, SLIKA } from './cestice';
import { MOST_Y } from './grad';
import { DETALJ_GUZVE, hsh } from './kit';
import { type Krugovi, OBLIK } from './krugovi';
import { HODA, type Lik, OPREMA, kljucModela, napraviOpremu, napraviProtivnike } from './likovi';
import { type Gomila, MIRUJE, type Pokret, trouglova } from './spoji';
import type { Trake } from './trake';
import { ZNAK, ZNAKOVI, type Znak, napraviZnakove, providan } from './znakovi';
import { izaZgrada } from './znamenitosti';

/** Visina „središta“ protivnika iznad tla (gdje ga projektil pogodi). */
export function visinaMete(vrsta: VrstaProtivnika): number {
  if (vrsta === 'dron') return 7.5;
  if (vrsta === 'helikopter') return 13;
  if (vrsta === 'komandir') return 9;
  return vrsta === 'sef' ? 6 : 5;
}

/** Tamni obris odvaja policiju od puta; tornjevi imaju svijetli. */
const OBRIS = { ivica: '#150d18' };
/** Isti model sa šrafiranom siluetom: za protivnika koji ide iza visoke zgrade. */
const IZA = '~iza';
/** Proziran model: protivnik u civilu kojeg niko nije otkrio. Napravi se tek kad zatreba. */
const CIVIL = '~civil';
/**
 * Lakši model, dok je na putu mnogo protivnika: scena ostaje ispod 500.000 trouglova, a na telefonu se razlika ne vidi.
 * Granice su u trouglovima punih modela svih protivnika; razmak čuva da se modeli ne mijenjaju naprijed-nazad.
 */
const LAKO = '~lako';
const GUZVA = { od: 110_000, do: 80_000 };
/** Boja kojom se množi model (led i bljesak rade u sjenčaru). */
const BOJA = {
  bez: new THREE.Color(1, 1, 1), vatra: new THREE.Color(1.3, 0.8, 0.58), oznaka: new THREE.Color(1.25, 0.76, 0.76), sporo: new THREE.Color(0.78, 0.94, 1.12),
};
/** Kako ko hoda: zamah nogu, njihanje u stranu, učestalost koraka, visina poskoka i nagib naprijed. */
interface Hod { zamah: number; njise: number; korak: number; skok: number; nagib: number }
const OBICAN: Hod = { zamah: 0.52, njise: 0.05, korak: 1, skok: 0.07, nagib: 0.04 };
const HOD: Partial<Record<VrstaProtivnika, Hod>> = {
  parking: { zamah: 0.62, njise: 0.07, korak: 1.45, skok: 0.16, nagib: 0.05 }, // skakuće sitnim koracima
  saobracajac: { zamah: 0.75, njise: 0.02, korak: 1, skok: 0.05, nagib: -0.03 }, // maršira ispravljen
  sipa: { zamah: 0.4, njise: 0.03, korak: 0.8, skok: 0.02, nagib: 0.2 }, // šunja se pognut
  dezurni: { zamah: 0.4, njise: 0.17, korak: 0.95, skok: 0.05, nagib: -0.02 }, // gega se
  specijalci: { zamah: 0.34, njise: 0.015, korak: 1.3, skok: 0.03, nagib: 0.05 }, // zbijeno, sitno
  sef: { zamah: 0.45, njise: 0.1, korak: 0.8, skok: 0.05, nagib: -0.09 }, // stomak naprijed
  komandir: { zamah: 0.42, njise: 0.09, korak: 0.6, skok: 0.1, nagib: 0 }, // teški koraci
};

/** Šta prikaz pamti o protivniku između kadrova. */
interface Pamti {
  kljuc: string; lik: Lik; vrsta: VrstaProtivnika; oprema: boolean;
  /** Znakovi dodataka koje nosi, i vidi li se samo kroz proziran model. */
  znakovi: Znak[]; skriven: boolean;
  x: number; y: number; z: number; ugao: number; faza: number; skala: number;
  hp: number; kasni: number; ceka: number; bljesak: number; alfa: number;
  /** Pomak koji se gasi kad ga nešto vrati unazad (da ne skoči). */
  dx: number; dz: number;
  /** Koliko je pomjeren u stranu, da se dvojica iz istog protivnika ne preklope, i koliko dugo iskače (s). */
  bok: number; iskoci: number;
  spust: number; iskra: number; kadar: number; iza: boolean;
}
interface Pad { p: Pamti; t: number; strana: number }
/** Kapa i predmet (ili čelični oklop) sloja koji je upravo skinut; okreću se oko visine `cy`. */
interface Skinuto { kljuc: string; x: number; y: number; z: number; ugao: number; skala: number; duzina: number; cy: number; t: number; strana: number }

const TRAJE_PAD = 0.75, TRAJE_SKINUTO = 0.7, TRAJE_ISKOCI = 0.3;
/** Model onoga što odleti s lika. */
const SKIDA = 'skida:';
/** Razmak u stranu za dvojicu iz istog protivnika i najviše koliko se smije od sredine puta (m). */
const BOK = 2, NAJVISE_BOK = 3;
const _z = new THREE.Matrix4(), _o = new THREE.Matrix4();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const razlika = (a: number, b: number) => ((((a - b) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

export class Protivnici {
  readonly likovi: Map<string, Lik>;
  /** Isti likovi s manje trouglova (`LAKO`). */
  private laksi: Map<string, Lik>;
  private guzva = false;
  /** Dijelovi svakog puta iza visoke zgrade. */
  private iza: [number, number][][];
  private stanja = new Map<number, Pamti>();
  private padovi: Pad[] = [];
  private skinuti: Skinuto[] = [];
  /** Ko je iz koga izašao: pomak u stranu, i koliko ih je već izašlo iz istog. */
  private bokovi = new Map<number, number>();
  private braca = new Map<number, number[]>();
  private kadar = 0;
  private pokret: Pokret = { ...MIRUJE };
  /** Niska grafika: meke mrlje umjesto pravih sjenki, manje čestica. */
  nisko = false;

  constructor(private gomila: Gomila, private krugovi: Krugovi, private trake: Trake, private cestice: Cestice, private mapa: Mapa) {
    this.likovi = napraviProtivnike();
    this.laksi = napraviProtivnike(DETALJ_GUZVE);
    this.iza = izaZgrada(mapa);
    const zaklanja = this.iza.some((d) => d.length > 0);
    for (const [d, likovi] of [['', this.likovi], [LAKO, this.laksi]] as const) for (const [k, l] of likovi) {
      gomila.dodaj(k + d, l.model, true, 16, OBRIS);
      if (zaklanja) gomila.dodaj(k + d + IZA, l.model, true, 16, { ...OBRIS, kroz: '#ffe45c' });
    }
    for (const [k, l] of this.laksi) if (l.skida) gomila.dodaj(SKIDA + k, l.skida.model, false, 16, OBRIS);
    for (const [d, detalj] of [['', undefined], [LAKO, DETALJ_GUZVE]] as const) {
      for (const [k, m] of napraviOpremu(detalj)) gomila.dodaj(k + d, m, false, 16, OBRIS);
      for (const [k, m] of napraviZnakove(detalj)) gomila.dodaj(ZNAK[k] + d, m, false, 16, OBRIS);
    }
  }

  /** Gdje je protivnik nacrtan (i dok pada). */
  gdje(id: number): { x: number; y: number; z: number } | null {
    const p = this.stanja.get(id);
    return p ? { x: p.x, y: visinaMete(p.vrsta), z: p.z } : null;
  }

  /** Mjesto, smjer i veličina nacrtanog modela (za ono što vozi na sebi). */
  poza(id: number): { x: number; y: number; z: number; ugao: number; skala: number } | null { return this.stanja.get(id) ?? null; }

  /**
   * Protivnik je oboren. Posljednji sloj, vozilo i boss padnu prije nego nestanu; ostalima samo odleti kapa ili
   * oklop, jer na istom mjestu izlazi sljedeći (`izasao`).
   */
  pao(id: number, sloj = false, oprema = false): void {
    const p = this.stanja.get(id);
    if (!p) return;
    this.stanja.delete(id);
    const skida = this.laksi.get(p.kljuc)?.skida, oklop = oprema && p.lik.oprema !== 'nista';
    if (oklop || (sloj && skida && !PROTIVNICI[p.vrsta].boss)) {
      if (this.skinuti.length > 40) this.skinuti.shift();
      this.skinuti.push({
        kljuc: oklop ? OPREMA[p.lik.oprema] + LAKO : SKIDA + p.kljuc, x: p.x, y: p.y, z: p.z, ugao: p.ugao, skala: p.skala, duzina: oklop ? p.lik.duzina : 1,
        cy: oklop ? 1.1 : skida!.y, t: 0, strana: hsh(id) > 0.5 ? 1 : -1,
      });
      return;
    }
    if (oprema) return; // helikopter i dron nemaju ploče: oklop samo prsne (`Efekti.skini`)
    if (this.padovi.length > 40) this.padovi.shift();
    this.padovi.push({ p, t: 0, strana: hsh(id) > 0.5 ? 1 : -1 });
  }

  /** Iz oborenog je izašao sljedeći: ako ih je više, razmaknu se u stranu da se vidi koliko ih je. */
  izasao(id: number, iz: number): void {
    const b = this.braca.get(iz) ?? [], sredina = this.bokovi.get(iz) ?? 0;
    b.push(id); this.braca.set(iz, b);
    b.forEach((q, i) => { const bok = b.length > 1 ? sredina + (i % 2 ? BOK : -BOK) : sredina; this.bokovi.set(q, Math.max(-NAJVISE_BOK, Math.min(NAJVISE_BOK, bok))); });
  }

  /** Koliko trouglova bi protivnici tražili s punim modelima, pa po tome puni ili lakši. */
  private prebroj(st: Stanje): void {
    let n = 0;
    for (const p of st.protivnici) n += trouglova(this.likovi.get(kljucModela(p))!.model);
    this.guzva = n > (this.guzva ? GUZVA.do : GUZVA.od);
  }

  private stavi(p: Pamti, y: number, nagib: number, valjanje: number, skala: number, boja: THREE.Color): void {
    _m.compose(_p.set(p.x, y, p.z), _q.setFromEuler(_e.set(nagib, p.ugao, valjanje, 'YXZ')), _s.setScalar(skala));
    const lako = this.guzva ? LAKO : '';
    let kljuc = p.kljuc + lako;
    if (p.skriven) {
      kljuc += CIVIL;
      if (!this.gomila.ima(kljuc)) this.gomila.dodaj(kljuc, providan((this.guzva ? this.laksi.get(p.kljuc)! : p.lik).model), false);
    } else if (p.iza) kljuc += IZA;
    this.gomila.postavi(kljuc, _m, this.pokret, boja);
    for (const z of p.znakovi) for (const [x, y, dz, s] of ZNAKOVI[p.vrsta][z]) {
      // znak pada zajedno s tijelom (isti ugao kao `pad` u `materijal.ts`)
      const k = this.pokret.pad;
      _z.copy(_m); if (k > 0) _z.multiply(_o.makeRotationX(-1.45 * k * k * (3 - 2 * k)));
      this.gomila.postavi(ZNAK[z] + lako, _z.multiply(_o.makeTranslation(x, y, dz)).scale(_s.setScalar(s)), MIRUJE, boja);
    }
    if (p.oprema && p.lik.oprema !== 'nista') this.gomila.postavi(OPREMA[p.lik.oprema] + lako, _m.scale(_s.set(1, 1, p.lik.duzina)), this.pokret, boja);
  }

  /** `dtSloj` je vrijeme za skidanje slojeva: na ×3 ide sporije od igre, da se stigne vidjeti. */
  crtaj(st: Stanje, t: number, dt: number, zum: number, dtSloj = dt): void {
    this.kadar++;
    const k = this.pokret, uveco = Math.sqrt(zum);
    this.prebroj(st);
    for (const p of st.protivnici) {
      const pod = PROTIVNICI[p.vrsta];
      let a = this.stanja.get(p.id);
      if (!a) {
        const kljuc = kljucModela(p);
        a = { kljuc, lik: this.likovi.get(kljuc)!, vrsta: p.vrsta, oprema: p.oprema, znakovi: [...(p.civil ? ['naocale' as const] : []), ...(p.termosica ? ['termosica' as const] : [])], skriven: false, x: p.x, y: 0, z: p.z, ugao: p.ugao, faza: hsh(p.id) * 6, skala: 0, hp: p.hp, kasni: p.hp, ceka: 0, bljesak: 0, alfa: 0, dx: 0, dz: 0, bok: 0, iskoci: p.izSloja ? 0 : TRAJE_ISKOCI, spust: 0, iskra: hsh(p.id) * 0.2, kadar: 0, iza: false };
        a.skala = a.lik.skala * (p.oprema ? 1.15 : 1);
        if (p.izSloja) a.bljesak = 0.55;
        this.stanja.set(p.id, a);
      }
      a.kadar = this.kadar;
      if (nevidljiv(p)) { a.kljuc = kljucModela(p); a.skriven = !pod.nevidljiv && !p.otkriven; } // otkriven se crta neprozirno
      // vraćen ili odgurnut: klizi umjesto da skoči
      const px = a.x - a.dx - Math.cos(a.ugao) * a.bok, pz = a.z - a.dz + Math.sin(a.ugao) * a.bok;
      if (Math.hypot(p.x - px, p.z - pz) > 2.5 + p.brzina * dt * 2) { a.dx = a.x - p.x; a.dz = a.z - p.z; }
      const g = Math.exp(-dt * 6); a.dx *= g; a.dz *= g;
      a.ugao += razlika(p.ugao, a.ugao) * Math.min(1, dt * 9);
      a.bok += ((this.bokovi.get(p.id) ?? 0) - a.bok) * Math.min(1, dtSloj * 10);
      a.x = p.x + a.dx + Math.cos(a.ugao) * a.bok; a.z = p.z + a.dz - Math.sin(a.ugao) * a.bok;
      // pogodak: kratak bljesak, a bijeli dio trake stiže za zdravljem
      if (p.hp < a.hp - 0.001) { if (a.bljesak <= 0.15) a.bljesak = pod.boss ? 0.35 : 0.6; a.ceka = 0.22; }
      a.hp = p.hp;
      a.bljesak = Math.max(0, a.bljesak - dt * 6);
      a.ceka = Math.max(0, a.ceka - dt);
      if (a.kasni < p.hp) a.kasni = p.hp; else if (!a.ceka) a.kasni += (p.hp - a.kasni) * Math.min(1, dt * 7);

      const hoda = HODA[p.vrsta], naMostu = this.mapa.putevi[p.put]?.mostovi.some(([x, y]) => p.s > x - 2 && p.s < y + 2);
      a.iza = !pod.leti && this.iza[p.put].some(([x, y]) => p.s > x && p.s < y);
      const stoji = p.omamljen > 0 || p.zaledjen > 0 || p.jede > 0, led = p.zaledjen > 0;
      a.spust += ((p.prizemljen > 0 ? 10 : 0) - a.spust) * Math.min(1, dt * 5);
      Object.assign(k, MIRUJE);
      k.bljesak = a.bljesak; k.led = led ? 1 : p.usporen > 0 ? 0.25 : 0;
      let nagib = 0, valjanje = 0, y = naMostu && !pod.leti ? MOST_Y : 0;
      if (hoda) {
        const h = HOD[p.vrsta] ?? OBICAN;
        const f = p.s * 0.91 * h.korak + hsh(p.id) * 6;
        k.faza = stoji ? (led ? hsh(p.id) * 6 : t * 2.2 + p.id) : f;
        if (!stoji) { k.zamah = h.zamah * (p.ubrzan ? 1.25 : 1); y += Math.abs(Math.cos(f)) * h.skok * a.skala; valjanje = Math.sin(f) * h.njise; nagib = p.ubrzan ? 0.24 : h.nagib; }
        else if (p.jede > 0) k.rukaD = -1.9 + Math.sin(t * 9 + p.id) * 0.45;
        else if (!led) { valjanje = Math.sin(t * 7 + p.id) * 0.09; nagib = Math.cos(t * 5 + p.id) * 0.06; }
      } else if (pod.leti) {
        y = a.lik.visina + Math.sin(t * 2 + p.id) * 0.4 - a.spust;
        nagib = 0.14; valjanje = Math.sin(t * 1.4 + p.id) * 0.06;
        k.okret = led ? 0 : t * (p.vrsta === 'dron' ? 41 : 23);
      } else {
        k.okret = p.s / (a.lik.tocak || 1);
        if (!stoji) y += Math.abs(Math.sin(p.s * 1.7)) * 0.05 * a.skala;
      }
      // tek izašao: naraste iz oblaka malo preko svoje veličine i skoči
      let raste = 1;
      if (a.iskoci < TRAJE_ISKOCI) {
        const u = (a.iskoci = Math.min(TRAJE_ISKOCI, a.iskoci + dtSloj)) / TRAJE_ISKOCI, luk = Math.sin(u * Math.PI);
        raste = 0.5 + 0.5 * u + 0.3 * luk; if (!pod.leti) y += luk * (hoda ? 2.6 : 1.4);
      }
      a.y = y; a.faza = k.faza;
      const boja = led ? BOJA.bez : p.gori > 0 ? BOJA.vatra : p.oznacen > 0 ? BOJA.oznaka : p.usporen > 0 ? BOJA.sporo : BOJA.bez;
      this.stavi(a, y, nagib, valjanje, a.skala * raste, boja);

      // oznake na tlu
      if (this.nisko) this.krugovi.postavi(a.x, a.z, hoda ? a.skala * 0.75 : a.skala * 1.9, '#1c1420', pod.leti ? 0.35 : 0.55, OBLIK.sjenka, 0.3);
      if (pod.lijeci) this.krugovi.postavi(a.x, a.z, pod.lijeci.r, '#7fd67a', 0.35, OBLIK.domet);
      if (pod.boss) this.krugovi.postavi(a.x, a.z, a.lik.tocak ? 9 : 6, '#ff5a3c', 0.55 + Math.sin(t * 4) * 0.2, OBLIK.isprekidan);
      if (p.oznacen > 0) this.krugovi.postavi(a.x, a.z, 3.6, '#ff6a5a', 0.7, OBLIK.isprekidan);

      // čestice stanja
      if ((a.iskra -= dt) <= 0) {
        a.iskra = (this.nisko ? 0.28 : 0.11) + this.cestice.r() * 0.05;
        const c = this.cestice, r = () => (c.r() - 0.5) * a!.skala * 0.45, vis = pod.leti ? y : y + a.skala * (0.4 + c.r() * 1.2);
        if (p.gori > 0) c.dodaj({ x: a.x + r(), y: vis, z: a.z + r(), vy: 5, traje: 0.45, r0: 1.5, r1: 0.3, boja: c.r() > 0.5 ? '#ff7a1f' : '#ffc04a', slika: SLIKA.plamen, okret: 0, sjaj: 0.8 });
        else if (led) c.dodaj({ x: a.x + r(), y: vis, z: a.z + r(), vy: 1, traje: 0.5, r0: 0.5, r1: 0.2, boja: '#e8f8ff', slika: SLIKA.iskra, sjaj: 0.7 });
        else if (p.usporen > 0) c.dodaj({ x: a.x + r(), y: vis, z: a.z + r(), g: 22, traje: 0.45, r0: 0.5, r1: 0.4, boja: '#8fdcf5', slika: SLIKA.kap, okret: 0, a: 0.85, tlo: true });
        else if ((p.termosica || pod.obnova) && p.hp < p.maxHp && p.bezObnove <= 0) { if (c.r() > 0.5) c.dodaj({ x: a.x + r(), y: vis, z: a.z + r(), vy: 4, traje: 0.7, r0: 1.1, r1: 0.6, boja: '#8ff07a', slika: SLIKA.srce, okret: 0, sjaj: 0.4 }); }
        else if (!hoda && !pod.leti && !stoji) c.dodaj({ x: a.x - Math.sin(p.ugao) * a.skala * 2.6 + r(), y: 0.8, z: a.z - Math.cos(p.ugao) * a.skala * 2.6 + r(), vy: 1.2, traje: 0.6, r0: 0.7, r1: 2.2, boja: '#cbbfae', slika: SLIKA.prah, a: 0.4 });
      }

      // traka: pogođeni uvijek, jaki i kad su netaknuti
      const zdravlje = zdravljeSloja(p.vrsta), jak = zdravlje >= 16, vidi = jak || p.hp < p.maxHp;
      a.alfa = Math.min(1, Math.max(0, a.alfa + (vidi ? dt * 8 : -dt * 4)));
      if (a.alfa > 0 && p.hp > 0) {
        const dijelova = p.maxHp <= 8 ? p.maxHp : 0;
        const w = pod.boss ? 54 : Math.max(Math.min(44, Math.max(20, 16 + 2.6 * Math.sqrt(zdravlje))), dijelova * 3.4);
        this.trake.postavi({
          x: a.x, y: y - (pod.leti ? a.lik.visina : 0) + a.lik.vrh * (a.skala / a.lik.skala) + 1.2, z: a.z, w: w * uveco, h: (pod.boss ? 6.5 : jak ? 5 : 4) * uveco,
          zdravlje: Math.max(0, p.hp / p.maxHp), kasni: Math.max(0, a.kasni / p.maxHp), crtica: dijelova, obrub: pod.boss ? 1 : p.oprema ? 2 : 0, alfa: a.alfa,
        });
      }
    }
    for (const [id, a] of this.stanja) if (a.kadar !== this.kadar) this.stanja.delete(id);
    for (const id of this.bokovi.keys()) if (!this.stanja.has(id)) this.bokovi.delete(id);
    this.braca.clear();
    this.pada(dt);
    this.odlijecu(dtSloj);
  }

  /** Kapa, štit ili oklop odleti uvis i u stranu, okrene se i nestane. */
  private odlijecu(dt: number): void {
    this.skinuti = this.skinuti.filter((d) => {
      d.t += dt;
      const t = d.t, u = Math.min(1, t / TRAJE_SKINUTO), s = d.skala * 1.3 * (u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4);
      if (s <= 0) return false;
      _m.compose(
        _p.set(d.x + d.strana * 9 * t, d.y + d.cy * d.skala + 27 * t - 42 * t * t, d.z - 5 * t),
        _q.setFromEuler(_e.set(-5 * t, d.ugao, d.strana * 6 * t, 'YXZ')), _s.set(s, s, s * d.duzina),
      ).multiply(_o.makeTranslation(0, -d.cy, 0));
      this.gomila.postavi(d.kljuc, _m, MIRUJE, BOJA.bez);
      return u < 1;
    });
  }

  private pada(dt: number): void {
    const k = this.pokret, c = this.cestice;
    this.padovi = this.padovi.filter((d) => {
      const prije = d.t; d.t += dt;
      const p = d.p, u = Math.min(1, d.t / TRAJE_PAD), kraj = Math.max(0, 1 - Math.max(0, u - 0.72) / 0.28);
      Object.assign(k, MIRUJE);
      k.faza = p.faza; k.bljesak = Math.max(0, 0.6 - u * 5);
      if (HODA[p.vrsta]) {
        k.pad = Math.min(1, u / 0.5);
        this.stavi(p, p.y + Math.sin(Math.min(1, u / 0.5) * Math.PI) * 0.8, 0, 0, p.skala * (0.35 + 0.65 * kraj), BOJA.bez);
      } else if (PROTIVNICI[p.vrsta].leti) {
        const y = p.y * (1 - u * u); k.okret = u * 20;
        const ugao = p.ugao; p.ugao += d.strana * u * 7;
        this.stavi(p, y, 0.5 * u, d.strana * u * 0.9, p.skala * (0.5 + 0.5 * kraj), BOJA.bez); p.ugao = ugao;
        if (c.r() > 0.5) c.dodaj({ x: p.x, y: y + 1, z: p.z, vy: 3, traje: 0.6, r0: 1, r1: 3, boja: '#6b6660', slika: SLIKA.dim, a: 0.8 });
      } else {
        const n = Math.min(1, u / 0.45);
        this.stavi(p, p.y + Math.sin(n * Math.PI) * 2.6, 0, d.strana * n * 1.35, p.skala * (0.3 + 0.7 * kraj), BOJA.bez);
        if (c.r() > 0.4) c.dodaj({ x: p.x + (c.r() - 0.5) * 6, y: 2, z: p.z + (c.r() - 0.5) * 6, vy: 5, traje: 0.7, r0: 1.4, r1: 4, boja: c.r() > 0.6 ? '#ffb45a' : '#7a746c', slika: SLIKA.dim, a: 0.85 });
      }
      // udar o tlo
      const udar = TRAJE_PAD * 0.45;
      if (prije < udar && d.t >= udar) for (let i = 0; i < (this.nisko ? 3 : 7); i++) { const a = i * 0.9 + p.x; c.dodaj({ x: p.x, y: 0.8, z: p.z, vx: Math.sin(a) * 9, vz: Math.cos(a) * 9, vy: 2, otpor: 4, traje: 0.55, r0: 0.9, r1: 2.6, boja: '#e6dac4', slika: SLIKA.prah, a: 0.75 }); }
      return d.t < TRAJE_PAD;
    });
  }

  ocisti(): void { this.stanja.clear(); this.bokovi.clear(); this.braca.clear(); this.padovi = []; this.skinuti = []; }
}
