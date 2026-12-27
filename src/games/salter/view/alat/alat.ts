import * as THREE from 'three';
import type { Kvalitet } from '../../ugovor';
import { drvo, mrlja, platno, sum, teksturaOd, tkanje, type Crtac, type OpisTeksture } from './teksture';

/** Glavne boje iz plana §9. */
export const BOJE = {
  orah: '#4a3022',
  lamperija: '#8a5a34',
  uredskaZelena: '#5f7a68',
  papir: '#f1e7cf',
  tinta: '#4b3a8c',
  crveniPecat: '#b3261e',
  mesing: '#c39a4a',
} as const;

export type ImeMaterijala =
  | 'sto' | 'lamperija' | 'orah' | 'mesing' | 'bakar' | 'celik' | 'crna' | 'bjelina' | 'sjena' | 'staklo';

/**
 * Zajednički materijali i teksture. Jedan `Alat` po sceni: sve što se od njega dobije je dijeljeno,
 * pa ga niko ne mijenja ni ne gasi sam (`unisti()` gasi sve odjednom). Ko treba drugačiji materijal,
 * neka pozove `boja`, `tkanina`, `koza` ili `emajl`: isti opis vraća isti objekat.
 */
export class Alat {
  private mat = new Map<string, THREE.Material>();
  private tex = new Map<string, THREE.Texture>();

  constructor(readonly kvalitet: Kvalitet) {}

  /** Tekstura po ključu; crta se samo prvi put. */
  tekstura(kljuc: string, w: number, h: number, crtaj: Crtac, o: OpisTeksture = {}): THREE.Texture {
    let t = this.tex.get(kljuc);
    if (!t) {
      const k = this.kvalitet === 0 ? 0.5 : 1;
      const c = platno(Math.round(w * k), Math.round(h * k), (g, pw, ph, r) => {
        g.scale(pw / w, ph / h);
        crtaj(g, w, h, r);
      });
      t = teksturaOd(c, o);
      this.tex.set(kljuc, t);
    }
    return t;
  }

  /** Materijal po ključu; pravi se samo prvi put. */
  materijal<T extends THREE.Material>(kljuc: string, napravi: () => T): T {
    let m = this.mat.get(kljuc);
    if (!m) this.mat.set(kljuc, (m = napravi()));
    return m as T;
  }

  get zrno(): THREE.Texture {
    let t = this.tex.get('zrno');
    if (!t) this.tex.set('zrno', (t = teksturaOd(platno(256, 256, sum(128, 120)), { rx: 4, ry: 4, boja: false })));
    return t;
  }

  get tkanje(): THREE.Texture {
    let t = this.tex.get('tkanje');
    if (!t) this.tex.set('tkanje', (t = teksturaOd(platno(64, 64, tkanje), { rx: 9, ry: 9, boja: false })));
    return t;
  }

  /** Obična mat ili sjajna boja. */
  boja(hex: string, hrapavost = 0.6, metal = 0): THREE.MeshStandardMaterial {
    return this.materijal(`b${hex}|${hrapavost}|${metal}`, () => new THREE.MeshStandardMaterial({ color: hex, roughness: hrapavost, metalness: metal }));
  }

  tkanina(hex: string): THREE.MeshStandardMaterial {
    return this.materijal(`t${hex}`, () => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, bumpMap: this.tkanje, bumpScale: 1.5 }));
  }

  /** Koža s toplim rubom. */
  koza(hex: string): THREE.MeshPhysicalMaterial {
    return this.materijal(`k${hex}`, () => new THREE.MeshPhysicalMaterial({
      color: hex, roughness: 0.52, sheen: 0.6, sheenColor: new THREE.Color('#ff9b77'), sheenRoughness: 0.5,
    }));
  }

  /** Sjajni emajl ili lak. */
  emajl(hex: string): THREE.MeshPhysicalMaterial {
    return this.materijal(`e${hex}`, () => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }));
  }

  /** Stalni materijali kancelarije, isti kao u probi `mockups/salter-izgled.html`. */
  uzmi(ime: ImeMaterijala): THREE.Material {
    return this.materijal(`#${ime}`, () => {
      const S = THREE.MeshStandardMaterial;
      const P = THREE.MeshPhysicalMaterial;
      switch (ime) {
        case 'sto': {
          const map = this.tekstura('drvo-sto', 1024, 1024, drvo('#8a5530', '#4a2814', 260, 4), { rx: 1.5 });
          return new P({ map, bumpMap: map, bumpScale: 1.2, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 });
        }
        case 'lamperija': {
          const map = this.tekstura('drvo-lamperija', 1024, 1024, drvo('#a06a3d', '#6a3d20', 170, 1));
          return new P({ map, bumpMap: map, bumpScale: 1, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.4 });
        }
        case 'orah': {
          const map = this.tekstura('drvo-orah', 1024, 1024, drvo('#c98a58', '#6b3517', 110, 1), { rx: 2 });
          return new P({ color: '#7a3f20', map, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12 });
        }
        case 'mesing': return new S({ color: '#d3a244', roughness: 0.24, metalness: 1 });
        case 'bakar': return new S({ color: '#c9713f', roughness: 0.3, metalness: 1, bumpMap: this.zrno, bumpScale: 0.6 });
        case 'celik': return new S({ color: '#b8c0c2', roughness: 0.32, metalness: 0.9 });
        case 'crna': return new S({ color: '#231d1a', roughness: 0.45 });
        case 'bjelina': return new P({ color: '#f1eadb', roughness: 0.4, clearcoat: 0.4 });
        case 'staklo': return new P({ color: '#dfeeee', roughness: 0.06, transparent: true, opacity: 0.1, envMapIntensity: 2.5, depthWrite: false });
        case 'sjena': return new THREE.MeshBasicMaterial({
          map: this.tekstura('mrlja-sjena', 128, 128, mrlja('#000000')), color: '#150a04', transparent: true, opacity: 0.75, depthWrite: false,
        });
      }
    });
  }

  unisti() {
    for (const m of this.mat.values()) m.dispose();
    for (const t of this.tex.values()) t.dispose();
    this.mat.clear();
    this.tex.clear();
  }
}
