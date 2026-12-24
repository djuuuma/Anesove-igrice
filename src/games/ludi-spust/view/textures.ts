import * as THREE from 'three';
import { K, TAMNO_DRVO, UGALJ } from './util3d';

/** Teksture nacrtane u kodu (natpisi, ćilimi), bez slika koje bi se morale učitavati. */

type G = CanvasRenderingContext2D;

function diamond(g: G, x: number, y: number, w: number, h: number): void {
  g.beginPath();
  g.moveTo(x, y - h);
  g.lineTo(x + w, y);
  g.lineTo(x, y + h);
  g.lineTo(x - w, y);
  g.closePath();
  g.fill();
}

function canvas(w: number, h: number): [HTMLCanvasElement, G] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d')!];
}

function tex(cv: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Transparent preko staze (start, cilj): bordo s ćilim trakama gore i dolje. */
function transparent(g: G, w: number, h: number, text: string): void {
  g.fillStyle = K.bordo;
  g.fillRect(0, 0, w, h);
  for (const y0 of [0, h - 20]) {
    g.fillStyle = K.teget;
    g.fillRect(0, y0, w, 20);
    for (let x = 0; x < w; x += 28) {
      g.fillStyle = K.oker;
      diamond(g, x + 14, y0 + 10, 11, 8);
      g.fillStyle = K.krem;
      diamond(g, x + 14, y0 + 10, 4, 3);
    }
  }
  pisi(g, text, w / 2, h / 2 + 3, 60, K.krem, 8);
}

/** Tekst u sredini (x, y); ako je preširok za `max`, smanji se. */
function pisi(g: G, text: string, x: number, y: number, px: number, boja: string, razmak = 0, max = Infinity, font = '800'): void {
  g.fillStyle = boja;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if ('letterSpacing' in g) (g as G & { letterSpacing: string }).letterSpacing = `${razmak}px`;
  const F = (v: number) => `${font} ${v}px 'Baloo 2 Variable', system-ui, sans-serif`;
  g.font = F(px);
  const w = g.measureText(text).width;
  if (w > max) g.font = F((px * max) / w);
  g.fillText(text, x, y);
}

function cilim(g: G, v: number): void {
  const pol = v ? [K.teget, K.bordo] : [K.bordo, K.teget];
  g.fillStyle = K.krem;
  g.fillRect(0, 0, 128, 192);
  g.fillStyle = pol[0];
  g.fillRect(6, 10, 116, 172);
  g.fillStyle = pol[1];
  g.fillRect(16, 22, 96, 148);
  g.fillStyle = K.oker;
  diamond(g, 64, 96, 40, 56);
  g.fillStyle = pol[0];
  diamond(g, 64, 96, 26, 38);
  g.fillStyle = K.krem;
  diamond(g, 64, 96, 10, 15);
  for (let y = 30; y <= 162; y += 22) {
    g.fillStyle = K.oker;
    diamond(g, 24, y, 5, 7);
    diamond(g, 104, y, 5, 7);
  }
  g.strokeStyle = K.krem;
  g.lineWidth = 2;
  for (let x = 8; x < 122; x += 6) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 10);
    g.moveTo(x, 182);
    g.lineTo(x, 192);
    g.stroke();
  }
}

/** Transparent preko staze (natpis pred strminom): bordo s ćilim trakama gore i dolje. */
export function bannerTex(text: string): THREE.CanvasTexture {
  const [cv, g] = canvas(512, 112);
  g.fillStyle = K.bordo;
  g.fillRect(0, 0, 512, 112);
  for (const y0 of [0, 92]) {
    g.fillStyle = K.teget;
    g.fillRect(0, y0, 512, 20);
    for (let x = 0; x < 512; x += 28) {
      g.fillStyle = K.oker;
      diamond(g, x + 14, y0 + 10, 11, 8);
      g.fillStyle = K.krem;
      diamond(g, x + 14, y0 + 10, 4, 3);
    }
  }
  g.fillStyle = K.krem;
  g.font = "800 60px 'Baloo 2 Variable', system-ui, sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if ('letterSpacing' in g) (g as G & { letterSpacing: string }).letterSpacing = '8px';
  g.fillText(text, 256, 59);
  return tex(cv);
}

/** Ćilim (dvije šare: `v` = 0 ili 1) kao zasebna slika, za garažu. */
export function cilimTex(v: number): THREE.CanvasTexture {
  const [cv, g] = canvas(128, 192);
  cilim(g, v);
  return tex(cv);
}

/** Table radnji i kuća: [ključ, natpis, podloga, slova]. */
const TABLE: readonly (readonly [string, string, string, string])[] = [
  ['pekara', 'Pekara', '#6b3f22', '#f3dfb4'], ['cevabdzinica', 'Ćevabdžinica', '#7d1f2c', '#f3e6cc'],
  ['kafana', 'Kafana', '#2f4a3c', '#efe3c8'], ['mesnica', 'Mesnica', '#efe6d4', '#8a2430'],
  ['granap', 'Granap', '#1f2f4a', '#f0d58c'], ['frizer', 'Frizer', '#efe6d4', '#1f2f4a'],
  ['obucar', 'Obućar', '#5a3b26', '#e9cf9a'], ['slasticarna', 'Slastičarna', '#d9b98c', '#5b2a22'],
  ['ascinica', 'Aščinica', '#7d1f2c', '#f3dfb4'], ['kujundzija', 'Kujundžija', '#3a2a20', '#d98c4a'],
  ['buregdzinica', 'Buregdžinica', '#d3a23a', '#3a2016'], ['cilimi', 'Ćilimi', '#1f2f4a', '#e9b64a'],
  ['kafa', 'Bosanska kafa', '#4a2f20', '#efe3c8'], ['sarac', 'Sarač', '#6a4630', '#f0dcb0'],
  ['zlatar', 'Zlatar', '#26323f', '#e4bd5a'], ['han', 'Han', '#5a3b26', '#efe3c8'],
  ['konak', 'Konak', '#5a3b26', '#efe3c8'], ['restoran', 'Restoran „Most“', '#2f4a5a', '#efe3c8'],
  ['dom', 'Planinarski dom', '#2f5d4a', '#f3e6cc'], ['caj', 'Topli čaj', '#8a2f28', '#f7e8c8'],
  ['skola', 'Ski-škola', '#1f2f4a', '#f0d58c'], ['bob', 'Bob-staza', '#26323f', '#e9e1d2'],
  ['sudije', 'Sudije', '#e9e1d2', '#26323f'], ['zabranjeno', 'Zabranjen pristup', '#d3a23a', '#1b2330'],
];

/** Putokazi (strelica prema stazi) i grafiti na betonu bob-staze. */
const PUTOKAZI: readonly (readonly [string, string])[] = [
  ['p-carsija', 'Čaršija'], ['p-most', 'Stari most'], ['p-planina', 'Planina'], ['p-skola', 'Škola'],
  ['p-vrelo', 'Vrelo'], ['p-dom', 'Dom 2 km'], ['p-polako', 'Polako!'], ['p-bob', 'Bob-staza'],
];
const GRAFITI: readonly (readonly [string, string, string])[] = [
  ['g0', 'RAJA', '#c06b2c'], ['g1', 'Volim te, Amra', '#b8473b'], ['g2', 'BRŽE!', '#d3a23a'], ['g3', 'Dino + Lejla', '#e9e1d2'],
  ['g4', 'ĆEIF', '#3a8f8f'], ['g5', 'Sanke 4ever', '#7c5a9e'], ['g6', 'NEMA KOČNICE', '#4f8a5b'], ['g7', 'Bosna', '#e9b64a'],
];

const ATLAS = 1024;
/** Gdje je koja slika u `atlasTex`: x, y, širina, visina u pikselima. */
const MJESTA = new Map<string, readonly [number, number, number, number]>([
  ['start', [0, 0, 512, 112]], ['cilj', [512, 0, 512, 112]],
  ['cilim0', [0, 112, 128, 192]], ['cilim1', [128, 112, 128, 192]],
  ['sat', [256, 112, 192, 192]], ['drva', [448, 112, 256, 128]], ['trafika', [448, 240, 256, 64]],
]);
TABLE.forEach(([k], i) => MJESTA.set(k, [(i % 4) * 256, 304 + ((i / 4) | 0) * 64, 256, 64]));
PUTOKAZI.forEach(([k], i) => MJESTA.set(k, [(i % 4) * 256, 688 + ((i / 4) | 0) * 64, 256, 64]));
GRAFITI.forEach(([k], i) => MJESTA.set(k, [(i % 4) * 256, 816 + ((i / 4) | 0) * 96, 256, 96]));

/** Dio atlasa za sliku `ime` kao [u0, v0, u1, v1] (malo uvučen, da se susjedne slike ne prelijevaju). */
export function atlasUV(ime: string): readonly [number, number, number, number] {
  const [x, y, w, h] = MJESTA.get(ime) ?? MJESTA.get('drva')!, d = 1.5;
  return [(x + d) / ATLAS, 1 - (y + h - d) / ATLAS, (x + w - d) / ATLAS, 1 - (y + d) / ATLAS];
}

/** Boja betona bob-staze (podloga grafita mora biti ista). */
export const BETON = '#8f9599';

/** Sve slike svijeta na jednom platnu (transparenti, ćilimi, table, sat, drva, grafiti), pa se crtaju jednim pozivom. */
export function atlasTex(): THREE.CanvasTexture {
  const [cv, g] = canvas(ATLAS, ATLAS);
  g.fillStyle = TAMNO_DRVO;
  g.fillRect(0, 0, ATLAS, ATLAS);
  const u = (ime: string, crtaj: (w: number, h: number) => void) => {
    const [x, y, w, h] = MJESTA.get(ime)!;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    crtaj(w, h);
    g.restore();
  };
  u('start', (w, h) => transparent(g, w, h, 'LUDI SPUST'));
  u('cilj', (w, h) => transparent(g, w, h, 'CILJ'));
  u('cilim0', () => cilim(g, 0));
  u('cilim1', () => cilim(g, 1));
  u('sat', () => {
    g.fillStyle = '#f3ead2';
    g.fillRect(0, 0, 192, 192);
    g.strokeStyle = '#5a4632';
    g.lineWidth = 8;
    g.beginPath();
    g.arc(96, 96, 80, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = UGALJ;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.arc(96 + Math.cos(a) * 64, 96 + Math.sin(a) * 64, i % 3 ? 4 : 7, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = UGALJ;
    g.lineCap = 'round';
    for (const [a, l, d] of [[-2.2, 40, 11], [-0.6, 56, 8]]) {
      g.lineWidth = d;
      g.beginPath();
      g.moveTo(96, 96);
      g.lineTo(96 + Math.cos(a) * l, 96 + Math.sin(a) * l);
      g.stroke();
    }
  });
  u('drva', (w, h) => {
    g.fillStyle = '#3a281c';
    g.fillRect(0, 0, w, h);
    const boje = ['#c79a68', '#b98a58', '#d3a878', '#a97c4e'];
    for (let j = 0; j < 4; j++) for (let i = -1; i < 9; i++) {
      const x = i * 32 + (j % 2) * 16 + 16, y = h - 16 - j * 31, q = 13 + ((i * 7 + j * 5 + 11) % 4);
      g.fillStyle = '#5e4330';
      g.beginPath();
      g.arc(x, y, q + 1.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = boje[(i * 3 + j * 5 + 8) % 4];
      g.beginPath();
      g.arc(x, y, q - 2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(90,60,35,.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, q * 0.45, 0, Math.PI * 2);
      g.stroke();
    }
  });
  u('trafika', (w, h) => {
    g.fillStyle = '#efe6d4';
    g.fillRect(0, 0, w, h);
    pisi(g, 'TRAFIKA', w / 2, h / 2 + 3, 46, '#8a2430', 6, w - 24);
  });
  for (const [k, text, podloga, slova] of TABLE) {
    u(k, (w, h) => {
      g.fillStyle = podloga;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = slova;
      g.globalAlpha = 0.7;
      g.lineWidth = 3;
      g.strokeRect(7, 7, w - 14, h - 14);
      g.globalAlpha = 1;
      pisi(g, text, w / 2, h / 2 + 3, 44, slova, 1, w - 34);
    });
  }
  for (const [k, text] of PUTOKAZI) {
    u(k, (w, h) => {
      g.fillStyle = '#7a5236';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#efe3c8';
      g.fillRect(6, 6, w - 12, h - 12);
      pisi(g, text, w / 2, h / 2 + 3, 40, '#4a3022', 0, w - 40);
    });
  }
  for (const [k, text, boja] of GRAFITI) {
    u(k, (w, h) => {
      g.fillStyle = BETON;
      g.fillRect(0, 0, w, h);
      g.translate(w / 2, h / 2);
      g.rotate(-0.05);
      g.lineJoin = 'round';
      g.lineWidth = 9;
      g.strokeStyle = '#3b4148';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      pisi(g, text, 0, 4, 62, boja, 0, w - 40, '800');
      g.lineWidth = 2.5;
      g.strokeText(text, 0, 4);
    });
  }
  return tex(cv);
}

/** Strelice ubrzivača (ponavljaju se uz stazu; prikaz pomjera teksturu da strelice teku naprijed). */
export function boostTex(): THREE.CanvasTexture {
  const [cv, g] = canvas(128, 256);
  g.fillStyle = 'rgba(31,47,74,.55)';
  g.fillRect(0, 0, 128, 256);
  for (const y of [40, 168]) {
    g.beginPath();
    g.moveTo(64, y - 30);
    g.lineTo(118, y + 26);
    g.lineTo(118, y + 58);
    g.lineTo(64, y + 4);
    g.lineTo(10, y + 58);
    g.lineTo(10, y + 26);
    g.closePath();
    g.fillStyle = K.oker;
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = K.bakar;
    g.stroke();
  }
  const t = tex(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Mekani zlatni sjaj oko zlatnih kestenova. */
export function glowTex(): THREE.CanvasTexture {
  const [cv, g] = canvas(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,240,200,1)');
  gr.addColorStop(0.35, 'rgba(255,215,120,.55)');
  gr.addColorStop(1, 'rgba(255,200,90,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return tex(cv);
}
