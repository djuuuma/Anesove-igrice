import * as THREE from 'three';
import { clamp, damp, smooth } from '../logic/math';
import type { RideState } from '../logic/ride';
import type { Track, TrackPoint } from '../logic/track';
import { wpos } from './world';

/**
 * Kamera koja ide iza Pahuljka po stazi: na startu se spusti odozgo, u vožnji prati krivine i
 * skokove (vidni ugao se širi s brzinom), na cilju obiđe Pahuljka; pri udarcu se drmne.
 */
export class ChaseCamera {
  readonly camera: THREE.PerspectiveCamera;
  private init = false;
  private u = 0;
  private h = 3.1;
  private lu = 0;
  private lh = 0.9;
  private fov = 66;
  private intro = 0;
  private shakeK = 0;
  private cp = new THREE.Vector3();
  private lk = new THREE.Vector3();
  private tmp = new THREE.Vector3();

  constructor(private track: Track, private startS: number) {
    this.camera = new THREE.PerspectiveCamera(68, 375 / 812, 0.1, 3200);
  }

  /** Drugi nivo: kamera kreće od njegovog starta. */
  setTrack(track: Track, startS: number): void {
    this.track = track;
    this.startS = startS;
    this.init = false;
  }

  /** Novi pokušaj: `quick` = kraći uvod (ponovni start istog nivoa). */
  reset(quick: boolean): void {
    this.init = false;
    this.intro = quick ? 0.55 : 0;
    this.shakeK = 0;
  }

  shake(k: number): void {
    this.shakeK = Math.max(this.shakeK, k);
  }

  /**
   * `sv` = gdje je Pahuljko uz stazu (na startu povučen unazad), `pah` = njegov položaj, `lift` =
   * visina leda ispod njega (zid korita).
   */
  update(dt: number, c: RideState, sv: number, f: TrackPoint, pah: THREE.Vector3, pullBackExtra: number, lift = 0): void {
    this.intro += dt;
    const back = 6.8 + pullBackExtra;
    const up = c.h + lift;
    const cu = c.x * 0.55, ch = 3.1 + up * 0.85;
    this.u = this.init ? damp(this.u, cu, 6, dt) : cu;
    this.h = this.init ? damp(this.h, ch, 5, dt) : ch;
    this.lu = this.init ? damp(this.lu, c.x * 0.8, 8, dt) : c.x * 0.8;
    this.lh = this.init ? damp(this.lh, 0.9 + up * 0.55, 6, dt) : 0.9;
    const cp = wpos(this.track, sv - back, this.u, this.h, this.cp);
    const lk = wpos(this.track, sv + 9, this.lu, this.lh, this.lk);
    if (this.intro < 1.8) {
      const k = smooth(this.intro / 1.8);
      cp.lerpVectors(wpos(this.track, this.startS - 20, 0, 13, this.tmp), cp, k);
    }
    if (c.phase === 'cilj') {
      const k = smooth((c.endT - 0.2) / 1.8), a = k * 2.55;
      const fwx = Math.sin(f.heading), fwz = -Math.cos(f.heading);
      const ox = (-fwx * Math.cos(a) + f.rightX * Math.sin(a)) * 5.2, oz = (-fwz * Math.cos(a) + f.rightZ * Math.sin(a)) * 5.2;
      this.tmp.set(pah.x + ox, pah.y + 1.9, pah.z + oz);
      cp.lerp(this.tmp, k);
      lk.lerp(this.tmp.copy(pah).setY(pah.y + 0.9), smooth(c.endT / 0.7));
    }
    this.init = true;
    const cam = this.camera;
    cam.position.copy(cp);
    if (this.shakeK > 0) {
      this.shakeK = Math.max(0, this.shakeK - dt * 1.2);
      cam.position.x += (Math.random() - 0.5) * this.shakeK;
      cam.position.y += (Math.random() - 0.5) * this.shakeK;
    }
    cam.lookAt(lk);
    const fovT = 66 + clamp((c.v - 18) * 0.45, 0, 8) + (c.boost > 0 ? 4 : 0);
    this.fov = damp(this.fov, c.phase === 'voznja' ? fovT : 66, 4, dt);
    cam.fov = this.fov;
    cam.updateProjectionMatrix();
  }

  /** Koliko piksela je jedan metar na udaljenosti 1 m (za veličinu čestica). */
  pixelScale(heightPx: number): number {
    return heightPx / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }
}
