import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Koliko igla ide lijevo i desno od uspravne (radijani). */
const RASPON = 1.36;

/** Šta jedan instrument pokazuje; sve je 0–1. */
export interface Pokazuje {
  igla: number;
  od: number;
  do: number;
  /** Igla je u zelenom. */
  dobro: number;
  /** Zlatan obruč predsjedavajućeg. */
  predsjedava: number;
  /** Zbog ovog člana se čeka. */
  zastoj: number;
  /** Sve tri su u zelenom: sad. */
  sad: number;
}

/**
 * Tri okrugla brojčanika u jednom pozivu crtanja. Skala, zeleno polje i igla se računaju u svakom pikselu, pa su
 * oštri na svakom ekranu, a kad se igla pomjeri, kartici ne ide ništa osim nekoliko brojeva. Zeleno polje je
 * i šire od crvene trake, pa se razlikuje i bez boje.
 */
export class Instrumenti {
  readonly mreza: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private a = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
  private b = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];

  constructor(mjesta: readonly THREE.Matrix4[]) {
    const g = mergeGeometries(mjesta.map((m, n) => {
      const k = new THREE.CircleGeometry(1, 44);
      k.setAttribute('n', new THREE.BufferAttribute(new Float32Array(k.attributes.position!.count).fill(n), 1));
      return k.applyMatrix4(m);
    }));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: this.a }, uB: { value: this.b } },
      vertexShader: `attribute float n; uniform vec4 uA[3], uB[3]; varying vec2 q; varying vec4 a, b;
        void main(){ int i = int(n + .5); q = uv * 2. - 1.; a = uA[i]; b = uB[i]; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 q; varying vec4 a, b;
        // Udaljenost od igle čiji je vrh na (0, .9).
        float igla(vec2 p) { float w = mix(.1, .034, clamp(p.y / .84, 0., 1.)); return max(abs(p.x) - w, max(-p.y - .26, p.y - .87)); }
        void main(){
          float r = length(q), e = fwidth(r), v = atan(q.x, q.y) / ${(2 * RASPON).toFixed(3)} + .5, ev = e / max(r, .15) / ${(2 * RASPON).toFixed(3)};
          float zast = b.y, sad = b.z;
          vec3 c = mix(vec3(.93, .83, .6), vec3(.72, .57, .33), smoothstep(.25, 1., r));
          float skala = smoothstep(-ev, ev, v) * smoothstep(1. + ev, 1. - ev, v);
          // Crvena traka po cijeloj skali.
          c = mix(c, vec3(.5, .07, .035), skala * smoothstep(.74 - e, .74 + e, r) * smoothstep(.93 + e, .93 - e, r));
          // Zeleno polje: od sredine do ruba, s bijelim granicama.
          float zona = smoothstep(.36 - e, .36 + e, r) * smoothstep(.93 + e, .93 - e, r);
          float u = max(a.y - v, v - a.z);
          c = mix(c, vec3(.95), zona * smoothstep(.022 + ev, .022 - ev, u));
          vec3 zel = mix(vec3(.02, .22, .05), vec3(.04, .62, .1), a.w) * (1. + sad * .55) * mix(1.12, .8, r);
          c = mix(c, zel, zona * smoothstep(ev, -ev, u));
          // Podjela.
          float d = abs(fract(v * 10. + .5) - .5) / 10.;
          c = mix(c, vec3(.05, .03, .02), skala * smoothstep(.004 + ev, .004, d) * smoothstep(.8 - e, .8 + e, r) * smoothstep(.93 + e, .93 - e, r) * .8);
          c *= 1. - zast * .62;
          // Igla i njena sjena na papiru skale.
          float t = (a.x - .5) * ${(2 * RASPON).toFixed(3)}, co = cos(t), si = sin(t);
          vec2 s = q + vec2(-.035, .05), p = vec2(co * q.x - si * q.y, si * q.x + co * q.y), ps = vec2(co * s.x - si * s.y, si * s.x + co * s.y);
          c *= 1. - .5 * smoothstep(.045, -.02, igla(ps));
          vec3 crna = mix(mix(vec3(.55, .02, .01), vec3(.02, .018, .02), a.w), vec3(.02), smoothstep(.45, .35, p.y));
          float ig = igla(p);
          c = mix(c, vec3(.96, .9, .74), smoothstep(.04 + e, .04 - e, ig) * .9);
          c = mix(c, crna, smoothstep(e, -e, ig));
          // Dragulj u osovini govori isto što i igla.
          vec3 dr = mix(vec3(.75, .03, .015), vec3(.05, .85, .16), a.w) * (.55 + .75 * smoothstep(.2, 0., length(q - vec2(-.05, .06))));
          c = mix(c, vec3(.45, .28, .08), smoothstep(.24 + e, .24 - e, r));
          c = mix(c, dr, smoothstep(.185 + e, .185 - e, r));
          // Udubljen rub, zlatan obruč predsjedavajućeg i odsjaj stakla.
          c *= 1. - .55 * smoothstep(.86, 1., r + q.y * .05);
          c = mix(c, vec3(1.25, .78, .22), b.x * smoothstep(.945 - e, .945 + e, r));
          c += vec3(.16, .17, .16) * smoothstep(.0, .02, q.x * .55 + q.y - .42) * smoothstep(.3, .27, q.x * .55 + q.y - .42) * smoothstep(.95, .93, r) * .55;
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    });
    this.mreza = new THREE.Mesh(g, mat);
    this.mreza.name = 'instrumenti';
  }

  postavi(n: number, p: Pokazuje) {
    this.a[n]!.set(p.igla, p.od, p.do, p.dobro);
    this.b[n]!.set(p.predsjedava, p.zastoj, p.sad, 0);
  }

  unisti() {
    this.mreza.geometry.dispose();
    this.mreza.material.dispose();
  }
}
