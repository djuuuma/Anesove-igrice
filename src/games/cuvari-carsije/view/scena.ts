/**
 * Scena: renderer, kamera koja gleda koso (48°) i na punom pogledu pokaže cijeli vidljivi dio mape,
 * zum (isječak punog pogleda, `zum.ts`), svjetlo dan → sumrak → noć po talasima i pretvaranje dodira u
 * tačku na tlu. Pravo svjetlo je samo sunce (mjesec); fenjere i prozore osvjetljava mapa svjetla.
 */
import * as THREE from 'three';
import type { Mapa } from '../maps/types';
import type { Grafika } from './cuvanje';
import { type Grad, napraviGrad } from './grad';
import { V } from './kit';
import { KANAL, U } from './materijal';
import { SLOJ_SJENKE } from './spoji';
import { PUN, type Zum, pomjeri, prema, stegni, zumiraj } from './zum';

export type Doba = 'dan' | 'sumrak' | 'noc';
interface Svjetlo {
  sky: string; gnd: string; hemi: number; sun: string; sunI: number; dir: [number, number, number]; exp: number;
  /** Noć 0–1: koliko svijetli mapa svjetla. */
  noc: number;
  /** Jačina fenjera, prozora, farova i rotacija. */
  lamp: number; win: number; far: number; beacon: number;
  magla: string; rub: string; ambijent: string; oblaci: number;
}
const DOBA: Record<Doba, Svjetlo> = {
  dan: { sky: '#cfe4ff', gnd: '#c2a27c', hemi: 1.5, sun: '#ffe2b4', sunI: 3.6, dir: [-0.8, 0.95, -0.35], exp: 1.02, noc: 0, lamp: 0.12, win: 0, far: 0.3, beacon: 1, magla: '#d6dfe2', rub: '#b39c72', ambijent: '#ffffff', oblaci: 0.16 },
  sumrak: { sky: '#b9b4ee', gnd: '#b98a68', hemi: 1.45, sun: '#ffb676', sunI: 3.2, dir: [-1, 0.5, -0.25], exp: 1.02, noc: 0.33, lamp: 1.7, win: 0.4, far: 1.2, beacon: 1.6, magla: '#d9b7ac', rub: '#a0684a', ambijent: '#ffd9c4', oblaci: 0.1 },
  noc: { sky: '#6f8be0', gnd: '#3a3350', hemi: 1.25, sun: '#a9c2ff', sunI: 1.5, dir: [-0.6, 0.9, 0.25], exp: 1, noc: 1, lamp: 2.6, win: 1.1, far: 2, beacon: 2.2, magla: '#27345c', rub: '#5a78c8', ambijent: '#8f9ed0', oblaci: 0 },
};
const BOJE = ['sky', 'gnd', 'sun', 'magla', 'rub', 'ambijent'] as const, BROJEVI = ['hemi', 'sunI', 'exp', 'noc', 'lamp', 'win', 'far', 'beacon', 'oblaci'] as const;
/** Doba dana po talasu (plan §11): dan do 10., sumrak do 25., poslije noć. */
export const dobaZaTalas = (n: number): Doba => (n <= 10 ? 'dan' : n <= 25 ? 'sumrak' : 'noc');

const NAGIB = (48 * Math.PI) / 180;
/** Obris tornjeva na punom pogledu (CSS pikseli). */
const OBRIS = 1.3;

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
  /** Zum koji se crta i zum prema kojem ide. */
  private zumSad: Zum = PUN;
  private zumCilj: Zum = PUN;
  private potres = 0;
  private readonly mirno = matchMedia('(prefers-reduced-motion: reduce)');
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
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'cc-canvas';
    canvasRoditelj.append(this.renderer.domElement);

    this.scene.background = new THREE.Color(DOBA.dan.magla);
    const v = mapa.vidljivo;
    this.centar = V((v.minx + v.maxx) / 2, 0, (v.minz + v.maxz) / 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.45;
    // likovi bacaju sjenku preko pojednostavljenih mreža koje kamera ne vidi (`Gomila`)
    this.sun.shadow.camera.layers.enable(SLOJ_SJENKE);
    this.sun.target.position.copy(this.centar);
    this.scene.add(this.hemi, this.sun, this.sun.target);
    U.uSnijeg.value = 0;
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
    cam.clearViewOffset(); cam.near = 1; cam.far = 4000; cam.updateProjectionMatrix();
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
    const daleko = cam.position.distanceTo(tgt);
    cam.near = daleko * 0.35; cam.far = daleko + 900;
    this.primijeniZum(0, 0);
  }

  // ---------------- zum ----------------

  get zum(): Zum { return this.zumSad; }
  /** Zum prema kojem se ide (za dugmad: uvijek od posljednjeg cilja). */
  get zumKojiSlijedi(): Zum { return this.zumCilj; }
  get velicinaPlatna(): { w: number; h: number } { return { w: this.sirina, h: this.visina }; }

  /** Isječak punog pogleda; `dx`, `dy` su piksel-dva drhtanja. */
  private primijeniZum(dx: number, dy: number): void {
    const { z, x, y } = this.zumSad, w = this.sirina, h = this.visina;
    if (z === 1 && !dx && !dy) { this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); }
    else this.cam.setViewOffset(w, h, x * w + dx, y * h + dy, w / z, h / z);
    this.cam.updateMatrixWorld();
    const px = OBRIS * Math.sqrt(z);
    U.uObris.value.set((2 * px) / w, (2 * px) / h);
  }
  postaviZum(p: Zum, glatko = false): void {
    this.zumCilj = stegni(p);
    if (!glatko || this.mirno.matches) { this.zumSad = this.zumCilj; this.primijeniZum(0, 0); }
  }
  /** Zumiraj `k` puta oko tačke na ekranu (CSS pikseli od gornjeg lijevog ugla platna). */
  zumirajOko(k: number, px: number, py: number, glatko = false): void {
    const od = glatko ? this.zumCilj : this.zumSad;
    this.postaviZum(zumiraj(od, od.z * k, px / this.sirina, py / this.visina), glatko);
  }
  /** Povuci sliku za `dx`, `dy` CSS piksela. */
  povuci(dx: number, dy: number, glatko = false): void {
    this.postaviZum(pomjeri(glatko ? this.zumCilj : this.zumSad, dx / this.sirina, dy / this.visina), glatko);
  }

  /** Kratko drhtanje slike (pad bossa); nema ga uz „manje pokreta“. */
  zatresi(): void { if (!this.mirno.matches) this.potres = 0.45; }

  private osvjeziKameru(dt: number): void {
    const stari = this.zumSad;
    if (this.zumSad !== this.zumCilj) this.zumSad = prema(this.zumSad, this.zumCilj, 1 - Math.exp(-dt * 14));
    let dx = 0, dy = 0;
    if (this.potres > 0) {
      const a = (this.potres / 0.45) ** 2 * 4;
      this.potres = Math.max(0, this.potres - dt);
      if (this.potres > 0) { dx = Math.sin(this.potres * 71) * a; dy = Math.cos(this.potres * 93) * a; }
      this.primijeniZum(dx, dy);
    } else if (stari !== this.zumSad) this.primijeniZum(0, 0);
  }

  postaviDoba(d: Doba, odmah = false): void {
    this.cilj = DOBA[d];
    if (odmah) { this.trenutno = { ...DOBA[d] }; this.primijeni(this.trenutno); }
  }

  private primijeni(P: Svjetlo): void {
    this.hemi.color.set(P.sky); this.hemi.groundColor.set(P.gnd); this.hemi.intensity = P.hemi;
    this.sun.color.set(P.sun); this.sun.intensity = P.sunI;
    U.uSunce.value.set(...P.dir).normalize();
    this.sun.position.copy(this.centar).addScaledVector(U.uSunce.value, 220);
    this.okvirSjenke();
    this.renderer.toneMappingExposure = P.exp;
    (this.scene.background as THREE.Color).set(P.magla);
    U.uNoc.value = P.noc; U.uOblaci.value = P.oblaci;
    U.uNebo.value.set(P.sky); U.uTlo.value.set(P.gnd); U.uMagla.value.set(P.magla); U.uRub.value.set(P.rub); U.uAmbijent.value.set(P.ambijent);
    this.kanali(0);
  }

  /** Kamera sjenke obuhvata tačno vidljivi dio mape (oštrije sjenke). */
  private okvirSjenke(): void {
    const v = this.mapa.vidljivo, c = this.sun.shadow.camera;
    c.position.copy(this.sun.position); c.lookAt(this.centar); c.updateMatrixWorld();
    const kutija = new THREE.Box3(), inv = c.matrixWorldInverse.copy(c.matrixWorld).invert();
    for (const x of [v.minx - 6, v.maxx + 6]) for (const z of [v.minz - 8, v.maxz + 6]) for (const y of [0, 20]) kutija.expandByPoint(V(x, y, z).applyMatrix4(inv));
    // zbog perspektive se pri vrhu ekrana vidi i dio grada pored mape; bez njega se sjena kuća tamo prekine
    for (const x of [v.minx - 22, v.maxx + 22]) kutija.expandByPoint(V(x, 0, v.minz - 10).applyMatrix4(inv));
    c.left = kutija.min.x; c.right = kutija.max.x; c.bottom = kutija.min.y; c.top = kutija.max.y; c.near = 1; c.far = Math.max(420, -kutija.min.z + 60);
    c.updateProjectionMatrix();
  }

  /** Jačina svjetala na modelima; rotacije trepću po vremenu igre `t`. */
  kanali(t: number): void {
    const P = this.trenutno, on = Math.max(0, Math.sin(t * 9)), K = U.uKanali.value;
    K[KANAL.rotacija] = (0.35 + 1.9 * on * on) * P.beacon;
    K[KANAL.rotacija2] = (0.35 + 1.9 * Math.max(0, Math.sin(t * 9 + Math.PI)) ** 2) * P.beacon;
    K[KANAL.fenjer] = P.lamp; K[KANAL.prozor] = P.win; K[KANAL.farovi] = P.far;
  }

  /** Lagan prelaz u novo doba dana (oko 3 s). */
  private prelaz(dt: number): void {
    const a = this.trenutno, b = this.cilj;
    if (a === b) return;
    if (BROJEVI.every((n) => Math.abs(a[n] - b[n]) < 0.01)) { this.trenutno = b; this.primijeni(b); return; }
    const k = Math.min(1, dt / 1.5), n = { ...a };
    for (const c of BOJE) n[c] = '#' + new THREE.Color(a[c]).lerp(new THREE.Color(b[c]), k).getHexString();
    for (const c of BROJEVI) n[c] = a[c] + (b[c] - a[c]) * k;
    n.dir = a.dir.map((x, i) => x + (b.dir[i] - x) * k) as [number, number, number];
    this.trenutno = n;
    this.primijeni(n);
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
  /** Partija namjerno crta rjeđe (mirna priprema): to nije sporost uređaja. */
  usporeno = false;
  /** Ako je dugo sporo, pređi na nisku grafiku i javi to (plan §12). */
  private pratiBrzinu(dt: number): void {
    if (this.nisko || this.rucno) return;
    // skriven tab ili zastoj (npr. učitavanje) nije sporost uređaja
    if (dt > 0.25 || document.hidden || this.usporeno) return;
    this.vremena.push(dt);
    if (this.vremena.length < 180) return;
    const prosjek = this.vremena.reduce((s, x) => s + x, 0) / this.vremena.length;
    this.vremena = [];
    if (prosjek > 1 / 30) { this.postaviKvalitet(false); this.opcije.naNisko?.(); }
  }
  /**
   * Niska grafika: bez pravih sjenki (partija crta meke mrlje ispod likova) i jedan piksel platna po
   * CSS pikselu. Tlo, teksture i noćno svjetlo ostaju. Čestice (`cestice.ts`) smanjuje partija.
   */
  postaviKvalitet(visok: boolean, rucno = false): void {
    this.nisko = !visok;
    if (rucno) this.rucno = true;
    this.renderer.shadowMap.enabled = visok;
    this.sun.castShadow = visok;
    this.renderer.setPixelRatio(visok ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; });
    this.velicina();
  }
  get visokKvalitet(): boolean { return !this.nisko; }

  /** Nacrtaj kadar: `t` je vrijeme igre (stoji u pauzi), `dt` stvarno proteklo. */
  crtaj(dt: number, t = 0): void {
    this.prelaz(dt);
    this.osvjeziKameru(dt);
    this.pratiBrzinu(dt);
    U.uT.value = t;
    this.kanali(t);
    this.renderer.render(this.scene, this.cam);
  }

  dispose(): void {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mt of mats) mt.dispose();
    });
    for (const t of this.grad.slike) t.dispose();
    U.uSnijeg.value = 0;
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
