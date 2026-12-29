/**
 * Čestice: dim, iskre, kapi, perje, prah, plamen, konfete i pahulje. Sve su okrenute kameri i crtaju se
 * jednim crtežom. Boja je unaprijed množena s providnošću, pa isti crtež crta i gust dim i sjaj koji se
 * dodaje na sliku (`sjaj` = 1).
 */
import * as THREE from 'three';
import { hsh, tex } from './kit';
import { U } from './materijal';

export const SLIKA = { dim: 0, iskra: 1, kap: 2, pero: 3, prah: 4, zvijezda: 5, list: 6, pahulja: 7, plamen: 8, srce: 9, nota: 10 } as const;

export interface Cestica {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Ubrzanje naniže (m/s²) i otpor zraka (1/s). */
  g: number; otpor: number;
  t: number; traje: number;
  /** Veličina na početku i na kraju (m). */
  r0: number; r1: number;
  boja: THREE.Color;
  a: number;
  slika: number;
  okret: number; vokret: number;
  /** 0 = prekriva, 1 = dodaje svjetlo. */
  sjaj: number;
  /** Stane na tlu. */
  tlo: boolean;
}

const K = 4;
/** Sličice čestica, bijele (boja dolazi po čestici). */
const slike = () => tex(256, 256, (g) => {
  g.clearRect(0, 0, 256, 256);
  const polje = (i: number, f: () => void) => { g.save(); g.translate((i % K) * 64 + 32, Math.floor(i / K) * 64 + 32); f(); g.restore(); };
  const krug = (x: number, y: number, r: number, a: number, tvrdo = 0) => { const s = g.createRadialGradient(x, y, r * tvrdo, x, y, r); s.addColorStop(0, `rgba(255,255,255,${a})`); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  // dim: nekoliko mekanih grudvi, dolje malo tamnije
  polje(0, () => { for (let k = 0; k < 9; k++) { const a = k * 0.7; krug(Math.cos(a) * 11, Math.sin(a) * 11, 17, 0.85, 0.35); } g.globalCompositeOperation = 'source-atop'; const s = g.createLinearGradient(0, -26, 0, 28); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(120,112,110,.55)'); g.fillStyle = s; g.fillRect(-32, -32, 64, 64); });
  polje(1, () => { krug(0, 0, 30, 0.55); krug(0, 0, 13, 1, 0.3); });
  polje(2, () => { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(0, -24); g.bezierCurveTo(16, -2, 14, 20, 0, 21); g.bezierCurveTo(-14, 20, -16, -2, 0, -24); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-5, 7, 3.4, 7, 0.3, 0, 7); g.fill(); });
  polje(3, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-26, 8); g.quadraticCurveTo(-4, -20, 25, -9); g.quadraticCurveTo(4, 15, -26, 8); g.fill(); g.strokeStyle = 'rgba(110,120,135,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-29, 10); g.quadraticCurveTo(-3, -3, 23, -8); g.stroke(); });
  polje(4, () => { krug(0, 0, 30, 0.6); krug(-6, 4, 18, 0.35); });
  polje(5, () => { g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, r = k % 2 ? 11 : 27; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); });
  polje(6, () => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-20, -12, 40, 24, 4); g.fill(); });
  polje(7, () => { krug(0, 0, 22, 0.9, 0.25); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; g.beginPath(); g.moveTo(Math.cos(a) * 24, Math.sin(a) * 24); g.lineTo(-Math.cos(a) * 24, -Math.sin(a) * 24); g.stroke(); } });
  polje(8, () => { const s = g.createRadialGradient(0, 10, 2, 0, 4, 28); s.addColorStop(0, '#fff'); s.addColorStop(0.45, 'rgba(255,255,255,.75)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(0, -30); g.bezierCurveTo(9, -12, 22, 0, 19, 13); g.bezierCurveTo(17, 27, -17, 27, -19, 13); g.bezierCurveTo(-22, 0, -7, -8, 0, -30); g.fill(); });
  polje(9, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 22); g.bezierCurveTo(-32, 0, -20, -24, 0, -9); g.bezierCurveTo(20, -24, 32, 0, 0, 22); g.fill(); });
  polje(10, () => { g.fillStyle = '#fff'; for (const x of [-13, 13]) { g.save(); g.translate(x, 17 - x * 0.2); g.rotate(-0.35); g.beginPath(); g.ellipse(0, 0, 10, 7.4, 0, 0, 7); g.fill(); g.restore(); } g.fillRect(-6, -20, 4.5, 38); g.fillRect(19.5, -26, 4.5, 40); g.beginPath(); g.moveTo(-6, -20); g.lineTo(24, -27); g.lineTo(24, -16); g.lineTo(-6, -9); g.fill(); });
}, false);

const NAJVISE = 900;
export type Opis = Partial<Omit<Cestica, 'boja'>> & { x: number; y: number; z: number; boja?: string };

const boje = new Map<string, THREE.Color>();
const bojaOd = (s: string) => { let c = boje.get(s); if (!c) { c = new THREE.Color(s); boje.set(s, c); } return c; };

export class Cestice {
  private l: Cestica[] = [];
  private mjesto = new THREE.InstancedBufferAttribute(new Float32Array(NAJVISE * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private boja = new THREE.InstancedBufferAttribute(new Float32Array(NAJVISE * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private ostalo = new THREE.InstancedBufferAttribute(new Float32Array(NAJVISE * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private geo = new THREE.InstancedBufferGeometry();
  private slika = slike();
  readonly mreza: THREE.Mesh;
  /** Najviše čestica odjednom (Niska grafika ima manje). */
  granica = NAJVISE;
  private sjeme = 1;

  constructor(scene: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute('mjesto', this.mjesto); this.geo.setAttribute('boja', this.boja); this.geo.setAttribute('ostalo', this.ostalo);
    this.geo.instanceCount = 0;
    this.mreza = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      uniforms: { ...U, map: { value: this.slika } }, transparent: true, depthWrite: false, premultipliedAlpha: true,
      vertexShader: /* glsl */ `
        attribute vec4 mjesto, boja; attribute vec3 ostalo; varying vec2 vU; varying vec4 vB; varying float vS;
        void main() {
          float s = sin(ostalo.y), c = cos(ostalo.y); vec2 q = mat2(c, s, -s, c) * position.xy;
          float i = floor(ostalo.x + .5);
          vU = (vec2(mod(i, 4.), floor(i / 4.)) + vec2(position.x * .5 + .5, .5 - position.y * .5) * .96 + .02) / 4.; vU.y = 1. - vU.y;
          vB = boja; vS = ostalo.z;
          vec4 p = viewMatrix * vec4(mjesto.xyz, 1.); p.xy += q * mjesto.w; p.z += .6; gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vU; varying vec4 vB; varying float vS; uniform sampler2D map; uniform vec3 uAmbijent;
        void main() {
          vec4 t = texture2D(map, vU); float a = t.a * vB.a; if (a < .004) discard;
          vec3 c = t.rgb * vB.rgb * mix(uAmbijent, vec3(1.), vS);
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - vS));
        }`,
    }));
    this.mreza.frustumCulled = false; this.mreza.renderOrder = 6;
    scene.add(this.mreza);
  }

  /** Slučajan broj 0–1 za rasipanje čestica (samo prikaz). */
  r(): number { return hsh((this.sjeme = (this.sjeme % 99991) + 1) * 1.137); }

  dodaj(o: Opis): void {
    if (this.l.length >= this.granica) this.l.splice(0, Math.ceil(this.granica * 0.02));
    this.l.push({ vx: 0, vy: 0, vz: 0, g: 0, otpor: 0, t: 0, traje: 0.6, r0: 1, r1: 1, a: 1, slika: SLIKA.dim, okret: this.r() * 6.28, vokret: 0, sjaj: 0, tlo: false, ...o, boja: bojaOd(o.boja ?? '#ffffff') });
  }

  tick(dt: number): void {
    const l = this.l;
    let n = 0;
    for (const c of l) {
      c.t += dt;
      if (c.t >= c.traje) continue;
      const o = Math.max(0, 1 - c.otpor * dt);
      c.vx *= o; c.vy = c.vy * o - c.g * dt; c.vz *= o;
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.okret += c.vokret * dt;
      if (c.tlo && c.y < 0.3) { c.y = 0.3; c.vx = c.vy = c.vz = 0; c.vokret = 0; c.g = 0; }
      l[n++] = c;
    }
    l.length = n;
    const M = this.mjesto.array as Float32Array, B = this.boja.array as Float32Array, O = this.ostalo.array as Float32Array;
    n = Math.min(n, NAJVISE);
    for (let i = 0; i < n; i++) {
      const c = l[i], u = Math.max(0, c.t / c.traje), v = 1 - (1 - u) * (1 - u);
      if (c.t < 0) { M[i * 4 + 3] = 0; B[i * 4 + 3] = 0; continue; }
      M[i * 4] = c.x; M[i * 4 + 1] = c.y; M[i * 4 + 2] = c.z; M[i * 4 + 3] = c.r0 + (c.r1 - c.r0) * v;
      B[i * 4] = c.boja.r; B[i * 4 + 1] = c.boja.g; B[i * 4 + 2] = c.boja.b;
      B[i * 4 + 3] = c.a * Math.min(1, u * 12) * Math.min(1, (1 - u) * 2.2);
      O[i * 3] = c.slika; O[i * 3 + 1] = c.okret; O[i * 3 + 2] = c.sjaj;
    }
    this.geo.instanceCount = n; this.mreza.visible = n > 0;
    if (n) for (const a of [this.mjesto, this.boja, this.ostalo]) a.needsUpdate = true;
  }

  ocisti(): void { this.l = []; }
  dispose(): void { this.slika.dispose(); }
}
