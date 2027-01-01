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
const natpisi = new Map<string, THREE.CanvasTexture>();
/** Natpis kao tekstura (isti natpis se crta samo jednom). */
export function textTex(text: string, w: number, h: number, bg: string | null, fg: string, size: number): THREE.CanvasTexture {
  const k = [text, w, h, bg, fg, size].join('|');
  const ima = natpisi.get(k);
  if (ima) return ima;
  const t = tex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; rr(g, 0, 0, w, h, h * 0.18); g.fill(); }
    g.fillStyle = fg; g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + size * 0.06);
  }, false);
  natpisi.set(k, t);
  return t;
}

export interface Teksture {
  wall: THREE.CanvasTexture; wallGlow: THREE.CanvasTexture; shop: THREE.CanvasTexture; shopGlow: THREE.CanvasTexture;
  roof: THREE.CanvasTexture; krov: THREE.CanvasTexture; krovReljef: THREE.CanvasTexture; cobble: THREE.CanvasTexture; cobbleReljef: THREE.CanvasTexture;
  postolje: THREE.CanvasTexture; paving: THREE.CanvasTexture;
  lattice: THREE.CanvasTexture; kilim: THREE.CanvasTexture; pita: THREE.CanvasTexture; awning: THREE.CanvasTexture;
  plank: THREE.CanvasTexture; shelves: THREE.CanvasTexture; scarf: THREE.CanvasTexture; dove: THREE.CanvasTexture;
}
export let T: Teksture;

export function pripremiTeksture(): void {
  if (T) return;
  seed = 7;
  // zidovi: 4 × 2 polja, u svakom drugi prozor (kapci, mušebak, cvijeće); noću svijetle samo neka
  const POLJE = 160;
  const upaljen = (c: number, r: number) => hsh(c * 5.3 + r * 17.1) > 0.4;
  const prozor = (g: CanvasRenderingContext2D, c: number, r: number, sjaj: boolean) => {
    const x = c * POLJE, y = r * POLJE, v = (c + r * 3) % 4;
    const wx = x + 50, wy = y + 30, ww = 60, wh = 86;
    const okna = () => {
      if (v === 1) { g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + 24); g.quadraticCurveTo(wx + ww / 2, wy - 10, wx + ww, wy + 24); g.lineTo(wx + ww, wy + wh); g.closePath(); } else { g.beginPath(); g.rect(wx, wy, ww, wh); }
    };
    if (sjaj) {
      if (!upaljen(c, r)) return;
      const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#ffe09a'); gr.addColorStop(1, '#ff9a3c');
      g.fillStyle = gr; okna(); g.fill();
      g.fillStyle = '#000'; g.fillRect(wx + ww / 2 - 2, wy, 4, wh); g.fillRect(wx, wy + 32, ww, 4);
      if (v === 2) { g.strokeStyle = '#000'; g.lineWidth = 3; g.save(); okna(); g.clip(); for (let k = -120; k < 160; k += 11) { g.beginPath(); g.moveTo(wx + k, wy); g.lineTo(wx + k + wh, wy + wh); g.moveTo(wx + k + wh, wy); g.lineTo(wx + k, wy + wh); g.stroke(); } g.restore(); }
      return;
    }
    // okvir i staklo
    g.fillStyle = '#e3dac9'; if (v === 1) { g.beginPath(); g.moveTo(wx - 7, wy + wh + 5); g.lineTo(wx - 7, wy + 20); g.quadraticCurveTo(wx + ww / 2, wy - 22, wx + ww + 7, wy + 20); g.lineTo(wx + ww + 7, wy + wh + 5); g.fill(); } else g.fillRect(wx - 7, wy - 7, ww + 14, wh + 12);
    const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#7f9fb4'); gr.addColorStop(0.45, '#4a6375'); gr.addColorStop(1, '#25323d');
    g.fillStyle = gr; okna(); g.fill();
    g.save(); okna(); g.clip();
    g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(wx, wy + 40); g.lineTo(wx + 34, wy); g.lineTo(wx + 48, wy); g.lineTo(wx, wy + 58); g.fill();
    if (v !== 2) { g.fillStyle = 'rgba(244,236,220,.55)'; g.beginPath(); g.moveTo(wx, wy); g.quadraticCurveTo(wx + 24, wy + 40, wx, wy + 72); g.fill(); g.beginPath(); g.moveTo(wx + ww, wy); g.quadraticCurveTo(wx + ww - 24, wy + 40, wx + ww, wy + 72); g.fill(); }
    g.restore();
    g.fillStyle = '#e9e1d2'; g.fillRect(wx + ww / 2 - 3, wy, 6, wh); g.fillRect(wx, wy + 31, ww, 5);
    // kapci ili mušebak
    if (v === 0 || v === 3) for (const kx of [wx - 34, wx + ww + 8]) {
      g.fillStyle = v ? '#4d6b57' : '#7a4c2c'; g.fillRect(kx, wy - 5, 26, wh + 8);
      g.fillStyle = 'rgba(0,0,0,.28)'; for (let q = wy + 2; q < wy + wh - 4; q += 8) g.fillRect(kx + 3, q, 20, 3);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(kx, wy - 5, 26, 3);
    }
    if (v === 2) { // mušebak: drvena rešetka
      g.fillStyle = '#6b4226'; g.fillRect(wx - 12, wy - 10, ww + 24, wh + 18);
      g.fillStyle = '#2a190d'; g.fillRect(wx - 5, wy - 2, ww + 10, wh + 2);
      g.save(); g.beginPath(); g.rect(wx - 5, wy - 2, ww + 10, wh + 2); g.clip(); g.strokeStyle = '#b98a55'; g.lineWidth = 3.2;
      for (let k = -120; k < 160; k += 12) { g.beginPath(); g.moveTo(wx + k, wy - 4); g.lineTo(wx + k + 100, wy + 96); g.moveTo(wx + k + 100, wy - 4); g.lineTo(wx + k, wy + 96); g.stroke(); }
      g.restore();
      g.fillStyle = '#8a5a34'; g.fillRect(wx - 14, wy - 12, ww + 28, 5); g.fillRect(wx - 14, wy + wh + 3, ww + 28, 7);
    }
    // prozorska daska i cvijeće
    g.fillStyle = '#bdb09b'; g.fillRect(wx - 12, wy + wh + 5, ww + 24, 7); g.fillStyle = 'rgba(60,40,40,.35)'; g.fillRect(wx - 12, wy + wh + 12, ww + 24, 4);
    if (v === 1 || (v === 3 && r)) {
      g.fillStyle = '#8a4a2c'; g.fillRect(wx - 2, wy + wh - 6, ww + 4, 12);
      for (let k = 0; k < 26; k++) { g.fillStyle = k % 3 ? ['#4f7a35', '#6b9a45'][k % 2] : ['#d8324a', '#ff7a8a', '#f4c13a'][(k / 3 | 0) % 3]; g.beginPath(); g.arc(wx + rnd() * ww, wy + wh - 10 - rnd() * 14, 3 + rnd() * 3, 0, 7); g.fill(); }
    }
  };
  const wall = tex(POLJE * 4, POLJE * 2, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    // malter: blage mrlje i pokoja pukotina
    for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 26; g.fillStyle = `rgba(${rnd() > 0.5 ? '120,96,70' : '255,255,255'},${0.03 + rnd() * 0.05})`; g.beginPath(); g.ellipse(x, y, r, r * 0.6, rnd() * 3, 0, 7); g.fill(); }
    speck(g, w, h, 2200, 0.06);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) prozor(g, c, r, false);
    g.fillStyle = 'rgba(70,45,30,.12)'; for (let r = 1; r <= 2; r++) g.fillRect(0, r * POLJE - 6, w, 6);
  });
  const wallGlow = tex(POLJE * 4, POLJE * 2, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) prozor(g, c, r, true); });
  for (const t of [wall, wallGlow]) t.repeat.set(0.25, 0.5);
  // dućani: 4 izloga s različitom robom
  const DW = 160, DH = 224;
  const ROBA: string[][] = [
    ['#b8733f', '#d59a55', '#c07a3e', '#e6b264', '#a5552f'], ['#a3322f', '#28426f', '#c98f3a', '#5a7a52', '#8a2f5a'],
    ['#c8452f', '#e0a43a', '#6f9a3f', '#e9d9a8', '#8c3b2e'], ['#cfd6da', '#8fb3c4', '#d8b45a', '#a9c0a0', '#c98a6a'],
  ];
  const ducan = (g: CanvasRenderingContext2D, k: number, sjaj: boolean) => {
    const x = k * DW;
    if (sjaj) {
      const gr = g.createLinearGradient(0, 66, 0, 186); gr.addColorStop(0, ['#ffd08a', '#ffb86a', '#ffc46a', '#ffe2b0'][k]); gr.addColorStop(1, ['#e07a2c', '#c85a2a', '#d8822c', '#c9a060'][k]);
      g.fillStyle = gr; g.fillRect(x + 20, 66, 120, 116); g.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.ellipse(x + 32 + (i % 4) * 32, 88 + Math.floor(i / 4) * 34, 10, 12, 0, 0, 7); g.fill(); }
      return;
    }
    const drvo = ['#7b5130', '#6a4428', '#855a36', '#5f4a38'][k], tamno = 'rgba(40,22,10,.5)';
    // natpisna daska i strehica
    g.fillStyle = drvo; g.fillRect(x + 4, 24, 152, 30); g.fillStyle = tamno; g.fillRect(x + 4, 50, 152, 4);
    g.fillStyle = ['#e9c88a', '#f0e2c4', '#f2d06a', '#e8d9c0'][k]; for (let i = 0; i < 6; i++) g.fillRect(x + 24 + i * 19, 32, 12, 12 - (i % 2) * 3);
    g.fillStyle = drvo; g.fillRect(x + 10, 54, 140, 152);
    g.fillStyle = '#1f140c'; g.fillRect(x + 20, 64, 120, 120);
    const gr = g.createLinearGradient(0, 64, 0, 184); gr.addColorStop(0, 'rgba(255,190,110,.05)'); gr.addColorStop(1, 'rgba(255,190,110,.3)'); g.fillStyle = gr; g.fillRect(x + 20, 64, 120, 120);
    for (let red = 0; red < 3; red++) {
      const y = 98 + red * 36;
      g.fillStyle = '#7a5231'; g.fillRect(x + 20, y, 120, 5); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 20, y + 5, 120, 3);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = ROBA[k][(i + red * 2) % 5]; const px = x + 26 + i * 23;
        g.beginPath();
        if (k === 0) { g.moveTo(px, y); g.lineTo(px + 17, y); g.lineTo(px + 13, y - 20 - (i % 2) * 5); g.lineTo(px + 4, y - 20 - (i % 2) * 5); } // džezve
        else if (k === 1) g.rect(px, y - 25, 18, 25); // ćilimi i tkanine
        else if (k === 2) { g.arc(px + 9, y - 9, 9, 0, 7); g.arc(px + 9, y - 20, 6, 0, 7); } // voće
        else g.ellipse(px + 9, y - 11, 8, 11, 0, 0, 7); // staklo i nakit
        g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(px + 4, y - 18, 3, 9);
        if (k === 1) { g.fillStyle = 'rgba(255,240,210,.7)'; g.fillRect(px, y - 18, 18, 2); g.fillRect(px, y - 8, 18, 2); }
      }
    }
    g.fillStyle = drvo; g.fillRect(x + 10, 184, 140, 22); g.fillStyle = tamno; for (let i = 0; i < 9; i++) g.fillRect(x + 16 + i * 15, 186, 2, 20);
    g.fillStyle = 'rgba(255,225,180,.22)'; g.fillRect(x + 10, 54, 4, 150); g.fillRect(x + 10, 184, 140, 3);
    g.fillStyle = '#a39a8c'; g.fillRect(x, 206, DW, 18); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, 206, DW, 3); for (let i = 0; i < 4; i++) g.fillRect(x + i * 40 + 20, 206, 2, 18);
  };
  const shop = tex(DW * 4, DH, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speck(g, w, h, 1400, 0.06);
    for (let k = 0; k < 4; k++) ducan(g, k, false);
  });
  const shopGlow = tex(DW * 4, DH, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) ducan(g, k, true); });
  for (const t of [shop, shopGlow]) t.repeat.set(0.25, 1);
  // crijep: krupan, da se vidi i s visine; jedna slika boje i jedna reljefa
  const crijepi = (reljef: boolean) => tex(512, 512, (g) => {
    g.fillStyle = reljef ? '#000' : '#6b4a40'; g.fillRect(0, 0, 512, 512);
    const R = 6, K = 8, w = 512 / K, h = 512 / R;
    for (let r = R; r >= -1; r--) for (let c = -1; c <= K; c++) {
      const x = c * w + (((r + R) % 2) * w) / 2, y = r * h, s = hsh(((r + R) % R) * 17 + ((c + K) % K) * 5);
      const gr = g.createLinearGradient(x, 0, x + w, 0);
      if (reljef) { gr.addColorStop(0, '#111'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, '#111'); } else {
        const l = 206 + s * 49, m = s > 0.93 ? 0.72 : 1; // pokoji stari, tamniji crijep
        const b = (f: number, a: number, q: number) => `rgb(${l * f * m},${l * f * a * m},${l * f * q * m})`;
        gr.addColorStop(0, b(0.8, 0.93, 0.9)); gr.addColorStop(0.45, b(1, 0.93 + s * 0.06, 0.92)); gr.addColorStop(1, b(0.74, 0.91, 0.88));
      }
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + w - 1, y); g.lineTo(x + w - 1, y + h * 0.86); g.quadraticCurveTo(x + w / 2, y + h * 1.2, x + 1, y + h * 0.86); g.closePath(); g.fill();
      if (!reljef) { g.strokeStyle = 'rgba(80,34,26,.45)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y + h * 0.88); g.quadraticCurveTo(x + w / 2, y + h * 1.22, x + w, y + h * 0.88); g.stroke(); }
    }
    if (!reljef) for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(96,104,62,${0.05 + rnd() * 0.09})`; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 20 + rnd() * 50, 12 + rnd() * 26, 0, 0, 7); g.fill(); } // mahovina
  });
  const krov = crijepi(false), krovReljef = crijepi(true);
  krovReljef.colorSpace = THREE.NoColorSpace;
  for (const t of [krov, krovReljef]) t.repeat.set(0.36, 0.36);
  const roof = tex(128, 128, (g) => { g.drawImage(krov.image as HTMLCanvasElement, 0, 0, 512, 512, 0, 0, 128, 128); });
  const kamenje = (reljef: boolean) => tex(512, 512, (g) => {
    g.fillStyle = reljef ? '#000' : '#6a5f52'; g.fillRect(0, 0, 512, 512);
    const cols = ['#a89c8a', '#9a8f7e', '#b3a792', '#928775', '#bdb09a', '#a19482', '#ab9f8f', '#a3917b'];
    const n = 10, s = 512 / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = (k: number) => hsh(i * 13.7 + j * 71.3 + k);
      const x = i * s + (j % 2) * s / 2 + (q(1) - 0.5) * 6, y = j * s + (q(2) - 0.5) * 4, w = s - 5 - q(3) * 7, h = s - 5 - q(4) * 5;
      const col = cols[(q(5) * cols.length) | 0];
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
        if (x + ox > 520 || x + ox + w < -8 || y + oy > 520 || y + oy + h < -8) continue;
        if (reljef) { const gr = g.createRadialGradient(x + ox + w / 2, y + oy + h / 2, 2, x + ox + w / 2, y + oy + h / 2, w * 0.72); gr.addColorStop(0, '#fff'); gr.addColorStop(0.6, '#c8c8c8'); gr.addColorStop(1, '#222'); g.fillStyle = gr; rr(g, x + ox, y + oy, w, h, 15); g.fill(); continue; }
        g.fillStyle = col; rr(g, x + ox, y + oy, w, h, 15); g.fill();
        g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, x + ox + 5, y + oy + 4, w - 13, h * 0.36, 10); g.fill();
        g.fillStyle = 'rgba(30,18,10,.14)'; rr(g, x + ox + 5, y + oy + h * 0.66, w - 10, h * 0.28, 10); g.fill();
      }
    }
    if (!reljef) speck(g, 512, 512, 2600, 0.12);
  });
  const cobble = kamenje(false), cobbleReljef = kamenje(true);
  cobbleReljef.colorSpace = THREE.NoColorSpace;
  // okrugla kaldrma za postolja tornjeva (kamenje u krugovima)
  const postolje = tex(256, 256, (g) => {
    g.fillStyle = '#6f6557'; g.fillRect(0, 0, 256, 256);
    const cols = ['#c2b6a2', '#b3a792', '#cdc1ac', '#aa9e8a', '#d6cab4'];
    for (let r = 0; r < 6; r++) {
      const r0 = r * 21.5, r1 = r0 + 19, n = r ? r * 6 : 1;
      for (let k = 0; k < n; k++) {
        const a0 = ((k + (r % 2) * 0.5) * Math.PI * 2) / n + 0.03, a1 = a0 + (Math.PI * 2) / n - (r ? 3 / r0 : 0);
        g.fillStyle = cols[(hsh(r * 9 + k) * 5) | 0]; g.beginPath(); g.arc(128, 128, r1, a0, a1); g.arc(128, 128, Math.max(0, r0), a1, a0, true); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; g.beginPath(); g.arc(128, 128, r1 - 2, a0 + 0.04, a1 - 0.04); g.stroke();
      }
    }
  }, false);
  const paving = tex(256, 256, (g) => {
    g.fillStyle = '#b3a993'; g.fillRect(0, 0, 256, 256);
    const cols = ['#d6cdb9', '#cfc5b0', '#dbd2c0', '#c9bfa9'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = cols[(rnd() * 4) | 0]; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
    speck(g, 256, 256, 900, 0.06);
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
  T = { wall, wallGlow, shop, shopGlow, roof, krov, krovReljef, cobble, cobbleReljef, postolje, paving, lattice, kilim, pita, awning, plank, shelves, scarf, dove };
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

// ---------------- oblici s podešljivom podjelom ----------------
/**
 * Koliko su kugle i valjci izdijeljeni: 1 = puni model (sličice), manje = lakši model za igru, gdje je
 * lik visok tridesetak piksela. Mijenja se samo kroz `uzDetalj`.
 */
let detalj = 1;
export function uzDetalj<R>(d: number, f: () => R): R {
  const prije = detalj;
  detalj = d;
  try { return f(); } finally { detalj = prije; }
}
/** Podjela za gužvu na putu: najgrublji oblici, a `spoji` izostavi i najsitnije dijelove. */
export const DETALJ_GUZVE = 0.2;
export const uGuzvi = () => detalj <= DETALJ_GUZVE;
/** Oblici s malo strana (osmougaoni Sebilj, četvrtasti krov) ostaju kakvi jesu. */
const strana = (n: number) => (uGuzvi() ? Math.min(n, n >= 16 ? 8 : 6) : n <= 8 ? n : Math.max(8, Math.round(n * detalj)));
const uz = (n: number, min: number) => (uGuzvi() ? Math.min(n, Math.max(min - 1, Math.round(n * detalj))) : Math.max(Math.min(min, n), Math.round(n * detalj)));

/** Zaobljena kutija; sitne u modelu za igru su obične (12 umjesto 108 trouglova), razlika se ne vidi. */
export const RB = (w: number, h: number, d: number, r = 0.05, s = 3): THREE.BufferGeometry => (detalj < 0.8 && Math.max(w, h, d) < 0.32) || (uGuzvi() && r <= 0.06) ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, detalj < 0.8 ? 1 : s, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
export const kugla = (r: number, a = 16, b = 12, ...o: [phi?: number, phiL?: number, teta?: number, tetaL?: number]) => new THREE.SphereGeometry(r, uz(a, 6), uz(b, 4), ...o);
export const valjak = (gore: number, dolje: number, h: number, a = 16, b = 1, ...o: [otvoren?: boolean, teta?: number, tetaL?: number]) => new THREE.CylinderGeometry(gore, dolje, h, strana(a), b, ...o);
export const kupa = (r: number, h: number, a = 16) => new THREE.ConeGeometry(r, h, strana(a));
export const kapsula = (r: number, h: number, a = 4, b = 12) => new THREE.CapsuleGeometry(r, h, uz(a, 2), uz(b, 6));
/** Okrugli oblik iz profila [poluprečnik, visina], kao na strugu. */
export const strug = (profil: [number, number][], a = 16) => new THREE.LatheGeometry(profil.map(([x, y]) => new THREE.Vector2(x, y)), strana(a));
export const obruc = (r: number, d: number, a = 8, b = 20) => new THREE.TorusGeometry(r, d, uz(a, 4), uz(b, 10));

/** Naljepnica (natpis, amblem): providna slika preko boje podloge, bez providnog materijala. */
export function naljepnica(map: THREE.Texture, podloga: string, o: Param = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, color: podloga, roughness: 0.5, ...o });
  m.userData.naljepnica = true;
  return m;
}
/** Sitnica koja ne baca sjenku (oko, dugme, natpis): sjenka tako ima manje trouglova. */
export const sitno = <O extends THREE.Object3D>(o: O): O => { o.traverse((m) => { m.castShadow = false; }); return o; };
export const SKIN = '#eab48c';
export const gold = () => M('#e0b040', { metalness: 0.75, roughness: 0.3 });
export const glossBlack = () => M('#121214', { roughness: 0.25 });
