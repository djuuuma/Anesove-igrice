/**
 * Trake zdravlja iznad protivnika. Veličina je u pikselima ekrana (čitljiva je i na punoj mapi, a pri
 * zumu lagano raste), uvijek su ispred svega i sve su jedan crtež. Bijeli dio kasni za štetom, pa se
 * vidi koliko je pogodak skinuo.
 */
import * as THREE from 'three';

const NAJVISE = 160;

export interface Traka {
  x: number; y: number; z: number;
  /** Širina i visina u CSS pikselima. */
  w: number; h: number;
  /** Zdravlje i zaostali bijeli dio, 0–1. */
  zdravlje: number; kasni: number;
  /** Na koliko dijelova je podijeljena (0 = bez crtica). */
  crtica: number;
  /** Obrub: 0 običan, 1 zlatni (boss), 2 plavi (puna oprema). */
  obrub: number;
  alfa: number;
}

export class Trake {
  private mjesto = new THREE.InstancedBufferAttribute(new Float32Array(NAJVISE * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private mjera = new THREE.InstancedBufferAttribute(new Float32Array(NAJVISE * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private ostalo = new THREE.InstancedBufferAttribute(new Float32Array(NAJVISE * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
  private geo = new THREE.InstancedBufferGeometry();
  private ekran = { value: new THREE.Vector2(1, 1) };
  private lista: Traka[] = [];
  readonly mreza: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute('mjesto', this.mjesto); this.geo.setAttribute('mjera', this.mjera); this.geo.setAttribute('ostalo', this.ostalo);
    this.geo.instanceCount = 0;
    this.mreza = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      uniforms: { uEkran: this.ekran }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 mjesto, ostalo; attribute vec4 mjera; uniform vec2 uEkran;
        varying vec2 vP; varying vec4 vM; varying vec3 vO;
        void main() {
          vM = mjera; vO = ostalo; vP = position.xy * (mjera.xy * .5 + 2.);
          vec4 p = projectionMatrix * viewMatrix * vec4(mjesto, 1.);
          p.xy += vP * 2. / uEkran * p.w; gl_Position = p;
        }`,
      // boje su već za ekran (sRGB), pa nema pretvaranja
      fragmentShader: /* glsl */ `
        varying vec2 vP; varying vec4 vM; varying vec3 vO;
        float kutija(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
        void main() {
          vec2 b = vM.xy * .5; float px = max(fwidth(vP.x), .001);
          float van = kutija(vP, b + 1., min(b.y + 1., 3.5)), un = kutija(vP, b, min(b.y, 2.5));
          float a = 1. - smoothstep(-px, px, van); if (a < .01) discard;
          float u = (vP.x + b.x) / vM.x, h = vM.z;
          vec3 boja = h > .5 ? mix(vec3(.98, .78, .16), vec3(.34, .82, .28), smoothstep(.5, .75, h)) : mix(vec3(.91, .2, .15), vec3(.98, .78, .16), smoothstep(.2, .5, h));
          boja *= mix(.78, 1.16, smoothstep(-b.y, b.y, vP.y));
          boja = mix(boja, vec3(1.), .4 * smoothstep(.15, .3, vP.y / vM.y) * smoothstep(.45, .33, vP.y / vM.y));
          vec3 rub = vO.y > 1.5 ? vec3(.16, .34, .62) : vO.y > .5 ? vec3(.86, .66, .22) : vec3(.08, .05, .06);
          vec3 c = vec3(.2, .13, .14);
          float pun = smoothstep(px, -px, (u - h) * vM.x);
          c = mix(c, vec3(1., .97, .9), smoothstep(px, -px, (u - vM.w) * vM.x));
          c = mix(c, boja, pun);
          if (vO.x > 1.5) { float k = abs(fract(u * vO.x + .5) - .5) / vO.x * vM.x; c = mix(c, vec3(.08, .05, .06), (1. - smoothstep(.35, .35 + px, k)) * step(.5 / vO.x, u) * step(u, 1. - .5 / vO.x) * .8); }
          c = mix(c, rub, smoothstep(-px, px, un));
          gl_FragColor = vec4(c, a * vO.z);
        }`,
    }));
    this.mreza.frustumCulled = false; this.mreza.renderOrder = 50;
    scene.add(this.mreza);
  }

  /** `sirina` i `visina` platna u CSS pikselima. */
  pocni(sirina: number, visina: number): void { this.lista.length = 0; this.ekran.value.set(sirina, visina); }

  postavi(t: Traka): void { if (t.alfa > 0) this.lista.push(t); }

  zavrsi(): void {
    // bliže kameri ide preko dalje; bossova uvijek na kraju
    const l = this.lista.sort((a, b) => (a.obrub === 1 ? 1e4 : a.z) - (b.obrub === 1 ? 1e4 : b.z)).slice(-NAJVISE);
    l.forEach((t, i) => { this.mjesto.setXYZ(i, t.x, t.y, t.z); this.mjera.setXYZW(i, t.w, t.h, t.zdravlje, Math.max(t.kasni, t.zdravlje)); this.ostalo.setXYZ(i, t.crtica, t.obrub, t.alfa); });
    this.geo.instanceCount = l.length; this.mreza.visible = l.length > 0;
    if (l.length) for (const a of [this.mjesto, this.mjera, this.ostalo]) a.needsUpdate = true;
  }
}
