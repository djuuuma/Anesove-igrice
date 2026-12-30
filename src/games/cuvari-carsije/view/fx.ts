/**
 * Efekti: projektili po obliku (ćevap, somun, žar, pite, papuča, voda, mlaz, golub, pismo, paket, tacna, čekić),
 * iskre i prah pri pogotku, krug pogotka, plamen mangala, sposobnosti (kiša ćevapa, ljuta nana, sofra,
 * zima, poplava, jato, pazar, kazan, sevdalinka, koncert), takt Harmonikaša, sitniš na mapi, dim iz dimnjaka, vatromet i iskakanje KM.
 * Projektile vodi logika; ovdje se samo crtaju.
 */
import * as THREE from 'three';
import { type KodSposobnosti, type Oblik, SPOSOBNOSTI } from '../data/nadogradnje';
import { polozaj, stazeMape } from '../logic/put';
import type { Protivnik, Sitnis, Stanje, Toranj, VrstaStete, Zona } from '../logic/types';
import type { Mapa } from '../maps/types';
import { type Cestice, SLIKA } from './cestice';
import { M, MT, RB, T, gold, kapsula, kugla, mesh, obruc, sitno, uzDetalj, valjak } from './kit';
import { type Krugovi, OBLIK } from './krugovi';
import { U } from './materijal';
import { visinaMete } from './protivnici';
import type { Scena } from './scena';
import { type Gomila, MIRUJE, type Model, type Pokret, type Zglob, spoji } from './spoji';
import { VISINA_BACANJA, bakarMat, pigeon, tacna } from './tornjevi';

interface Km { el: HTMLElement; x: number; y: number; z: number; t: number; iznos: number }
interface Krug { x: number; z: number; r: number; boja: string; t: number; traje: number }
/** Uvećanje kazana koji pada s neba (model je oko 5 m). */
const KAZAN = 1.7;
/** Kako se projektil vrti u letu. */
type Vrti = 'kotrlja' | 'frizbi' | 'ne';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler();

const BOJA_KRUGA: Record<Oblik, string> = {
  cevap: '#ffc070', somun: '#f6d79c', zar: '#ff7a2a', burek: '#ffc070', sirnica: '#fbf0cf', krompirusa: '#ffcf6a',
  papuca: '#ff6a5a', voda: '#8fdcf5', mlaz: '#8fdcf5', golub: '#ffffff', pismo: '#ffffff', paket: '#fff4d6',
  tacna: '#ffb46a', cekic: '#ffc98a', kazan: '#ffb46a',
  nota: '#c89bff', suze: '#8fb8ff',
};

const VRTI: Record<Oblik, Vrti> = {
  cevap: 'kotrlja', zar: 'kotrlja', papuca: 'kotrlja', somun: 'frizbi', burek: 'frizbi', sirnica: 'frizbi', krompirusa: 'frizbi',
  voda: 'ne', mlaz: 'ne', golub: 'ne', pismo: 'ne', paket: 'ne', tacna: 'frizbi', cekic: 'kotrlja', kazan: 'ne', nota: 'ne', suze: 'ne',
};
/** Trag koji projektil ostavlja u letu: boja, sličica, veličina, sjaj. */
const TRAG: Partial<Record<Oblik, [boja: string, slika: number, r: number, sjaj: number]>> = {
  cevap: ['#d8c8b4', SLIKA.dim, 0.5, 0], somun: ['#f3e2bf', SLIKA.prah, 0.5, 0], zar: ['#ff8a2a', SLIKA.iskra, 0.9, 1],
  voda: ['#a8e6fa', SLIKA.kap, 0.4, 0], mlaz: ['#c8f0fc', SLIKA.kap, 0.6, 0], tacna: ['#ffcf96', SLIKA.iskra, 0.55, 0.6], cekic: ['#ffb060', SLIKA.iskra, 0.6, 0.8], papuca: ['#ffd0c4', SLIKA.prah, 0.5, 0],
};

/** Veliki bakreni kazan (oko 5 m širok), dno je na y = 0. */
function modelKazana(g: THREE.Group): void {
  const b = bakarMat(), rub = M('#ffc286', { metalness: 0.35, roughness: 0.25 });
  mesh(kugla(2.6, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), b, 0, 2.6, 0, g);
  mesh(valjak(2.45, 2.6, 1.1, 28), b, 0, 3.15, 0, g);
  mesh(obruc(2.5, 0.2, 8, 28), rub, 0, 3.7, 0, g).rotation.x = Math.PI / 2;
  mesh(valjak(2.3, 2.3, 0.1, 24), M('#3a1f10', { roughness: 0.9 }), 0, 3.66, 0, g);
  for (const s of [-1, 1]) mesh(obruc(0.55, 0.14, 6, 14), rub, s * 2.75, 3.2, 0, g);
  for (let k = 0; k < 10; k++) sitno(mesh(kugla(0.16, 8, 5), rub, Math.sin(k * 0.628) * 2.62, 2.75, Math.cos(k * 0.628) * 2.62, g));
}

/** Modeli projektila (u metrima, gledaju prema +z). */
function modelProjektila(o: Oblik): Model {
  const g = new THREE.Group();
  let zg: Zglob[] = [];
  const pita = (boja: string | null) => {
    const strana = M('#c98d4a', { roughness: 0.7 });
    mesh(valjak(1.1, 1.05, 0.4, 24), [strana, boja ? M(boja, { roughness: 0.8 }) : MT(T.pita, { roughness: 0.7 }), strana], 0, 0, 0, g);
  };
  const ptica = () => { const p = pigeon(true); zg = p.userData.krila; g.add(p); return p; };
  const voda = (op: number) => M('#8fdcf5', { transparent: true, opacity: op, roughness: 0.05, emissive: '#2a6f8a', emissiveIntensity: 0.4 });
  switch (o) {
    case 'cevap': mesh(kapsula(0.42, 1.3, 4, 10), M('#8a4c28', { roughness: 0.45 }), 0, 0, 0, g); for (const y of [-0.4, 0, 0.4]) sitno(mesh(valjak(0.435, 0.435, 0.09, 10, 1, true), M('#4a2614'), 0, y, 0, g)); break;
    case 'somun': mesh(kugla(1.15, 18, 10), M('#e8c68a', { roughness: 0.85 }), 0, 0, 0, g).scale.y = 0.28; for (let k = 0; k < 4; k++) sitno(mesh(new THREE.BoxGeometry(1.5, 0.05, 0.1), M('#b98545'), 0, 0.3, (k - 1.5) * 0.4, g)); break;
    case 'zar': mesh(new THREE.IcosahedronGeometry(0.7, 0), M('#3a1408', { emissive: '#ff5a12', emissiveIntensity: 2.2, roughness: 1 }), 0, 0, 0, g); break;
    case 'burek': pita(null); break;
    case 'sirnica': pita('#f3e6be'); break;
    case 'krompirusa': pita('#e3b55b'); break;
    case 'papuca': mesh(RB(0.7, 0.3, 1.5, 0.12), M('#b3262a', { roughness: 0.6 }), 0, 0, 0, g); mesh(RB(0.74, 0.3, 0.6, 0.1), M('#e2b44a'), 0, 0.14, 0.36, g); break;
    case 'voda': mesh(kugla(0.8, 14, 10), voda(0.82), 0, 0, 0, g).scale.set(1, 1, 1.6); break;
    case 'mlaz': { const c = mesh(kapsula(0.55, 2.8, 4, 10), voda(0.78), 0, 0, 0, g); c.rotation.x = Math.PI / 2; break; }
    case 'golub': ptica(); g.scale.setScalar(2.2); break;
    case 'pismo': ptica(); mesh(new THREE.BoxGeometry(0.46, 0.05, 0.32), M('#f7f3ea'), 0, 0.05, 0.25, g); sitno(mesh(new THREE.BoxGeometry(0.1, 0.07, 0.1), M('#c7302a'), 0, 0.05, 0.25, g)); g.scale.setScalar(2.2); break;
    case 'paket': {
      const p = ptica(); p.position.y = 0.75; p.scale.setScalar(1.2);
      mesh(RB(1.0, 0.7, 0.85, 0.06), M('#b48a5a', { roughness: 0.85 }), 0, 0, 0, g);
      mesh(new THREE.BoxGeometry(1.04, 0.72, 0.1), M('#c7302a'), 0, 0, 0, g); mesh(new THREE.BoxGeometry(0.1, 0.73, 0.88), M('#c7302a'), 0, 0, 0, g);
      g.scale.setScalar(1.5);
      break;
    }
    case 'tacna':
      tacna(g, 0, 0, 0, 0.25, Math.PI / 2); g.scale.setScalar(5.5); break;
    case 'cekic':
      mesh(valjak(0.13, 0.15, 2.6, 8), M('#a8763f', { roughness: 0.6 }), 0, 0, 0, g);
      mesh(RB(1.5, 0.72, 0.72, 0.12), M('#5a5d66', { metalness: 0.6, roughness: 0.35 }), 0, 1.2, 0, g);
      sitno(mesh(RB(0.3, 0.8, 0.8, 0.06), gold(), 0, 1.2, 0, g));
      break;
    case 'kazan': modelKazana(g); break;
    case 'nota': {
      const m = M('#d9b8ff', { roughness: 0.35, emissive: '#7a3fd0', emissiveIntensity: 0.7 });
      const k = mesh(kugla(0.55, 12, 8), m, 0, 0, 0, g); k.scale.set(1.15, 0.8, 0.6); k.rotation.z = 0.35;
      mesh(valjak(0.1, 0.1, 1.9, 6), m, 0.52, 0.95, 0, g);
      const z = mesh(RB(0.75, 0.24, 0.16, 0.06), m, 0.82, 1.68, 0, g); z.rotation.z = -0.6;
      break;
    }
    case 'suze': mesh(kugla(0.4, 10, 8), voda(0.85), 0, 0, 0, g).scale.y = 1.4; break;
  }
  // spoji gleda prostor korijena, pa umotaj da se skala zadrži
  const omot = new THREE.Group(); omot.add(g);
  return spoji(omot, { zglobovi: zg });
}

function modelNovcica(): Model {
  const g = new THREE.Group(), z = M('#f0c040', { metalness: 0.6, roughness: 0.25, emissive: '#8a6210', emissiveIntensity: 0.8 });
  mesh(valjak(1.25, 1.25, 0.26, 24), z, 0, 0, 0, g).rotation.x = Math.PI / 2;
  sitno(mesh(valjak(0.95, 0.95, 0.32, 24), M('#d99f22', { metalness: 0.6, roughness: 0.3, emissive: '#6a4a0c', emissiveIntensity: 0.6 }), 0, 0, 0, g)).rotation.x = Math.PI / 2;
  sitno(mesh(new THREE.BoxGeometry(0.3, 1.1, 0.4), z, 0, 0, 0, g));
  return spoji(g);
}
function modelZvijezde(): Model { const g = new THREE.Group(); mesh(new THREE.OctahedronGeometry(0.7), M('#ffd24a', { emissive: '#ffb800', emissiveIntensity: 1 }), 0, 0, 0, g); return spoji(g); }
function modelOklagije(): Model {
  const g = new THREE.Group();
  mesh(valjak(0.34, 0.34, 3.4, 10), M('#b9854a', { roughness: 0.6 }), 0, 0, 0, g);
  for (const s of [-1, 1]) mesh(valjak(0.16, 0.2, 0.9, 8), M('#8a5a32'), 0, s * 2.1, 0, g);
  return spoji(g);
}
function modelSofre(): Model {
  const s = new THREE.Group(), drvo = M('#8a5a32', { roughness: 0.7 }), bakar = M('#b87333', { metalness: 0.65, roughness: 0.3 });
  mesh(valjak(3.3, 3.3, 0.25, 32), drvo, 0, 1.0, 0, s);
  mesh(valjak(2.2, 2.6, 0.9, 24), drvo, 0, 0.45, 0, s);
  mesh(valjak(1.3, 1.2, 0.2, 28), [bakar, MT(T.pita, { roughness: 0.7 }), bakar], 0, 1.24, 0, s);
  for (let k = 0; k < 5; k++) {
    const a = (k * Math.PI * 2) / 5;
    mesh(kugla(0.48, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M('#f4f1e8', { side: THREE.DoubleSide }), Math.sin(a) * 2.4, 1.58, Math.cos(a) * 2.4, s);
    sitno(mesh(valjak(0.42, 0.42, 0.05, 12), M(k % 2 ? '#c7302a' : '#f3e6be'), Math.sin(a) * 2.4, 1.46, Math.cos(a) * 2.4, s));
  }
  mesh(valjak(0.22, 0.32, 0.9, 12), gold(), 0.4, 1.7, -0.9, s);
  return spoji(s);
}

export class Efekti {
  private kmovi: Km[] = [];
  private krugovi_: Krug[] = [];
  /** Početna tačka, udaljenost i visina svakog projektila (za luk). */
  private luk = new Map<number, { d0: number; y0: number; x0: number; z0: number; trag: number }>();
  private vrijeme = 0;
  private pokret: Pokret = { ...MIRUJE };
  private zoneOd = new Map<number, number>();
  /** Efekti sposobnosti koji traju: sekunde od početka, ili -1. */
  private zima = -1; private poplava = -1; private sevdah = -1; private jato: { t: number; x: number; z: number } | null = null; private slavlje_ = -1;
  private dimT = 0;
  /** Kazani koji su pali: kratko stoje na mjestu, pa nestanu. */
  private pali: { x: number; z: number; t: number }[] = [];
  private iskreKadra = 0;
  /** Niska grafika: manje čestica i manje „+KM“ natpisa odjednom. */
  private nisko_ = false;
  get nisko(): boolean { return this.nisko_; }
  set nisko(v: boolean) { this.nisko_ = v; this.c.granica = v ? 260 : 900; }

  constructor(private scena: Scena, private sloj: HTMLElement, private gomila: Gomila, private krugovi: Krugovi, private c: Cestice, private mapa: Mapa) {
    uzDetalj(0.7, () => {
      for (const o of Object.keys(VRTI) as Oblik[]) gomila.dodaj(`pr:${o}`, modelProjektila(o), !['voda', 'mlaz', 'nota', 'suze'].includes(o));
      gomila.dodaj('novcic', modelNovcica()); gomila.dodaj('zvijezda', modelZvijezde(), false); gomila.dodaj('oklagija', modelOklagije()); gomila.dodaj('sofra', modelSofre(), true, 4);
    });
  }

  // ---------------- natpisi ----------------

  private natpis(klasa: string, tekst: string, x: number, y: number, z: number, t: number, iznos = 0): void {
    if (this.kmovi.length > (this.nisko_ ? 8 : 30)) { this.kmovi[0].el.remove(); this.kmovi.shift(); }
    const el = document.createElement('div');
    el.className = klasa; el.textContent = tekst;
    this.sloj.append(el);
    this.kmovi.push({ el, x, y, z, t, iznos });
  }

  /** Iskoči „+N KM“ iznad mjesta; bliski iznosi se saberu u jedan natpis. `sloj` = manji i viši, da ne sakrije ko je izašao. */
  km(x: number, y: number, z: number, iznos: number, sloj = false): void {
    const blizu = this.kmovi.find((k) => k.iznos > 0 && k.t < 0.4 && Math.hypot(k.x - x, k.z - z) < 10 / this.scena.zum.z);
    if (blizu) { blizu.iznos += iznos; blizu.t = 0; blizu.el.textContent = `+${blizu.iznos} KM`; return; }
    this.natpis(`cc-km${iznos >= 100 ? ' cc-km-veliki' : sloj ? ' cc-km-sloj' : ''}`, `+${iznos} KM`, x, y + (sloj ? 9 : 0), z, 0, iznos);
  }

  /** Oblačić s tekstom iznad tačke (npr. „Svi stoj!“). */
  oblacic(x: number, y: number, z: number, tekst: string): void { this.natpis('cc-km cc-oblacic', tekst, x, y, z, -0.6); }

  /** Boja preko cijele mape (zima, poplava, muzika, razbijen fildžan). */
  blic(klasa: 'zima' | 'poplava' | 'sevdah' | 'koncert' | 'udar'): void {
    const el = document.createElement('div');
    el.className = `cc-blic cc-blic-${klasa}`;
    this.sloj.append(el);
    setTimeout(() => el.remove(), 900);
  }

  // ---------------- jednokratno ----------------

  /** Oblak dima (veliki protivnik, sofra). */
  puf(x: number, y: number, z: number, velik = false): void {
    const n = Math.round((velik ? 14 : 6) * (this.nisko_ ? 0.5 : 1)), k = velik ? 1.8 : 1;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + x, v = (2 + this.c.r() * 5) * k;
      this.c.dodaj({ x: x + Math.sin(a) * k, y: y + 1.5 + this.c.r() * 2 * k, z: z + Math.cos(a) * k, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 3 + this.c.r() * 3, otpor: 3, traje: 0.6 + this.c.r() * 0.3, r0: 1.1 * k, r1: 2.7 * k, boja: i % 3 ? '#f3eee6' : '#d8cfc2', slika: SLIKA.dim, a: 0.9, vokret: 1 });
    }
  }

  /** Skinut sloj: mali oblak i krpice u boji onoga ko je tu bio. `spor` > 1 = duže traje (na ×2 i ×3). */
  skini(x: number, y: number, z: number, boja: string, spor = 1): void {
    const c = this.c, n = this.nisko_ ? 3 : 7;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + x, v = (9 + c.r() * 7) / spor;
      c.dodaj({ x, y: y + 5 + c.r() * 2, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: (9 + c.r() * 8) / spor, g: 34 / (spor * spor), traje: (0.6 + c.r() * 0.2) * spor, r0: 1.05, r1: 0.75, boja, slika: SLIKA.list, vokret: (c.r() - 0.5) * 18 / spor });
      if (i % 2 === 0) c.dodaj({ x: x + Math.sin(a) * 1.6, y: y + 2 + c.r() * 4, z: z + Math.cos(a) * 1.6, vx: Math.sin(a) * v * 0.5, vz: Math.cos(a) * v * 0.5, vy: 3 / spor, otpor: 3 / spor, traje: 0.38 * spor, r0: 1.7, r1: 3, boja: '#fffaf0', slika: SLIKA.dim, a: 0.85, vokret: 1 });
    }
  }

  /** Pogodak: iskre, kapi ili prah na mjestu udarca. */
  pogodak(m: { x: number; y: number; z: number } | null, tip: VrstaStete, odbijeno = false): void {
    if (!m || this.iskreKadra++ > (this.nisko_ ? 4 : 14)) return;
    const c = this.c, n = this.nisko_ ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const a = c.r() * 6.28, v = 5 + c.r() * 7, o = { x: m.x, y: m.y, z: m.z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 4 + c.r() * 6 };
      if (odbijeno) c.dodaj({ ...o, g: 16, traje: 0.3, r0: 0.55, r1: 0.1, boja: '#dfefff', slika: SLIKA.iskra, sjaj: 1 });
      else if (tip === 'voda') c.dodaj({ ...o, g: 26, traje: 0.5, r0: 0.6, r1: 0.35, boja: '#a8e6fa', slika: SLIKA.kap, okret: 0, a: 0.9, tlo: true });
      else if (tip === 'vatra') c.dodaj({ ...o, g: 8, traje: 0.4, r0: 0.7, r1: 0.1, boja: '#ff9a3a', slika: SLIKA.iskra, sjaj: 1 });
      else c.dodaj({ ...o, g: 18, traje: 0.35, r0: 0.75, r1: 0.25, boja: i % 2 ? '#fff0c4' : '#ffd070', slika: i % 2 ? SLIKA.zvijezda : SLIKA.iskra, vokret: 6, sjaj: 0.6 });
    }
  }

  /** Krug pogotka (šteta u krug, prskalica, omama). */
  krug(x: number, z: number, r: number, oblik: Oblik | string, traje = 0.45): void {
    if (this.krugovi_.length > 40) this.krugovi_.shift();
    this.krugovi_.push({ x, z, r, boja: oblik in BOJA_KRUGA ? BOJA_KRUGA[oblik as Oblik] : oblik, t: 0, traje });
    const c = this.c, voda = oblik === 'voda' || oblik === 'mlaz', n = this.nisko_ ? 3 : 9;
    if (!(oblik in BOJA_KRUGA)) return;
    if (oblik === 'nota' || oblik === 'suze') { this.note(x, z, r, oblik === 'suze'); return; }
    if (oblik === 'cekic') { this.iskre(x, z, 1); return; }
    if (oblik === 'kazan') { this.pali.push({ x, z, t: 0 }); this.scena.zatresi(); this.puf(x, 0, z, true); this.iskre(x, z, 3); return; }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + x, v = r * 2.6;
      if (voda) c.dodaj({ x, y: 1.5, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 9, g: 30, traje: 0.55, r0: 0.7, r1: 0.4, boja: '#a8e6fa', slika: SLIKA.kap, okret: 0, a: 0.9, tlo: true });
      else c.dodaj({ x, y: 0.8, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 2, otpor: 4, traje: 0.5, r0: 0.9, r1: 2.2, boja: oblik === 'zar' ? '#ff9a4a' : '#eadfc8', slika: SLIKA.prah, a: 0.7, sjaj: oblik === 'zar' ? 0.7 : 0 });
    }
  }

  /** Takt Harmonikaša: note lete od njega do ruba kruga; kad je „Dert“, umjesto njih padaju suze. */
  private note(x: number, z: number, r: number, suze: boolean): void {
    const c = this.c, n = Math.round((this.nisko_ ? 3 : 7) * Math.min(3, r / 18));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + this.vrijeme * 2, v = r * (0.8 + c.r() * 0.35);
      if (suze) { const d = r * Math.sqrt(c.r()); c.dodaj({ x: x + Math.sin(a) * d, y: 10 + c.r() * 5, z: z + Math.cos(a) * d, vy: -3, g: 20, traje: 0.9, r0: 0.85, r1: 0.7, boja: '#8fc8ff', slika: SLIKA.kap, okret: 0, a: 0.95, tlo: true }); } else c.dodaj({ x: x + Math.sin(a) * 3, y: 7, z: z + Math.cos(a) * 3, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 3 + c.r() * 3, otpor: 0.6, traje: 0.85, r0: 0.9, r1: 1.7, boja: ['#e3ccff', '#ffd76a', '#ff9ac2', '#ffffff'][i % 4], slika: SLIKA.nota, okret: (c.r() - 0.5) * 0.6, a: 1, sjaj: 0.15 });
    }
  }

  /** Vatrene iskre ispod čekića (i pod kazanom kad tresne). */
  private iskre(x: number, z: number, k: number): void {
    const c = this.c, n = (this.nisko_ ? 4 : 11) * k;
    for (let i = 0; i < n; i++) {
      const a = c.r() * 6.28, v = (7 + c.r() * 9) * (k > 1 ? 1.4 : 1);
      c.dodaj({ x, y: 2.5, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 7 + c.r() * 8, g: 26, traje: 0.4 + c.r() * 0.3, r0: 0.75, r1: 0.15, boja: i % 3 ? '#ffb347' : '#fff0b8', slika: SLIKA.iskra, sjaj: 1, tlo: true });
    }
  }

  /** Plamen mangala na tački. */
  plamen(x: number, z: number): void {
    const c = this.c, n = this.nisko_ ? 3 : 7;
    for (let i = 0; i < n; i++) {
      const a = i * 0.9 + x, r = 0.6 + c.r() * 1.8;
      c.dodaj({ x: x + Math.sin(a) * r, y: 1 + c.r(), z: z + Math.cos(a) * r, vy: 6 + c.r() * 4, traje: 0.35 + c.r() * 0.2, r0: 1.9, r1: 0.3, boja: i % 2 ? '#ff6a1a' : '#ffb43a', slika: SLIKA.plamen, okret: 0, sjaj: 0.75 });
    }
  }

  /** Efekat sposobnosti 4. koraka. */
  sposobnost(kod: KodSposobnosti, x: number, z: number, tw: Toranj | undefined): void {
    if (kod === 'zima') { this.zima = 0; this.blic('zima'); }
    else if (kod === 'poplava') { this.poplava = 0; this.blic('poplava'); }
    else if (kod === 'jato') this.jato = { t: 0, x, z };
    else if (kod === 'sofra') this.puf(x, 0, z, true);
    else if (kod === 'sevdalinka') { this.sevdah = 0; this.blic('sevdah'); }
    else if (kod === 'koncert') {
      this.blic('koncert'); this.scena.zatresi();
      for (let i = 0; i < 4; i++) this.krugovi_.push({ x, z, r: SPOSOBNOSTI.koncert.r, boja: ['#ffffff', '#b57bff', '#ff7ac8', '#ffd45a'][i], t: -0.14 * i, traje: 0.75 });
      for (let i = 0; i < (this.nisko_ ? 10 : 30); i++) this.konfeta(x, 12, z, 22);
    } else if (kod === 'pazar' && tw) {
      this.km(tw.x, 10, tw.z, 1500);
      for (let i = 0; i < (this.nisko_ ? 16 : 44); i++) this.konfeta(tw.x, 8, tw.z, 26);
    }
  }

  private konfeta(x: number, y: number, z: number, v: number): void {
    const c = this.c, a = c.r() * 6.28, r = c.r() * v;
    c.dodaj({ x, y, z, vx: Math.sin(a) * r, vz: Math.cos(a) * r, vy: v * (0.7 + c.r() * 0.7), g: 17, otpor: 0.9, traje: 1.8 + c.r(), r0: 1.15, r1: 1, boja: ['#e2483d', '#f5c23a', '#4fae5a', '#4a8fe0', '#f4efe4'][Math.floor(c.r() * 5)], slika: SLIKA.list, vokret: (c.r() - 0.5) * 16 });
  }

  /** Pobjeda: vatromet i konfete preko mape. */
  slavlje(): void { this.slavlje_ = 0; }

  // ---------------- svaki kadar ----------------

  /** Nacrtaj projektile iz stanja logike (i ćevape koji padaju u kiši ćevapa). */
  projektili(st: Stanje, tornjevi: Map<number, Toranj>): void {
    const poId = new Map(st.protivnici.map((p) => [p.id, p]));
    const zivi = new Set<number>();
    for (const pr of st.projektili) {
      zivi.add(pr.id);
      let l = this.luk.get(pr.id);
      if (!l) {
        const tw = tornjevi.get(pr.toranj);
        const izTornja = !!tw && Math.hypot(pr.x - tw.x, pr.z - tw.z) < 1;
        l = { d0: Math.max(Math.hypot(pr.cx - pr.x, pr.cz - pr.z), 1), y0: tw && izTornja ? Math.max(4, VISINA_BACANJA[tw.vrsta]) : 4, x0: pr.x, z0: pr.z, trag: 0 };
        this.luk.set(pr.id, l);
      }
      if (pr.oblik === 'kazan') {
        // pada s neba pravo na metu, sve brže; sjenka na tlu raste
        const u = Math.min(1, Math.hypot(pr.cx - pr.x, pr.cz - pr.z) / l.d0);
        this.krugovi.postavi(pr.cx, pr.cz, 8.5 - 5 * u, '#1c1420', 0.75 * (1 - u * 0.7), OBLIK.sjenka, 0.42);
        this.krugovi.postavi(pr.cx, pr.cz, pr.udar.krug, '#ffb46a', 0.9, OBLIK.isprekidan, 0.44);
        this.stavi('kazan', pr.cx, 52 * (1 - (1 - u) * (1 - u)), pr.cz, 0, pr.id, KAZAN);
        continue;
      }
      let y: number, ugao: number;
      if (pr.ravno) {
        // pravo: spusti se s visine tornja na visinu protivnika
        const preslo = Math.hypot(pr.x - l.x0, pr.z - l.z0);
        y = 4 + (l.y0 - 4) * Math.max(0, 1 - preslo / 10);
        ugao = Math.atan2(pr.dx, pr.dz);
      } else {
        const d = Math.hypot(pr.cx - pr.x, pr.cz - pr.z);
        const cilj = poId.get(pr.cilj);
        const yc = cilj ? visinaMete(cilj.vrsta) : 3;
        const u = Math.min(1, d / l.d0);
        y = yc + (l.y0 - yc) * u + Math.sin(Math.PI * (1 - u)) * Math.min(pr.oblik === 'paket' ? 9 : 5, l.d0 * 0.12);
        ugao = Math.atan2(pr.cx - pr.x, pr.cz - pr.z);
      }
      this.stavi(pr.oblik, pr.x, y, pr.z, ugao, pr.id);
      const tr = TRAG[pr.oblik];
      if (tr && this.vrijeme - l.trag > (this.nisko_ ? 0.09 : 0.035)) { l.trag = this.vrijeme; this.c.dodaj({ x: pr.x, y, z: pr.z, traje: 0.28, r0: tr[2], r1: tr[2] * 0.4, boja: tr[0], slika: tr[1], sjaj: tr[3], a: 0.6, g: tr[1] === SLIKA.kap ? 12 : 0 }); }
    }
    for (const id of this.luk.keys()) if (!zivi.has(id)) this.luk.delete(id);
  }

  private stavi(oblik: Oblik, x: number, y: number, z: number, ugao: number, id: number, velicina = 1): void {
    const spin = this.vrijeme * 14 + id, v = VRTI[oblik], k = this.pokret;
    if (v === 'kotrlja') _e.set(spin, ugao, Math.PI / 2, 'YXZ');
    else if (v === 'frizbi') _e.set(0.25, spin, 0, 'YXZ');
    else _e.set(0, ugao, 0, 'YXZ');
    k.faza = this.vrijeme * 24 + id; k.zamah = 0.8;
    this.gomila.postavi(`pr:${oblik}`, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.setScalar(velicina)), k);
  }

  /** Sposobnosti koje traju: kiša ćevapa (krug), ljuta nana (vrtlog oklagija) i sofra na putu. */
  zone(zone: Zona[], tornjevi: Map<number, Toranj>): void {
    const t = this.vrijeme, ids = new Set(zone.map((z) => z.id));
    for (const id of this.zoneOd.keys()) if (!ids.has(id)) this.zoneOd.delete(id);
    for (const z of zone) {
      let od = this.zoneOd.get(z.id);
      if (od === undefined) { od = t; this.zoneOd.set(z.id, od); }
      // kratko naraste na početku i smanji se na kraju
      const k = 0.15 + 0.85 * Math.max(0, Math.min(1, Math.min(t - od, z.ostalo) * 4));
      if (z.kod === 'kisa-cevapa') {
        this.krugovi.postavi(z.x, z.z, z.r * k, '#ff9a3a', 1, OBLIK.domet);
        for (let i = 0; i < 26; i++) {
          const put = t * 1.5 + i * 0.31, krug = Math.floor(put), u = put - krug, a = Math.sin(krug * 12.9 + i * 78.2) * 40, r = Math.sqrt(Math.abs(Math.sin(krug * 4.1 + i * 7.7))) * z.r * k;
          const x = z.x + Math.sin(a) * r, y = 26 * (1 - u), zz = z.z + Math.cos(a) * r;
          this.stavi('cevap', x, y, zz, a, i, 1.9);
          if (u > 0.95) this.c.dodaj({ x, y: 0.8, z: zz, vy: 2, traje: 0.45, r0: 1.2, r1: 3.2, boja: '#f0dcb8', slika: SLIKA.prah, a: 0.75 });
        }
      } else if (z.kod === 'nana-ljuta') {
        const tw = tornjevi.get(z.toranj), x = tw?.x ?? z.x, zz = tw?.z ?? z.z;
        this.krugovi.postavi(x, zz, z.r * k, '#ff4a3a', 1, OBLIK.domet);
        for (let i = 0; i < 10; i++) {
          const a = t * 7 + (i * Math.PI) / 5, r = (i % 2 ? 0.86 : 0.5) * z.r * k;
          _e.set(0, a, Math.PI / 2, 'YXZ');
          this.gomila.postavi('oklagija', _m.compose(_p.set(x + Math.sin(a) * r, 3.4 + Math.sin(t * 9 + i) * 0.8, zz + Math.cos(a) * r), _q.setFromEuler(_e), _s.setScalar(k * 1.2)));
          if (!this.nisko_ && this.c.r() > 0.6) this.c.dodaj({ x: x + Math.sin(a) * r, y: 1, z: zz + Math.cos(a) * r, vx: Math.cos(a) * 9, vz: -Math.sin(a) * 9, vy: 2, otpor: 2, traje: 0.5, r0: 0.9, r1: 2.4, boja: '#e6d8c0', slika: SLIKA.prah, a: 0.55 });
        }
      } else if (z.kod === 'sofra') {
        this.krugovi.postavi(z.x, z.z, z.r + 1.6, '#ffe7a8', 1, OBLIK.domet);
        this.gomila.postavi('sofra', _m.compose(_p.set(z.x, 0, z.z), _q.identity(), _s.setScalar(k)));
        if (this.c.r() > 0.93) this.c.dodaj({ x: z.x + (this.c.r() - 0.5) * 2, y: 2, z: z.z, vy: 3, traje: 1, r0: 0.5, r1: 1.6, boja: '#ffffff', slika: SLIKA.dim, a: 0.45 });
      }
    }
  }

  /** Sitniš na mapi: zlatni novčići koji se vrte (kupe se dodirom). */
  sitnis(lista: Sitnis[]): void {
    for (const c of lista) {
      const y = 2.4 + Math.abs(Math.sin(this.vrijeme * 2.6 + c.id)) * 0.9;
      this.gomila.postavi('novcic', _m.compose(_p.set(c.x, y, c.z), _q.setFromEuler(_e.set(0, this.vrijeme * 2.5 + c.id, 0, 'XYZ')), _s.setScalar(1.15)));
      this.krugovi.postavi(c.x, c.z, 2.6, '#ffd45a', 0.55 + 0.25 * Math.sin(this.vrijeme * 4 + c.id), OBLIK.prsten);
      if (this.c.r() > 0.985) this.c.dodaj({ x: c.x + (this.c.r() - 0.5) * 2, y: y + 1, z: c.z, vy: 1, traje: 0.5, r0: 0.9, r1: 0.1, boja: '#fff0b0', slika: SLIKA.zvijezda, sjaj: 1, vokret: 3 });
    }
  }

  /** Zvjezdice iznad omamljenih tornjeva i protivnika. */
  omamljeni(tornjevi: Toranj[], protivnici: Protivnik[]): void {
    const t = this.vrijeme;
    const krug = (x: number, y: number, z: number, r: number) => {
      for (let k = 0; k < 3; k++) {
        const a = t * 3 + (k * Math.PI * 2) / 3;
        this.gomila.postavi('zvijezda', _m.compose(_p.set(x + Math.sin(a) * r, y + Math.sin(t * 5 + k) * 0.4, z + Math.cos(a) * r), _q.setFromEuler(_e.set(0, t * 4, 0, 'XYZ')), _s.setScalar(1)));
      }
    };
    for (const tw of tornjevi) if (tw.omamljen > 0) krug(tw.x, 15, tw.z, 3);
    for (const p of protivnici) if (p.omamljen > 0) krug(p.x, visinaMete(p.vrsta) + 6.5, p.z, 1.8);
  }

  /** Sve što traje samo od sebe (dt = vrijeme igre, 0 u pauzi; `stvarno` ide i u pauzi). */
  tick(dt: number, stvarno: number): void {
    this.vrijeme += dt; this.iskreKadra = 0;
    const c = this.c, v = this.mapa.vidljivo, malo = this.nisko_ ? 0.35 : 1;
    this.krugovi_ = this.krugovi_.filter((k) => (k.t += dt) < k.traje);
    for (const k of this.krugovi_) if (k.t >= 0) { const u = k.t / k.traje; this.krugovi.postavi(k.x, k.z, k.r * (0.3 + 0.7 * Math.sqrt(u)), k.boja, 1.1 * (1 - u), OBLIK.prsten, 0.45); }

    // pali kazan: spljošti se, zanjiše i nestane
    this.pali = this.pali.filter((k) => (k.t += dt) < 1.1);
    for (const k of this.pali) {
      const o = Math.exp(-5 * k.t) * Math.cos(k.t * 22), kraj = Math.min(1, (1.1 - k.t) * 5);
      this.gomila.postavi('pr:kazan', _m.compose(_p.set(k.x, 0, k.z), _q.setFromEuler(_e.set(0, 0, Math.sin(k.t * 14) * 0.12 * Math.exp(-3 * k.t), 'XYZ')), _s.set(KAZAN * kraj * (1 + o * 0.2), KAZAN * kraj * (1 - o * 0.3), KAZAN * kraj * (1 + o * 0.2))));
    }
    _s.set(1, 1, 1);

    // Sarajevska zima: sve pobijeli, pada snijeg
    let snijeg = 0;
    if (this.zima >= 0) {
      this.zima += dt;
      snijeg = Math.min(1, this.zima * 3) * Math.min(1, Math.max(0, 5 - this.zima) / 1.8);
      if (this.zima < 3.4 && dt > 0) for (let i = 0; i < 9 * malo; i++) c.dodaj({ x: v.minx + c.r() * (v.maxx - v.minx), y: 26 + c.r() * 8, z: v.minz + c.r() * (v.maxz - v.minz), vx: 3, vy: -15 - c.r() * 6, vz: 2, traje: 1.8, r0: 0.75, r1: 0.65, boja: '#ffffff', slika: SLIKA.pahulja, vokret: 1.5, a: 0.95, sjaj: 0.25 });
      if (this.zima >= 5) this.zima = -1;
    }
    U.uSnijeg.value = snijeg;

    // Sevdalinka: preko cijele mape se dižu note i srca
    if (this.sevdah >= 0) {
      this.sevdah += dt;
      if (this.sevdah < 4.5 && dt > 0) for (let i = 0; i < 3 * malo; i++) c.dodaj({ x: v.minx + c.r() * (v.maxx - v.minx), y: 1 + c.r() * 3, z: v.minz + c.r() * (v.maxz - v.minz), vx: Math.sin(this.vrijeme * 2) * 2, vy: 5 + c.r() * 3, traje: 1.9, r0: 1.1, r1: 1.7, boja: ['#d9b8ff', '#ff8ab0', '#fff0ff', '#9fc4ff'][Math.floor(c.r() * 4)], slika: c.r() > 0.3 ? SLIKA.nota : SLIKA.srce, vokret: (c.r() - 0.5) * 0.8, a: 0.95 });
      else if (this.sevdah >= 4.5) this.sevdah = -1;
    }

    // poplava: talas ide putem unazad
    if (this.poplava >= 0) {
      this.poplava += dt / 1.3;
      stazeMape(this.mapa).forEach((sz, i) => {
        const [a, b] = this.mapa.putevi[i].jezgro, s = b + (a - b) * Math.min(1, this.poplava), q = polozaj(sz, s), w = this.mapa.sirinaPuta;
        // čelo talasa i voda koja ostaje iza njega
        for (let k = 0; k < 9; k++) { const q2 = polozaj(sz, Math.min(b, s + k * 5)); this.krugovi.postavi(q2.x, q2.z, w * 0.62, k ? '#5fbfe0' : '#e6f8ff', k ? 0.75 - k * 0.075 : 0.9, OBLIK.pun, 0.4 + (9 - k) * 0.015); }
        for (let k = 0; k < 14 * malo; k++) {
          const o = (c.r() - 0.5) * w * 1.15, x = q.x + Math.cos(q.ugao) * o, z = q.z - Math.sin(q.ugao) * o, pjena = k % 2;
          c.dodaj({ x, y: 1.4, z, vx: -Math.sin(q.ugao) * 16, vz: -Math.cos(q.ugao) * 16, vy: 6 + c.r() * 11, g: 26, traje: 0.75, r0: pjena ? 1.4 : 1.7, r1: pjena ? 3 : 0.8, boja: pjena ? '#f2fbff' : '#8fdcf5', slika: pjena ? SLIKA.prah : SLIKA.kap, okret: 0, a: 0.95 });
        }
      });
      if (this.poplava >= 1) this.poplava = -1;
    }

    // Jato: golubovi prelete preko mape prema meti
    if (this.jato) {
      const j = this.jato; j.t += dt / 1.5;
      for (let i = 0; i < (this.nisko_ ? 14 : 34); i++) {
        const u = j.t * 1.5 - Math.abs(Math.sin(i * 7.3)) * 0.5; if (u < 0 || u > 1) continue;
        const o = (Math.sin(i * 3.7) * 0.5) * 34, x0 = v.minx - 30, x = x0 + (j.x - x0) * u * (1 + u * 0.2), z = j.z - 30 * (1 - u) + o * (1 - u * 0.7), k = this.pokret;
        k.faza = this.vrijeme * 22 + i * 2; k.zamah = 0.8;
        this.gomila.postavi('golub', _m.compose(_p.set(x, 17 - u * 9 + Math.sin(i * 5) * 3, z), _q.setFromEuler(_e.set(0.1, Math.PI / 2 - 0.3, 0, 'YXZ')), _s.setScalar(2.3)), k);
        if (c.r() > 0.985) c.dodaj({ x, y: 12, z, vy: -2, g: 1, traje: 1.4, r0: 0.8, r1: 0.7, boja: '#e9eef3', slika: SLIKA.pero, vokret: 3 });
      }
      if (j.t >= 1) { for (let i = 0; i < 14 * malo; i++) { const a = c.r() * 6.28; c.dodaj({ x: j.x, y: 5, z: j.z, vx: Math.sin(a) * 8, vz: Math.cos(a) * 8, vy: 6, g: 7, otpor: 1.5, traje: 1.2, r0: 0.9, r1: 0.8, boja: '#f2f5f8', slika: SLIKA.pero, vokret: 5 }); } this.jato = null; }
    }

    // vatromet (ide i kad je logika stala)
    if (this.slavlje_ >= 0) {
      const prije = this.slavlje_; this.slavlje_ += stvarno;
      if (Math.floor(prije * 3) !== Math.floor(this.slavlje_ * 3)) {
        const x = v.minx + (0.15 + c.r() * 0.7) * (v.maxx - v.minx), z = v.minz + (0.2 + c.r() * 0.6) * (v.maxz - v.minz), boja = ['#ffd45a', '#ff6a5a', '#7fd6ff', '#9be27a', '#ffffff'][Math.floor(c.r() * 5)];
        for (let i = 0; i < 46 * malo; i++) { const a = c.r() * 6.28, b = Math.acos(2 * c.r() - 1), s = 19; c.dodaj({ x, y: 22, z, vx: Math.sin(b) * Math.cos(a) * s, vy: Math.cos(b) * s, vz: Math.sin(b) * Math.sin(a) * s, g: 6, otpor: 1.3, traje: 1.3 + c.r() * 0.5, r0: i % 4 ? 1.9 : 2.6, r1: 0.4, boja: i % 4 ? boja : '#ffffff', slika: i % 3 ? SLIKA.iskra : SLIKA.zvijezda, sjaj: 0.35 }); }
      }
      for (let i = 0; i < 3 * malo; i++) c.dodaj({ x: v.minx + c.r() * (v.maxx - v.minx), y: 32, z: v.minz + c.r() * (v.maxz - v.minz), vx: (c.r() - 0.5) * 5, vy: -9, vz: 0, traje: 2.8, r0: 1.35, r1: 1.25, boja: ['#e2483d', '#f5c23a', '#4fae5a', '#4a8fe0', '#f4efe4'][Math.floor(c.r() * 5)], slika: SLIKA.list, vokret: (c.r() - 0.5) * 12 });
      if (this.slavlje_ > 6) this.slavlje_ = -1;
    }

    // dim iz dimnjaka
    const dim = this.scena.grad.dimnjaci;
    if (dim.length && dt > 0 && !this.nisko_ && (this.dimT -= dt) <= 0) {
      this.dimT = 0.16;
      const d = dim[Math.floor(c.r() * Math.min(dim.length, 9)) * Math.max(1, Math.floor(dim.length / 9)) % dim.length];
      c.dodaj({ x: d[0], y: d[1] + 0.4, z: d[2], vx: 1.4, vy: 2.6, otpor: 0.15, traje: 3.2, r0: 0.5, r1: 2.8, boja: '#e8e2da', slika: SLIKA.dim, a: 0.34, vokret: 0.3 });
    }
    c.tick(this.slavlje_ >= 0 ? stvarno : dt);
  }

  /** Pomjeri natpise (poslije kamere). */
  natpisi(dt: number): void {
    this.kmovi = this.kmovi.filter((k) => {
      k.t += dt;
      if (k.t > 1.1) { k.el.remove(); return false; }
      const p = this.scena.naEkran(k.x, k.y + Math.max(0, k.t) * 6, k.z), u = Math.max(0, k.t);
      const s = u < 0.12 ? 0.6 + u * 4.2 : Math.max(1, 1.1 - (u - 0.12));
      k.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${s.toFixed(3)})`;
      k.el.style.opacity = String(Math.min(1, (1.1 - k.t) * 2.5));
      return true;
    });
  }

  /** Nova partija: počisti sve što traje. */
  ocisti(): void {
    for (const k of this.kmovi) k.el.remove();
    this.kmovi = []; this.krugovi_ = []; this.pali = []; this.jato = null; this.zima = this.poplava = this.sevdah = this.slavlje_ = -1;
    this.zoneOd.clear(); this.luk.clear(); this.c.ocisti();
    U.uSnijeg.value = 0;
  }

  dispose(): void { for (const k of this.kmovi) k.el.remove(); this.kmovi = []; this.c.dispose(); }
}
