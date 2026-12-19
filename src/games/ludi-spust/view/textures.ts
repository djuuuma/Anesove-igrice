import * as THREE from 'three';
import { K } from './util3d';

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

/** Ćilim prebačen preko ograde (dvije šare: `v` = 0 ili 1). */
export function cilimTex(v: number): THREE.CanvasTexture {
  const [cv, g] = canvas(128, 192);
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
