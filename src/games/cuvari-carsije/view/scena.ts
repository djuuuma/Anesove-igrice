/**
 * Scena: renderer, kamera koja gleda koso (48°) i uvijek pokaže cijeli vidljivi dio mape,
 * svjetlo dan → sumrak → noć po talasima i pretvaranje dodira u tačku na tlu.
 */
import * as THREE from 'three';
import type { Mapa } from '../maps/types';
import type { Grafika } from './cuvanje';
import { type Grad, napraviGrad } from './grad';
import { V } from './kit';

export type Doba = 'dan' | 'sumrak' | 'noc';
interface Svjetlo { sky: string; gnd: string; hemi: number; sun: string; sunI: number; dir: [number, number, number]; exp: number; lamp: number; lampL: number; win: number; beacon: number }
const DOBA: Record<Doba, Svjetlo> = {
  dan: { sky: '#dbe9ff', gnd: '#b8a88f', hemi: 1.25, sun: '#fff1dc', sunI: 2.7, dir: [-0.55, 1, -0.4], exp: 1.0, lamp: 0.2, lampL: 0, win: 0, beacon: 1 },
  sumrak: { sky: '#c0aee0', gnd: '#8a6a52', hemi: 0.95, sun: '#ffb070', sunI: 2.5, dir: [-1, 0.62, -0.3], exp: 1.08, lamp: 2.2, lampL: 22, win: 0.35, beacon: 1.6 },
  noc: { sky: '#4a5fa3', gnd: '#24202c', hemi: 0.5, sun: '#a9bdff', sunI: 0.6, dir: [-0.35, 1, 0.3], exp: 1.25, lamp: 3.2, lampL: 55, win: 1.1, beacon: 2.4 },
};
/** Doba dana po talasu (plan §11): dan do 10., sumrak do 25., poslije noć. */
export const dobaZaTalas = (n: number): Doba => (n <= 10 ? 'dan' : n <= 25 ? 'sumrak' : 'noc');

const NAGIB = (48 * Math.PI) / 180;

export interface ScenaOpcije {
  /** Izbor s uređaja; null = počni s visokom i pređi na nisku ako je dugo sporo. */
  grafika?: Grafika | null;
  /** Scena je sama prešla na nisku grafiku (da se zapamti za sljedeću partiju). */
  naNisko?: () => void;
}

export class Scena {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(28, 1, 1, 2000);
  readonly grad: Grad;
  private hemi = new THREE.HemisphereLight('#fff', '#888', 1);
  private sun = new THREE.DirectionalLight('#fff', 2);
  private centar: THREE.Vector3;
  private trenutno: Svjetlo = { ...DOBA.dan };
  private cilj: Svjetlo = DOBA.dan;
  /** Jačina rotacija na vozilima (za trepćuća svjetla), po dobu dana. */
  beacon = 1;
  private sirina = 1;
  private visina = 1;
  private ray = new THREE.Raycaster();
  private ravan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(readonly canvasRoditelj: HTMLElement, readonly mapa: Mapa, private readonly opcije: ScenaOpcije = {}) {
    const nisko = opcije.grafika === 'niska';
    this.rucno = opcije.grafika != null;
    // antialias se bira samo pri pravljenju; niska grafika ga nema od sljedeće partije
    this.renderer = new THREE.WebGLRenderer({ antialias: !nisko, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'cc-canvas';
    canvasRoditelj.append(this.renderer.domElement);

    this.scene.background = new THREE.Color('#bdb4a0');
    const v = mapa.vidljivo;
    this.centar = V((v.minx + v.maxx) / 2, 0, (v.minz + v.maxz) / 2);
    const ext = Math.max(v.maxx - v.minx, v.maxz - v.minz) / 2 + 30;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.6;
    const c = this.sun.shadow.camera; c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 1; c.far = 600;
    this.sun.target.position.copy(this.centar);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.grad = napraviGrad(this.scene, mapa);
    this.primijeni(DOBA.dan);
    if (nisko) this.postaviKvalitet(false);
    else this.velicina();
  }

  /** Prilagodi platno i kameru veličini elementa. */
  velicina(): void {
    const r = this.canvasRoditelj.getBoundingClientRect();
    this.sirina = Math.max(1, Math.round(r.width)); this.visina = Math.max(1, Math.round(r.height));
    this.renderer.setSize(this.sirina, this.visina, false);
    this.cam.aspect = this.sirina / this.visina;
    this.cam.updateProjectionMatrix();
    this.namjestiKameru();
  }

  /** Kamera nagnuta 48°: najbliža udaljenost na kojoj cijeli vidljivi dio stane na ekran. */
  private namjestiKameru(): void {
    const v = this.mapa.vidljivo, m = 2;
    const uglovi = [[v.minx - m, v.minz - m], [v.maxx + m, v.minz - m], [v.minx - m, v.maxz + m], [v.maxx + m, v.maxz + m]].map(([x, z]) => V(x, 0, z));
    const tgt = this.centar.clone(), cam = this.cam;
    for (let it = 0; it < 4; it++) {
      let lo = 20, hi = 3000;
      for (let k = 0; k < 40; k++) {
        const dd = (lo + hi) / 2;
        cam.position.set(tgt.x, dd * Math.cos(NAGIB), tgt.z + dd * Math.sin(NAGIB)); cam.lookAt(tgt); cam.updateMatrixWorld();
        const ok = uglovi.every((u) => { const p = u.clone().project(cam); return Math.abs(p.x) <= 0.98 && Math.abs(p.y) <= 0.98; });
        if (ok) hi = dd; else lo = dd;
      }
      cam.position.set(tgt.x, hi * Math.cos(NAGIB), tgt.z + hi * Math.sin(NAGIB)); cam.lookAt(tgt); cam.updateMatrixWorld();
      const ys = uglovi.map((u) => u.clone().project(cam).y);
      tgt.z += ((Math.max(...ys) + Math.min(...ys)) / 2) * 25;
    }
  }

  postaviDoba(d: Doba, odmah = false): void {
    this.cilj = DOBA[d];
    if (odmah) { this.trenutno = { ...DOBA[d] }; this.primijeni(this.trenutno); }
  }

  private primijeni(P: Svjetlo): void {
    this.hemi.color.set(P.sky); this.hemi.groundColor.set(P.gnd); this.hemi.intensity = P.hemi;
    this.sun.color.set(P.sun); this.sun.intensity = P.sunI;
    this.sun.position.copy(this.centar).add(V(...P.dir).normalize().multiplyScalar(220));
    this.renderer.toneMappingExposure = P.exp;
    for (const m of this.grad.fenjeri) m.emissiveIntensity = P.lamp;
    for (const m of this.grad.prozori) m.emissiveIntensity = P.win;
    for (const l of this.grad.svjetla) l.intensity = P.lampL;
    this.beacon = P.beacon;
  }

  /** Lagan prelaz u novo doba dana (oko 3 s). */
  private prelaz(dt: number): void {
    const a = this.trenutno, b = this.cilj;
    if (a === b) return;
    const k = Math.min(1, dt / 1.5);
    const boja = (x: string, y: string) => '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    const broj = (x: number, y: number) => x + (y - x) * k;
    const isto = (['hemi', 'sunI', 'exp', 'lamp', 'lampL', 'win', 'beacon'] as const).every((n) => Math.abs(a[n] - b[n]) < 0.01);
    if (isto) { this.trenutno = b; this.primijeni(b); return; }
    this.trenutno = {
      sky: boja(a.sky, b.sky), gnd: boja(a.gnd, b.gnd), sun: boja(a.sun, b.sun),
      hemi: broj(a.hemi, b.hemi), sunI: broj(a.sunI, b.sunI), exp: broj(a.exp, b.exp), lamp: broj(a.lamp, b.lamp),
      lampL: broj(a.lampL, b.lampL), win: broj(a.win, b.win), beacon: broj(a.beacon, b.beacon),
      dir: a.dir.map((x, i) => broj(x, b.dir[i])) as [number, number, number],
    };
    this.primijeni(this.trenutno);
  }

  /** Tačka na tlu ispod piksela (clientX, clientY), ili null. */
  naTlu(clientX: number, clientY: number): { x: number; z: number } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.cam);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(this.ravan, p) ? { x: p.x, z: p.z } : null;
  }

  /** Piksel (u elementu platna) za tačku u svijetu. */
  naEkran(x: number, y: number, z: number): { x: number; y: number } {
    const p = new THREE.Vector3(x, y, z).project(this.cam);
    return { x: ((p.x + 1) / 2) * this.sirina, y: ((1 - p.y) / 2) * this.visina };
  }

  // ---------------- kvalitet ----------------
  private vremena: number[] = [];
  private nisko = false;
  /** Igrač je sam izabrao kvalitet: ne mijenjaj ga više sam. */
  private rucno = false;
  /** Ako je dugo sporo, pređi na nisku grafiku i javi to (plan §12). */
  private pratiBrzinu(dt: number): void {
    if (this.nisko || this.rucno) return;
    // skriven tab ili zastoj (npr. učitavanje) nije sporost uređaja
    if (dt > 0.25 || document.hidden) return;
    this.vremena.push(dt);
    if (this.vremena.length < 180) return;
    const prosjek = this.vremena.reduce((s, x) => s + x, 0) / this.vremena.length;
    this.vremena = [];
    if (prosjek > 1 / 30) { this.postaviKvalitet(false); this.opcije.naNisko?.(); }
  }
  /**
   * Niska grafika: bez sjenki, jedan piksel platna po CSS pikselu i bez pravih svjetala fenjera
   * (fenjeri i dalje svijetle). Efekte (`fx.ts`) smanjuje partija.
   */
  postaviKvalitet(visok: boolean, rucno = false): void {
    this.nisko = !visok;
    if (rucno) this.rucno = true;
    this.renderer.shadowMap.enabled = visok;
    this.sun.castShadow = visok;
    for (const l of this.grad.svjetla) l.visible = visok;
    this.renderer.setPixelRatio(visok ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; });
    this.velicina();
  }
  get visokKvalitet(): boolean { return !this.nisko; }

  crtaj(dt: number): void {
    this.prelaz(dt);
    this.pratiBrzinu(dt);
    this.renderer.render(this.scene, this.cam);
  }

  dispose(): void {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mt of mats) mt.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
