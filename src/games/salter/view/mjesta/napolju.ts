import * as THREE from 'three';
import { dokraja, type Posao } from '../likovi/posao';
import { Gradja } from './gradja';

/**
 * Sve što se vidi napolju crtaju tri programa: predmeti, nebo i čestice. „Raw“ materijal ne zavisi od
 * svjetala scene, pa prozor, dolazak i mapa dijele iste programe i ništa se ne prevodi usred igre.
 * Razlike (voda, sezona, magla u kotlini, vrsta čestica) su brojevi, a ne novi shaderi.
 */
const KRAJ = /* glsl */ `
  uniform float toneMappingExposure;
  out vec4 izlaz;
  /* Isto što i THREE.NeutralToneMapping i sRGB izlaz. */
  vec3 naEkran(vec3 c) {
    c *= toneMappingExposure;
    float x = min(c.r, min(c.g, c.b));
    c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
    float v = max(c.r, max(c.g, c.b));
    if (v >= 0.76) {
      float n = 1.0 - 0.0576 / (v + 0.24 - 0.76);
      c *= n / v;
      c = mix(c, vec3(n), 1.0 - 1.0 / (0.15 * (v - n) + 1.0));
    }
    return mix(pow(max(c, 0.0), vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
  }`;
const TACNO = 'precision highp float; precision highp int;\n';
const MATRICE = 'uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix;\n';

const sirovi = (u: Record<string, THREE.IUniform>, v: string, f: string, o: THREE.ShaderMaterialParameters = {}) =>
  new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: TACNO + MATRICE + v, fragmentShader: TACNO + KRAJ + f, ...o });

/**
 * Jedna mala slika šuma koja se ponavlja i nikad se ne mijenja: R = oblaci i valovi, G = zvijezde, B = njihov
 * takt. Shader je samo pročita, umjesto da šum računa za svaki piksel (telefon se grije od toga).
 */
let gotovSum: THREE.DataTexture | null = null;
export function* praviSum(): Posao<THREE.DataTexture> {
  if (gotovSum) return gotovSum;
  const N = 256, d = new Uint8Array(N * N * 4), v = new Float32Array(N * N);
  let sj = 7;
  const n = () => (sj = (sj * 16807) % 2147483647) / 2147483647;
  for (const [polja, jako] of [[8, 0.55], [16, 0.3], [40, 0.15]] as const) {
    const m = Float32Array.from({ length: polja * polja }, n), k = polja / N;
    for (let y = 0; y < N; y++) {
      const j = Math.floor(y * k), g = y * k - j, b = g * g * (3 - 2 * g), r0 = j * polja, r1 = ((j + 1) % polja) * polja;
      for (let x = 0; x < N; x++) {
        const i = Math.floor(x * k), f = x * k - i, a = f * f * (3 - 2 * f), i1 = (i + 1) % polja;
        const gore = m[r0 + i]! * (1 - a) + m[r0 + i1]! * a, dolje = m[r1 + i]! * (1 - a) + m[r1 + i1]! * a;
        v[y * N + x]! += jako * (gore * (1 - b) + dolje * b);
      }
      if (y % 64 === 63) yield;
    }
  }
  for (let i = 0; i < N * N; i++) d[i * 4] = v[i]! * 255;
  for (let i = 0; i < 620; i++) {
    const q = Math.floor(n() * N * N) * 4;
    d[q + 1] = 90 + 165 * n() ** 2;
    d[q + 2] = n() * 255;
  }
  const t = (gotovSum = new THREE.DataTexture(d, N, N));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export const sum = () => gotovSum ?? dokraja(praviSum());

/** `dodatno.y` ispod nule: posebne površine. Iznad nule su prozori, farovi i rotirke (vidi shader). */
export const VODA = -1;
export const POD_LISCEM = -2;
/** `osa.w`: kako se predmet miče oko tačke `osa.xyz`; razlomak je njegov redni broj, da se ne miču svi u isti čas. */
export const LJETNO = 2;
export const ZIMSKO = 3;
export const NA_VJETRU = 4;
export const NA_VALU = 5;
/** Putuje po vektoru `osa.xyz` i kreće ispočetka: za 60, 30 ili 14 s. */
export const PUTUJE_60 = 6;
export const PUTUJE_30 = 7;
export const PUTUJE_14 = 8;
/** Kruži oko tačke (galebovi). */
export const KRUZI = 9;
/** Pada ispočetka (kapi kiše). */
const PADA = 10;
/** Ljudi koji zimi odu iz kadra na bližu stranu, a ljeti se vrate. */
export const ODLAZI = 11;

const PREDMETI_V = /* glsl */ `
  in vec3 position, normal, color; in vec2 uv, dodatno; in vec4 osa;
  uniform float uSat, uSezona, uVjetar, uDaljina; uniform vec3 uKotlina;
  out vec3 vBoja, vN, vP; out vec2 vT; out float vVrsta, vMagla;
  void main() {
    vBoja = color; vVrsta = dodatno.y; vT = uv;
    vec3 p = position;
    if (osa.w >= 2.0) {
      vec3 d = p - osa.xyz;
      float r = fract(osa.w), t = uSat * 1.7 + r * 40.0;
      vec3 os = osa.xyz;
      if (osa.w < 3.0) {
        // Suncobran se sklopi, pa ga nema.
        float s = smoothstep(r * 0.55, r * 0.55 + 0.45, uSezona);
        d.xz *= 1.0 - 0.88 * smoothstep(0.0, 0.55, s);
        d.y *= 1.0 - smoothstep(0.6, 1.0, s);
        d *= 1.0 - step(0.999, s);
      } else if (osa.w < 4.0) {
        d *= smoothstep(r * 0.4 + 0.4, r * 0.4 + 0.6, uSezona);
      } else if (osa.w < 5.0) {
        float k = uVjetar * (0.35 + 0.65 * sin(uSat * 0.37 + r * 9.0) * sin(uSat * 0.23));
        d.x += k * 0.05 * sin(t) * d.y + k * 0.02 * sin(t * 2.3 + p.y * 4.0 + p.x * 3.0);
        d.y += k * 0.012 * sin(t * 1.7 + p.x * 5.0);
      } else if (osa.w < 6.0) {
        float a = 0.035 * sin(t * 0.8);
        d.xy = vec2(d.x - a * d.y, d.y + a * d.x) + vec2(0.0, 0.03 * sin(t));
      } else if (osa.w < 9.0) {
        d = p;
        os *= fract(uSat / (osa.w < 7.0 ? 60.0 : osa.w < 8.0 ? 30.0 : 14.0) + r);
      } else if (osa.w >= 11.0) {
        float s = smoothstep(r * 0.4, r * 0.4 + 0.6, uSezona);
        os.x += sign(os.x - 2.6) * s * 24.0;
        os.y += 0.1 * abs(sin(s * 40.0));
      } else if (osa.w >= 10.0) {
        os.y = -4.0 + mod(os.y - uSat * (13.0 + 9.0 * r), 16.0);
        os.x += uVjetar * 0.16 * (os.y + 4.0);
        d.x += uVjetar * 0.16 * d.y;
      } else {
        float a = uSat * 0.22 + r * 6.283, s = sin(a), k = cos(a);
        d.xz = vec2(d.x * k - d.z * s, d.x * s + d.z * k);
        d.y += 0.35 * sin(a * 2.0 + r * 9.0);
      }
      p = os + d;
    }
    vN = normalize(mat3(modelMatrix) * normal);
    vP = p;
    // Zimi je more tamnije i nemirno.
    if (vVrsta < -0.5 && vVrsta > -1.45) { vBoja *= 1.0 - 0.5 * uSezona; vVrsta = mix(vVrsta, -1.4, uSezona); }
    // Magla koja leži u kotlini; uKotlina = visina do koje seže (u ravni prozora), mekoća, gustina.
    vMagla = dodatno.x * uDaljina;
    if (uKotlina.z > 0.0) {
      float y = 8.9 + (p.y - 8.9) * 30.1 / (13.1 - p.z) + 0.22 * sin(p.x * 0.35 + uSat * 0.07) + 0.1 * sin(p.x * 0.9 - uSat * 0.11);
      vMagla += uKotlina.z * (1.0 - smoothstep(uKotlina.x - uKotlina.y, uKotlina.x + uKotlina.y, y)) * smoothstep(-20.5, -27.0, p.z);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const PREDMETI_F = /* glsl */ `
  uniform vec3 uSunce, uSmjer, uNebo, uTlo, uMagla; uniform float uProzori, uSat; uniform vec2 uStanje; uniform sampler2D uSuma, uSum;
  in vec3 vBoja, vN, vP; in vec2 vT; in float vVrsta, vMagla;
  void main() {
    vec3 n = normalize(vN);
    vec3 b = vBoja;
    if (vT.x > -0.5) b *= texture(uSuma, vT).rgb;
    // Maketa na mapi koja još spava je neobojeno drvo.
    b = mix(b, vec3(0.40, 0.30, 0.20) * (0.30 + 1.1 * dot(b, vec3(0.3, 0.59, 0.11))), uStanje.x);
    float d = max(dot(n, uSmjer), 0.0);
    vec3 o = mix(uTlo, uNebo, n.y * 0.5 + 0.5);
    float sj = vVrsta;
    if (sj < -1.5) {
      // Sunce kroz krošnju: pjege koje se polako miču.
      float l = texture(uSum, vP.xz * 0.085 + vP.yy * 0.03 + 0.006 * vec2(sin(uSat * 0.8), cos(uSat * 0.63))).r;
      d *= 0.12 + 1.15 * smoothstep(0.5, 0.6, l);
    }
    vec3 c = b * (o + uSunce * d);
    if (sj > 2.5) c = b * 1.6;
    else if (sj > 1.5) c = b * (0.25 + 2.6 * step(0.5, fract(uSat * 2.6 + vP.x * 0.31)));
    else if (sj > 0.0) {
      // Staklo danju odbija nebo, a noću iza njega gori lampa.
      float titra = 0.94 + 0.06 * sin(uSat * 1.7 + vP.x * 9.0);
      c = mix(mix(b * 0.5 + uNebo * 0.3, c, 0.3), vec3(1.0, 0.60, 0.22) * 1.5 * titra, uProzori * sj);
    } else if (sj < -0.5 && sj > -1.5) {
      // Voda: odsjaj neba i iskre sunca na sitnim valovima; −0,6 = mirna, −1,4 = nemirna.
      float j = (-sj - 0.6) / 0.8;
      vec2 q = vP.xz * vec2(0.05, 0.15);
      float w = 4.0 * (texture(uSum, q + uSat * vec2(0.008, -0.013)).r + texture(uSum, q * 1.9 + uSat * vec2(-0.013, 0.009)).r - 1.0);
      c = b * (o * 0.95 + uSunce * 0.42) + uNebo * (0.10 + 0.07 * w);
      c += uSunce * dot(uSunce, vec3(0.33)) * (0.2 + 0.6 * j) * pow(max(0.0, w * 0.62), 5.0) * (0.4 + uSmjer.y);
    }
    c += b * vec3(1.0, 0.78, 0.42) * uStanje.y;
    izlaz = vec4(naEkran(mix(c, uMagla, min(vMagla, 1.0))), 1.0);
  }`;

/** Materijal za sve predmete napolju: svoje svjetlo po satu, izmaglica po dubini i prozori koji noću svijetle. */
export function napraviNapolju(slika: THREE.Texture) {
  const u = {
    uSunce: { value: new THREE.Color() },
    uSmjer: { value: new THREE.Vector3(0.7, 0.55, 0.45).normalize() },
    uNebo: { value: new THREE.Color() },
    uTlo: { value: new THREE.Color() },
    uMagla: { value: new THREE.Color() },
    uKotlina: { value: new THREE.Vector3(0, 1, 0) },
    uDaljina: { value: 1 },
    /** Samo za makete na mapi: koliko spava i koliko svijetli (0–1). */
    uStanje: { value: new THREE.Vector2() },
    uProzori: { value: 0 },
    uSat: { value: 0 },
    uSezona: { value: 0 },
    uVjetar: { value: 0.4 },
    uSuma: { value: slika },
    uSum: { value: sum() },
  };
  return { materijal: sirovi(u, PREDMETI_V, PREDMETI_F), u };
}
export type Napolju = ReturnType<typeof napraviNapolju>;

/** Nebo: preliv, sunce ili mjesec, zvijezde i oblaci. */
export function napraviNebo() {
  const u = {
    uGore: { value: new THREE.Color() },
    uSredina: { value: new THREE.Color() },
    uDolje: { value: new THREE.Color() },
    uDisk: { value: new THREE.Color() },
    uGdje: { value: new THREE.Vector2(0.7, 0.8) },
    uZvijezde: { value: 0 },
    uOblaci: { value: new THREE.Color() },
    /** 0 = vedro, 1 = potpuno oblačno. */
    uOblacno: { value: 0.35 },
    uDuga: { value: 0 },
    uSum: { value: sum() },
    uSat: { value: 0 },
  };
  const materijal = sirovi(u, 'in vec3 position; in vec2 uv; out vec2 vT; void main() { vT = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', /* glsl */ `
    uniform vec3 uGore, uSredina, uDolje, uDisk, uOblaci; uniform vec2 uGdje; uniform float uZvijezde, uSat, uOblacno, uDuga; uniform sampler2D uSum;
    in vec2 vT;
    void main() {
      float y = vT.y;
      vec3 c = y < 0.5 ? mix(uDolje, uSredina, smoothstep(0.0, 0.5, y)) : mix(uSredina, uGore, smoothstep(0.5, 1.0, y));
      float o = texture(uSum, vec2(vT.x * 0.625 + uSat * 0.0015, vT.y * 1.125)).r;
      float rub = 0.675 - 0.5 * uOblacno;
      c = mix(c, uOblaci, smoothstep(rub, rub + 0.32, o) * (0.6 + 0.4 * uOblacno));
      vec2 d = (vT - uGdje) * vec2(2.0, 1.0);
      float r = length(d);
      c += uDisk * (smoothstep(0.022, 0.016, r) + 0.35 * exp(-r * 9.0));
      // Duga: luk iza brda, u mjeri ravni prozora.
      float l = (length(vec2(vT.x * 29.6 - 14.6, vT.y * 12.4 - 2.6)) - 4.55) / 0.75;
      if (uDuga > 0.0 && l > 0.0 && l < 1.0 && y > 0.25) c += uDuga * 0.34 * sin(l * 3.1416) * clamp(vec3(1.4 - 3.0 * abs(l - 0.92), 1.25 - 3.0 * abs(l - 0.52), 1.3 - 3.0 * abs(l - 0.12)) + 0.12, 0.0, 1.0);
      if (uZvijezde > 0.0) {
        vec4 z = texture(uSum, vT * vec2(2.75, 1.16) + 0.31);
        c += vec3(0.9, 0.95, 1.0) * z.g * (0.7 + 0.5 * sin(uSat * 2.0 + z.b * 90.0)) * uZvijezde * smoothstep(0.25, 0.7, y) * (1.0 - smoothstep(0.5, 0.8, o));
      }
      izlaz = vec4(naEkran(c), 1.0);
    }`, { depthWrite: false });
  return { materijal, u };
}

/* ───────────── čestice ───────────── */

const SNIJEG = 0, DIM = 1, ODSJAJ = 2, LISCE = 4;

const CESTICE_V = /* glsl */ `
  in vec3 position, faza; uniform float uSat, uVis, uDno, uVel, uVjetar; uniform int uVrsta; out float vA, vR;
  void main() {
    vec3 q = position;
    float v = uVel * faza.z, m = projectionMatrix[1][1];
    vA = 0.95; vR = faza.x;
    if (uVrsta == 1) {
      float t = fract(faza.x + uSat * 0.085);
      q.y += faza.y * t * 3.6;
      q.x += faza.y * ((1.5 + uVjetar) * t * t + 0.22 * t * sin(uSat * 0.8 + faza.z * 20.0));
      v = faza.y * (0.42 + 1.9 * t) * 420.0;
      vA = smoothstep(0.0, 0.08, t) * (1.0 - t) * (1.0 - t) * 0.8;
      vR = faza.z;
    } else if (uVrsta == 2) v = faza.y * 420.0;
    else {
      float brzo = uVrsta == 4 ? 0.62 : 0.95;
      q.y = uDno + mod(position.y - uSat * brzo * faza.y, uVis);
      q.x += 0.35 * sin(uSat * 0.7 * faza.y + faza.x) + 0.12 * sin(uSat * 1.9 + faza.x * 3.0) + uVjetar * 0.5 * (uDno + uVis - q.y);
      v *= 92.0;
      vR = faza.x + uSat * (1.3 + faza.y);
    }
    vec4 mv = modelViewMatrix * vec4(q, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(uVrsta == 1 || uVrsta == 2 ? 0.0 : 1.5, v * m / -mv.z);
  }`;
const CESTICE_F = /* glsl */ `
  uniform vec3 uBoja; uniform float uJako, uVjetar; uniform int uVrsta; in float vA, vR;
  void main() {
    vec2 d = (gl_PointCoord - 0.5) * 2.0;
    float r = length(d);
    if (uVrsta == 2) {
      izlaz = vec4(vec3(1.0, 0.62, 0.26) * pow(max(0.0, 1.0 - r), 2.4) * uJako, 1.0);
      return;
    }
    vec3 c = uBoja;
    float a;
    if (uVrsta == 1) {
      r = length(d + 0.18 * vec2(sin(d.y * 5.0 + vR * 9.0), cos(d.x * 4.0 + vR * 7.0)));
      a = smoothstep(1.0, 0.15, r) * vA;
      c *= 0.86 + 0.22 * -d.y;
    } else if (uVrsta == 4) {
      // List koji se prevrće: elipsa koja se okreće i sužava.
      float s = sin(vR), k = cos(vR);
      vec2 e = vec2(d.x * k - d.y * s, d.x * s + d.y * k);
      e.y /= 0.25 + 0.4 * abs(sin(vR * 1.7));
      a = smoothstep(1.0, 0.8, length(e)) * uJako;
      c *= 0.62 + 0.5 * fract(vR * 0.159 + 0.2) * step(0.0, e.y) + 0.2;
    } else a = smoothstep(1.0, 0.35, r) * vA * uJako;
    izlaz = vec4(naEkran(c), a);
  }`;

function cestice(vrsta: number, p: Float32Array, f: Float32Array, o: { boja?: string; vis?: number; dno?: number; vel?: number; jako?: number; red?: number }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('faza', new THREE.BufferAttribute(f, 3));
  const u = {
    uVrsta: { value: vrsta }, uSat: { value: 0 }, uBoja: { value: new THREE.Color(o.boja ?? '#ffffff') }, uVis: { value: o.vis ?? 1 }, uDno: { value: o.dno ?? 0 },
    uVel: { value: o.vel ?? 1 }, uVjetar: { value: 0 }, uJako: { value: o.jako ?? 1 },
  };
  const materijal = sirovi(u, CESTICE_V, CESTICE_F, { transparent: true, depthWrite: false, blending: vrsta === ODSJAJ ? THREE.AdditiveBlending : THREE.NormalBlending });
  const t = new THREE.Points(g, materijal);
  t.renderOrder = o.red ?? 1;
  t.raycast = () => {};
  return { o: t, u };
}
export type Cestice = ReturnType<typeof cestice>;

function padavina(vrsta: number, kom: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, vel: number, boja = '#ffffff') {
  const p = new Float32Array(kom * 3);
  const f = new Float32Array(kom * 3);
  let s = 7;
  const n = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < kom; i++) {
    p[i * 3] = x0 + n() * (x1 - x0);
    p[i * 3 + 1] = n() * (y1 - y0);
    // Više ih je blizu stakla.
    p[i * 3 + 2] = z0 + (z1 - z0) * Math.pow(n(), 1.5);
    f[i * 3] = n() * 6.28;
    f[i * 3 + 1] = 0.6 + n() * 0.7;
    f[i * 3 + 2] = 0.6 + n() * 0.8;
  }
  const c = cestice(vrsta, p, f, { vis: y1 - y0, dno: y0, vel, boja, red: 2 });
  c.o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0));
  return c;
}

/** Snijeg koji pada u kutiji; pomjera ga samo sat u shaderu. */
export const napraviSnijeg = (kom: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, vel = 1) => padavina(SNIJEG, kom, x0, x1, y0, y1, z0, z1, vel);
/**
 * Kiša: tanke neprovidne crte u istom materijalu kao predmeti, jer bi velike providne tačke punile ekran.
 * `jako(k)` (0–1) mijenja koliko ih se crta.
 */
export function napraviKisu(materijal: THREE.Material, kom: number) {
  const g = new Gradja();
  let s = 7;
  const n = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < kom; i++) {
    const z = -18.3 - 11 * n() ** 1.4, v = (13.1 - z) / 30.1, x = 2.6 + (n() * 13 - 6.5) * v, y = 12 * n(), w = 0.011 * v, h = (0.3 + 0.35 * n()) * v;
    g.magla = 0.25;
    g.mice(PADA, x, y, z, n(), () => g.lice([[x - w, y, z], [x + w, y, z], [x + w, y + h, z], [x - w, y + h, z]], ['#eef4f8', '#eef4f8', '#c4d2dc', '#c4d2dc']));
  }
  const mreza = new THREE.Mesh(g.zavrsi(), materijal);
  mreza.frustumCulled = false;
  mreza.visible = false;
  mreza.raycast = () => {};
  return {
    mreza,
    jako(k: number) {
      mreza.visible = k > 0.02;
      mreza.geometry.setDrawRange(0, Math.round(kom * Math.min(1, k)) * 6);
    },
  };
}
/** Lišće koje pada i prevrće se. */
export const napraviLisce = (kom: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, vel: number, boja: string) => padavina(LISCE, kom, x0, x1, y0, y1, z0, z1, vel, boja);

type Mjesta = readonly (readonly [number, number, number, number])[];

/** Dim iz dimnjaka: oblačići koji rastu, blijede i zanose se. `mjesta` = [x, y, z, veličina]. */
export function napraviDim(mjesta: Mjesta, poDimnjaku = 9) {
  const kom = mjesta.length * poDimnjaku;
  const p = new Float32Array(kom * 3);
  const f = new Float32Array(kom * 3);
  mjesta.forEach(([x, y, z, v], j) => {
    for (let i = 0; i < poDimnjaku; i++) {
      const k = j * poDimnjaku + i;
      p.set([x, y, z], k * 3);
      f.set([i / poDimnjaku, v, (j * 0.37 + i * 0.61) % 1], k * 3);
    }
  });
  const c = cestice(DIM, p, f, { boja: '#dfe5ea' });
  c.o.geometry.computeBoundingSphere();
  c.o.geometry.boundingSphere!.radius += 6;
  return c;
}

/** Topli odsjaj oko lampi i prozora kad padne mrak: `mjesta` = [x, y, z, veličina]. */
export const napraviOdsjaj = (mjesta: Mjesta) =>
  cestice(ODSJAJ, new Float32Array(mjesta.flatMap(([x, y, z]) => [x, y, z])), new Float32Array(mjesta.flatMap((m) => [0, m[3], 1])), { jako: 0 });
