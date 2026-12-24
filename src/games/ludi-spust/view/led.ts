import * as THREE from 'three';
import { rng } from './util3d';

/**
 * Izgled leda i snijega na stazi: jedna slika nacrtana u kodu koja se ponavlja uz stazu, pa pod
 * sankama stalno nešto prolazi (naneseni snijeg, pukotine, ogrebotine, plave linije kao na
 * skijaškoj trci). Bez toga se brzina na ravnom ledu ne vidi. Razmaci su nepravilni i veći od
 * dva pomaka po sličici, da staza pri velikoj brzini ne izgleda kao da stoji ili ide unazad.
 */

/** Slika pokriva ovoliko metara poprijeko (sredina staze je u sredini) i uz stazu. */
const SIR = 16;
/** Dužina uzorka (m); mora dijeliti dužinu dijela svijeta (`CH`), da se uzorci nastave jedan na drugi. */
const DUZ = 60;
const PX = 1024, PY = 2048;
/** Sitni uzorak (zrno snijega, tanke ogrebotine): strana u metrima i pikselima. */
const SITNO = 6;
const PS = 256;

type G = CanvasRenderingContext2D;

/** Nacrtaj jedan kanal (sivo, u metrima) i upiši ga u `out` na mjesto `ch`; uzorak se nastavlja sam na sebe. */
function kanal(out: Uint8Array, w: number, h: number, mx: number, my: number, ch: number, bg: string, crtaj: (g: G) => void): void {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const k of [-1, 0, 1]) {
    g.setTransform(w / mx, 0, 0, h / my, w / 2, k * h);
    crtaj(g);
  }
  const d = g.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) out[i * 4 + ch] = d[i * 4];
  // Safari inače dugo drži memoriju platna
  cv.width = cv.height = 0;
}

/** Mekana elipsa (nanos snijega, tamna mrlja leda). */
function mrlja(g: G, u: number, s: number, ru: number, rs: number, ugao: number, jako: number): void {
  g.save();
  g.translate(u, s);
  g.rotate(ugao);
  g.scale(ru, rs);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, `rgba(255,255,255,${jako})`);
  gr.addColorStop(0.55, `rgba(255,255,255,${jako * 0.75})`);
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

function crta(g: G, tacke: readonly (readonly [number, number])[], deb: number, jako: number): void {
  g.strokeStyle = `rgba(255,255,255,${jako})`;
  g.lineWidth = deb;
  g.beginPath();
  tacke.forEach(([u, s], i) => (i ? g.lineTo(u, s) : g.moveTo(u, s)));
  g.stroke();
}

/** Krupni uzorak. Led: R naneseni snijeg, G svijetle crte, B tamne dubine. Nasip: R udubine, G grebeni. A = plava boja. */
function krupno(): Uint8Array {
  const out = new Uint8Array(PX * PY * 4);
  const na = (ch: number, sjeme: number, crtaj: (g: G, r: () => number) => void) =>
    kanal(out, PX, PY, SIR, DUZ, ch, '#000', (g) => crtaj(g, rng(sjeme)));

  // pukotine preko leda (iste u kanalu svijetlih i tamnih crta)
  const puk: [number, number][][] = [];
  {
    const r = rng(401);
    for (let k = 0; k < 9; k++) {
      let u = -3.9 + r() * 2.5, s = (k + r() * 0.7) * (DUZ / 9);
      const nagib = (r() - 0.5) * 1.1, p: [number, number][] = [[u, s]];
      for (const kraj = Math.min(3.9, u + 2.5 + r() * 5); u < kraj;) {
        u += 0.25 + r() * 0.4;
        s += nagib * 0.35 + (r() - 0.5) * 0.75;
        p.push([u, s]);
      }
      puk.push(p);
      const q = p[Math.floor(p.length / 2)];
      puk.push([q, [q[0] + 0.3 + r() * 0.5, q[1] + 0.7 + r()], [q[0] + 0.5 + r() * 0.6, q[1] + 1.6 + r() * 1.4]]);
    }
  }
  // tragovi sanki: dva para uskih crta koje blago vijugaju (period dijeli dužinu uzorka)
  const trag = (sredina: number, faza: number): [number, number][][] => [-0.36, 0.36].map((d) => {
    const p: [number, number][] = [];
    for (let s = -2; s <= DUZ + 2; s += 1) {
      p.push([sredina + d + 0.42 * Math.sin((s / 30) * Math.PI * 2 + faza) + 0.2 * Math.sin((s / 12) * Math.PI * 2 + faza * 2), s]);
    }
    return p;
  });
  const tragovi = [...trag(-1.35, 0.6), ...trag(1.7, 3.1)];

  na(0, 11, (g, r) => {
    // nanosi snijega s nasipa prema sredini
    for (let k = 0; k < 30; k++) {
      const sd = r() < 0.5 ? -1 : 1, d = 0.5 + r() * r() * 2.6;
      mrlja(g, sd * (4.5 - d * 0.3), r() * DUZ, d, 0.35 + r() * 0.8, sd * (0.25 + r() * 0.4), 0.7 + r() * 0.3);
    }
    // prah po ledu i tanki nanosi poprijeko
    for (let k = 0; k < 22; k++) mrlja(g, (r() - 0.5) * 6.4, r() * DUZ, 0.35 + r() * 0.8, 0.25 + r() * 0.7, (r() - 0.5) * 0.8, 0.35 + r() * 0.45);
    for (let k = 0; k < 46; k++) {
      const u = (r() - 0.5) * 6.4, s = r() * DUZ, w = 0.5 + r() * 1.6, n = (r() - 0.5) * 0.5;
      crta(g, [[u - w, s - n], [u - w * 0.2, s + 0.1], [u + w, s + n]], 0.05 + r() * 0.1, 0.25 + r() * 0.4);
    }
    // nasip: grebeni koje je napravio vjetar
    for (const sd of [-1, 1]) {
      for (let s = 0; s < DUZ - 1; s += 1.7 + r() * 2.1) {
        const n = 0.5 + r() * 0.9, u0 = 4.7 + r() * 0.8;
        crta(g, [[sd * u0, s], [sd * 6, s + n * 0.5], [sd * (7 + r()), s + n]], 0.3 + r() * 0.35, 0.35 + r() * 0.5);
      }
      for (let k = 0; k < 14; k++) mrlja(g, sd * (4.9 + r() * 2.8), r() * DUZ, 0.25 + r() * 0.5, 0.2 + r() * 0.5, r() * 3, 0.5 + r() * 0.5);
    }
  });
  na(1, 12, (g, r) => {
    for (let k = 0; k < 150; k++) {
      const u = (r() - 0.5) * 7.4, s = r() * DUZ, d = 1 + r() * r() * 7;
      crta(g, [[u, s], [u + (r() - 0.5) * 0.45, s + d]], 0.018 + r() * 0.022, 0.3 + r() * 0.55);
    }
    for (const p of tragovi) crta(g, p, 0.045, 0.6);
    for (const p of puk) crta(g, p, 0.045 + r() * 0.02, 0.75);
    for (const sd of [-1, 1]) for (let k = 0; k < 26; k++) mrlja(g, sd * (4.8 + r() * 3), r() * DUZ, 0.3 + r() * 0.6, 0.15 + r() * 0.35, (r() - 0.5) * 0.8, 0.5 + r() * 0.4);
  });
  na(2, 13, (g, r) => {
    for (let k = 0; k < 34; k++) mrlja(g, (r() - 0.5) * 7, r() * DUZ, 0.7 + r() * 1.5, 0.9 + r() * 2.6, (r() - 0.5) * 0.9, 0.35 + r() * 0.45);
    g.translate(0.07, 0.07);
    for (const p of puk) crta(g, p, 0.12, 0.7);
    for (const p of tragovi) crta(g, p, 0.05, 0.5);
    g.translate(-0.07, -0.07);
  });
  na(3, 14, (g, r) => {
    // plave poprečne linije (kao na skijaškoj trci) na nepravilnim razmacima, i isprekidane uz ivice
    for (const s of [3, 13.5, 21.5, 33, 42, 54]) {
      const n = (r() - 0.5) * 0.35;
      for (const [deb, jako] of [[0.42, 0.22], [0.2, 0.75]]) crta(g, [[-3.95, s - n], [0, s + (r() - 0.5) * 0.1], [3.95, s + n]], deb, jako);
    }
    for (let k = 0; k < DUZ / 5; k++) {
      for (const sd of [-1, 1]) crta(g, [[sd * 3.72, k * 5 + 0.4], [sd * 3.72, k * 5 + 2.4]], 0.16, 0.8);
    }
  });
  return out;
}

/** Sitni uzorak: R tanke ogrebotine leda, G zrno snijega (oba oko 128). */
function sitno(): Uint8Array {
  const out = new Uint8Array(PS * PS * 4).fill(255);
  kanal(out, PS, PS, SITNO, SITNO, 0, '#808080', (g) => {
    const r = rng(21);
    for (let k = 0; k < 150; k++) {
      const u = (r() - 0.5) * SITNO, s = r() * SITNO, d = 0.2 + r() * 1.4;
      const v = r() < 0.6 ? 255 : 0;
      g.strokeStyle = `rgba(${v},${v},${v},${0.15 + r() * 0.35})`;
      g.lineWidth = 0.02 + r() * 0.03;
      g.beginPath();
      g.moveTo(u, s);
      g.lineTo(u + (r() - 0.5) * 0.25, s + d);
      g.stroke();
    }
  });
  kanal(out, PS, PS, SITNO, SITNO, 1, '#808080', (g) => {
    const r = rng(22);
    for (let k = 0; k < 420; k++) {
      const v = r() < 0.5 ? 255 : 0;
      g.fillStyle = `rgba(${v},${v},${v},${0.08 + r() * 0.2})`;
      g.beginPath();
      g.ellipse((r() - 0.5) * SITNO, r() * SITNO, 0.05 + r() * 0.2, 0.04 + r() * 0.14, r() * 3, 0, 7);
      g.fill();
    }
  });
  return out;
}

/** Nacrtani uzorci (jednom za cijelu igru; teksture su posebne za svaki nivo). */
let uzorci: { k: Uint8Array; s: Uint8Array } | null = null;

function tekstura(data: Uint8Array, w: number, h: number): THREE.DataTexture {
  const t = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  // led se gleda pod malim uglom: bez ovoga bi se uzorak već na 20 m stopio u sivo
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/**
 * Materijal terena: boje tačaka kao ostali svijet, a preko njih uzorak leda i snijega. Mreža mora
 * imati atribut `teren` = (bočni pomak, s od početka dijela, koliko je led 0–1, koliko se uzorak vidi 0–1).
 * `nebo` = boja koja se ogleda u ledu pod malim uglom.
 */
export function materijalTerena(nebo: THREE.ColorRepresentation): THREE.Material {
  uzorci ??= { k: krupno(), s: sitno() };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const tKr = tekstura(uzorci.k, PX, PY), tSi = tekstura(uzorci.s, PS, PS);
  // da ih `disposeTree` nađe i oslobodi s materijalom
  Object.assign(mat, { tKr, tSi });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tKr: { value: tKr }, tSi: { value: tSi }, nebo: { value: new THREE.Color(nebo) } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 teren;\nvarying vec4 vTeren;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTeren = teren;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tKr, tSi;\nuniform vec3 nebo;\nvarying vec4 vTeren;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec4 kr = texture2D(tKr, vec2(vTeren.x / ${SIR.toFixed(1)} + 0.5, vTeren.y / ${DUZ.toFixed(1)}));
        vec2 si = texture2D(tSi, vTeren.xy / ${SITNO.toFixed(1)}).rg - 0.5;
        float led = vTeren.z;
        vec3 c = diffuseColor.rgb;
        // bijelo na ledu ide malo u plavo, jer ga toplo svjetlo zimskog sunca vuče u bež
        vec3 l = mix(c, vec3(0.05, 0.27, 0.55), kr.b * 0.55);
        l *= 1.0 + si.x * 0.7;
        l = mix(l, vec3(0.74, 0.90, 1.0), clamp(kr.g * 0.75, 0.0, 1.0));
        l = mix(l, vec3(0.80, 0.90, 1.0), kr.r * 0.9);
        vec3 n = c * (1.0 + si.y * 0.35) * mix(vec3(1.0), vec3(0.74, 0.82, 0.93), kr.r * 0.8);
        n = mix(n, vec3(1.0), kr.g * 0.35);
        c = mix(n, l, led);
        c = mix(c, vec3(0.03, 0.16, 0.44), kr.a * 0.72);
        diffuseColor.rgb = mix(diffuseColor.rgb, c, vTeren.w);
      }`)
      .replace('#include <opaque_fragment>', `{
        float sjaj = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
        outgoingLight = mix(outgoingLight, nebo, sjaj * 0.55 * vTeren.z);
      }
      #include <opaque_fragment>`);
  };
  return mat;
}
