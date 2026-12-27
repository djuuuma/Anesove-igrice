import * as THREE from 'three';
import type { LikId } from '../ugovor';
import { Alat } from '../view/alat';
import { napraviLika } from '../view/likovi';

/** Veličina otiska fotografije (odnos 5 : 6 kao u službenom studiju). */
const W = 300;
const H = 360;

/** Razvijene slike ostaju dok je stranica otvorena, pa se svaki lik slika samo jednom. */
const razvijene = new Map<LikId, string>();
export const gotova = (id: LikId): string | undefined => razvijene.get(id);

/**
 * Fotograf za album: isti likovi kao u sceni, slikani u malom studiju. Uključi se samo dok je album
 * otvoren i ima koga slikati, a poslije zadnje slike vrati grafičkoj kartici sve što je uzeo.
 */
export class Fotograf {
  private rn: THREE.WebGLRenderer;
  private sc = new THREE.Scene();
  private kamera = new THREE.PerspectiveCamera(17, W / H, 1, 60);
  private alat = new Alat(1);
  private otisak = document.createElement('canvas');

  constructor() {
    const rn = (this.rn = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }));
    rn.setPixelRatio(1);
    rn.setSize(W, H, false);
    rn.toneMapping = THREE.NeutralToneMapping;
    rn.toneMappingExposure = 1.12;
    this.otisak.width = W;
    this.otisak.height = H;
    const glavno = new THREE.DirectionalLight('#ffe9c8', 3.1);
    glavno.position.set(-6, 9, 10);
    const rub = new THREE.DirectionalLight('#cfe0ff', 1.7);
    rub.position.set(7, 6, -7);
    this.sc.add(new THREE.HemisphereLight('#fff4e0', '#6b4a30', 1.25), glavno, rub);
    this.kamera.position.set(0.7, 4.6, 16);
    this.kamera.lookAt(0, 3.95, 0);
  }

  async slikaj(id: LikId): Promise<string> {
    const ima = razvijene.get(id);
    if (ima) return ima;
    const lik = napraviLika(id, this.alat);
    lik.gledaj(new THREE.Vector3(0.5, 4.5, 15));
    lik.raspolozenje(1);
    this.sc.add(lik.grupa);
    for (let i = 0; i < 24; i++) lik.zivi(1 / 24);
    this.sc.updateMatrixWorld(true);
    await this.rn.compileAsync(this.sc, this.kamera).catch(() => {});
    this.rn.render(this.sc, this.kamera);
    this.razvij();
    this.sc.remove(lik.grupa);
    lik.unisti();
    const url = await new Promise<string>((ok, ne) => this.otisak.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : ne(new Error('Šalter: slika nije razvijena'))), 'image/webp', 0.86));
    razvijene.set(id, url);
    return url;
  }

  /** Pozadina iz studija, lik, pa preko svega izblijedjela boja starog papira. */
  private razvij(): void {
    const g = this.otisak.getContext('2d')!;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    const f = g.createRadialGradient(W * 0.36, H * 0.3, 10, W * 0.5, H * 0.45, H * 0.8);
    f.addColorStop(0, '#d9cba6');
    f.addColorStop(0.55, '#a08b62');
    f.addColorStop(1, '#4e3f28');
    g.fillStyle = f;
    g.fillRect(0, 0, W, H);
    g.drawImage(this.rn.domElement, 0, 0, W, H);
    // Boje su s godinama otišle u smeđe; „color“ ostavi svjetlinu, a promijeni ton.
    g.globalCompositeOperation = 'color';
    g.globalAlpha = 0.42;
    g.fillStyle = '#a57b45';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'soft-light';
    g.globalAlpha = 0.5;
    const s = g.createLinearGradient(0, 0, W, H);
    s.addColorStop(0, '#fff3d6');
    s.addColorStop(1, '#3a2410');
    g.fillStyle = s;
    g.fillRect(0, 0, W, H);
  }

  unisti(): void {
    this.alat.unisti();
    this.rn.dispose();
    this.rn.forceContextLoss();
  }
}
