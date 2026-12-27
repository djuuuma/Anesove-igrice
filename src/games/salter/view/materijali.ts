import * as THREE from 'three';
import type { MjestoId } from '../ugovor';
import { mrlja, type Alat } from './alat';
import type { Atlas } from './gradnja';
import type { Stil } from './prostor/crtezi';
import { praznaTekstura, type Slanje } from './slanje';
import type { Crtaonica } from './sto/crtaonica';
import { DRVO } from './sto/list';

/**
 * Vrste površina za `Gradnja`. Boja komada dolazi iz boja tačaka, pa jedan materijal nosi sve predmete:
 * `mat` (papir, karton, gips), `sat` (plastika, lak, guma), `sjaj` (emajl, porculan), `metal`, `tkanina`,
 * četiri drveta i `svijetli` (bez sjenčenja). Ostale su posebne: `slika` (sličica s atlasa), `sjaji`
 * (oreol), `staklo`, `sjena` (dodirna sjenka), `krzno`.
 */
export type Vrsta =
  | 'mat' | 'sat' | 'sjaj' | 'metal' | 'tkanina' | 'lamperija' | 'orah' | 'sto' | 'staro' | 'svijetli'
  | 'slika' | 'sjaji' | 'staklo' | 'sjena' | 'krzno';
/** Materijal mreže: `sve` nosi sve vrste iz `OSOBINE`. */
export type VrstaMreze = Vrsta | 'sve';

/**
 * Hrapavost, metal, lak i šara (−1 ništa, 0–3 drvo, 4 tkanje, 5 svijetli) svake vrste u materijalu `sve`.
 * Osobine idu u tačke mreže, pa cijeli šalter s drvetom, mesingom i papirom ima jedan poziv crtanja.
 */
export const OSOBINE: Partial<Record<Vrsta, readonly [number, number, number, number]>> = {
  mat: [0.88, 0, 0, -1], sat: [0.42, 0, 0, -1], sjaj: [0.2, 0, 1, -1], metal: [0.27, 1, 0, -1], tkanina: [0.92, 0, 0, 4],
  lamperija: [0.46, 0, 0.3, 0], orah: [0.3, 0, 0.9, 1], sto: [0.4, 0, 0.4, 2], staro: [0.86, 0, 0, 3], svijetli: [1, 0, 0, 5],
};
/** Koliko se puta šara drveta ponovi po širini. */
export const PONAVLJANJE: Partial<Record<Vrsta, number>> = { lamperija: 1, orah: 2, sto: 1.5, staro: 1 };

interface Zid {
  mjesto: MjestoId;
  stil: Stil;
  t: THREE.DataTexture;
  mat: THREE.MeshStandardMaterial;
  posao: number;
}

export class Materijali {
  private atlasi = new Map<Atlas, THREE.Material>();
  private drva: THREE.DataArrayTexture | null = null;
  private zidovi = new Map<string, Zid>();
  /** Slike koje se još crtaju u radniku. */
  private crtaSe = new Set<THREE.Texture>();

  constructor(readonly alat: Alat, readonly rn: THREE.WebGLRenderer, private crtaonica: Crtaonica, private slanje: Slanje) {}

  private get velicina(): number {
    return this.alat.kvalitet === 0 ? 512 : 1024;
  }

  /** Zid u tom mjestu i izgledu; pikseli stižu kasnije (`spreman`). */
  zid(mjesto: MjestoId, stil: Stil): THREE.MeshStandardMaterial {
    const k = `${mjesto}|${stil}`;
    let z = this.zidovi.get(k);
    if (!z) {
      const v = this.velicina;
      const t = praznaTekstura(v, v);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      const grub = stil === 'podrum' || mjesto === 'trebinje';
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: grub ? 0.95 : 0.84, bumpMap: t, bumpScale: grub ? 2.2 : 0.7 });
      z = { mjesto, stil, t, mat, posao: 0 };
      this.zidovi.set(k, z);
      this.naruciZid(z);
    }
    return z.mat;
  }

  private naruciZid(z: Zid) {
    const { mjesto, stil, t } = z;
    this.crtaSe.add(t);
    z.posao = this.crtaonica.naruci({ sta: 'zid', mjesto, stil, v: this.velicina }, (px) => {
      this.crtaSe.delete(t);
      this.slanje.dodaj(t, px);
    });
  }

  /** Je li na kartici sve što prostorija tog izgleda treba. */
  spreman(mjesto: MjestoId, stil: Stil): boolean {
    this.zid(mjesto, stil);
    const t = [this.zidovi.get(`${mjesto}|${stil}`)!.t, this.nizDrveta()];
    return t.every((x) => !this.crtaSe.has(x) && !this.slanje.ceka(x));
  }

  /** Slike drveta su na kartici. */
  get drvoSpremno(): boolean {
    const t = this.nizDrveta();
    return !this.crtaSe.has(t) && !this.slanje.ceka(t);
  }

  /** Igrač je premješten i sve je sagrađeno: zidovi drugih mjesta više ne trebaju. */
  samoMjesto(mjesto: MjestoId) {
    for (const [k, z] of this.zidovi) {
      if (z.mjesto === mjesto) continue;
      this.crtaonica.otkazi(z.posao);
      this.crtaSe.delete(z.t);
      this.slanje.otkazi(z.t);
      z.t.dispose();
      z.mat.dispose();
      this.zidovi.delete(k);
    }
  }

  /** Kartica je zaboravila sve slike: one bez kopije u memoriji traži ponovo. */
  iznova() {
    for (const a of this.atlasi.keys()) a.iznova();
    for (const z of this.zidovi.values()) this.naruciZid(z);
    if (this.drva) this.naruciDrvo(this.drva);
  }

  /** Atlasi kojima je nešto dodano mimo gradnje po komadima. */
  posalji() {
    for (const a of this.atlasi.keys()) a.posalji(this.rn);
  }

  /** Za mreže koje samo bacaju sjenku. */
  get sjenka(): THREE.Material {
    return this.alat.materijal('kanc-samo-sjenka', () => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  }

  uzmi(v: VrstaMreze, atlas: Atlas | null = null): THREE.Material {
    if (v === 'slika' && atlas) {
      let m = this.atlasi.get(atlas);
      if (!m) {
        m = new THREE.MeshStandardMaterial({ map: atlas.tex, vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, envMapIntensity: 0.6 });
        this.atlasi.set(atlas, m);
      }
      return m;
    }
    const a = this.alat;
    return a.materijal(`kanc-${v}`, () => {
      const S = THREE.MeshStandardMaterial;
      const P = THREE.MeshPhysicalMaterial;
      const vertexColors = true;
      switch (v) {
        case 'sjaji': return new THREE.MeshBasicMaterial({
          vertexColors, map: a.tekstura('oreol', 128, 128, (g, w, h) => {
            const s = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
            s.addColorStop(0, '#ffffff');
            s.addColorStop(0.18, '#9a9a9a');
            s.addColorStop(0.45, '#333333');
            s.addColorStop(1, '#000000');
            g.fillStyle = s;
            g.fillRect(0, 0, w, h);
          }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
        });
        case 'staklo': return new P({
          vertexColors, roughness: 0.05, transparent: true, opacity: 0.14, envMapIntensity: 2.4, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
        });
        case 'sjena': return new THREE.MeshBasicMaterial({
          map: a.tekstura('mrlja-sjena', 128, 128, mrlja('#000000')), color: '#150a04', transparent: true, opacity: 0.78, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        });
        case 'krzno': return new S({
          vertexColors, roughness: 0.95, bumpMap: a.zrno, bumpScale: 2, map: a.tekstura('krzno', 512, 256, (g, w, h, r) => {
            g.fillStyle = '#ffffff';
            g.fillRect(0, 0, w, h);
            for (let i = 0; i < 11; i++) {
              g.strokeStyle = 'rgba(120,62,24,.5)';
              g.lineWidth = r.od(9, 20);
              const x = i * 47 + r.od(-8, 8);
              g.beginPath();
              g.moveTo(x, 0);
              g.bezierCurveTo(x + r.od(-14, 14), 70, x + r.od(-14, 14), 130, x + r.od(-10, 10), 200);
              g.stroke();
            }
            for (let i = 0; i < 6000; i++) {
              g.strokeStyle = r.n() > 0.5 ? '#ffffff55' : '#7c3d1230';
              g.lineWidth = 1;
              const x = r.n() * w;
              const y = r.n() * h;
              g.beginPath();
              g.moveTo(x, y);
              g.lineTo(x + 3, y + 10);
              g.stroke();
            }
          }),
        });
        default: return this.sve();
      }
    });
  }

  /** Četiri drveta u jednom nizu slika. */
  private nizDrveta(): THREE.DataArrayTexture {
    if (this.drva) return this.drva;
    const v = this.velicina;
    const t = new THREE.DataArrayTexture(null, v, v, DRVO.length);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.source.dataReady = false;
    t.needsUpdate = true;
    this.naruciDrvo(t);
    return (this.drva = t);
  }

  private naruciDrvo(t: THREE.DataArrayTexture) {
    this.crtaSe.add(t);
    let ostalo = DRVO.length;
    DRVO.forEach((_, koje) => this.crtaonica.naruci({ sta: 'drvo', koje, v: this.velicina }, (px) => {
      if (!--ostalo) this.crtaSe.delete(t);
      this.slanje.dodaj(t, px, !ostalo, koje);
    }));
  }

  private sve(): THREE.Material {
    const lak = this.alat.kvalitet > 0;
    const m = lak ? new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1 }) : new THREE.MeshStandardMaterial({ vertexColors: true });
    const u = { uDrvo: { value: this.nizDrveta() }, uTkanje: { value: this.alat.tkanje } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 osob; varying vec4 vOs; varying vec2 vUs;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOs = osob; vUs = uv;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform mediump sampler2DArray uDrvo; uniform sampler2D uTkanje; varying vec4 vOs; varying vec2 vUs;`)
        .replace('#include <map_fragment>', `
          // Šara je ista u cijelom trouglu, pa se slika čita samo tamo gdje treba.
          float vr = floor(vOs.w + .5);
          bool jeDrvo = vr > -.5 && vr < 3.5;
          bool jeTkanje = vr > 3.5 && vr < 4.5;
          float visina = 0.;
          if (jeDrvo) {
            vec3 dr = texture(uDrvo, vec3(vUs, vr)).rgb;
            diffuseColor.rgb *= dr;
            visina = dot(dr, vec3(.6));
          } else if (jeTkanje) visina = texture2D(uTkanje, vUs * 9.).r;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 svijetli = vec3(0.);
          if (vr > 4.5) { svijetli = diffuseColor.rgb; diffuseColor.rgb = vec3(0.); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vOs.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vOs.y;')
        .replace('#include <normal_fragment_maps>', `
          {
            float kol = jeDrvo ? 1.1 : jeTkanje ? .9 : 0.;
            vec2 dH = vec2(dFdx(visina), dFdy(visina)) * kol;
            vec3 sx = normalize(dFdx(-vViewPosition)), sy = normalize(dFdy(-vViewPosition));
            vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
            float det = dot(sx, r1);
            normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2));
          }`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += svijetli;')
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          #ifdef USE_CLEARCOAT
            material.clearcoat *= vOs.z;
            material.clearcoatRoughness = vOs.z > .8 ? .1 : .36;
          #endif`);
    };
    m.customProgramCacheKey = () => `salter-sve-${lak}`;
    return m;
  }

  /** Atlas odlazi: ugasi i njegov materijal. */
  zaboravi(atlas: Atlas) {
    this.atlasi.get(atlas)?.dispose();
    this.atlasi.delete(atlas);
    atlas.unisti();
  }

  unisti() {
    for (const [a, m] of this.atlasi) {
      m.dispose();
      a.unisti();
    }
    this.atlasi.clear();
    for (const z of this.zidovi.values()) {
      z.t.dispose();
      z.mat.dispose();
    }
    this.zidovi.clear();
    this.drva?.dispose();
    this.drva = null;
  }
}
