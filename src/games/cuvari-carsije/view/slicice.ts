/** Sličice modela (traka tornjeva, panel, Priručnik): isti modeli kao u igri, u punom detalju. */
import * as THREE from 'three';
import { VRSTE_TORNJEVA } from '../logic/types';
import { bezGrada } from './materijal';
import { toranjKaoGrupa } from './tornjevi';

export class Slikar {
  private r: THREE.WebGLRenderer;
  private scena = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;

  constructor(sirina: number, visina: number) {
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.r.setPixelRatio(1); this.r.setSize(sirina, visina, false);
    this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 0.95; this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.scena.add(new THREE.HemisphereLight('#e2ecff', '#b89a78', 1.7));
    const a = new THREE.DirectionalLight('#fff0d8', 3); a.position.set(-4, 8, 6); this.scena.add(a);
    const b = new THREE.DirectionalLight('#ffd9a8', 1.1); b.position.set(6, 5, -6); this.scena.add(b);
    this.cam = new THREE.PerspectiveCamera(30, sirina / visina, 0.1, 500);
  }

  /** Slika modela (PNG kao tekst); `ispuna` = koliko modela stane u okvir. */
  slikaj(g: THREE.Object3D, ispuna = 1): string {
    this.scena.add(g); g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const d = Math.max(sz.x, sz.y * 1.2, sz.z) * 1.78 / ispuna;
    this.cam.near = d * 0.1; this.cam.far = d * 4; this.cam.updateProjectionMatrix();
    this.cam.position.set(c.x + d * 0.35, c.y + d * 0.45, c.z + d * 0.85); this.cam.lookAt(c);
    bezGrada(() => this.r.render(this.scena, this.cam));
    this.scena.remove(g);
    return this.r.domElement.toDataURL('image/png');
  }

  dispose(): void { this.r.dispose(); this.r.forceContextLoss(); }
}

let tornjevi: Record<string, string> | null = null;
/** Sličice osnovnih tornjeva; naprave se jednom. */
export function sliciceTornjeva(): Record<string, string> {
  if (tornjevi) return tornjevi;
  const s = new Slikar(192, 168);
  tornjevi = Object.fromEntries(VRSTE_TORNJEVA.map((v) => [v, s.slikaj(toranjKaoGrupa(v, [0, 0], 1), 1.12)]));
  s.dispose();
  return tornjevi;
}
