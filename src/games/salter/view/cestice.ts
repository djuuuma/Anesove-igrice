import * as THREE from 'three';

export interface Cestica {
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  boja: THREE.Color;
  a: number;
  /** Veličina na početku i na kraju (dm). */
  v0: number;
  v1: number;
  zivot: number;
  /** Ubrzanje prema dolje; negativno = diže se. */
  tezina?: number;
  /** Koliko brzo staje (1/s). */
  otpor?: number;
  /** 0 = mek oblačić, 1 = komadić papira koji se okreće. */
  oblik?: 0 | 1;
  /** true = svijetli (sabira se), false = pokriva. */
  sjaj?: boolean;
  /** Ne traži pun broj kadrova (list na propuhu). */
  mirno?: boolean;
}

const MAX = 260;

/** Svi oblačići, iskre, para i komadići papira u jednom pozivu crtanja. */
export class Cestice {
  readonly tacke: THREE.Points;
  private geo = new THREE.BufferGeometry();
  private mat: THREE.ShaderMaterial;
  private p = new Float32Array(MAX * 3);
  private b = new Float32Array(MAX * 4);
  private o = new Float32Array(MAX * 3);
  private v = new Float32Array(MAX * 3);
  private d = new Float32Array(MAX * 8);
  private zive = 0;
  /** Koliko još (s) leti nešto brzo: konfete, iskre i prašina od udarca, a ne para iz kafe. */
  private brzo = 0;

  constructor() {
    const at = (ime: string, n: Float32Array, k: number) => this.geo.setAttribute(ime, new THREE.BufferAttribute(n, k).setUsage(THREE.DynamicDrawUsage));
    at('position', this.p, 3);
    at('boja', this.b, 4);
    at('opis', this.o, 3);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uVis: { value: 800 } },
      vertexShader: `attribute vec4 boja; attribute vec3 opis; uniform float uVis; varying vec4 vB; varying vec2 vO;
        void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; vB = boja; vO = opis.yz;
        gl_PointSize = max(1., opis.x * uVis * projectionMatrix[1][1] / -m.z); }`,
      // Boja je već pomnožena providnošću: alfa 0 znači da čestica samo dodaje svjetlo.
      fragmentShader: `varying vec4 vB; varying vec2 vO;
        void main(){ vec2 q = gl_PointCoord * 2. - 1.; float a;
        if (vO.x > .5) { float c = cos(vO.y), s = sin(vO.y); q = vec2(c*q.x+s*q.y, (c*q.y-s*q.x) / max(.12, abs(cos(vO.y*1.7)))); a = step(max(abs(q.x)*1.5, abs(q.y)), .8); }
        else { a = 1. - smoothstep(0., 1., length(q)); a *= a; }
        if (a < .01) discard; gl_FragColor = vB * a; }`,
    });
    this.tacke = new THREE.Points(this.geo, this.mat);
    this.tacke.frustumCulled = false;
    this.tacke.renderOrder = 8;
  }

  dodaj(c: Cestica) {
    const i = this.zive < MAX ? this.zive++ : Math.floor(Math.random() * MAX);
    this.p.set([c.x, c.y, c.z], i * 3);
    this.v.set([c.vx ?? 0, c.vy ?? 0, c.vz ?? 0], i * 3);
    this.d.set([0, c.zivot, c.v0, c.v1, c.tezina ?? 0, c.otpor ?? 0, c.a, c.sjaj ? 0 : 1], i * 8);
    this.b.set([c.boja.r, c.boja.g, c.boja.b, 0], i * 4);
    this.o.set([c.v0, c.oblik ?? 0, Math.random() * 6], i * 3);
    this.r[i * 3] = c.boja.r;
    this.r[i * 3 + 1] = c.boja.g;
    this.r[i * 3 + 2] = c.boja.b;
    if (!c.mirno && Math.max(Math.abs(c.vx ?? 0), Math.abs(c.vy ?? 0), Math.abs(c.vz ?? 0)) > 1.5) this.brzo = Math.max(this.brzo, c.zivot);
  }

  get lete(): boolean {
    return this.brzo > 0;
  }
  private r = new Float32Array(MAX * 3);

  crtaj(dt: number, visinaPx: number) {
    this.tacke.visible = this.zive > 0;
    if (!this.zive) return;
    this.brzo -= dt;
    this.mat.uniforms.uVis!.value = visinaPx / 2;
    const { p, v, d, b, o, r } = this;
    for (let i = 0; i < this.zive; i++) {
      const q = i * 8;
      d[q]! += dt;
      let f = d[q]! / d[q + 1]!;
      if (f >= 1) {
        // Zadnja živa dolazi na mjesto ugašene.
        const z = --this.zive;
        if (z !== i) {
          p.copyWithin(i * 3, z * 3, z * 3 + 3);
          v.copyWithin(i * 3, z * 3, z * 3 + 3);
          r.copyWithin(i * 3, z * 3, z * 3 + 3);
          o.copyWithin(i * 3, z * 3, z * 3 + 3);
          b.copyWithin(i * 4, z * 4, z * 4 + 4);
          d.copyWithin(i * 8, z * 8, z * 8 + 8);
          i--;
        }
        continue;
      }
      f = Math.max(0, f);
      const ko = Math.max(0, 1 - d[q + 5]! * dt);
      v[i * 3 + 1]! -= d[q + 4]! * dt;
      for (let k = 0; k < 3; k++) {
        v[i * 3 + k]! *= ko;
        p[i * 3 + k]! += v[i * 3 + k]! * dt;
      }
      o[i * 3] = d[q + 2]! + (d[q + 3]! - d[q + 2]!) * (1 - (1 - f) ** 2);
      o[i * 3 + 2]! += dt * 7;
      const a = d[q + 6]! * Math.min(1, f * 12) * (o[i * 3 + 1]! > 0.5 ? Math.min(1, (1 - f) * 4) : (1 - f) ** 1.4);
      b[i * 4] = r[i * 3]! * a;
      b[i * 4 + 1] = r[i * 3 + 1]! * a;
      b[i * 4 + 2] = r[i * 3 + 2]! * a;
      b[i * 4 + 3] = a * d[q + 7]!;
    }
    this.geo.setDrawRange(0, this.zive);
    if (!this.zive) this.brzo = 0;
    for (const ime of ['position', 'boja', 'opis']) {
      // Šalju se samo žive čestice, a ne cijeli niz.
      const a = this.geo.attributes[ime] as THREE.BufferAttribute;
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.zive * a.itemSize);
      a.needsUpdate = true;
    }
  }

  unisti() {
    this.geo.dispose();
    this.mat.dispose();
  }
}
