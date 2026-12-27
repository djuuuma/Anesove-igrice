import * as THREE from 'three';
import type { TvSlika } from '../../tekst';
import { SERIF } from '../sto/list';

type G = CanvasRenderingContext2D;

/** Slika je gore, a ispod nje traka s tekstom, stisnuta na pola širine. */
const S = { w: 640, h: 480, traka: 64 } as const;
const USKO = '"Arial Narrow","Roboto Condensed",Arial,sans-serif';
/** Visina trake na ekranu (dio visine). */
const TRAKA = 0.135;

/**
 * Ekran starog televizora. Slika se crta na platno samo kad se promijeni; traka klizi, a snijeg i treperenje
 * se računaju u programu, pa mirna slika ne šalje ništa kartici.
 */
export class Ekran {
  readonly mreza: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private g: G;
  private tex: THREE.CanvasTexture;
  private u = {
    uSlika: { value: null as THREE.Texture | null }, uKlizi: { value: 0 }, uDuzina: { value: 1 }, uSnijeg: { value: 0 }, uT: { value: 0 }, uJacina: { value: 1 },
  };
  private sta = '';

  constructor(w: number, h: number) {
    const c = document.createElement('canvas');
    c.width = S.w;
    c.height = S.h + S.traka;
    this.g = c.getContext('2d', { willReadFrequently: true })!;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.u.uSlika.value = this.tex;
    this.mreza = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D uSlika; uniform float uKlizi, uDuzina, uSnijeg, uT, uJacina; varying vec2 q;
        float sum(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23)) + uT * 7.) * 43758.5); }
        void main(){
          // Ispupčeno staklo.
          vec2 p = q * 2. - 1.; float r2 = dot(p, p); p *= 1. + .03 * r2; vec2 s = p * .5 + .5;
          // Dok se slika mijenja, redovi bježe u stranu.
          s.x += uSnijeg * .05 * sin(s.y * 40. + uT * 30.);
          float dno = ${(S.traka / (S.h + S.traka)).toFixed(5)};
          vec3 c = textureGrad(uSlika, vec2(clamp(s.x, 0., 1.), dno + s.y * (1. - dno)), dFdx(q) * .9, dFdy(q) * .9).rgb;
          vec3 t = textureGrad(uSlika, vec2(fract((s.x * .5 + uKlizi) / uDuzina) * uDuzina, s.y / ${TRAKA} * dno), dFdx(q) * .6, dFdy(q) * .6).rgb;
          c = mix(c, t, step(s.y, ${TRAKA}));
          c = mix(c, vec3(sum(floor(q * vec2(160., 120.)))) * .7, uSnijeg);
          c *= uJacina;
          vec2 k = smoothstep(vec2(1.02), vec2(.94), abs(p));
          c *= k.x * k.y * (1.12 - .15 * r2);
          // Odsjaj sobe na staklu.
          float o = p.y - p.x * .45;
          c += vec3(.045, .055, .07) * smoothstep(.5, .62, o) * smoothstep(1.25, .8, o);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.mreza.name = 'tv';
  }

  /** Vraća true kad se slika promijenila. */
  prikazi(t: TvSlika): boolean {
    const sta = JSON.stringify(t);
    if (sta === this.sta) return false;
    const prva = !this.sta;
    this.sta = sta;
    crtajStudio(this.g, t);
    this.u.uDuzina.value = crtajTraku(this.g, t.traka);
    this.tex.needsUpdate = true;
    if (!prva) this.u.uSnijeg.value = 0.95;
    return true;
  }

  /** Vraća jačinu svjetla koje ekran baca u sobu. */
  crtaj(dt: number, t: number): number {
    const u = this.u;
    u.uT.value = t % 100;
    u.uKlizi.value = (u.uKlizi.value + dt * 0.075) % u.uDuzina.value;
    u.uSnijeg.value = Math.max(0, u.uSnijeg.value - dt * 2.4);
    const j = 0.94 + Math.sin(t * 9.1) * 0.025 + Math.sin(t * 23) * 0.02;
    u.uJacina.value = 1.12 * j;
    return j + u.uSnijeg.value * 0.5;
  }

  unisti() {
    this.mreza.geometry.dispose();
    this.mreza.material.dispose();
    this.tex.dispose();
  }
}

function stani(g: G, t: string, max: number, sirina: number, font: (v: number) => string) {
  g.font = font(max);
  const s = g.measureText(t).width;
  if (s > sirina) g.font = font(Math.floor((max * sirina) / s));
}

/** Boje stupaca: nijedna nije ničija. */
const STUPCI = [['#ffb43a', '#d9771a'], ['#3fd0c4', '#16877f'], ['#e7e0d0', '#9b9384']] as const;

/** Stolica, jedini kandidat koji uvijek prođe. */
function stolica(g: G, x: number, y: number, v: number, boja: string) {
  g.save();
  g.translate(x, y);
  g.scale(v, v);
  g.fillStyle = g.strokeStyle = boja;
  g.lineCap = 'round';
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(-17, -62, 34, 30, 7);
  g.roundRect(-22, -28, 44, 11, 5);
  g.fill();
  g.beginPath();
  g.moveTo(-14, -32);
  g.lineTo(-14, -24);
  g.moveTo(14, -32);
  g.lineTo(14, -24);
  g.moveTo(-17, -18);
  g.lineTo(-20, 0);
  g.moveTo(17, -18);
  g.lineTo(20, 0);
  g.stroke();
  g.restore();
}

function crtajStudio(g: G, t: TvSlika) {
  const { w, h } = S;
  const b = g.createRadialGradient(w / 2, h * 0.42, 30, w / 2, h * 0.42, w * 0.75);
  b.addColorStop(0, '#2f62b8');
  b.addColorStop(0.55, '#173a80');
  b.addColorStop(1, '#0a1a44');
  g.fillStyle = b;
  g.fillRect(0, 0, w, h);
  // Zraci studija iz devedesetih.
  g.fillStyle = 'rgba(255,255,255,.055)';
  for (let i = 0; i < 14; i += 2) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    g.beginPath();
    g.moveTo(w / 2, h * 0.42);
    g.lineTo(w / 2 + Math.cos(a) * 700, h * 0.42 + Math.sin(a) * 700);
    g.lineTo(w / 2 + Math.cos(a + 0.45) * 700, h * 0.42 + Math.sin(a + 0.45) * 700);
    g.fill();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const [prvi = '', ...ostali] = t.naslov;
  const pise = (s: string, y: number, max: number, boja: string) => {
    stani(g, s, max, w - 54, (v) => `700 ${v}px ${USKO}`);
    g.lineWidth = 9;
    g.strokeStyle = '#050c22';
    g.strokeText(s, w / 2, y);
    g.fillStyle = boja;
    g.fillText(s, w / 2, y);
  };
  const stupci = t.stupci.slice(0, 3);
  pise(prvi, stupci.length ? 62 : 130, stupci.length ? 74 : 96, '#ffffff');
  ostali.slice(0, 2).forEach((s, i) => pise(s, (stupci.length ? 122 : 230) + i * 46, stupci.length ? 46 : 60, '#ffd84a'));
  if (!stupci.length) return;
  // Stupci rastu do visine koju dozvoli drugi red naslova; stolica stoji na vrhu svakog.
  const dno = 366;
  const vrh = ostali.length > 1 ? 268 : 228;
  const korak = Math.min(230, (w - 60) / stupci.length);
  const max = Math.max(0.01, ...stupci.map((s) => s.dio));
  stupci.forEach((s, i) => {
    const x = w / 2 + (i - (stupci.length - 1) / 2) * korak;
    const v = Math.max(10, ((dno - vrh) * s.dio) / max);
    const [a, c] = STUPCI[i]!;
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x + 46, dno - v);
    g.lineTo(x + 62, dno - v - 12);
    g.lineTo(x + 62, dno - 12);
    g.lineTo(x + 46, dno);
    g.moveTo(x - 46, dno - v);
    g.lineTo(x - 30, dno - v - 12);
    g.lineTo(x + 62, dno - v - 12);
    g.lineTo(x + 46, dno - v);
    g.fill();
    g.fillStyle = a;
    g.fillRect(x - 46, dno - v, 92, v);
    stolica(g, x + 6, dno - v - 8, 0.92, '#fff6e2');
    if (v > 40) {
      g.fillStyle = '#1c1208';
      g.font = `700 34px ${USKO}`;
      g.fillText(`${Math.round(s.dio * 100)} %`, x, dno - 22);
    }
    g.fillStyle = '#ffffff';
    stani(g, s.ime, 32, korak - 16, (q) => `700 ${q}px ${USKO}`);
    g.fillText(s.ime, x, dno + 26);
  });
}

/** Vraća koliki dio širine platna zauzima tekst (toliko se ponavlja). */
function crtajTraku(g: G, tekst: string): number {
  g.fillStyle = '#a3171c';
  g.fillRect(0, S.h, S.w, S.traka);
  g.fillStyle = '#ffffff';
  g.fillRect(0, S.h, S.w, 4);
  g.save();
  g.scale(0.5, 1);
  g.fillStyle = '#ffffff';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const t = `${tekst}   ◆   `;
  stani(g, t, 46, S.w * 2, (v) => `700 ${v}px ${SERIF}`);
  const d = g.measureText(t).width;
  g.fillText(t, 0, S.h + S.traka / 2 + 3);
  g.restore();
  return Math.min(1, d / (S.w * 2));
}
