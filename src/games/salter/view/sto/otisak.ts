import * as THREE from 'three';
import type { MjestoId } from '../../ugovor';
import { MJESTA_TEKST } from '../../tekst';
import { grbUrl } from '../mjesta';
import { napuni, praznaTekstura } from '../slanje';
import type { Crtaonica } from './crtaonica';
import { GRB, GRB_MASKE, VEL, type GrbPikseli } from './list';

/** Učitani grbovi (SVG) po mjestu, rasterizovani za list i za otisak. */
export class Grbovi {
  private slike = new Map<MjestoId, HTMLImageElement>();

  /** Grb mjesta; `kad` se javi čim je slika učitana. `null` = grba nema, pa `Slikar` crta neutralan znak. */
  uzmi(id: MjestoId, k: number, kad: (g: GrbPikseli | null) => void) {
    const url = grbUrl(id);
    if (!url) return kad(null);
    let s = this.slike.get(id);
    if (!s) {
      s = new Image();
      s.src = url;
      this.slike.set(id, s);
    }
    const img = s;
    if (img.complete && img.naturalWidth) return kad(pikseli(img, k));
    img.onload = () => kad(pikseli(img, k));
    img.onerror = () => kad(null);
  }

  unisti() {
    for (const s of this.slike.values()) s.onload = s.onerror = null;
    this.slike.clear();
  }
}

function pikseli(img: HTMLImageElement, k: number): GrbPikseli {
  const o = (img.naturalWidth || 1) / (img.naturalHeight || 1);
  const slika = (w: number, h: number, crtaj: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    crtaj(g);
    return g.getImageData(0, 0, w, h);
  };
  // Isječak je poravnat s pikselima lista, pa je grb jednako oštar kao da je nacrtan pravo na njemu.
  const w = GRB.h * o;
  const x = Math.floor((GRB.x - w / 2) * k);
  const y = Math.floor((GRB.y - GRB.h / 2) * k);
  const list = slika(Math.ceil((GRB.x + w / 2) * k) - x, Math.ceil((GRB.y + GRB.h / 2) * k) - y, (g) => {
    g.setTransform(k, 0, 0, k, -x, -y);
    g.drawImage(img, GRB.x - w / 2, GRB.y - GRB.h / 2, w, GRB.h);
  });
  const vis = o > 1 ? GRB_MASKE / o : GRB_MASKE;
  const maska = slika(GRB_MASKE, GRB_MASKE, (g) => g.drawImage(img, (GRB_MASKE - vis * o) / 2, (GRB_MASKE - vis) / 2, vis * o, vis));
  return { list, x, y, maska };
}

/** Dvije teksture otiska za mjesto (koliko je tinte, 0–1): obična i s punom tintom. */
export class Otisci {
  readonly obican = maska();
  readonly pun = maska();
  private naruceno: number[] = [];

  constructor(private crtaonica: Crtaonica) {}

  crtaj(mjesto: MjestoId) {
    for (const n of this.naruceno) this.crtaonica.otkazi(n);
    const ime = MJESTA_TEKST[mjesto].ime.toLocaleUpperCase('bs');
    this.naruceno = [this.obican, this.pun].map((t, i) => this.crtaonica.naruci({ sta: 'otisak', ime, puna: i === 1 }, (px) => napuni(t, px)));
  }

  unisti() {
    this.obican.dispose();
    this.pun.dispose();
  }
}

const maska = () => praznaTekstura(VEL, VEL, THREE.RedFormat);
