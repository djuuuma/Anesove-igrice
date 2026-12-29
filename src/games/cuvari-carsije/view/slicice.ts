/** Sličice modela (traka tornjeva, panel, Priručnik): isti modeli kao u igri, u punom detalju. */
import * as THREE from 'three';
import { VRSTE_PROTIVNIKA, VRSTE_TORNJEVA, type VrstaProtivnika, type VrstaTornja } from '../logic/types';
import type { Lik } from './likovi';
import { bezGrada } from './materijal';
import { kaoGrupa } from './spoji';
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
    const ravan = sz.y < Math.min(sz.x, sz.z) * 0.5; // dron: vidi se i cijela dubina, pa treba više mjesta
    const d = Math.max(sz.x, sz.y * 1.2, sz.z) * (ravan ? 2.3 : 1.78) / ispuna;
    this.cam.near = d * 0.1; this.cam.far = d * 4; this.cam.updateProjectionMatrix();
    this.cam.position.set(c.x + d * 0.35, c.y + d * 0.45, c.z + d * 0.85); this.cam.lookAt(c);
    bezGrada(() => this.r.render(this.scena, this.cam));
    this.scena.remove(g);
    return this.r.domElement.toDataURL('image/png');
  }

  dispose(): void { this.r.dispose(); this.r.forceContextLoss(); }
}

export interface Slicice { tornjevi: Record<VrstaTornja, string>; protivnici: Record<VrstaProtivnika, string> }
let gotove: Slicice | null = null;
/** Sličice osnovnih tornjeva (traka) i protivnika (najava, iz već napravljenih modela igre); naprave se jednom. */
export function slicice(likovi: Map<string, Lik>): Slicice {
  if (gotove) return gotove;
  const s = new Slikar(192, 168);
  const sve = <V extends string>(vrste: readonly V[], model: (v: V) => THREE.Object3D) => Object.fromEntries(vrste.map((v) => [v, s.slikaj(model(v), 1.12)])) as Record<V, string>;
  gotove = {
    tornjevi: sve(VRSTE_TORNJEVA, (v) => toranjKaoGrupa(v, [0, 0], 1)),
    protivnici: sve(VRSTE_PROTIVNIKA, (v) => kaoGrupa(likovi.get(v === 'patrola' ? 'patrola-KS' : v)!.model)),
  };
  s.dispose();
  return gotove;
}
