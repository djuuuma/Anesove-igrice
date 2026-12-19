import * as THREE from 'three';
import { clamp } from '../logic/math';
import { rng } from './util3d';

/** Čestice kao meke tačke: veličina u metrima, prozirnost se gasi pred kraj života. */
const VS = `attribute float sz; attribute float a; varying float va; uniform float scale;
  void main(){ va = a; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = sz * scale / -mv.z; gl_Position = projectionMatrix * mv; }`;
const FS = `uniform vec3 col; varying float va;
  void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); float al = va * smoothstep(.5, .12, d); if (al < .01) discard; gl_FragColor = vec4(col, al); }`;

function pointsMaterial(color: THREE.ColorRepresentation, additive: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(color).convertLinearToSRGB() }, scale: { value: 500 } },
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

  constructor(scene: THREE.Scene, private n: number, color: THREE.ColorRepresentation, additive = false) {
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
    this.mat = pointsMaterial(color, additive);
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
      this.sz[i] = this.sz0[i] * (0.6 + 0.4 * t);
    }
    const at = this.obj.geometry.attributes;
    at.position.needsUpdate = at.sz.needsUpdate = at.a.needsUpdate = true;
  }
}

/** Snijeg koji pada, uvijek u kocki od 60 m oko kamere. */
export class Snowfall {
  readonly mat: THREE.ShaderMaterial;
  private p: Float32Array;
  private ph: Float32Array;
  private obj: THREE.Points;

  constructor(scene: THREE.Scene, private n: number) {
    const r = rng(9);
    this.p = new Float32Array(n * 3);
    const sz = new Float32Array(n), a = new Float32Array(n).fill(0.85);
    this.ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.p[i * 3] = (r() - 0.5) * 60;
      this.p[i * 3 + 1] = r() * 30;
      this.p[i * 3 + 2] = (r() - 0.5) * 60;
      sz[i] = 0.05 + r() * 0.07;
      this.ph[i] = r() * 6.28;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    geo.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
    geo.setAttribute('a', new THREE.BufferAttribute(a, 1));
    this.mat = pointsMaterial('#ffffff', false);
    this.obj = new THREE.Points(geo, this.mat);
    this.obj.frustumCulled = false;
    scene.add(this.obj);
  }

  update(dt: number, t: number, cam: THREE.Vector3): void {
    const p = this.p, cx = cam.x, cy = cam.y - 6, cz = cam.z;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      p[k + 1] -= dt * 1.3;
      p[k] += Math.sin(t * 0.8 + this.ph[i]) * dt * 0.4;
      p[k] = cx + ((((p[k] - cx + 90) % 60) + 60) % 60) - 30;
      p[k + 1] = cy + ((((p[k + 1] - cy) % 30) + 30) % 30);
      p[k + 2] = cz + ((((p[k + 2] - cz + 90) % 60) + 60) % 60) - 30;
    }
    this.obj.geometry.attributes.position.needsUpdate = true;
  }
}
