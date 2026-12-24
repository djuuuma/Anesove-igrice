import * as THREE from 'three';
import { clamp } from '../logic/math';
import { rng } from './util3d';

/** Čestice kao meke tačke: veličina u metrima, prozirnost se gasi pred kraj života. */
const VS = `attribute float sz; attribute float a; varying float va; uniform float scale;
  void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); va = a * smoothstep(1.0, 3.2, -mv.z); gl_PointSize = sz * scale / -mv.z; gl_Position = projectionMatrix * mv;
    // dubina malo bliža kameri, da led ne odsiječe donju polovinu čestice
    vec4 b = projectionMatrix * vec4(mv.xy, min(mv.z + sz * 3.0, -0.6), 1.0); gl_Position.z = b.z / b.w * gl_Position.w; }`;
const FS = `uniform vec3 col; uniform float jako; varying float va;
  void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); float al = va * jako * smoothstep(.5, .08, d); if (al < .01) discard; gl_FragColor = vec4(col, al); }`;

function pointsMaterial(color: THREE.ColorRepresentation, additive: boolean, jako: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(color).convertLinearToSRGB() }, scale: { value: 500 }, jako: { value: jako } },
    vertexShader: VS,
    fragmentShader: FS,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

/** Skup čestica (prašina ispod sanki, iskre, konfete) s gravitacijom i usporavanjem. */
export class Particles {
  readonly mat: THREE.ShaderMaterial;
  private i = 0;
  private p: Float32Array;
  private v: Float32Array;
  private l: Float32Array;
  private l0: Float32Array;
  private sz: Float32Array;
  private sz0: Float32Array;
  private a: Float32Array;
  private g: Float32Array;
  private obj: THREE.Points;

  /** `jako` = prozirnost, `rast` = koliko puta čestica naraste do kraja života (manje od 1 = smanji se). */
  constructor(scene: THREE.Scene, private n: number, color: THREE.ColorRepresentation, additive = false, jako = 1, private rast = 0.6) {
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.l = new Float32Array(n);
    this.l0 = new Float32Array(n).fill(1);
    this.sz = new Float32Array(n);
    this.sz0 = new Float32Array(n);
    this.a = new Float32Array(n);
    this.g = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    geo.setAttribute('sz', new THREE.BufferAttribute(this.sz, 1));
    geo.setAttribute('a', new THREE.BufferAttribute(this.a, 1));
    this.mat = pointsMaterial(color, additive, jako);
    this.obj = new THREE.Points(geo, this.mat);
    this.obj.frustumCulled = false;
    scene.add(this.obj);
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, g = 9): void {
    const i = this.i;
    this.i = (i + 1) % this.n;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.l[i] = this.l0[i] = life;
    this.sz[i] = this.sz0[i] = size;
    this.a[i] = 1;
    this.g[i] = g;
  }

  /** Prasak čestica na jednom mjestu, u svim smjerovima. */
  burst(at: THREE.Vector3, n: number, spd: number, up: number, life: number, size: number, g = 9): void {
    for (let k = 0; k < n; k++) {
      const ang = Math.random() * Math.PI * 2, v = spd * (0.4 + Math.random() * 0.6);
      this.emit(at.x, at.y, at.z, Math.cos(ang) * v, up * (0.5 + Math.random()), Math.sin(ang) * v,
        life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.7), g);
    }
  }

  clear(): void {
    this.l.fill(0);
    this.a.fill(0);
    this.sz.fill(0);
  }

  update(dt: number): void {
    const dr = Math.exp(-2.2 * dt);
    for (let i = 0; i < this.n; i++) {
      if (this.l[i] <= 0) {
        if (this.a[i]) { this.a[i] = 0; this.sz[i] = 0; }
        continue;
      }
      this.l[i] -= dt;
      const k = i * 3;
      this.v[k + 1] -= this.g[i] * dt;
      this.v[k] *= dr;
      this.v[k + 2] *= dr;
      this.p[k] += this.v[k] * dt;
      this.p[k + 1] += this.v[k + 1] * dt;
      this.p[k + 2] += this.v[k + 2] * dt;
      const t = clamp(this.l[i] / this.l0[i], 0, 1);
      this.a[i] = Math.min(1, t * 2);
      this.sz[i] = this.sz0[i] * (this.rast + (1 - this.rast) * t);
    }
    const at = this.obj.geometry.attributes;
    at.position.needsUpdate = at.sz.needsUpdate = at.a.needsUpdate = true;
  }
}

/** Kocka snijega oko kamere (m): širina, visina, dubina; pomjerena je naprijed, jer se iza kamere ništa ne vidi. */
const KOCKA = new THREE.Vector3(42, 20, 42);
const NAPRIJED = 17;

/**
 * Snijeg koji pada. Svaka pahulja je mala traka: kad kamera juri, razvuče se u crtu uz smjer
 * vožnje (kao na dugoj ekspoziciji). Uz njih su i duge tanke crte vjetra oko ivica ekrana, koje se
 * vide tek pri velikoj brzini. Sve računa grafička kartica, u jednom pozivu.
 */
const SVS = `attribute vec2 kraj; attribute vec4 o;
  uniform float t, brzo, vjetar, aspekt; uniform vec3 kocka, srediste, brzina;
  varying vec3 vq; varying float va;
  void main(){
    float crta = o.w;
    vec3 p = position * kocka;
    p.y -= t * (1.1 + o.y * 0.09) * (1.0 - crta);
    p.x += sin(t * 0.8 + o.y) * 0.5 * (1.0 - crta);
    p = mod(p - srediste, kocka) - kocka * 0.5;
    vec3 ivica = abs(p) / kocka * 2.0;
    p += srediste;
    vec3 a = (viewMatrix * vec4(p, 1.0)).xyz;
    vec3 b = (viewMatrix * vec4(p + brzina * mix(brzo, 0.085, crta), 1.0)).xyz;
    if (crta > 0.5) {
      // crte vjetra samo oko puta, ne preko Pahuljka i staze ispred njega
      float r0 = max(length(a.xy), 0.3);
      vec2 van = a.xy / r0 * max(0.0, 2.6 - r0);
      a.xy += van; b.xy += van;
    }
    if (max(a.z, b.z) > -0.7 || (crta > 0.5 && vjetar < 0.01)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec4 ca = projectionMatrix * vec4(a, 1.0), cb = projectionMatrix * vec4(b, 1.0);
    vec2 sa = ca.xy / ca.w * vec2(aspekt, 1.0), sb = cb.xy / cb.w * vec2(aspekt, 1.0);
    vec2 d = sb - sa; float len = length(d);
    d = len > 1e-4 ? d / len : vec2(0.0, 1.0);
    vec4 c = mix(ca, cb, kraj.y);
    // poluprečnik pahulje na ekranu; najmanje oko pola piksela, da daleke ne trepere
    float w = max(o.x * projectionMatrix[1][1] / c.w, 0.0011);
    vec2 pom = (vec2(-d.y, d.x) * kraj.x + d * (kraj.y * 2.0 - 1.0)) * w;
    c.xy += pom / vec2(aspekt, 1.0) * c.w;
    gl_Position = c;
    float L = len / w;
    vq = vec3(kraj.x, kraj.y > 0.5 ? L + 1.0 : -1.0, L);
    float dalj = -a.z;
    va = o.z * smoothstep(1.0, 3.6, dalj) * (1.0 - smoothstep(24.0, 36.0, dalj)) / (1.0 + L * 0.035);
    if (crta > 0.5) va = o.z * vjetar * smoothstep(1.0, 4.0, dalj) * (1.0 - smoothstep(20.0, 34.0, dalj));
    va *= 1.0 - smoothstep(0.8, 1.0, max(ivica.x, max(ivica.y, ivica.z)));
  }`;
const SFS = `uniform vec3 col; varying vec3 vq; varying float va;
  void main(){ float d = length(vec2(vq.x, vq.y - clamp(vq.y, 0.0, vq.z))); float al = va * smoothstep(1.0, 0.35, d); if (al < .01) discard; gl_FragColor = vec4(col, al); }`;

export class Snowfall {
  readonly mat: THREE.ShaderMaterial;

  /** `n` pahulja i `crta` crta vjetra. */
  constructor(scene: THREE.Scene, n: number, crta: number) {
    const r = rng(9), N = n + crta;
    const p = new Float32Array(N * 12), kraj = new Float32Array(N * 8), o = new Float32Array(N * 16);
    const idx: number[] = [];
    for (let i = 0; i < N; i++) {
      const x = r(), y = r(), z = r(), v = i >= n;
      const osob = v ? [0.008 + r() * 0.012, r() * 6.28, 0.25 + r() * 0.35, 1] : [0.022 + r() * 0.03, r() * 6.28, 0.9, 0];
      for (let k = 0; k < 4; k++) {
        p.set([x, y, z], (i * 4 + k) * 3);
        kraj.set([k & 1 ? 1 : -1, k >> 1], (i * 4 + k) * 2);
        o.set(osob, (i * 4 + k) * 4);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('kraj', new THREE.BufferAttribute(kraj, 2));
    geo.setAttribute('o', new THREE.BufferAttribute(o, 4));
    geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        col: { value: new THREE.Color('#ffffff') }, t: { value: 0 }, brzo: { value: 0 }, vjetar: { value: 0 }, aspekt: { value: 1 },
        kocka: { value: KOCKA }, srediste: { value: new THREE.Vector3() }, brzina: { value: new THREE.Vector3() },
      },
      vertexShader: SVS,
      fragmentShader: SFS,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, this.mat);
    m.frustumCulled = false;
    m.renderOrder = 5;
    scene.add(m);
  }

  /** `brzina` = brzina vožnje u svijetu (m/s), `vjetar` 0–1 = koliko se vide crte vjetra. */
  update(t: number, cam: THREE.PerspectiveCamera, brzina: THREE.Vector3, vjetar: number, mirno: boolean): void {
    const u = this.mat.uniforms, v = brzina.length();
    u.t.value = t;
    u.aspekt.value = cam.aspect;
    u.vjetar.value = mirno ? 0 : vjetar;
    // koliko sekundi kretanja pokazuje jedna crta (duže što je brže)
    u.brzo.value = mirno ? 0.004 : 0.006 + 0.022 * clamp(v / 38, 0, 1.2);
    (u.brzina.value as THREE.Vector3).copy(brzina);
    cam.getWorldDirection(u.srediste.value as THREE.Vector3).multiplyScalar(NAPRIJED).add(cam.position);
  }
}
