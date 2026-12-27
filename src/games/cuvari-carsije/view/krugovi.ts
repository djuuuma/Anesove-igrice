/**
 * Oznake na tlu: domet, krug pogotka, talas nadogradnje, meka sjenka (Niska grafika). Svaki kadar se
 * iznova popišu (`pocni`, `postavi`, `zavrsi`) i crtaju jednim crtežom.
 */
import * as THREE from 'three';
import { U } from './materijal';

export const OBLIK = { sjenka: 0, prsten: 1, domet: 2, pun: 3, isprekidan: 4 } as const;

const NAJVISE = 256;

export class Krugovi {
  private mjesto = new THREE.InstancedBufferAttribute(new Float32Array(NAJVISE * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private boja = new THREE.InstancedBufferAttribute(new Float32Array(NAJVISE * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private oblik = new THREE.InstancedBufferAttribute(new Float32Array(NAJVISE), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private geo = new THREE.InstancedBufferGeometry();
  private n = 0;
  private boje = new Map<string, THREE.Color>();
  readonly mreza: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute('mjesto', this.mjesto); this.geo.setAttribute('boja', this.boja); this.geo.setAttribute('oblik', this.oblik);
    this.geo.instanceCount = 0;
    this.mreza = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 mjesto, boja; attribute float oblik; varying vec2 vP; varying vec4 vB; varying float vO, vR; void main() { vR = mjesto.w; vP = position.xz * (vR + .6); vB = boja; vO = oblik; gl_Position = projectionMatrix * viewMatrix * vec4(mjesto.xyz + vec3(vP.x, 0., vP.y), 1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vP; varying vec4 vB; varying float vO, vR; uniform float uT;
        void main() {
          float d = length(vP), e = max(fwidth(d), .05), u = 1. - smoothstep(vR - e, vR + e, d), a;
          float ivica = smoothstep(vR - .62 - e, vR - .62 + e, d) * u;
          if (vO < .5) a = exp(-3.2 * d * d / (vR * vR)) * u;
          else if (vO < 1.5) a = smoothstep(vR * .62, vR, d) * u * .8 + ivica * .4;
          else if (vO < 2.5) a = max(ivica * .95, u * (.09 + .15 * smoothstep(vR * .55, vR, d)));
          else if (vO < 3.5) a = u * (.6 + .4 * smoothstep(0., vR, d));
          else { float k = fract(atan(vP.y, vP.x) / 6.2832 * floor(vR * 1.1 + 3.) + uT * .25); a = max(ivica * smoothstep(.0, .06, k) * smoothstep(.62, .56, k), u * .12); }
          gl_FragColor = vec4(vB.rgb, vB.a * a);
          #include <colorspace_fragment>
        }`,
    }));
    this.mreza.frustumCulled = false; this.mreza.renderOrder = 2;
    scene.add(this.mreza);
  }

  pocni(): void { this.n = 0; }

  postavi(x: number, z: number, r: number, boja: string, alfa: number, oblik: number, y = 0.34): void {
    if (this.n >= NAJVISE || alfa <= 0 || r <= 0) return;
    let c = this.boje.get(boja);
    if (!c) { c = new THREE.Color(boja); this.boje.set(boja, c); }
    const i = this.n++;
    this.mjesto.setXYZW(i, x, y, z, r); this.boja.setXYZW(i, c.r, c.g, c.b, alfa); this.oblik.setX(i, oblik);
  }

  zavrsi(): void {
    this.geo.instanceCount = this.n; this.mreza.visible = this.n > 0;
    if (this.n) for (const a of [this.mjesto, this.boja, this.oblik]) a.needsUpdate = true;
  }
}
