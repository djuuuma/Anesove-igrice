import * as THREE from 'three';
import type { Level } from '../logic/level';
import { newRide, type RideState } from '../logic/ride';
import { SLEDS, sledById, type SledId } from '../logic/sleds';
import type { TrackPoint } from '../logic/track';
import { Pahuljko } from './pahuljko';
import { disposeSled, makeSledModel } from './sanjkala';
import { cilimTex } from './textures';
import { Materials, disposeTree, mesh } from './util3d';

/** Pravougaonik na ekranu (CSS pikseli, od gornjeg lijevog ugla korijena igre). */
export interface Rect { x: number; y: number; w: number; h: number }

/**
 * Izlog garaže: Pahuljko na sanjkalu se polako okreće na ćilimu ispred drvenog zida.
 * Crta se istim rendererom kao igra, samo u pravougaonik izloga.
 */
export class Showcase {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  private pah: Pahuljko;
  private ride: RideState;
  private f: TrackPoint = { x: 0, y: 0, z: 0, heading: 0, grade: 0, curvature: 0, rightX: 1, rightZ: 0 };
  /** Počinje okrenut licem prema kameri (lice je prema −z). */
  private angle = Math.PI - 0.6;
  private room = new THREE.Group();

  constructor(private mats: Materials, level: Level) {
    const s = this.scene;
    s.background = new THREE.Color('#5a3a22');
    s.add(new THREE.HemisphereLight('#fff3e0', '#6e4526', 1.7));
    const sun = new THREE.DirectionalLight('#ffe2b8', 2.2);
    sun.position.set(2, 4, 3);
    s.add(sun);
    s.add(this.room);
    const L = (c: string) => mats.lam(c);
    const box = () => new THREE.BoxGeometry(1, 1, 1);
    this.room.add(mesh(box(), L('#6e4526'), 0, 1.6, -2.2, 18, 4.6, 0.1));
    for (let x = -8.5; x <= 8.5; x += 0.75) this.room.add(mesh(box(), L('#5a3a22'), x, 1.6, -2.14, 0.05, 4.6, 0.04));
    this.room.add(mesh(box(), L('#4a3322'), 0, -0.05, 0, 18, 0.1, 6));
    for (const sx of [-1, 1]) this.room.add(mesh(box(), L('#3a281a'), sx * 2.3, 1.9, -2.05, 1.6, 0.08, 0.3));
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), new THREE.MeshLambertMaterial({ map: cilimTex(0) }));
    rug.rotation.x = -Math.PI / 2;
    rug.rotation.z = Math.PI / 2;
    rug.position.y = 0.01;
    this.room.add(rug);
    this.pah = new Pahuljko(s, mats);
    this.ride = newRide(level);
    this.camera.position.set(0, 1.9, 5.6);
    this.camera.lookAt(0, 0.75, 0);
  }

  setSled(id: SledId): void {
    this.pah.setSled(id);
    this.ride.sled = sledById(id);
  }

  /** Okreni Pahuljka i nacrtaj izlog u `r` (dio platna `canvasH` visokog). */
  render(renderer: THREE.WebGLRenderer, r: Rect, canvasH: number, dt: number): void {
    if (r.w < 2 || r.h < 2) return;
    this.angle += dt * 0.6;
    this.f.heading = this.angle;
    this.f.rightX = Math.cos(this.angle);
    this.f.rightZ = Math.sin(this.angle);
    this.pah.update(dt, this.ride, this.f, 0, 0, 0);
    this.camera.aspect = r.w / r.h;
    this.camera.updateProjectionMatrix();
    const y = canvasH - r.y - r.h;
    renderer.setScissorTest(true);
    renderer.setViewport(r.x, y, r.w, r.h);
    renderer.setScissor(r.x, y, r.w, r.h);
    renderer.render(this.scene, this.camera);
    renderer.setScissorTest(false);
  }

  /** Sličice svih sanjkala (PNG data URL), nacrtane jednom u sliku izvan ekrana. */
  thumbnails(renderer: THREE.WebGLRenderer): Map<SledId, string> {
    // crta se dvostruko veće pa umanji (glatke ivice bez MSAA)
    const W = 384, H = 240;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#b9a58c', 2));
    const sun = new THREE.DirectionalLight('#fff0dc', 1.6);
    sun.position.set(2, 4, 2);
    scene.add(sun);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 20);
    cam.position.set(2.2, 1.8, -2.6);
    cam.lookAt(0, 0.2, 0);
    const rt = new THREE.WebGLRenderTarget(W, H);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const px = new Uint8Array(W * H * 4);
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d')!;
    const img = g.createImageData(W, H);
    const small = document.createElement('canvas');
    small.width = W / 2;
    small.height = H / 2;
    const sg = small.getContext('2d')!;
    const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    const out = new Map<SledId, string>();
    for (const s of SLEDS) {
      const m = makeSledModel(s.id, this.mats);
      scene.add(m);
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
      for (let row = 0; row < H; row++) img.data.set(px.subarray(row * W * 4, (row + 1) * W * 4), (H - 1 - row) * W * 4);
      g.putImageData(img, 0, 0);
      sg.clearRect(0, 0, W / 2, H / 2);
      sg.drawImage(cv, 0, 0, W / 2, H / 2);
      out.set(s.id, small.toDataURL('image/png'));
      scene.remove(m);
      disposeSled(m);
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(clear, alpha);
    rt.dispose();
    return out;
  }

  dispose(): void {
    disposeTree(this.scene);
  }
}
