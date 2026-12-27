import * as THREE from 'three';

/** Tekstura kojoj pikseli stižu naknadno; prvi red piksela je gore. */
export function praznaTekstura(w: number, h: number, format: THREE.PixelFormat = THREE.RGBAFormat): THREE.DataTexture {
  const t = new THREE.DataTexture(null, w, h, format as typeof THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.source.dataReady = false;
  t.needsUpdate = true;
  return t;
}

export function napuni(t: THREE.DataTexture, px: Uint8Array) {
  (t.image as { data: Uint8Array | null }).data = px;
  t.source.dataReady = true;
  t.needsUpdate = true;
}

type Cilj = THREE.DataTexture | THREE.DataArrayTexture;

interface Posiljka {
  izvor: THREE.DataTexture;
  cilj: Cilj;
  sloj: number;
  y: number;
  /** Zadnja za taj cilj: tek tada se prave umanjene slike. */
  zadnja: boolean;
}

/** Redova po komadu: megabajt pri širini 1024. */
const TRAKA = 256;
const KUT = new THREE.Box2();
const MJESTO = new THREE.Vector3();

/** Šalje velike slike na grafičku karticu u trakama, da nijedan kadar ne plati cijelu. */
export class Slanje {
  private red: Posiljka[] = [];

  constructor(private rn: THREE.WebGLRenderer) {}

  dodaj(cilj: Cilj, px: Uint8Array, zadnja = true, sloj = 0) {
    const { width: w, height: h } = cilj.image;
    this.red.push({ izvor: new THREE.DataTexture(px, w, h), cilj, sloj, y: 0, zadnja });
  }

  get prazno(): boolean {
    return !this.red.length;
  }

  ceka(cilj: Cilj): boolean {
    return this.red.some((p) => p.cilj === cilj);
  }

  /** Ta slika više nikome ne treba. */
  otkazi(cilj: Cilj) {
    this.red = this.red.filter((p) => p.cilj !== cilj);
  }

  /** Jedna traka. */
  korak() {
    const p = this.red[0];
    if (!p) return;
    const { width: w, height: h } = p.cilj.image;
    if (p.y === 0) this.rn.initTexture(p.cilj);
    const do_ = Math.min(h, p.y + TRAKA);
    posalji(this.rn, p.izvor, p.cilj, KUT.set(TACKA.set(0, p.y), TACKA2.set(w, do_)), MJESTO.set(0, p.y, p.sloj), p.zadnja && do_ === h);
    p.y = do_;
    if (do_ === h) this.red.shift();
  }

  unisti() {
    this.red.length = 0;
  }
}

const TACKA = new THREE.Vector2();
const TACKA2 = new THREE.Vector2();

/** Upiše dio slike u teksturu koja je već na kartici; umanjene slike pravi samo kad se to traži. */
export function posalji(rn: THREE.WebGLRenderer, izvor: THREE.DataTexture, cilj: Cilj, dio: THREE.Box2 | null, mjesto: THREE.Vector3, umanjene: boolean) {
  const prije = cilj.generateMipmaps;
  cilj.generateMipmaps = umanjene && prije;
  rn.copyTextureToTexture(izvor, cilj, dio, mjesto);
  cilj.generateMipmaps = prije;
}
