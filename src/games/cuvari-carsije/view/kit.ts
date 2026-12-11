/**
 * Zajednički alati 3D prikaza: teksture nacrtane u kodu, keš materijala i mali pomoćnici.
 * Preneseno iz mockupa (`scripts/cuvari-carsije/mockup-3d-scene.js`). Teksture se prave tek
 * kad su fontovi učitani (`pripremiTeksture`).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const FONT = "'Baloo 2 Variable', 'Baloo 2', system-ui, sans-serif";

let seed = 7;
/** Ponovljiv slučajan broj za izgled (nije dio logike igre). */
export const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
export const hsh = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

type Crtaj = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function tex(w: number, h: number, draw: Crtaj, rep = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const speck = (g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number) => {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
};
export function textTex(text: string, w: number, h: number, bg: string | null, fg: string, size: number): THREE.CanvasTexture {
  return tex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; rr(g, 0, 0, w, h, h * 0.18); g.fill(); }
    g.fillStyle = fg; g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + size * 0.06);
  }, false);
}

export interface Teksture {
  wall: THREE.CanvasTexture; wallGlow: THREE.CanvasTexture; shop: THREE.CanvasTexture; shopGlow: THREE.CanvasTexture;
  roof: THREE.CanvasTexture; cobble: THREE.CanvasTexture; paving: THREE.CanvasTexture; ground: THREE.CanvasTexture;
  lattice: THREE.CanvasTexture; kilim: THREE.CanvasTexture; pita: THREE.CanvasTexture; awning: THREE.CanvasTexture;
  plank: THREE.CanvasTexture; shelves: THREE.CanvasTexture; scarf: THREE.CanvasTexture; dove: THREE.CanvasTexture;
}
export let T: Teksture;

export function pripremiTeksture(): void {
  if (T) return;
  seed = 7;
  const wall = tex(128, 128, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); speck(g, 128, 128, 500, 0.05);
    g.fillStyle = '#ece6db'; g.fillRect(37, 20, 54, 76);
    const gr = g.createLinearGradient(0, 26, 0, 92); gr.addColorStop(0, '#5d7585'); gr.addColorStop(1, '#2a3945');
    g.fillStyle = gr; g.fillRect(42, 25, 44, 66);
    g.fillStyle = '#ece6db'; g.fillRect(62, 25, 4, 66); g.fillRect(42, 50, 44, 4);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(44, 27, 14, 20);
    for (const x of [15, 92]) { g.fillStyle = '#6a4427'; g.fillRect(x, 20, 21, 76); g.fillStyle = '#4f311b'; for (let y = 24; y < 94; y += 6) g.fillRect(x + 2, y, 17, 2); g.fillStyle = '#7d5431'; g.fillRect(x, 20, 21, 3); }
    g.fillStyle = '#b4aca0'; g.fillRect(33, 96, 62, 6);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 124, 128, 4);
  });
  const wallGlow = tex(512, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      if (rnd() < 0.42) continue;
      const x = c * 128, y = r * 128; const gr = g.createLinearGradient(0, y + 25, 0, y + 91); gr.addColorStop(0, '#ffd27a'); gr.addColorStop(1, '#ff9a3c');
      g.fillStyle = gr; g.fillRect(x + 42, y + 25, 44, 66); g.fillStyle = '#000'; g.fillRect(x + 62, y + 25, 4, 66); g.fillRect(x + 42, y + 50, 44, 4);
    }
  });
  wallGlow.repeat.set(0.25, 0.5);
  const shopGlow = tex(128, 180, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 180); g.fillStyle = '#ffb35c'; g.fillRect(16, 52, 96, 94); });
  const shop = tex(128, 180, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 180); speck(g, 128, 180, 400, 0.05);
    g.fillStyle = '#7b5130'; g.fillRect(4, 26, 120, 18); g.fillStyle = '#5a381f'; for (let x = 8; x < 124; x += 10) g.fillRect(x, 26, 2, 18);
    g.fillStyle = '#5c3a21'; g.fillRect(8, 44, 112, 128);
    g.fillStyle = '#25190f'; g.fillRect(16, 52, 96, 98);
    const goods = ['#b8733f', '#c98a4b', '#8c3b2e', '#d3b06a', '#5f7a6a', '#a5552f', '#3f5a7a'];
    for (let i = 0; i < 9; i++) { g.fillStyle = goods[i % goods.length]; const x = 22 + (i % 3) * 30, y = 58 + Math.floor(i / 3) * 30; g.beginPath(); g.ellipse(x + 12, y + 12, 10, 11, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 7, y + 5, 4, 6); }
    g.fillStyle = '#7b5130'; g.fillRect(8, 146, 112, 24); g.fillStyle = '#5a381f'; for (let x = 12; x < 120; x += 10) g.fillRect(x, 146, 2, 24);
    g.fillStyle = '#9a948a'; g.fillRect(0, 170, 128, 10);
  });
  const roof = tex(128, 128, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 8; row++) {
      const y = row * 16;
      for (let col = -1; col < 9; col++) {
        const x = col * 16 + (row % 2) * 8;
        const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#cfc6be'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, '#bdb3aa');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y); g.lineTo(x + 16, y + 13); g.quadraticCurveTo(x + 8, y + 18, x, y + 13); g.closePath(); g.fill();
        g.fillStyle = 'rgba(70,35,25,.32)'; g.fillRect(x, y + 14, 16, 2);
      }
    }
  });
  const cobble = tex(256, 256, (g) => {
    g.fillStyle = '#5e574d'; g.fillRect(0, 0, 256, 256);
    const cols = ['#a39a8b', '#978e80', '#aca394', '#8f877a', '#b5ac9c', '#9d9486', '#a8a194'];
    const n = 9, s = 256 / n;
    for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) {
      const x = i * s + (j % 2) * s / 2 + (rnd() - 0.5) * 3, y = j * s + (rnd() - 0.5) * 2, w = s - 3 - rnd() * 3, h = s - 3 - rnd() * 2;
      const col = cols[(rnd() * cols.length) | 0];
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        g.fillStyle = col; rr(g, x + ox, y + oy, w, h, 8); g.fill();
        g.fillStyle = 'rgba(255,255,255,.13)'; rr(g, x + ox + 3, y + oy + 2, w - 7, h * 0.38, 6); g.fill();
        g.fillStyle = 'rgba(0,0,0,.13)'; rr(g, x + ox + 3, y + oy + h * 0.66, w - 6, h * 0.28, 6); g.fill();
      }
    }
  });
  const paving = tex(256, 256, (g) => {
    g.fillStyle = '#b3a993'; g.fillRect(0, 0, 256, 256);
    const cols = ['#d6cdb9', '#cfc5b0', '#dbd2c0', '#c9bfa9'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = cols[(rnd() * 4) | 0]; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
    speck(g, 256, 256, 900, 0.06);
  });
  const ground = tex(256, 256, (g) => {
    g.fillStyle = '#b2ab92'; g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + rnd() * 0.05})`; g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
    speck(g, 256, 256, 1500, 0.06);
  });
  const lattice = tex(128, 192, (g) => {
    g.fillStyle = '#7c4b2a'; g.fillRect(0, 0, 128, 192);
    g.fillStyle = '#5d371d'; g.fillRect(10, 22, 108, 150);
    g.fillStyle = '#21140b'; g.beginPath(); g.moveTo(18, 166); g.lineTo(18, 70); g.quadraticCurveTo(18, 30, 64, 28); g.quadraticCurveTo(110, 30, 110, 70); g.lineTo(110, 166); g.closePath(); g.fill();
    g.save(); g.clip(); g.strokeStyle = '#c8995e'; g.lineWidth = 2.2;
    for (let k = -200; k < 300; k += 13) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 192, 192); g.stroke(); g.beginPath(); g.moveTo(k + 192, 0); g.lineTo(k, 192); g.stroke(); }
    g.restore();
    g.fillStyle = '#9b6a3e'; g.fillRect(0, 172, 128, 20); g.fillRect(0, 0, 128, 10);
  });
  const kilim = tex(256, 160, (g) => {
    g.fillStyle = '#8a2f2a'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#28324d'; g.fillRect(0, 0, 256, 18); g.fillRect(0, 142, 256, 18);
    g.fillStyle = '#e7dbbe'; for (let x = 0; x < 256; x += 16) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x + 8, 28); g.lineTo(x + 16, 18); g.fill(); g.beginPath(); g.moveTo(x, 142); g.lineTo(x + 8, 132); g.lineTo(x + 16, 142); g.fill(); }
    const dia = (cx: number, cy: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r * 1.3, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r * 1.3, cy); g.closePath(); g.fill(); };
    for (const cx of [52, 128, 204]) { dia(cx, 80, 40, '#e7dbbe'); dia(cx, 80, 30, '#28324d'); dia(cx, 80, 19, '#c98f3a'); dia(cx, 80, 8, '#8a2f2a'); }
  }, false);
  const pita = tex(128, 128, (g) => {
    g.fillStyle = '#c98d45'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#e8b766'; g.lineWidth = 9; g.beginPath();
    for (let a = 0; a < Math.PI * 9; a += 0.1) { const r = 4 + a * 2.1; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    g.stroke();
    g.strokeStyle = 'rgba(120,70,20,.5)'; g.lineWidth = 1.5; g.stroke();
  }, false);
  const awning = tex(128, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#efe3c9' : '#7b1f2c'; g.fillRect(i * 16, 0, 16, 64); } g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 56, 128, 8); }, false);
  const plank = tex(128, 128, (g) => { g.fillStyle = '#8a5d3b'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 16) { g.fillStyle = `rgba(0,0,0,${0.06 + rnd() * 0.08})`; g.fillRect(0, y, 128, 15); g.fillStyle = 'rgba(40,20,8,.55)'; g.fillRect(0, y + 15, 128, 1.5); } speck(g, 128, 128, 300, 0.12); });
  const shelves = tex(256, 160, (g) => {
    g.fillStyle = '#3a2516'; g.fillRect(0, 0, 256, 160);
    for (const y of [40, 88, 136]) { g.fillStyle = '#7b5130'; g.fillRect(0, y, 256, 8); }
    const items = ['#c07a3e', '#d39a55', '#8c3b2e', '#b8733f', '#e0c28a', '#4f6b8a', '#a5552f'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) { g.fillStyle = items[(i + r * 3) % items.length]; const x = 8 + i * 22, y = 40 + r * 48; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y); g.lineTo(x + 13, y - 20 - (i % 3) * 4); g.lineTo(x + 3, y - 20 - (i % 3) * 4); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 4, y - 16, 3, 9); }
  }, false);
  const scarf = tex(64, 64, (g) => { g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#a3443d' : '#5d7a50'; g.beginPath(); g.arc(rnd() * 64, rnd() * 64, 2.4, 0, 7); g.fill(); } });
  const dove = tex(128, 96, (g) => { g.fillStyle = '#8a5d3b'; g.fillRect(0, 0, 128, 96); for (let y = 0; y < 96; y += 12) { g.fillStyle = 'rgba(40,20,8,.4)'; g.fillRect(0, y + 11, 128, 1.5); } for (const x of [22, 64, 106]) { g.fillStyle = '#1b120b'; g.beginPath(); g.arc(x, 44, 11, Math.PI, 0); g.lineTo(x + 11, 58); g.lineTo(x - 11, 58); g.fill(); g.fillStyle = '#b48a5a'; g.fillRect(x - 16, 58, 32, 5); } }, false);
  T = { wall, wallGlow, shop, shopGlow, roof, cobble, paving, ground, lattice, kilim, pita, awning, plank, shelves, scarf, dove };
}

// ---------------- materijali i oblici ----------------
type Param = THREE.MeshStandardMaterialParameters;
const mc = new Map<string, THREE.MeshStandardMaterial>();
/** Materijal po boji (keširan). */
export function M(color: string, o: Param = {}): THREE.MeshStandardMaterial {
  const k = color + JSON.stringify(o);
  let m = mc.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o }); mc.set(k, m); }
  return m;
}
export const MT = (map: THREE.Texture, o: Param = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.7, ...o });
export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, parent?: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export const RB = (w: number, h: number, d: number, r = 0.05, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
export const SKIN = '#eab48c';
export const gold = () => M('#d1a83c', { metalness: 0.8, roughness: 0.3 });
export const glossBlack = () => M('#121214', { roughness: 0.25 });
