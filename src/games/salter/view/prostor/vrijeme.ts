import * as THREE from 'three';
import { RASPORED, type MjestoId, type MjestoScena } from '../../ugovor';
import type { Cestice } from '../cestice';

const { PROZOR: P, PULT_Z } = RASPORED;
const S = P.x1 - P.x0;
const V = P.y1 - P.y0;

/** Lišće koje zapuh unese kroz prozor. */
const LISCE: Partial<Record<MjestoId, readonly THREE.Color[]>> = {
  trebinje: ['#5f7a3a', '#8b9440', '#46653a'].map((b) => new THREE.Color(b)),
  'banja-luka': ['#c9761f', '#a84a1c', '#d9a52e'].map((b) => new THREE.Color(b)),
  visoko: ['#a87a3c', '#7c8a44'].map((b) => new THREE.Color(b)),
};

/**
 * Vrijeme napolju, viđeno iz sobe: kapi koje klize niz staklo, zamagljeno okno i lišće na propuhu. Staklo se
 * crta samo dok na njemu ima šta da se vidi; po suhom vremenu ne košta ništa.
 */
export class Vrijeme {
  readonly staklo: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private u = { uT: { value: 0 }, uKisa: { value: 0 }, uMagla: { value: 0 }, uBoja: { value: new THREE.Color() } };
  private odLista = 0;
  /** Koliko puše u sobi (0–1); prati vrijeme napolju sa zakašnjenjem. */
  vjetar = 0;

  constructor(private c: Cestice) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `varying vec2 v; void main(){ v = uv * vec2(${S.toFixed(2)}, ${V.toFixed(2)}); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 v; uniform float uT, uKisa, uMagla; uniform vec3 uBoja;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){
          float a = 0.; vec2 n = vec2(0.);
          if (uKisa > .01) {
            // Sitne kapi: svaka stoji, pa nestane i pojavi se na drugom mjestu.
            vec2 q = v * 2.4, i = floor(q); float b = h(i), z = uT * .09 + b * 7., k = floor(z);
            vec2 d = fract(q) - .5 - (vec2(h(i + k), h(i - k - 3.)) - .5) * .5;
            float r = (.1 + .17 * b) * (1. - fract(z) * .6) * step(h(i + 17. + k), uKisa * .8), l = length(d * vec2(1.15, .95));
            if (l < r) { a = smoothstep(r, r * .7, l); n = d / max(r, .01); }
            // Velike klize niz staklo i ostavljaju trag.
            float s = floor(v.x * 1.05), g = h(vec2(s, 3.)), t = uT * (.13 + g * .16) + g * 9., m = floor(t), f = fract(t);
            float y = ${V.toFixed(2)} + .5 - (f + .045 * sin(f * 26.)) * ${(V + 1).toFixed(2)};
            float x = (s + .5 + (h(vec2(s, m)) - .5) * .6) / 1.05 + .07 * sin(v.y * 2.3 + g * 20.);
            float ima = step(h(vec2(m, s + 5.)), uKisa * 1.1);
            vec2 e = (v - vec2(x, y)) * vec2(1.2, 1.); float o = length(e);
            if (ima > 0. && o < .17) { a = smoothstep(.17, .12, o); n = e / .17; }
            else if (ima > 0. && e.y > 0. && e.y < 2.4) { float w = .075 * (1. - e.y / 2.4), j = smoothstep(w, w * .3, abs(e.x)) * .5; if (j > a) { a = j; n = vec2(e.x / w, .3); } }
          }
          float sv = .55 + .6 * dot(n, vec2(-.45, .65));
          vec3 c = uBoja * mix(.32, 1.35, clamp(sv, 0., 1.)); a *= .72;
          if (uMagla > .01) {
            // Zamagljeno okno: najgušće pri dnu, gdje je hladno.
            float m = uMagla * (.62 * smoothstep(5.2, .4, v.y) + .08);
            c = mix(uBoja * .74, c, a / max(a + m * (1. - a), .001)); a = a + m * (1. - a);
          }
          if (a < .004) discard;
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    });
    this.staklo = new THREE.Mesh(new THREE.PlaneGeometry(S, V), mat);
    this.staklo.position.set((P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2, P.z - 0.3);
    this.staklo.renderOrder = 4;
    this.staklo.visible = false;
  }

  /** @param prozor vidi li se prozor iz ovog kadra */
  crtaj(dt: number, mj: MjestoScena, prozor: boolean) {
    const { kisa, magla, vjetar } = mj.vrijeme;
    this.vjetar += (vjetar - this.vjetar) * Math.min(1, dt * 1.2);
    const u = this.u;
    u.uT.value = (u.uT.value + dt) % 1000;
    u.uKisa.value = kisa;
    // Staklo se zamagli tek kad je napolju baš gusto; po kiši samo malo.
    u.uMagla.value = Math.max(Math.min(1, Math.max(0, magla - 0.18) * 1.3), kisa * 0.35);
    this.staklo.visible = prozor && (kisa > 0.03 || u.uMagla.value > 0.04);
    if (this.staklo.visible) u.uBoja.value.copy(mj.svjetlo.nebo).multiplyScalar(0.25 + 0.75 * Math.min(1, mj.svjetlo.jacinaNeba));
    const lisce = LISCE[mj.id];
    if (!lisce || !prozor || this.vjetar < 0.42) return;
    this.odLista += dt * this.vjetar;
    if (this.odLista < 0.9) return;
    this.odLista = Math.random() * 0.5;
    this.c.dodaj({
      x: -3.6, y: 6 + Math.random() * 2.2, z: PULT_Z + 0.6 + Math.random() * 1.6, vx: 2.6 + Math.random() * 1.8, vy: 0.5, vz: 0.5 + Math.random() * 0.8,
      boja: lisce[Math.floor(Math.random() * lisce.length)]!, a: 1, v0: 0.26, v1: 0.26, zivot: 2.8, tezina: 1.5, otpor: 0.25, oblik: 1, mirno: true,
    });
  }

  unisti() {
    this.staklo.geometry.dispose();
    this.staklo.material.dispose();
  }
}
