import * as THREE from 'three';
import { SLOJ_GRIJANJA } from './gradnja';
import { pojeftini } from './jeftino';
import type { Komadi } from './poslovi';

type Crtivo = THREE.Mesh | THREE.Points;

interface Program {
  isReady(): boolean;
  getUniforms(): unknown;
}

interface Zapamceno {
  d: Crtivo;
  sloj: number;
  vidi: boolean;
  van: boolean;
}

/**
 * Prvi put kad se nešto nacrta, kartica pravi program i prima slike i mreže, pa igra stane. Ovdje se to
 * uradi unaprijed: programi se prave uporedo s igrom, a svaki dio se zatim jednom nacrta u jedan piksel.
 */
export class Grijanje {
  private kut = new THREE.Group();
  private kam = new THREE.PerspectiveCamera(50, 1, 0.1, 10);

  constructor(private rn: THREE.WebGLRenderer, private sc: THREE.Scene, private svjetla: THREE.Object3D) {
    this.kam.layers.set(SLOJ_GRIJANJA);
    sc.add(this.kut);
  }

  private program(m: THREE.Material): Program | undefined {
    return (this.rn.properties.get(m) as { currentProgram?: Program }).currentProgram;
  }

  private dijelovi(o: THREE.Object3D): Crtivo[] {
    const d: Crtivo[] = [];
    o.traverse((x) => (x instanceof THREE.Mesh || x instanceof THREE.Points) && d.push(x as Crtivo));
    return d;
  }

  private *pripremi(dijelovi: readonly Crtivo[], kam: THREE.Camera = this.kam, sc = this.sc): Komadi {
    const { rn } = this;
    const mat = new Set<THREE.Material>();
    for (const d of dijelovi)
      for (const m of [d.material].flat()) {
        if (mat.has(m)) continue;
        mat.add(m);
        if (sc === this.sc) pojeftini(m);
        if (this.program(m)) continue;
        rn.compile(d, kam, sc);
        yield;
      }
    while ([...mat].some((m) => this.program(m)?.isReady() === false)) yield true;
    // Prva upotreba programa čeka da kartica završi sve što joj je već poslano, pa i ona ide unaprijed.
    for (const m of mat) {
      const od = performance.now();
      this.program(m)?.getUniforms();
      if (performance.now() - od > 0.5) yield;
    }
    for (const m of mat)
      for (const t of Object.values(m)) {
        if (!(t instanceof THREE.Texture) || t.version === 0 || t.isRenderTargetTexture) continue;
        if ((rn.properties.get(t) as { __version?: number }).__version === t.version) continue;
        if (t.image instanceof HTMLCanvasElement) yield* this.platno(t);
        else rn.initTexture(t);
        yield;
      }
  }

  /**
   * Platno pregledač pri slanju pretvara boju po boju, a to traje četiri puta duže nego da mu se da gotova
   * slika, koju pripremi sa strane. Platno ostaje u teksturi, da se slika može poslati ponovo.
   * Platno koje je već na kartici ide direktno: čitanje nazad bi zaustavilo igru.
   */
  private *platno(t: THREE.Texture): Komadi {
    const c = t.source.data as HTMLCanvasElement;
    let slika: ImageBitmap | null = null;
    const uMemoriji = c.getContext('2d')?.getContextAttributes?.().willReadFrequently === true;
    let ceka = uMemoriji && typeof createImageBitmap === 'function';
    if (ceka)
      createImageBitmap(c, { imageOrientation: t.flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
        .then((b) => (slika = b), () => {})
        .finally(() => (ceka = false));
    while (ceka) yield true;
    // Dok smo čekali, sliku je mogao poslati neki kadar.
    const { rn } = this;
    if ((rn.properties.get(t) as { __version?: number }).__version !== t.version) {
      t.source.data = slika ?? c;
      rn.initTexture(t);
      t.source.data = c;
    }
    (slika as ImageBitmap | null)?.close();
  }

  /** Jedan kadar u jednom pikselu, samo za grupu `o` (null = sve što je na sloju za grijanje). */
  private nacrtaj(o: THREE.Object3D | null) {
    const { rn, sc } = this;
    const skriveno: THREE.Object3D[] = [];
    if (o) for (const x of sc.children) if (x.visible && x !== this.kut && x !== this.svjetla) skriveno.push(x);
    for (const x of skriveno) x.visible = false;
    const sjene = rn.shadowMap.autoUpdate;
    const mreze = sc.matrixWorldAutoUpdate;
    rn.shadowMap.autoUpdate = false;
    if (o) {
      sc.matrixWorldAutoUpdate = false;
      o.updateWorldMatrix(true, true);
    }
    rn.getViewport(PRIJE);
    rn.setViewport(0, 0, 1, 1);
    rn.render(sc, this.kam);
    rn.setViewport(PRIJE);
    rn.shadowMap.autoUpdate = sjene;
    sc.matrixWorldAutoUpdate = mreze;
    for (const x of skriveno) x.visible = true;
  }

  private izdvoji(dijelovi: readonly Crtivo[]): Zapamceno[] {
    return dijelovi.map((d) => {
      const z = { d, sloj: d.layers.mask, vidi: d.visible, van: d.frustumCulled };
      d.layers.set(SLOJ_GRIJANJA);
      d.frustumCulled = false;
      return z;
    });
  }

  private vrati(z: readonly Zapamceno[]) {
    for (const { d, sloj, vidi, van } of z) {
      d.layers.mask = sloj;
      d.visible = vidi;
      d.frustumCulled = van;
    }
  }

  /** Predmet koji još nije u sceni: programi, slike i mreže po komadima. Poslije se pokaže bez zastoja. */
  *zagrij(o: THREE.Object3D): Komadi {
    const dijelovi = this.dijelovi(o);
    yield* this.pripremi(dijelovi);
    const roditelj = o.parent;
    const vidi = o.visible;
    const z = this.izdvoji(dijelovi);
    const grupe: THREE.Object3D[] = [];
    o.traverse((x) => {
      if (!x.visible && !(x instanceof THREE.Mesh)) grupe.push(x);
    });
    for (const x of grupe) x.visible = true;
    o.visible = true;
    for (const { d } of z) d.visible = false;
    this.kut.add(o);
    try {
      for (const { d } of z) {
        d.visible = true;
        this.nacrtaj(o);
        d.visible = false;
        yield;
      }
    } finally {
      this.kut.remove(o);
      this.vrati(z);
      for (const x of grupe) x.visible = false;
      o.visible = vidi;
      roditelj?.add(o);
    }
  }

  /** Mapa ili dolazak: programi i slike prije prvog kadra. */
  *drugu(sc: THREE.Scene, kam: THREE.Camera): Komadi {
    yield* this.pripremi(this.dijelovi(sc), kam, sc);
  }

  /** Cijela scena dok je ekran taman ili ide dolazak, i ono što se tek treba pojaviti. */
  *scenu(): Komadi {
    const dijelovi = this.dijelovi(this.sc);
    yield* this.pripremi(dijelovi);
    // Između grupa stanje scene mora biti kakvo je bilo: igra i tada smije nešto pokazati ili skloniti.
    for (let i = 0; i < dijelovi.length; i += GRUPA) {
      const z = this.izdvoji(dijelovi.slice(i, i + GRUPA));
      const skriveno: THREE.Object3D[] = [];
      for (const { d } of z)
        for (let x: THREE.Object3D | null = d; x; x = x.parent)
          if (!x.visible) {
            skriveno.push(x);
            x.visible = true;
          }
      this.nacrtaj(null);
      for (const x of skriveno) x.visible = false;
      this.vrati(z);
      yield;
    }
  }
}

/** Dijelova po jednom crtanju u `scenu`. */
const GRUPA = 12;
const PRIJE = new THREE.Vector4();
