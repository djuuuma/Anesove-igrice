import * as THREE from 'three';
import { moverX } from '../logic/collisions';
import { S_MIN, VBOOST, VMIN } from '../logic/constants';
import type { Level } from '../logic/level';
import { clamp, damp, lerp, smooth } from '../logic/math';
import type { RideState } from '../logic/ride';
import { surfaceHeight } from '../logic/surface';
import { trackAt, type TrackPoint } from '../logic/track';
import { wpos } from './teren';

/** Vidni ugao (stepeni, po visini): na startu, i koliko se proširi do najveće brzine. */
const FOV = 62;
const FOV_BRZINA = 17;
/** Koliko metara iza Pahuljka je kamera kad je spor i kad je brz (šire a bliže = osjećaj brzine). */
const IZA = 7.2;
const IZA_BRZO = 5.7;
/** Visina kamere iznad leda kad je spor i kad je brz: što niže, to led brže promiče. */
const VISINA = 3.1;
const VISINA_BRZO = 2.35;
/** Pred prelomom staze kamera se digne najviše ovoliko (m), da se vidi dalje niz strminu. */
const PREGLED = 2.6;
/** Do koliko metara ispred Pahuljka treba da se vidi led. */
const PREGLED_S = 42;
/** Kad je Pahuljko ovoliko visoko (leteći ćilim), kamera ide ispod natpisa i zastavica iznad staze. */
const KAMERA_MAX = 5.7;

/**
 * Kamera koja ide iza Pahuljka po stazi: na startu se spusti odozgo, u vožnji je sve niža i bliža
 * što je brži (a vidni ugao širi), naginje se u krivini, pred strminom se digne da se vidi preko
 * preloma, zaobilazi visoke prepreke pored kojih je Pahuljko prošao, a na cilju ga obiđe.
 */
export class ChaseCamera {
  readonly camera: THREE.PerspectiveCamera;
  /** Bez podrhtavanja, naginjanja i velikih promjena vidnog ugla (`prefers-reduced-motion`). */
  mirno = false;
  private init = false;
  private u = 0;
  private h = VISINA;
  private lu = 0;
  private lh = 0.9;
  private fov = FOV;
  private iza = IZA;
  private dizanje = 0;
  private nagib = 0;
  /** Izglađena brzina: razlika prema pravoj je ubrzanje (kamera malo zaostane). */
  private vs = 0;
  private udarac = 0;
  private intro = 0;
  private shakeK = 0;
  private t = 0;
  private trag: Float32Array;
  private zadnji = 0;
  private f: TrackPoint = {} as TrackPoint;
  private cp = new THREE.Vector3();
  private lk = new THREE.Vector3();
  private tmp = new THREE.Vector3();

  constructor(private level: Level) {
    // blizu kamere nikad nema ničega, a veći `near` daje tačniju dubinu (daleki krovovi ne trepere)
    this.camera = new THREE.PerspectiveCamera(FOV, 375 / 812, 0.5, 3200);
    this.trag = new Float32Array(Math.ceil(level.track.end - S_MIN) + 1);
  }

  /** Drugi nivo: kamera kreće od njegovog starta. */
  setLevel(level: Level): void {
    this.level = level;
    this.trag = new Float32Array(Math.ceil(level.track.end - S_MIN) + 1);
    this.init = false;
  }

  /** Novi pokušaj: `quick` = kraći uvod (ponovni start istog nivoa). */
  reset(quick: boolean): void {
    this.init = false;
    this.intro = quick ? 0.55 : 0;
    this.shakeK = 0;
    this.udarac = 0;
  }

  shake(k: number): void {
    if (!this.mirno) this.shakeK = Math.max(this.shakeK, k);
  }

  /** Kratak trzaj naprijed (ubrzivač, raketa, prelom velike strmine): kamera zaostane, vidni ugao se raširi. */
  punch(k: number): void {
    this.udarac = Math.max(this.udarac, this.mirno ? k * 0.25 : k);
  }

  /**
   * Koliko se kamera (`iza` m iza `sv`, visine `h`) mora dići da se led vidi do PREGLED_S m ispred
   * Pahuljka: prava od te tačke do kamere ne smije proći kroz prelom staze.
   */
  private pregled(sv: number, h: number): number {
    const TR = this.level.track, D = this.iza + PREGLED_S;
    const y0 = trackAt(TR, sv - this.iza, this.f).y;
    const yT = trackAt(TR, sv + PREGLED_S, this.f).y;
    let treba = 0;
    for (let d = this.iza + 6; d < D - 3; d += 6) {
      const y = trackAt(TR, sv - this.iza + d, this.f).y;
      // visina kamere iz koje prava preko tačke (d, y) stigne do cilja pogleda (D, yT)
      treba = Math.max(treba, y + ((y - yT) * d) / (D - d) - y0);
    }
    return clamp(treba + 0.3 - h, 0, PREGLED);
  }

  /**
   * Ako bi kamera prošla kroz visoku prepreku, pomjeri `u` prema mjestu na kojem je Pahuljko prošao
   * pored nje (`trag`): tuda se sigurno može, i kad je prolaz između dvije prepreke uzak.
   */
  private zaobidji(u: number, h: number, sc: number, c: RideState): number {
    const L = this.level;
    // prepreke su poredane po s: gledaju se one od malo iza kamere do malo ispred Pahuljka
    for (let i = L.obstacles.length - 1; i >= 0; i--) {
      const o = L.obstacles[i];
      if (o.s < sc - o.hd - 14) break;
      if (o.s > c.s + 14 || o.h + 0.55 < h) continue;
      u = this.odmakni(u, o.x, o.hw, Math.abs(o.s - sc) - o.hd, this.tragX(o.s, c));
    }
    for (const m of L.movers) {
      if (Math.abs(m.s - sc) > 14 || m.h + 0.55 < h) continue;
      const x = moverX(m, c.clock);
      if (Math.abs(x) < 9) u = this.odmakni(u, x, m.hw, Math.abs(m.s - sc) - m.hd, this.tragX(m.s, c));
    }
    return u;
  }

  private odmakni(u: number, x: number, hw: number, ds: number, xr: number): number {
    const sd = xr >= x ? 1 : -1, rub = sd * Math.min(sd * x + hw + 0.62, sd * xr);
    return (u - rub) * sd >= 0 ? u : lerp(u, rub, smooth(clamp(1 - ds / 9, 0, 1)));
  }

  /** Bočni pomak na kojem je Pahuljko prošao pored `s` (ispred njega: gdje je sad). */
  private tragX(s: number, c: RideState): number {
    return s >= c.s ? c.x : this.trag[clamp(Math.round(s - S_MIN), 0, this.trag.length - 1)];
  }

  private zapamti(c: RideState): void {
    const i = clamp(Math.round(c.s - S_MIN), 0, this.trag.length - 1);
    for (let k = this.zadnji < i && i - this.zadnji < 20 ? this.zadnji + 1 : i; k <= i; k++) this.trag[k] = c.x;
    this.zadnji = i;
  }

  /**
   * `sv` = gdje je Pahuljko uz stazu (na startu povučen unazad), `pah` = njegov položaj, `lift` =
   * visina leda ispod njega (zid korita).
   */
  update(dt: number, c: RideState, sv: number, f: TrackPoint, pah: THREE.Vector3, pullBackExtra: number, lift = 0): void {
    const TR = this.level.track, vozi = c.phase === 'voznja', first = !this.init;
    this.init = true;
    this.intro += dt;
    this.t += dt;
    const na = (a: number, b: number, k: number) => (first ? b : damp(a, b, k, dt));
    this.zapamti(c);
    this.vs = na(this.vs, c.v, 2.2);
    this.udarac = Math.max(0, this.udarac - dt * 1.5);
    // 0 pri najmanjoj, 1 pri najvećoj brzini ubrzivača, malo preko 1 na velikoj strmini
    const brz = vozi ? clamp((c.v - VMIN) / (VBOOST - VMIN), 0, 1.25) : 0;
    const u2 = this.udarac * this.udarac;

    // ---------- položaj ----------
    const zaostaje = vozi && !this.mirno ? clamp((c.v - this.vs) * 0.11, -0.5, 1.3) : 0;
    this.iza = na(this.iza, lerp(IZA, IZA_BRZO, brz) + zaostaje + u2 * 1.1, 6);
    const back = this.iza + pullBackExtra, sc = sv - back;
    const up = c.h + lift;
    const osnova = lerp(VISINA, VISINA_BRZO, brz);
    this.dizanje = na(this.dizanje, vozi ? this.pregled(sv, osnova) : 0, 3.2);
    this.h = na(this.h, Math.min(osnova + up * 0.85, Math.max(KAMERA_MAX, osnova + lift)), 5);
    const h = Math.min(this.h + this.dizanje, Math.max(KAMERA_MAX, this.h));
    this.u = na(this.u, c.x * 0.6, 6);
    const u = vozi ? this.zaobidji(this.u, h, sc, c) : this.u;
    // ne ispod leda (zid korita uz kameru)
    const cp = wpos(TR, sc, u, Math.max(h, surfaceHeight(this.level.pipes, sc, u) + 1.4), this.cp);

    // ---------- kuda gleda ----------
    this.lu = na(this.lu, c.x * 0.8, 8);
    // na velikoj strmini gleda malo iznad nagiba, da se vidi obzor i dolina ispod
    const strm = clamp((f.grade - 0.35) / 0.4, 0, 1);
    this.lh = na(this.lh, 1.0 + up * 0.55 + strm * 1.5 + brz * 0.35, 5);
    const lk = wpos(TR, sv + 9, this.lu, this.lh, this.lk);

    if (this.intro < 1.8) {
      const k = smooth(this.intro / 1.8);
      cp.lerpVectors(wpos(TR, this.level.start - 20, 0, 13, this.tmp), cp, k);
    }
    if (c.phase === 'cilj') {
      const k = smooth((c.endT - 0.2) / 1.8), a = k * 2.55;
      const fwx = Math.sin(f.heading), fwz = -Math.cos(f.heading);
      const ox = (-fwx * Math.cos(a) + f.rightX * Math.sin(a)) * 5.2, oz = (-fwz * Math.cos(a) + f.rightZ * Math.sin(a)) * 5.2;
      this.tmp.set(pah.x + ox, pah.y + 1.9, pah.z + oz);
      cp.lerp(this.tmp, k);
      lk.lerp(this.tmp.copy(pah).setY(pah.y + 0.9), smooth(c.endT / 0.7));
    }
    const cam = this.camera;
    cam.position.copy(cp);
    if (this.shakeK > 0) {
      this.shakeK = Math.max(0, this.shakeK - dt * 1.2);
      cam.position.x += (Math.random() - 0.5) * this.shakeK;
      cam.position.y += (Math.random() - 0.5) * this.shakeK;
    }
    // sitno podrhtavanje po ledu pri velikoj brzini (ne u zraku)
    const drhti = this.mirno || !vozi || c.air || c.cilim > 0 ? 0 : clamp((c.v - 26) / 18, 0, 1);
    if (drhti > 0) {
      const t = this.t;
      cam.position.y += drhti * 0.016 * (Math.sin(t * 71) + Math.sin(t * 47.3 + 1));
      cam.position.addScaledVector(this.tmp.set(f.rightX, 0, f.rightZ), drhti * 0.01 * Math.sin(t * 59.7 + 2));
    }
    cam.lookAt(lk);
    // naginjanje u krivini i pri skretanju
    const nagni = this.mirno || !vozi ? 0 : clamp(f.curvature * c.v * c.v * 0.011 + c.xv * 0.0045, -0.085, 0.085);
    this.nagib = na(this.nagib, nagni, 3.5);
    cam.rotateZ(-this.nagib);

    const sirina = this.mirno ? 0.4 : 1;
    this.fov = na(this.fov, FOV + (FOV_BRZINA * brz + (c.boost > 0 && vozi ? 3 : 0)) * sirina, 3.5);
    cam.fov = this.fov + u2 * 7;
    cam.updateProjectionMatrix();
  }

  /** Koliko piksela je jedan metar na udaljenosti 1 m (za veličinu čestica). */
  pixelScale(heightPx: number): number {
    return heightPx / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }
}
