import * as THREE from 'three';
import type { Shapes } from './util3d';

/**
 * Kovanice od 1 KM i 2 KM kao prave (izgled po slikama Centralne banke BiH): lice s vrijednošću,
 * naličje s grbom (1 KM) ili golubom mira (2 KM), natpisi latinicom i ćirilicom, trouglovi za slijepe,
 * podignut rub i ivica s naizmjeničnim rebrima. 1 KM je čelik presvučen niklom, a 2 KM ima sredinu od
 * bakra i nikla i prsten od mesinga.
 *
 * Reljef se crta u kodu kao visina (sivo), pa se iz nje izračunaju boja (udubljeno je tamnije) i
 * normale (ivice zasjaje dok se kovanica okreće). Obje strane i ivica su u jednoj slici.
 */

/** Poluprečnik kovanice od 1 KM u igri (m). Odnosi su pravi: 23,25 × 1,9 mm i 25,75 × 2,0 mm. */
const R1 = 0.36;
const MM = R1 / (23.25 / 2);
const MJERE = { 1: { r: R1, d: 1.9 * MM }, 2: { r: (25.75 / 2) * MM, d: 2.0 * MM } } as const;

/** Slika: dvije strane po V piksela, ispod njih traka ivice. */
const V = 512;
const TRAKA = 64;
const W = V * 2;
const H = V + TRAKA;
/** Poluprečnik kovanice na slici (malo manji od pola strane, da se umanjene slike ne miješaju). */
const PR = 250;
/** Unutrašnji poluprečnik podignutog ruba i (kod 2 KM) sredine, kao dio poluprečnika. */
const RUB = 0.95;
const JEZGRO = 0.715;

const SLOVA = "'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', Roboto, sans-serif";

type G = CanvasRenderingContext2D;
type Tacka = readonly [number, number];

/** Visine reljefa (0–1): polje i slova; rub je 1. */
const POLJE = 0.3;
const RELJEF = 0.8;
const siva = (v: number) => {
  const s = Math.round(v * 255);
  return `rgb(${s},${s},${s})`;
};

function lik(g: G, t: readonly Tacka[], visina: number): void {
  g.beginPath();
  t.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = siva(visina);
  g.fill();
}

/** Glatka linija kroz tačke (Catmull–Rom). */
function kriva(g: G, t: readonly Tacka[], zatvorena: boolean): void {
  const n = t.length;
  const p = (i: number) => (zatvorena ? t[(i + n) % n] : t[Math.min(n - 1, Math.max(0, i))]);
  g.beginPath();
  g.moveTo(t[0][0], t[0][1]);
  for (let i = 0; i < (zatvorena ? n : n - 1); i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
}

/**
 * Natpis uz rub, slova okrenuta vrhom prema rubu, u smjeru kazaljke od ugla `a0` do `a1`
 * (stepeni od vrha kovanice). `r` je poluprečnik na kojem slova stoje, `vel` veličina slova.
 */
function natpis(g: G, tekst: string, cx: number, cy: number, r: number, vel: number, a0: number, a1: number): void {
  g.font = `500 ${vel}px ${SLOVA}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = g.strokeStyle = siva(RELJEF);
  g.lineWidth = 2.2;
  g.lineJoin = 'round';
  const slova = [...tekst], sir = slova.map((z) => g.measureText(z).width);
  const ukupno = sir.reduce((a, b) => a + b, 0);
  const razmak = (((a1 - a0) * Math.PI) / 180 * r - ukupno) / (slova.length - 1);
  let x = 0;
  slova.forEach((z, i) => {
    const a = (a0 * Math.PI) / 180 + (x + sir[i] / 2) / r;
    g.save();
    g.translate(cx + Math.sin(a) * r, cy - Math.cos(a) * r);
    g.rotate(a);
    g.fillText(z, 0, 0);
    g.strokeText(z, 0, 0);
    g.restore();
    x += sir[i] + razmak;
  });
}

/** „KM“ ispod vrijednosti: masivna slova kao na kovanici, u pravougaoniku x–y–w–h. */
function km(g: G, x: number, y: number, w: number, h: number): void {
  const K: Tacka[] = [[0, 0], [67, 0], [67, 78], [107, 0], [186, 0], [124, 93], [190, 186], [114, 186], [65, 128], [65, 186], [0, 186]];
  const M: Tacka[] = [[230, 0], [295, 0], [322, 91], [352, 0], [410, 0], [440, 190], [375, 190], [360, 126], [335, 190], [300, 190], [277, 132], [266, 186], [201, 186]];
  for (const s of [K, M]) lik(g, s.map(([a, b]) => [x + (a / 440) * w, y + (b / 190) * h]), 0.86);
}

function zvijezda(g: G, x: number, y: number, r: number): void {
  const t: Tacka[] = [];
  for (let k = 0; k < 10; k++) {
    const a = (k * Math.PI) / 5, q = k % 2 ? r * 0.4 : r;
    t.push([x + Math.sin(a) * q, y - Math.cos(a) * q]);
  }
  lik(g, t, 0.95);
}

/** Rub i polje jedne strane; `crtaj` radi u koordinatama slike s koje je mjereno (centar i poluprečnici). */
function strana(g: G, x0: number, cx: number, cy: number, rx: number, ry: number, crtaj: () => void): void {
  g.save();
  g.beginPath();
  g.rect(x0, 0, V, V);
  g.clip();
  g.fillStyle = siva(1);
  g.fillRect(x0, 0, V, V);
  g.translate(x0 + V / 2, V / 2);
  g.fillStyle = siva(POLJE);
  g.beginPath();
  g.arc(0, 0, PR * RUB, 0, Math.PI * 2);
  g.fill();
  g.scale(PR / rx, PR / ry);
  g.translate(-cx, -cy);
  crtaj();
  g.restore();
}

/** Podignut krug na spoju dva metala (2 KM). */
function spoj(g: G, cx: number, cy: number, rx: number, ry: number): void {
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.lineWidth = 8;
  g.strokeStyle = siva(0.75);
  g.stroke();
}

function jednaMarka(g: G): void {
  const trouglovi = () => {
    lik(g, [[330, 42], [442, 42], [387, 101]], 0.62);
    lik(g, [[387, 660], [442, 719], [329, 719]], 0.62);
  };
  // lice: velika jedinica, KM i ime države ćirilicom (lijevo) i latinicom (desno)
  strana(g, 0, 384, 383, 379, 381, () => {
    trouglovi();
    lik(g, [[319, 207], [441, 207], [441, 490], [345, 490], [345, 269], [319, 281]], 0.9);
    km(g, 323, 564, 137, 59);
    natpis(g, 'Босна и Херцеговина', 384, 383, 301, 69, 209, 331);
    natpis(g, 'Bosna i Hercegovina', 384, 383, 301, 69, 29, 151);
  });
  // naličje: grb BiH, godina i niz crtica uz rub
  strana(g, V, 384, 383, 379, 381, () => {
    trouglovi();
    const stit = () => {
      g.beginPath();
      g.moveTo(247, 199);
      g.lineTo(533, 199);
      g.bezierCurveTo(535, 330, 528, 480, 386, 559);
      g.bezierCurveTo(252, 480, 244, 330, 247, 199);
      g.closePath();
    };
    stit();
    g.fillStyle = siva(0.45);
    g.fill();
    g.save();
    g.clip();
    lik(g, [[284, 190], [560, 190], [560, 482]], 0.8);
    for (let k = 0; k < 7; k++) zvijezda(g, 252 + k * 40.2, 224 + k * 42.4, 27);
    g.restore();
    stit();
    g.lineWidth = 7;
    g.lineJoin = 'round';
    g.strokeStyle = siva(0.97);
    g.stroke();
    g.font = `500 56px ${SLOVA}`;
    g.textAlign = 'center';
    g.fillStyle = siva(0.9);
    g.fillText('2013', 384, 626);
    g.lineWidth = 7;
    g.lineCap = 'round';
    for (const s of [-1, 1]) for (let k = 0; k < 15; k++) {
      const a = (((k - 7) * 7.1 + 90) * Math.PI) / 180;
      g.save();
      g.translate(384 + s * Math.sin(a) * 306, 383 - Math.cos(a) * 306);
      g.rotate(s * (a - Math.PI / 2));
      g.beginPath();
      g.moveTo(-4, -14);
      g.bezierCurveTo(8, -7, -8, 7, 4, 14);
      g.strokeStyle = siva(0.92);
      g.stroke();
      g.restore();
    }
  });
}

/** Golub mira: tijelo ulijevo, glava okrenuta unazad, maslinova grančica u kljunu. */
function golub(g: G): void {
  const tijelo: Tacka[] = [
    [128, 184], [116, 140], [118, 92], [134, 52], [168, 35], [206, 36], [236, 52], [262, 58], [286, 68], [298, 94], [304, 132], [313, 180],
    [310, 226], [306, 270], [326, 308], [372, 342], [432, 394], [482, 452], [542, 512], [602, 562], [664, 594], [724, 630], [776, 664],
    [800, 690], [822, 726], [800, 752], [766, 770], [712, 752], [662, 716], [582, 702], [480, 726], [369, 734], [300, 742], [236, 716],
    [168, 668], [110, 602], [70, 522], [48, 422], [45, 332], [60, 252], [86, 202],
  ];
  const stopala: Tacka[][] = [
    [[290, 716], [230, 700], [172, 716], [142, 756], [196, 752], [240, 758], [286, 742]],
    [[288, 740], [296, 768], [226, 772], [170, 788], [152, 818], [200, 830], [272, 838], [326, 834], [340, 816], [378, 832], [342, 802], [330, 762], [336, 736]],
  ];
  for (const s of stopala) {
    kriva(g, s, true);
    g.fillStyle = siva(0.72);
    g.fill();
  }
  kriva(g, tijelo, true);
  g.fillStyle = siva(0.58);
  g.fill();
  g.save();
  g.clip();
  // krilo je malo više od tijela
  kriva(g, [
    [186, 330], [142, 372], [128, 440], [150, 540], [210, 630], [310, 690], [430, 700], [600, 690], [800, 690], [700, 620], [560, 530],
    [440, 410], [330, 330], [250, 310],
  ], true);
  g.fillStyle = siva(0.68);
  g.fill();
  const crta = (deb: number, x0: number, y0: number, kx: number, ky: number, x1: number, y1: number) => {
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(kx, ky, x1, y1);
    g.lineWidth = deb;
    g.stroke();
  };
  g.strokeStyle = siva(0.97);
  g.lineCap = 'round';
  // perje: kratki lukovi u redovima, prema repu sve duži
  for (let red = 0; red < 11; red++) for (let k = 0; k < 13; k++) {
    const x = 160 + k * 44 + (red % 2) * 22, y = 350 + red * 34 + k * 13, l = 11 + k * 1.6;
    crta(6, x - l, y - l * 0.9, x - l * 0.2, y + l * 0.3, x + l, y + l * 0.45);
  }
  for (let red = 0; red < 9; red++) for (let k = 0; k < 4; k++) {
    const x = 72 + k * 34 + red * 2, y = 236 + red * 42 + k * 10;
    if (x < 130 || y < 330) crta(5, x + 12, y - 12, x + 4, y + 2, x - 12, y + 10);
  }
  // duga letna pera i rep
  for (let k = 0; k < 4; k++) {
    crta(6, 560 + k * 8, 640 + k * 16, 680, 664 + k * 13, 800 - k * 14, 688 + k * 9);
    crta(6, 690 + k * 26, 712 - k * 3, 726 + k * 21, 738 - k * 7, 762 + k * 16, 764 - k * 11);
  }
  // oko i kljun
  g.beginPath();
  g.ellipse(206, 110, 20, 15, -0.35, 0, Math.PI * 2);
  g.stroke();
  crta(6, 232, 100, 266, 108, 292, 88);
  crta(6, 196, 140, 240, 118, 282, 162);
  g.restore();
  kriva(g, tijelo, true);
  g.lineWidth = 8;
  g.strokeStyle = siva(0.97);
  g.stroke();
  // grančica: kraj peteljke iza glave, peteljka kroz kljun, pa pet listova
  g.lineCap = 'round';
  g.lineWidth = 8;
  const peteljke: Tacka[][] = [[[74, 112], [90, 142], [120, 150]], [[160, 172], [230, 186], [310, 184], [400, 182]]];
  for (const p of peteljke) {
    kriva(g, p, false);
    g.stroke();
  }
  const list = (x0: number, y0: number, x1: number, y1: number, sir: number) => {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = (-dy / l) * sir, ny = (dx / l) * sir;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + dx * 0.4 + nx, y0 + dy * 0.4 + ny, x1, y1);
    g.quadraticCurveTo(x0 + dx * 0.5 - nx, y0 + dy * 0.5 - ny, x0, y0);
    g.fillStyle = siva(0.66);
    g.fill();
    g.lineWidth = 6;
    g.stroke();
  };
  list(392, 180, 484, 66, 38);
  list(424, 182, 578, 90, 34);
  list(446, 184, 664, 128, 34);
  list(440, 184, 596, 218, 26);
  list(420, 190, 526, 254, 24);
}

function dvijeMarke(g: G): void {
  // lice: velika dvojka, KM, ime države latinicom (lijevo) i ćirilicom (desno) na prstenu
  strana(g, 0, 378, 384, 374, 381, () => {
    const trouglovi: Tacka[][] = [
      [[284, 51], [374, 37], [332, 86]], [[393, 37], [484, 52], [437, 86]],
      [[332, 671], [370, 725], [280, 709]], [[433, 672], [481, 709], [391, 726]],
    ];
    for (const t of trouglovi) lik(g, t, 0.75);
    spoj(g, 378, 384, 267, 272);
    natpis(g, 'Bosna i Hercegovina', 378, 384, 290, 68, 209, 333);
    natpis(g, 'Босна и Херцеговина', 378, 384, 290, 68, 27, 153);
    g.save();
    g.translate(230, 170);
    g.scale(1 / 2.2, 1 / 2.2);
    g.beginPath();
    g.moveTo(86, 282);
    g.bezierCurveTo(92, 130, 190, 52, 335, 52);
    g.bezierCurveTo(505, 52, 612, 118, 612, 238);
    g.bezierCurveTo(612, 380, 470, 480, 368, 568);
    g.lineTo(606, 568);
    g.lineTo(606, 738);
    g.lineTo(53, 738);
    g.lineTo(53, 635);
    g.bezierCurveTo(220, 520, 394, 385, 394, 262);
    g.bezierCurveTo(394, 212, 370, 185, 330, 185);
    g.bezierCurveTo(290, 185, 272, 212, 272, 282);
    g.closePath();
    g.fillStyle = siva(0.9);
    g.fill();
    g.restore();
    km(g, 315, 569, 147, 64);
  });
  // naličje: golub mira i godina, natpis „golub mira“ latinicom i ćirilicom
  strana(g, V, 378, 384, 374, 381, () => {
    const trouglovi: Tacka[][] = [
      [[284, 41], [364, 28], [326, 66]], [[402, 28], [484, 43], [440, 68]],
      [[333, 685], [361, 729], [284, 716]], [[436, 685], [481, 717], [402, 729]],
    ];
    for (const t of trouglovi) lik(g, t, 0.75);
    spoj(g, 378, 384, 267, 272);
    natpis(g, 'golub mira', 378, 384, 289, 72, 244, 304);
    natpis(g, 'голуб мира', 378, 384, 289, 72, 56, 124);
    g.font = `500 78px ${SLOVA}`;
    g.textAlign = 'left';
    g.fillStyle = siva(0.9);
    const sir = g.measureText('2008').width;
    g.save();
    g.translate(440, 367);
    g.scale(166 / sir, 1);
    g.fillText('2008', 0, 0);
    g.restore();
    g.translate(200, 190);
    g.scale(1 / 2.4, 1 / 2.4);
    golub(g);
  });
}

/** Ivica: četiri dijela s rebrima i četiri glatka. */
function ivica(g: G): void {
  g.fillStyle = siva(0.8);
  g.fillRect(0, V, W, TRAKA);
  g.fillStyle = siva(0.3);
  for (let x = 0; x < W; x += 8) if (Math.floor((x / W) * 8) % 2 === 0) g.fillRect(x + 4, V, 4, TRAKA);
}

/** Zamuti niz visina (kutija poluprečnika `r`, vodoravno pa uspravno). */
function zamuti(a: Float32Array, r: number): Float32Array {
  const b = new Float32Array(a.length), c = new Float32Array(a.length), n = 2 * r + 1;
  for (let y = 0; y < H; y++) {
    const o = y * W;
    let s = a[o] * r;
    for (let k = 0; k <= r; k++) s += a[o + k];
    for (let x = 0; x < W; x++) {
      b[o + x] = s / n;
      s += a[o + Math.min(W - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < W; x++) {
    let s = b[x] * r;
    for (let k = 0; k <= r; k++) s += b[k * W + x];
    for (let y = 0; y < H; y++) {
      c[y * W + x] = s / n;
      s += b[Math.min(H - 1, y + r + 1) * W + x] - b[Math.max(0, y - r) * W + x];
    }
  }
  return c;
}

/** Metali, tamni i svijetli ton (sRGB 0–255): nikl, bakar-nikl i mesing. */
type Metal = readonly [number, number, number, number, number, number];
const NIKL: Metal = [58, 62, 68, 238, 241, 244], BAKAR_NIKL: Metal = [62, 62, 62, 238, 237, 231], MESING: Metal = [92, 56, 14, 255, 219, 128];

interface Slike { map: THREE.Texture; normale: THREE.Texture }

function slike(dvije: boolean): Slike {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  (dvije ? dvijeMarke : jednaMarka)(g);
  ivica(g);
  const boja = g.getImageData(0, 0, W, H), px = boja.data;
  const v0 = new Float32Array(W * H);
  for (let i = 0; i < v0.length; i++) v0[i] = px[i * 4] / 255;
  const h = zamuti(v0, 1), siroko = zamuti(v0, 6);
  const nc = document.createElement('canvas');
  nc.width = W;
  nc.height = H;
  const ng = nc.getContext('2d')!;
  const nor = ng.createImageData(W, H), np = nor.data;
  const jezgro = (JEZGRO * PR) ** 2;
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const gx = h[x < W - 1 ? i + 1 : i] - h[x > 0 ? i - 1 : i], gy = h[y < H - 1 ? i + W : i] - h[y > 0 ? i - W : i];
      const dx = (x % V) - V / 2 + 0.5, dy = y - V / 2 + 0.5;
      const m = !dvije ? NIKL : y < V && dx * dx + dy * dy < jezgro ? BAKAR_NIKL : MESING;
      // polirano polje je tamnije od reljefa; uz ivice reljefa je sjena, a gornja lijeva ivica svijetli
      let ton = 0.4 + 0.66 * h[i] - 1.3 * Math.max(0, siroko[i] - h[i]) + 0.35 * (gx + gy);
      let nx = -gx * 2.4, ny = gy * 2.4;
      if (y >= V) ton = 0.35 + 0.6 * h[i];
      else {
        // polje je jedva ispupčeno, pa odsjaj klizi preko njega; zrakasti sjaj kao na novoj kovanici
        nx += (dx / PR) * 0.2;
        ny -= (dy / PR) * 0.2;
        ton *= 1 + (0.09 * (dx * dy * 2)) / (dx * dx + dy * dy + 900);
      }
      ton = Math.max(0, Math.min(1, ton));
      const l = 1 / Math.sqrt(nx * nx + ny * ny + 1), o = i * 4;
      for (let k = 0; k < 3; k++) px[o + k] = m[k] + (m[k + 3] - m[k]) * ton;
      px[o + 3] = 255;
      np[o] = (nx * l * 0.5 + 0.5) * 255;
      np[o + 1] = (ny * l * 0.5 + 0.5) * 255;
      np[o + 2] = (l * 0.5 + 0.5) * 255;
      np[o + 3] = 255;
    }
  }
  g.putImageData(boja, 0, 0);
  ng.putImageData(nor, 0, 0);
  const map = new THREE.CanvasTexture(cv), normale = new THREE.CanvasTexture(nc);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = normale.anisotropy = 8;
  return { map, normale };
}

/**
 * Odsjaj metala (matcap): šta kovanica ogleda za svaki nagib plohe. Pravo u kameru je ravnomjerno
 * svijetla, a kad se okreće, preko nje pređu svijetla i tamna pruga kao na pravom metalu.
 */
function odsjaj(): THREE.Texture {
  const N = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d')!, img = g.createImageData(N, N);
  const zvono = (x: number, m: number, s: number) => Math.exp(-(((x - m) / s) ** 2));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let x = ((i + 0.5) / N - 0.5) / 0.495, y = -((j + 0.5) / N - 0.5) / 0.495;
    const r = Math.hypot(x, y);
    if (r > 0.999) {
      x *= 0.999 / r;
      y *= 0.999 / r;
    }
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1;
    const az = (Math.atan2(rx, rz) * 180) / Math.PI, el = (Math.asin(Math.max(-1, Math.min(1, ry))) * 180) / Math.PI;
    let e = 0.72 + 0.12 * Math.max(0, el / 90);
    e += 0.3 * zvono(az, -62, 20) + 0.24 * zvono(az, 70, 24) - 0.2 * zvono(Math.abs(az), 132, 28);
    e += 0.35 * zvono(az, -35, 28) * zvono(el, 55, 20) - 0.12 * zvono(el, 4, 7) * Math.min(1, Math.abs(az) / 30);
    const c = Math.max(0.24, Math.min(1, e)), o = (j * N + i) * 4;
    img.data[o] = 250 * c;
    img.data[o + 1] = 252 * c;
    img.data[o + 2] = 255 * c;
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Disk s podignutim rubom; lice gleda u +z, naličje u −z (oba uspravna i nijedno u ogledalu). */
function disk(r: number, d: number, N: number): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], uv: number[] = [], idx: number[] = [];
  const polje = (d / 2) * 0.8;
  const tacka = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) => {
    p.push(x, y, z);
    n.push(nx, ny, nz);
    uv.push(u / W, 1 - v / H);
    return p.length / 3 - 1;
  };
  for (const s of [1, -1]) {
    // sredina, krug do ruba i nagib ruba do ivice
    const x0 = (s > 0 ? 0 : V) + V / 2;
    const c = tacka(0, 0, s * polje, 0, 0, s, x0, V / 2);
    const krug = (q: number, z: number) => Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2, x = Math.cos(a) * q, y = Math.sin(a) * q;
      return tacka(x * r, y * r, s * z, 0, 0, s, x0 + s * x * PR, V / 2 - y * PR);
    });
    const a = krug(RUB, polje), b = krug(1, d / 2);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      if (s > 0) idx.push(c, a[i], a[j], a[i], b[i], b[j], a[i], b[j], a[j]);
      else idx.push(c, a[j], a[i], a[i], b[j], b[i], a[i], a[j], b[j]);
    }
  }
  const o = p.length / 3;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
    for (const s of [1, -1]) tacka(x * r, y * r, (s * d) / 2, x, y, 0, (i / N) * W, V + TRAKA / 2 - s * TRAKA * 0.3);
  }
  for (let i = 0; i < N; i++) {
    const k = o + i * 2;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Slike se crtaju jednom i ostaju za sljedeće nivoe (`dispose` oslobodi samo kopiju na grafičkoj). */
const gotove: { slike: [Slike?, Slike?]; odsjaj?: THREE.Texture } = { slike: [] };

/**
 * Kovanice od 1 KM (`dvije` = false) i 2 KM: geometrija i materijal za instanciranje. Lice gleda u +z.
 * Lica i ivica su na jednoj slici, pa je i materijal uvijek jedan. `svjetlo` je jačina (noću manje od
 * 1), jer ovaj materijal ne zavisi od svjetala scene.
 */
export function kovanica(_GEO: Shapes, dvije: boolean, svjetlo = 1): { geo: THREE.BufferGeometry; mat: THREE.Material } {
  const s = (gotove.slike[dvije ? 1 : 0] ??= slike(dvije));
  const { r, d } = MJERE[dvije ? 2 : 1];
  const mat = new THREE.MeshMatcapMaterial({ map: s.map, normalMap: s.normale, matcap: (gotove.odsjaj ??= odsjaj()) });
  mat.color.setScalar(1.6 * svjetlo);
  return { geo: disk(r, d, 40), mat };
}

/** Ista kovanica s manje stranica, za one daleko niz stazu (isti materijal kao `kovanica`). */
export function kovanicaDaleko(dvije: boolean): THREE.BufferGeometry {
  const { r, d } = MJERE[dvije ? 2 : 1];
  return disk(r, d, 14);
}
