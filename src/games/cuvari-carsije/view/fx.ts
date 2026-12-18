/**
 * Efekti: projektili po obliku (ćevap, somun, žar, pite, papuča, voda, mlaz, golub, pismo,
 * paket), krug pogotka, plamen mangala, sposobnosti koje traju (kiša ćevapa, ljuta nana, sofra),
 * sitniš na mapi, „puf“ kad protivnik padne, iskakanje KM i zvjezdice iznad omamljenih.
 * Projektile vodi logika; ovdje se samo crtaju.
 */
import * as THREE from 'three';
import type { Oblik } from '../data/nadogradnje';
import { PROTIVNICI } from '../data/protivnici';
import type { Protivnik, Sitnis, Stanje, Toranj, Zona } from '../logic/types';
import { M, MT, RB, T, gold, hsh, mesh } from './kit';
import type { Scena } from './scena';
import { spoji } from './spoji';
import { VISINA_BACANJA, pigeon } from './tornjevi';

/** Visina „središta“ protivnika iznad tla (gdje ga projektil pogodi). */
export function visinaMete(vrsta: keyof typeof PROTIVNICI): number {
  if (vrsta === 'dron') return 7.5;
  if (vrsta === 'helikopter') return 13;
  if (vrsta === 'komandir') return 6;
  return 4;
}

interface Puf { x: number; y: number; z: number; t: number; vel: number }
interface Km { el: HTMLElement; x: number; y: number; z: number; t: number }
interface Krug { m: THREE.Mesh; t: number; r: number }
interface Plamen { x: number; z: number; t: number }
/** Kako se projektil vrti u letu. */
type Vrti = 'kotrlja' | 'frizbi' | 'ne';
interface Izgled { mreze: THREE.InstancedMesh[]; n: number; vrti: Vrti }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const JEDAN = new THREE.Vector3(1, 1, 1);
const KAP = 160;

function instance(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, scene: THREE.Scene, sjenka = true): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.count = 0; im.frustumCulled = false; im.castShadow = sjenka;
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(im);
  return im;
}

const BOJA_KRUGA: Record<Oblik, string> = {
  cevap: '#e0a860', somun: '#f0d29a', zar: '#ff7a2a', burek: '#e0a860', sirnica: '#f6ecd0', krompirusa: '#f0c060',
  papuca: '#ff6a5a', voda: '#8fdcf5', mlaz: '#8fdcf5', golub: '#ffffff', pismo: '#ffffff', paket: '#fff4d6',
};

const VRTI: Record<Oblik, Vrti> = {
  cevap: 'kotrlja', zar: 'kotrlja', papuca: 'kotrlja', somun: 'frizbi', burek: 'frizbi', sirnica: 'frizbi', krompirusa: 'frizbi',
  voda: 'ne', mlaz: 'ne', golub: 'ne', pismo: 'ne', paket: 'ne',
};

/** Modeli projektila (u metrima, gledaju prema +z). */
function modelProjektila(o: Oblik): THREE.Object3D {
  const g = new THREE.Group();
  const pita = (boja: string | null) => {
    const strana = M('#c98d4a', { roughness: 0.7 });
    mesh(new THREE.CylinderGeometry(0.95, 0.9, 0.35, 24), [strana, boja ? M(boja, { roughness: 0.8 }) : MT(T.pita, { roughness: 0.7 }), strana], 0, 0, 0, g);
  };
  switch (o) {
    case 'cevap': mesh(new THREE.CapsuleGeometry(0.32, 1.1, 4, 10), M('#7a4526', { roughness: 0.5 }), 0, 0, 0, g); break;
    case 'somun': mesh(new THREE.CylinderGeometry(1.05, 1.0, 0.32, 24), M('#e6c48d', { roughness: 0.85 }), 0, 0, 0, g); break;
    case 'zar': mesh(new THREE.IcosahedronGeometry(0.6, 0), new THREE.MeshStandardMaterial({ color: '#3a1408', emissive: '#ff5a12', emissiveIntensity: 1.8, roughness: 1, flatShading: true }), 0, 0, 0, g); break;
    case 'burek': pita(null); break;
    case 'sirnica': pita('#f3e6be'); break;
    case 'krompirusa': pita('#e3b55b'); break;
    case 'papuca': mesh(RB(0.6, 0.3, 1.25, 0.12), M('#a3262a', { roughness: 0.6 }), 0, 0, 0, g); mesh(RB(0.62, 0.2, 0.45, 0.08), M('#e2b44a'), 0, 0.12, 0.3, g); break;
    case 'voda': mesh(new THREE.SphereGeometry(0.75, 14, 10), new THREE.MeshStandardMaterial({ color: '#8fdcf5', transparent: true, opacity: 0.8, roughness: 0.05, emissive: '#2a6f8a', emissiveIntensity: 0.3 }), 0, 0, 0, g).scale.set(1, 1, 1.6); break;
    case 'mlaz': { const c = mesh(new THREE.CapsuleGeometry(0.5, 2.8, 4, 10), new THREE.MeshStandardMaterial({ color: '#a8e6fa', transparent: true, opacity: 0.75, roughness: 0.05, emissive: '#2a6f8a', emissiveIntensity: 0.35 }), 0, 0, 0, g); c.rotation.x = Math.PI / 2; break; }
    case 'golub': g.add(pigeon(true)); g.scale.setScalar(2.2); break;
    case 'pismo': g.add(pigeon(true)); mesh(new THREE.BoxGeometry(0.42, 0.04, 0.3), M('#f7f3ea'), 0, 0.05, 0.25, g); g.scale.setScalar(2.2); break;
    case 'paket': {
      const p = pigeon(true); p.position.y = 0.75; p.scale.setScalar(1.2); g.add(p);
      mesh(RB(1.0, 0.7, 0.85, 0.06), M('#b48a5a', { roughness: 0.85 }), 0, 0, 0, g);
      mesh(new THREE.BoxGeometry(1.04, 0.72, 0.08), M('#e9e0c8'), 0, 0, 0, g);
      g.scale.setScalar(1.5);
      break;
    }
  }
  // spoji gleda svijet korijena, pa umotaj da se skala zadrži
  const omot = new THREE.Group(); omot.add(g);
  return omot;
}

export class Efekti {
  private izgled = new Map<Oblik, Izgled>();
  private dim: THREE.InstancedMesh;
  private zvjezdice: THREE.InstancedMesh;
  private vatra: THREE.InstancedMesh;
  private novcici: THREE.InstancedMesh;
  private pufovi: Puf[] = [];
  private kmovi: Km[] = [];
  private krugovi: Krug[] = [];
  private bazen: THREE.Mesh[] = [];
  private plamenovi: Plamen[] = [];
  private zoneG = new Map<number, THREE.Group>();
  /** Početna tačka, udaljenost i visina svakog projektila (za luk). */
  private luk = new Map<number, { d0: number; y0: number; x0: number; z0: number }>();
  private vrijeme = 0;
  /** Niska grafika: manje dima i plamena i manje „+KM“ natpisa odjednom. */
  nisko = false;

  constructor(private scena: Scena, private sloj: HTMLElement) {
    const sc = scena.scene;
    for (const o of Object.keys(VRTI) as Oblik[]) {
      const sjenka = o !== 'voda' && o !== 'mlaz';
      const mreze = spoji(modelProjektila(o)).map((s) => instance(s.geo, s.mat, KAP, sc, sjenka));
      this.izgled.set(o, { mreze, n: 0, vrti: VRTI[o] });
    }
    this.dim = instance(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#f1ede6', roughness: 1, flatShading: true }), 256, sc, false);
    this.zvjezdice = instance(new THREE.OctahedronGeometry(0.6), new THREE.MeshStandardMaterial({ color: '#ffd24a', emissive: '#ffb800', emissiveIntensity: 0.8 }), 192, sc, false);
    this.vatra = instance(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff5a12', emissiveIntensity: 1.7, roughness: 1, flatShading: true }), 256, sc, false);
    const nov = new THREE.CylinderGeometry(1.1, 1.1, 0.24, 24); nov.rotateX(Math.PI / 2);
    this.novcici = instance(nov, M('#e8b93a', { metalness: 0.85, roughness: 0.25, emissive: '#7a5a10', emissiveIntensity: 0.5 }), 256, sc);
    const prsten = new THREE.RingGeometry(0.86, 1, 56); prsten.rotateX(-Math.PI / 2);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(prsten, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      m.visible = false; m.renderOrder = 3; sc.add(m); this.bazen.push(m);
    }
  }

  /** Protivnik je pao: oblačić dima. */
  puf(x: number, y: number, z: number, velik = false): void {
    if (this.pufovi.length > (this.nisko ? 20 : 50)) this.pufovi.shift();
    this.pufovi.push({ x, y, z, t: 0, vel: velik ? 2.2 : 1 });
  }

  /** Iskoči „+N KM“ iznad mjesta. */
  km(x: number, y: number, z: number, iznos: number): void {
    if (this.kmovi.length > (this.nisko ? 8 : 30)) { this.kmovi[0].el.remove(); this.kmovi.shift(); }
    const el = document.createElement('div');
    el.className = 'cc-km';
    el.textContent = `+${iznos} KM`;
    this.sloj.append(el);
    this.kmovi.push({ el, x, y, z, t: 0 });
  }

  /** Oblačić s tekstom iznad tačke (npr. „Svi stoj!“). */
  oblacic(x: number, y: number, z: number, tekst: string): void {
    const el = document.createElement('div');
    el.className = 'cc-km cc-oblacic';
    el.textContent = tekst;
    this.sloj.append(el);
    this.kmovi.push({ el, x, y, z, t: -0.6 });
  }

  /** Krug pogotka (šteta u krug, prskalica). */
  krug(x: number, z: number, r: number, oblik: Oblik): void {
    let k = this.krugovi.find((c) => c.t >= 0.4);
    if (!k) {
      const slobodan = this.bazen.find((b) => !this.krugovi.some((c) => c.m === b));
      if (slobodan) { k = { m: slobodan, t: 0, r }; this.krugovi.push(k); }
      else k = this.krugovi.reduce((a, c) => (c.t > a.t ? c : a));
    }
    k.t = 0; k.r = r;
    k.m.position.set(x, 0.45, z);
    (k.m.material as THREE.MeshBasicMaterial).color.set(BOJA_KRUGA[oblik]);
    k.m.visible = true;
  }

  /** Plamen mangala na tački. */
  plamen(x: number, z: number): void {
    if (this.plamenovi.length > 40) this.plamenovi.shift();
    this.plamenovi.push({ x, z, t: 0 });
  }

  /** Bljesak preko cijele mape (zima, poplava). */
  blic(boja: string): void {
    const el = document.createElement('div');
    el.className = 'cc-blic';
    el.style.background = boja;
    this.sloj.append(el);
    setTimeout(() => el.remove(), 900);
  }

  /** Nacrtaj projektile iz stanja logike (i ćevape koji padaju u kiši ćevapa). */
  projektili(st: Stanje, tornjevi: Map<number, Toranj>): void {
    const poId = new Map(st.protivnici.map((p) => [p.id, p]));
    for (const iz of this.izgled.values()) iz.n = 0;
    const zivi = new Set<number>();
    for (const pr of st.projektili) {
      zivi.add(pr.id);
      let l = this.luk.get(pr.id);
      if (!l) {
        const tw = tornjevi.get(pr.toranj);
        const izTornja = !!tw && Math.hypot(pr.x - tw.x, pr.z - tw.z) < 1;
        l = { d0: Math.max(Math.hypot(pr.cx - pr.x, pr.cz - pr.z), 1), y0: tw && izTornja ? Math.max(4, VISINA_BACANJA[tw.vrsta]) : 4, x0: pr.x, z0: pr.z };
        this.luk.set(pr.id, l);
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
    }
    for (const id of this.luk.keys()) if (!zivi.has(id)) this.luk.delete(id);
    // kiša ćevapa: ćevapi padaju po krugu
    for (const z of st.zone) {
      if (z.kod !== 'kisa-cevapa') continue;
      for (let k = 0; k < 16; k++) {
        const a = hsh(z.id * 31 + k) * Math.PI * 2, r = Math.sqrt(hsh(z.id * 17 + k * 3)) * z.r;
        const y = 24 - ((this.vrijeme * 32 + k * 7.3) % 24);
        this.stavi('cevap', z.x + Math.sin(a) * r, y, z.z + Math.cos(a) * r, a, k);
      }
    }
    for (const iz of this.izgled.values()) for (const im of iz.mreze) { im.count = iz.n; im.instanceMatrix.needsUpdate = true; }
  }

  private stavi(oblik: Oblik, x: number, y: number, z: number, ugao: number, id: number): void {
    const iz = this.izgled.get(oblik)!;
    if (iz.n >= KAP) return;
    _p.set(x, y, z);
    const spin = this.vrijeme * 14 + id;
    if (iz.vrti === 'kotrlja') _e.set(spin, ugao, Math.PI / 2, 'YXZ');
    else if (iz.vrti === 'frizbi') _e.set(0.25, spin, 0, 'YXZ');
    else _e.set(0, ugao, 0, 'YXZ');
    _m.compose(_p, _q.setFromEuler(_e), JEDAN);
    for (const im of iz.mreze) im.setMatrixAt(iz.n, _m);
    iz.n++;
  }

  /** Sposobnosti koje traju: kiša ćevapa (krug), ljuta nana (vrtlog oklagija) i sofra na putu. */
  zone(zone: Zona[], tornjevi: Map<number, Toranj>): void {
    const ids = new Set(zone.map((z) => z.id));
    for (const [id, g] of this.zoneG) if (!ids.has(id)) { this.scena.scene.remove(g); this.zoneG.delete(id); }
    for (const z of zone) {
      let g = this.zoneG.get(z.id);
      if (!g) { g = napraviZonu(z); g.userData.od = this.vrijeme; this.scena.scene.add(g); this.zoneG.set(z.id, g); }
      const tw = tornjevi.get(z.toranj);
      if (z.kod === 'nana-ljuta' && tw) { g.position.set(tw.x, 0, tw.z); g.children[1].rotation.y = this.vrijeme * 9; }
      else g.position.set(z.x, 0, z.z);
      // kratko naraste na početku i smanji se na kraju
      const k = Math.min(1, Math.min(this.vrijeme - g.userData.od, z.ostalo) * 4);
      g.scale.setScalar(0.2 + 0.8 * k);
    }
  }

  /** Sitniš na mapi: zlatni novčići koji se vrte (kupe se dodirom). */
  sitnis(lista: Sitnis[]): void {
    let n = 0;
    for (const c of lista) {
      if (n >= 256) break;
      _m.compose(_p.set(c.x, 2 + Math.sin(this.vrijeme * 3 + c.id) * 0.4, c.z), _q.setFromEuler(_e.set(0, this.vrijeme * 2.5 + c.id, 0, 'XYZ')), JEDAN);
      this.novcici.setMatrixAt(n++, _m);
    }
    this.novcici.count = n; this.novcici.instanceMatrix.needsUpdate = true;
  }

  /** Zvjezdice iznad omamljenih tornjeva i protivnika. */
  omamljeni(tornjevi: Toranj[], protivnici: Protivnik[], t: number): void {
    let n = 0;
    const krug = (x: number, y: number, z: number, r: number) => {
      for (let k = 0; k < 3 && n < 192; k++) {
        const a = t * 3 + (k * Math.PI * 2) / 3;
        _m.compose(_p.set(x + Math.sin(a) * r, y + Math.sin(t * 5 + k) * 0.4, z + Math.cos(a) * r), _q.setFromEuler(_e.set(0, t * 4, 0, 'XYZ')), JEDAN);
        this.zvjezdice.setMatrixAt(n++, _m);
      }
    };
    for (const tw of tornjevi) if (tw.omamljen > 0) krug(tw.x, 15, tw.z, 3);
    for (const p of protivnici) if (p.omamljen > 0) krug(p.x, visinaMete(p.vrsta) + 4, p.z, 1.8);
    this.zvjezdice.count = n; this.zvjezdice.instanceMatrix.needsUpdate = true;
  }

  tick(dt: number): void {
    this.vrijeme += dt;
    // dim: naraste pa se smanji
    let n = 0;
    const kuglica = this.nisko ? 3 : 5, plamicak = this.nisko ? 3 : 6;
    this.pufovi = this.pufovi.filter((p) => (p.t += dt) < 0.55);
    for (const p of this.pufovi) {
      const k = p.t / 0.55, r = Math.sin(Math.PI * Math.min(1, k * 1.25)) * 2.2 * p.vel;
      for (let i = 0; i < kuglica && n < 256; i++) {
        const a = i * 1.26 + p.x;
        _m.compose(_p.set(p.x + Math.sin(a) * r * 0.9, p.y + 1.5 + k * 3 + (i % 2) * 1.2, p.z + Math.cos(a) * r * 0.9), _q.identity(), _s.setScalar(Math.max(0.01, r * (0.7 + (i % 3) * 0.2))));
        this.dim.setMatrixAt(n++, _m);
      }
    }
    this.dim.count = n; this.dim.instanceMatrix.needsUpdate = true;
    // plamen: kuglice koje se dižu i gase
    n = 0;
    this.plamenovi = this.plamenovi.filter((p) => (p.t += dt) < 0.35);
    for (const p of this.plamenovi) {
      const k = p.t / 0.35;
      for (let i = 0; i < plamicak && n < 256; i++) {
        const a = i * 1.05 + p.x * 3, r = 1.2 + k * 2.2;
        _m.compose(_p.set(p.x + Math.sin(a) * r, 1 + k * 4 + (i % 3), p.z + Math.cos(a) * r), _q.identity(), _s.setScalar(Math.max(0.05, (1 - k) * (1.1 + (i % 2) * 0.5))));
        this.vatra.setMatrixAt(n++, _m);
      }
    }
    this.vatra.count = n; this.vatra.instanceMatrix.needsUpdate = true;
    // krugovi pogotka: rašire se i nestanu
    for (const k of this.krugovi) {
      k.t += dt;
      const u = Math.min(1, k.t / 0.4);
      k.m.visible = u < 1;
      k.m.scale.setScalar(Math.max(0.01, k.r * (0.35 + 0.65 * Math.sqrt(u))));
      (k.m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - u);
    }
    // KM iznad mjesta, lagano gore pa nestane
    this.kmovi = this.kmovi.filter((k) => {
      k.t += dt;
      if (k.t > 1.1) { k.el.remove(); return false; }
      const p = this.scena.naEkran(k.x, k.y + Math.max(0, k.t) * 6, k.z);
      k.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
      k.el.style.opacity = String(Math.min(1, Math.max(0, 1 - k.t / 1.1)));
      return true;
    });
  }

  /** Nova partija: počisti sve što traje. */
  ocisti(): void {
    for (const g of this.zoneG.values()) this.scena.scene.remove(g);
    this.zoneG.clear();
    this.luk.clear();
    this.pufovi = []; this.plamenovi = [];
    for (const k of this.krugovi) k.m.visible = false;
    this.krugovi = [];
  }

  dispose(): void { for (const k of this.kmovi) k.el.remove(); this.kmovi = []; }
}

/** Izgled sposobnosti koja traje (prvo dijete: krug na tlu; drugo: ono što se vrti). */
function napraviZonu(z: Zona): THREE.Group {
  const g = new THREE.Group();
  const tlo = (r: number, boja: string, op: number) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshBasicMaterial({ color: boja, transparent: true, opacity: op, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.4; m.renderOrder = 2; g.add(m);
  };
  if (z.kod === 'kisa-cevapa') { tlo(z.r, '#ff9a3a', 0.16); g.add(new THREE.Group()); }
  else if (z.kod === 'nana-ljuta') {
    tlo(z.r, '#ff4a3a', 0.13);
    const v = new THREE.Group(); g.add(v);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const o = mesh(new THREE.CylinderGeometry(0.2, 0.2, 3.2, 10), M('#a8763f', { roughness: 0.6 }), Math.sin(a) * 6, 4, Math.cos(a) * 6, v);
      o.rotation.set(0, a, Math.PI / 2, 'YXZ');
    }
  } else if (z.kod === 'sofra') {
    tlo(z.r + 1, '#ffe7a8', 0.18);
    const s = new THREE.Group(); g.add(s);
    const drvo = M('#8a5a32', { roughness: 0.7 }), bakar = M('#b87333', { metalness: 0.65, roughness: 0.3 });
    mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.25, 32), drvo, 0, 1.0, 0, s);
    mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.9, 24), drvo, 0, 0.45, 0, s);
    mesh(new THREE.CylinderGeometry(1.3, 1.2, 0.2, 28), bakar, 0, 1.22, 0, s);
    const p = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28), new THREE.MeshStandardMaterial({ map: T.pita, roughness: 0.7 }));
    p.rotation.x = -Math.PI / 2; p.position.y = 1.33; s.add(p);
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5;
      mesh(new THREE.SphereGeometry(0.45, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M('#f4f1e8', { side: THREE.DoubleSide }), Math.sin(a) * 2.4, 1.55, Math.cos(a) * 2.4, s);
      mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 14), M(k % 2 ? '#c7302a' : '#f3e6be'), Math.sin(a) * 2.4, 1.4, Math.cos(a) * 2.4, s);
    }
    mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.9, 12), gold(), 0.4, 1.6, -0.9, s);
  } else g.add(new THREE.Group());
  return g;
}
