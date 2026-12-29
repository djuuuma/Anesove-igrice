/**
 * Materijali i svjetlo cijele scene. Svi modeli (likovi, tornjevi, projektili, sitnice u gradu) dijele
 * dva materijala, neproziran i proziran: boja, sjaj, hrapavost i metal su u tjemenima (`spoji.ts`), a
 * slike u zajedničkom atlasu. Zidovi, krovovi, tlo i put imaju svoje, ali isto svjetlo:
 *
 * - `uSjaj` je mapa svjetla (slika odozgo gdje noću pada svjetlo fenjera i prozora, `podloga.ts`),
 *   pa noću svijetli svaki fenjer bez ijednog pravog svjetla u sceni;
 * - `uSnijeg` zabijeli sve što gleda prema gore (Sarajevska zima);
 * - sjenke oblaka, izmaglica na rubu mape i svijetla ivica oko likova.
 *
 * Instance (`Gomila`) imaju i pokret: zglobovi (noge, ruke, glava, kapa, krila, točkovi, elise) se
 * pomjeraju na grafičkoj kartici iz osam brojeva po instanci (`iA`, `iB`).
 */
import * as THREE from 'three';
import { atlas } from './atlas';

/** Kanali sjaja: jačinu svakog mijenja `Scena` (doba dana, treptanje rotacija). */
export const KANAL = { stalno: 0, rotacija: 1, rotacija2: 2, fenjer: 3, prozor: 4, farovi: 5 } as const;

/** Dijelovi koji se miču (drugi lik u paru: + `DRUGI`). */
export const DIO = {
  nista: 0, nogaL: 1, nogaD: 2, rukaL: 3, rukaD: 4, elisa: 5, tocak: 6, kapa: 7, kriloL: 8, kriloD: 9, glava: 10,
} as const;
export const DRUGI = 32;

/** Zajedničke vrijednosti svih sjenčara. */
export const U = {
  /** Mapa svjetla i njen okvir [x, z, 1/širina, 1/visina]. */
  uSjaj: { value: null as THREE.Texture | null },
  uOkvir: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** Vidljivi dio mape [minx, minz, maxx, maxz]; preko njega sve blijedi u izmaglicu. */
  uVidljivo: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) },
  /** R: zrno kamena; G: oblaci. */
  uZrno: { value: null as THREE.Texture | null },
  uNoc: { value: 0 },
  uT: { value: 0 },
  uSnijeg: { value: 0 },
  /** Koliko su jake sjenke oblaka. */
  uOblaci: { value: 0 },
  uRub: { value: new THREE.Color('#fff') },
  uNebo: { value: new THREE.Color('#bcd7ea') },
  uTlo: { value: new THREE.Color('#c2a27c') },
  uMagla: { value: new THREE.Color('#d8dfe0') },
  /** Boja svjetla za čestice (dim po noći nije bijel). */
  uAmbijent: { value: new THREE.Color('#fff') },
  uSunce: { value: new THREE.Vector3(0, 1, 0) },
  uKanali: { value: [1, 0, 0, 0, 0, 0] },
  /** Debljina obrisa tornjeva u jedinicama ekrana (`Scena.primijeniZum`). */
  uObris: { value: new THREE.Vector2(0.004, 0.004) },
};

/** Nacrtaj nešto izvan grada (sličice), bez njegovog doba dana i mape svjetla. */
export function bezGrada<R>(f: () => R): R {
  const p = { noc: U.uNoc.value, snijeg: U.uSnijeg.value, oblaci: U.uOblaci.value, rub: U.uRub.value.clone(), nebo: U.uNebo.value.clone(), kan: U.uKanali.value, vid: U.uVidljivo.value.clone() };
  U.uNoc.value = 0; U.uSnijeg.value = 0; U.uOblaci.value = 0; U.uRub.value.set('#8a7a5a'); U.uNebo.value.set('#dfeaf5');
  U.uKanali.value = [1, 1, 1, 0.4, 0, 0.3]; U.uVidljivo.value.set(-1e6, -1e6, 1e6, 1e6);
  try { return f(); } finally {
    U.uNoc.value = p.noc; U.uSnijeg.value = p.snijeg; U.uOblaci.value = p.oblaci; U.uRub.value.copy(p.rub); U.uNebo.value.copy(p.nebo); U.uKanali.value = p.kan; U.uVidljivo.value.copy(p.vid);
  }
}

/** Pomjeranje dijelova modela. iA = faza, zamah, okret točka/elise, desna ruka; iB = bljesak, led, pad, lijeva ruka. */
const ZGLOBOVI = /* glsl */ `
#ifdef USE_INSTANCING
attribute vec4 zglob;
attribute vec4 iA;
attribute vec4 iB;
vec3 okrX(vec3 v, float a) { float s = sin(a), c = cos(a); return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z); }
vec3 okrY(vec3 v, float a) { float s = sin(a), c = cos(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }
vec3 okrZ(vec3 v, float a) { float s = sin(a), c = cos(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
void zglobi(inout vec3 p, inout vec3 n) {
  float d = mod(zglob.w, ${DRUGI}.), f = iA.x + step(${DRUGI - 0.5}, zglob.w) * 2.1;
  float s = sin(f) * iA.y, k = clamp(iB.z, 0., 1.);
  if (d > .5) {
    p -= zglob.xyz;
    if (d < 2.5) {
      float st = d < 1.5 ? 1. : -1.;
      p.y *= 1. - .2 * max(0., -cos(f) * st) * min(1., iA.y * 2.); // koljeno: noga koja ide naprijed se skrati
      p = okrX(p, s * st); n = okrX(n, s * st);
    } else if (d < 4.5) {
      float a = d < 3.5 ? -s * .75 + iB.w : s * .75 + iA.w;
      p = okrX(p, a); n = okrX(n, a);
    } else if (d < 5.5) { p = okrY(p, iA.z); n = okrY(n, iA.z); }
    else if (d < 6.5) { p = okrX(p, iA.z); n = okrX(n, iA.z); }
    else if (d < 7.5 || d > 9.5) {
      float a = sin(f * .31) * .3 * (1. - min(1., iA.y * 1.4)); // osvrće se dok stoji
      p = okrY(p, a); n = okrY(n, a);
      if (d < 7.5 && k > 0.) { p = okrZ(okrX(p, -k * 9.), k * 3.); }
    } else {
      float a = (d < 8.5 ? -1. : 1.) * s;
      p = okrZ(p, a); n = okrZ(n, a);
    }
    p += zglob.xyz;
  }
  if (k > 0.) {
    if (d > 6.5 && d < 7.5) p += vec3(.35, 3.4 * k - 2.2 * k * k, -.7) * vec3(k, 1., k); // kapa odleti
    else { float a = -1.45 * k * k * (3. - 2. * k); p = okrX(p, a); n = okrX(n, a); }
  }
}
#endif
`;

const VERT = /* glsl */ `
varying vec3 vSv;
#ifdef ZAJEDNICKI
attribute vec4 sjaj;
attribute vec4 svojstva;
uniform float uKanali[6];
varying vec3 vSjaj;
varying vec4 vOsob; // hrapavost, metal, naljepnica, je li instanca
varying vec2 vStanje; // bljesak, led
${ZGLOBOVI}
#endif
`;

const FRAG = /* glsl */ `
varying vec3 vSv;
uniform sampler2D uSjaj, uZrno;
uniform vec4 uOkvir, uVidljivo;
uniform float uNoc, uT, uSnijeg, uOblaci;
uniform vec3 uRub, uNebo, uTlo, uMagla;
#ifdef ZAJEDNICKI
varying vec3 vSjaj;
varying vec4 vOsob;
varying vec2 vStanje;
#endif
#ifdef SVIJETLI
uniform float uKanali[6];
#endif
`;

export type Vrsta = 'zajednicki' | 'zid' | 'krov' | 'tlo' | 'put' | 'list';

/** Koliko boje i svjetline ostaje gradu [zasićenost, svjetlina]. */
const SMIRI: Record<Vrsta, [string, string]> = {
  zajednicki: ['1.', '1.'], zid: ['.9', '.98'], krov: ['.84', '.93'], tlo: ['.9', '1.'], put: ['.9', '1.05'], list: ['.84', '.93'],
};

/** Dodaj materijalu zajedničko svjetlo. */
export function zakrpi<M extends THREE.MeshStandardMaterial>(mat: M, vrsta: Vrsta): M {
  mat.defines = { ...mat.defines, [vrsta.toUpperCase()]: 1 };
  if (vrsta === 'zid') mat.defines.SVIJETLI = 1;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 poz = position;
        #if defined(ZAJEDNICKI) && defined(USE_INSTANCING)
        zglobi(poz, objectNormal);
        #endif
        #ifdef LIST
        poz.xz += vec2(sin(uT * 1.3 + position.x * .35 + position.y * .6), cos(uT * 1.1 + position.z * .4 + position.y * .5)) * .05 * max(position.y - 2., 0.) * .55;
        #endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed = poz;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 sv0 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
        sv0 = instanceMatrix * sv0;
        #endif
        vSv = (modelMatrix * sv0).xyz;
        #ifdef ZAJEDNICKI
        vSjaj = sjaj.rgb * sjaj.a * 4. * uKanali[int(svojstva.z * 255. + .5)];
        vOsob = vec4(svojstva.x, svojstva.y, svojstva.w, 0.);
        vStanje = vec2(0.);
        #ifdef USE_INSTANCING
        vOsob.w = 1.; vStanje = iB.xy;
        #endif
        #endif`);
    if (vrsta === 'list') s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG}`)
      .replace('#include <map_fragment>', vrsta === 'zajednicki' ? 'vec4 sl = texture2D(map, vMapUv);' : '#include <map_fragment>')
      .replace('#include <color_fragment>', `
        #ifdef ZAJEDNICKI
          diffuseColor.rgb = vColor.rgb * (1. - sl.a) + sl.rgb * mix(vColor.rgb, vec3(1.), vOsob.z);
          diffuseColor.a *= vColor.a;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .78, 1.), vStanje.y * .62);
        #else
          #include <color_fragment>
        #endif
        #if defined(TLO) || defined(PUT)
          float zr = texture2D(uZrno, vSv.xz / ${vrsta === 'put' ? '23.' : '7.'}).r;
          ${vrsta === 'put' ? 'diffuseColor.rgb *= .86 + .28 * zr;' : `
          // na travi nema kamenih ploča, samo sitno zrno
          float tr = smoothstep(.0, .06, diffuseColor.g - diffuseColor.r);
          diffuseColor.rgb *= mix(.8 + .4 * zr, .9 + .2 * texture2D(uZrno, vSv.xz * .031).g + .12 * texture2D(uZrno, vSv.zx * .13).g, tr);`}
        #endif
        #ifndef ZAJEDNICKI
          // grad je malo mirnijih boja od tornjeva i policije, da se oni vide na prvi pogled
          diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, ${SMIRI[vrsta][0]}) * ${SMIRI[vrsta][1]};
        #endif
        #ifdef ZID
          diffuseColor.rgb *= mix(vec3(.62, .54, .56), vec3(1.05, 1.03, 1.), smoothstep(0., 6.5, vSv.y));
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        #ifdef ZAJEDNICKI
        roughnessFactor = mix(vOsob.x, .12, vStanje.y);
        #endif`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        #ifdef ZAJEDNICKI
        metalnessFactor = vOsob.y;
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 goreV = (viewMatrix * vec4(0., 1., 0., 0.)).xyz;
        float goreN = dot(normal, goreV);
        #ifdef ZAJEDNICKI
          float snijeg = uSnijeg * smoothstep(.45, .85, goreN) * (1. - vOsob.w * .75);
        #else
          float snijeg = uSnijeg * smoothstep(.25, .7, goreN) * ${vrsta === 'put' ? '.35' : vrsta === 'tlo' ? '.7' : '.94'};
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .95, 1.), snijeg);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef ZAJEDNICKI
        totalEmissiveRadiance += vSjaj;
        #endif
        #ifdef SVIJETLI
        totalEmissiveRadiance *= uKanali[4];
        #endif`)
      .replace('#include <opaque_fragment>', `
        vec3 sj = texture2D(uSjaj, (vSv.xz - uOkvir.xy) * uOkvir.zw).rgb;
        outgoingLight += diffuseColor.rgb * sj * uNoc * 1.7 * exp(-max(vSv.y, 0.) * ${vrsta === 'zid' ? '.15' : vrsta === 'krov' ? '.2' : '.09'});
        #ifndef ZAJEDNICKI
          float ob = texture2D(uZrno, vSv.xz * .0045 + vec2(uT * .0035, uT * .0022)).g;
          outgoingLight *= 1. - uOblaci * smoothstep(.45, .75, ob);
        #else
          vec3 vd = normalize(vViewPosition);
          // metal bez slike okoline: odsjaj neba odozgo i tla odozdo
          float gy = dot(reflect(-vd, normal), goreV);
          outgoingLight += diffuseColor.rgb * metalnessFactor * mix(uTlo * .3, uNebo * 1.1, smoothstep(-.35, .7, gy));
          float ru = pow(1. - clamp(dot(normal, vd), 0., 1.), 2.4);
          outgoingLight += uRub * ru * (.3 + .7 * clamp(goreN, 0., 1.)) * (.35 + .65 * vOsob.w);
          outgoingLight += diffuseColor.rgb * uNoc * .5 * vOsob.w; // likovi i tornjevi se vide i noću
          outgoingLight += vec3(.45, .75, 1.) * ru * vStanje.y * 1.4;
          outgoingLight = mix(outgoingLight, vec3(1.7, 1.55, 1.35), vStanje.x * .8);
        #endif
        #if !defined(ZAJEDNICKI) || defined(MAGLA)
          vec2 izv = max(uVidljivo.xy - vSv.xz, vSv.xz - uVidljivo.zw);
          float mg = smoothstep(30., 230., max(izv.x, izv.y));
          outgoingLight = mix(outgoingLight, uMagla, mg * .8);
        #endif
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `cc-${vrsta}`;
  return mat;
}

/** Dubina (sjenka) instanci: isti pokret kao i vidljivi model. */
function dubina(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${ZGLOBOVI}`).replace('#include <begin_vertex>', `
      vec3 transformed = position;
      #ifdef USE_INSTANCING
      vec3 nn = vec3(0., 1., 0.); zglobi(transformed, nn);
      #endif`);
  };
  m.customProgramCacheKey = () => 'cc-dubina';
  return m;
}

export interface Zajednicki { n: THREE.MeshStandardMaterial; p: THREE.MeshStandardMaterial; dubina: THREE.MeshDepthMaterial }
let zaj: Zajednicki | null = null;

/** Dva materijala koje dijele svi spojeni modeli. */
export function zajednicki(): Zajednicki {
  if (zaj) return zaj;
  const osnova = { map: atlas(), vertexColors: true };
  zaj = {
    n: zakrpi(new THREE.MeshStandardMaterial(osnova), 'zajednicki'),
    p: zakrpi(new THREE.MeshStandardMaterial({ ...osnova, transparent: true }), 'zajednicki'),
    dubina: dubina(),
  };
  return zaj;
}

const obrisi = new Map<string, THREE.ShaderMaterial>();
const TJEME_OBRISA = `${ZGLOBOVI}
  uniform vec2 uObris;
  void main() {
    vec3 p = position, n = normal;
    #ifdef USE_INSTANCING
    zglobi(p, n);
    mat4 mv = modelViewMatrix * instanceMatrix;
    #else
    mat4 mv = modelViewMatrix;
    #endif
    vec4 q = mv * vec4(p, 1.);
    gl_Position = projectionMatrix * q;
    #ifdef OBRIS
    // dubina kao da je malo dalje: linija ostane samo po vanjskoj ivici, ne i po licu i odjeći
    vec4 d = projectionMatrix * (q - vec4(0., 0., 4.5, 0.));
    gl_Position.z = d.z / d.w * gl_Position.w;
    vec2 v = (mat3(mv) * n).xy;
    gl_Position.xy += v / max(length(v), 1e-4) * uObris * gl_Position.w;
    #endif
  }`;
/**
 * Obris oko instanci: ista mreža, razvučena po normalama za stalan broj piksela i gurnuta malo iza
 * modela. `kroz` = umjesto toga šrafirana silueta onog dijela koji je sakriven iza kuće ili drveta.
 * Pokreti su isti kao na modelu.
 */
export function obris(boja: string, kroz = false): THREE.ShaderMaterial {
  const kljuc = `${boja}:${kroz}`;
  let m = obrisi.get(kljuc);
  if (!m) {
    m = new THREE.ShaderMaterial({
      uniforms: { uObris: U.uObris, uBoja: { value: new THREE.Color(boja) } },
      defines: kroz ? {} : { OBRIS: 1 },
      side: kroz ? THREE.FrontSide : THREE.BackSide,
      depthFunc: kroz ? THREE.GreaterDepth : THREE.LessEqualDepth, depthWrite: !kroz,
      vertexShader: TJEME_OBRISA,
      fragmentShader: `uniform vec3 uBoja;
        void main() {
          ${kroz ? 'if (fract((gl_FragCoord.x + gl_FragCoord.y) / 7.) > .5) discard;' : ''}
          gl_FragColor = vec4(uBoja, 1.);
          #include <colorspace_fragment>
        }`,
    });
    obrisi.set(kljuc, m);
  }
  return m;
}
