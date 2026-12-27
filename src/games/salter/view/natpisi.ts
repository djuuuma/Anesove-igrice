import type { Crtac } from './alat';
import { PISACA, RUKOPIS, SERIF } from './sto/list';

/** Crteži za atlas: table, cedulje, kalendari i slike na zidu. Svi primaju svoje mjere platna. */

type G = CanvasRenderingContext2D;

const stani = (g: G, t: string, max: number, sirina: number, font: (v: number) => string) => {
  g.font = font(max);
  const s = g.measureText(t).width;
  if (s > sirina) g.font = font(Math.floor((max * sirina) / s));
};

/** Emajlirana tabla kao na starim vratima: plava, bijeli rub, okrnjena oko šarafa. */
export const emajl = (redovi: readonly string[], boja = '#1f4676', slova = '#fbf8ec'): Crtac => (g, w, h, r) => {
  const l = g.createLinearGradient(0, 0, w * 0.3, h);
  l.addColorStop(0, boja);
  l.addColorStop(1, boja);
  g.fillStyle = l;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff20';
  g.fillRect(0, 0, w, h * 0.42);
  g.strokeStyle = slova;
  g.lineWidth = Math.max(2.5, h * 0.035);
  const o = h * 0.07;
  g.strokeRect(o, o, w - 2 * o, h - 2 * o);
  g.fillStyle = slova;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const vis = (h - 3.4 * o) / redovi.length;
  redovi.forEach((t, i) => {
    const v = i === 0 && redovi.length > 1 ? 0.62 : 0.72;
    stani(g, t, vis * v, w - 5 * o, (x) => `700 ${x}px Arial,Roboto,sans-serif`);
    g.fillText(t, w / 2, 1.7 * o + vis * (i + 0.53));
  });
  for (const [x, y] of [[o * 1.1, h / 2], [w - o * 1.1, h / 2]] as const) {
    g.fillStyle = '#2b1a12';
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(x + r.od(-3, 3), y + r.od(-3, 3), r.od(1, h * 0.035), 0, 7);
      g.fill();
    }
    g.fillStyle = '#c8ccc8';
    g.beginPath();
    g.arc(x, y, h * 0.026, 0, 7);
    g.fill();
  }
};

/** Papirić s porukom, zalijepljen trakom. */
export const cedulja = (redovi: readonly string[], boja = '#b3261e', papir = '#fbf3dc', rukom = false): Crtac => (g, w, h) => {
  g.fillStyle = papir;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#00000010';
  g.fillRect(0, h * 0.7, w, h * 0.3);
  g.fillStyle = boja;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const vis = (h - 22) / redovi.length;
  redovi.forEach((t, i) => {
    stani(g, t, vis * 0.72, w - 18, (x) => `700 ${x}px ${rukom ? RUKOPIS : SERIF}`);
    g.fillText(t, w / 2, 18 + vis * (i + 0.5));
  });
  g.fillStyle = '#ece0a099';
  g.fillRect(w / 2 - w * 0.14, 0, w * 0.28, 14);
};

/** Zidni kalendar s velikim brojem. */
export const kalendar = (mjesec: string, dan: string, godina: string): Crtac => (g, w, h, r) => {
  g.fillStyle = '#fdf8ea';
  g.fillRect(0, 0, w, h);
  // Slika: snježno brdo i smreke.
  const vis = h * 0.42;
  const n = g.createLinearGradient(0, 0, 0, vis);
  n.addColorStop(0, '#7fa3c4');
  n.addColorStop(1, '#f6e3c5');
  g.fillStyle = n;
  g.fillRect(0, 0, w, vis);
  g.fillStyle = '#eef4f6';
  g.beginPath();
  g.moveTo(0, vis);
  g.lineTo(0, vis * 0.6);
  g.lineTo(w * 0.3, vis * 0.25);
  g.lineTo(w * 0.52, vis * 0.6);
  g.lineTo(w * 0.72, vis * 0.36);
  g.lineTo(w, vis * 0.7);
  g.lineTo(w, vis);
  g.fill();
  g.fillStyle = '#2f5148';
  for (let i = 0; i < 26; i++) {
    const x = r.n() * w;
    const y = vis * r.od(0.72, 1);
    const v = vis * 0.18;
    g.beginPath();
    g.moveTo(x, y - v);
    g.lineTo(x + v * 0.28, y);
    g.lineTo(x - v * 0.28, y);
    g.fill();
  }
  g.fillStyle = '#b3261e';
  g.fillRect(0, vis, w, h * 0.12);
  g.fillStyle = '#fdf8ea';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${h * 0.085}px ${SERIF}`;
  g.fillText(`${mjesec} ${godina}`, w / 2, vis + h * 0.062);
  g.fillStyle = '#2b211a';
  g.font = `700 ${h * 0.34}px ${SERIF}`;
  g.fillText(dan, w / 2, h * 0.75);
};

/** Brojčanik sata; kazaljke su posebne. */
export const brojcanik: Crtac = (g, w) => {
  g.fillStyle = '#fbf4e0';
  g.fillRect(0, 0, w, w);
  g.translate(w / 2, w / 2);
  g.fillStyle = '#2b211a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${w * 0.115}px ${SERIF}`;
  for (let i = 1; i < 13; i++) g.fillText(String(i), Math.sin(i * 0.5236) * w * 0.36, -Math.cos(i * 0.5236) * w * 0.36);
  for (let i = 0; i < 60; i++) {
    g.save();
    g.rotate((i / 60) * Math.PI * 2);
    g.fillRect(-1, -w * 0.47, i % 5 ? 1.5 : 3, i % 5 ? 5 : 9);
    g.restore();
  }
  g.font = `italic ${w * 0.05}px ${SERIF}`;
  g.fillText('Insa · Zemun', 0, w * 0.14);
};

/** Hrbat registratora: naljepnica i rupa. */
export const hrbat = (t: string, b = '#b3261e'): Crtac => (g, w, h) => {
  g.fillStyle = '#f6edd4';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = b;
  g.lineWidth = 4;
  g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#2b211a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  stani(g, t, h * 0.46, w - 34, (v) => `700 ${v}px ${SERIF}`);
  g.fillText(t, w / 2, h / 2 + 1);
};

/** Displej: crvene cifre na crnom staklu. */
export const displej = (t: string, boja = '#ff4b33'): Crtac => (g, w, h) => {
  g.fillStyle = '#150b09';
  g.fillRect(0, 0, w, h);
  g.fillStyle = boja;
  g.shadowColor = boja;
  g.shadowBlur = h * 0.16;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  stani(g, t, h * 0.74, w * 0.9, (v) => `700 ${v}px "Courier New",monospace`);
  g.fillText(t, w / 2, h * 0.53);
  g.shadowBlur = 0;
  g.fillStyle = '#00000066';
  for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.2);
};

/** Plakat: naslov, crtež i sitna slova. */
export const plakat = (naslov: string, podnaslov: string, podloga: string, crtez: (g: G, w: number, h: number) => void): Crtac => (g, w, h) => {
  g.fillStyle = podloga;
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(w / 2, h * 0.5);
  crtez(g, w, h);
  g.restore();
  g.fillStyle = '#fdf6e4';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  stani(g, naslov, h * 0.12, w * 0.88, (v) => `700 ${v}px Arial,sans-serif`);
  g.fillText(naslov, w / 2, h * 0.13);
  stani(g, podnaslov, h * 0.07, w * 0.88, (v) => `700 ${v}px Arial,sans-serif`);
  g.fillText(podnaslov, w / 2, h * 0.9);
};

/** Otkucan dopis na oglasnoj ploči. */
export const dopis = (naslov: string, sjeme = 1): Crtac => (g, w, h, r) => {
  g.fillStyle = ['#fdf8ea', '#f3e7c8', '#e9eedd', '#f6ddd2'][sjeme % 4]!;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2b2622';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  stani(g, naslov, h * 0.12, w * 0.84, (v) => `700 ${v}px ${PISACA}`);
  g.fillText(naslov, w / 2, h * 0.15);
  g.fillStyle = '#6b6052';
  for (let y = h * 0.28; y < h * 0.76; y += h * 0.065)
    for (let x = w * 0.1; x < w * 0.88; ) {
      const d = r.od(w * 0.04, w * 0.16);
      g.fillRect(x, y, Math.min(d, w * 0.9 - x), h * 0.018);
      x += d + w * 0.025;
    }
  g.strokeStyle = '#4b3a8c';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(w * 0.74, h * 0.83, h * 0.09, 0, 7);
  g.stroke();
};

/** Ekran stare Windows mašine. */
export const ekran = (vrsta: 'pasijans' | 'tabela' | 'greska' | 'karta' | 'ucitava'): Crtac => (g, w, h, r) => {
  g.fillStyle = vrsta === 'pasijans' ? '#1c6b3f' : vrsta === 'greska' ? '#1b2f9c' : '#c9cdc6';
  g.fillRect(0, 0, w, h);
  if (vrsta === 'pasijans') {
    for (let i = 0; i < 7; i++)
      for (let k = 0; k <= i % 4; k++) {
        const x = w * (0.05 + i * 0.133);
        const y = h * (0.36 + k * 0.1);
        g.fillStyle = k === i % 4 ? '#fdfaf0' : '#2a4f9e';
        g.fillRect(x, y, w * 0.11, h * 0.3);
        g.strokeStyle = '#0006';
        g.strokeRect(x, y, w * 0.11, h * 0.3);
        if (k === i % 4) {
          g.fillStyle = i % 2 ? '#c5231b' : '#1b1b1b';
          g.font = `700 ${h * 0.12}px Arial`;
          g.fillText(['A', 'K', '7', 'Q', '3', 'J', '9'][i]!, x + 3, y + h * 0.13);
        }
      }
    g.fillStyle = '#fdfaf0';
    for (let i = 0; i < 4; i++) g.fillRect(w * (0.45 + i * 0.133), h * 0.05, w * 0.11, h * 0.26);
  } else if (vrsta === 'greska') {
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = `700 ${h * 0.13}px "Courier New",monospace`;
    g.fillText('SISTEM', w / 2, h * 0.36);
    g.fillText('NE RADI', w / 2, h * 0.54);
    g.font = `${h * 0.075}px "Courier New",monospace`;
    g.fillText('pritisnite bilo šta', w / 2, h * 0.76);
  } else if (vrsta === 'ucitava') {
    g.fillStyle = '#123a66';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = `700 ${h * 0.15}px Arial`;
    g.fillText('e-UPRAVA', w / 2, h * 0.36);
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.strokeRect(w * 0.12, h * 0.52, w * 0.76, h * 0.13);
    g.fillStyle = '#ffd35c';
    g.fillRect(w * 0.14, h * 0.545, w * 0.7, h * 0.08);
    g.fillStyle = '#cfe0f2';
    g.font = `${h * 0.09}px Arial`;
    g.fillText('učitavanje 99 %', w / 2, h * 0.84);
  } else {
    g.fillStyle = '#23417c';
    g.fillRect(0, 0, w, h * 0.1);
    g.fillStyle = '#fff';
    for (let y = 0.16; y < 0.95; y += 0.1)
      for (let x = 0.04; x < 0.95; x += 0.19) {
        g.fillStyle = r.n() > 0.86 ? '#ffd9a0' : '#ffffff';
        g.fillRect(w * x, h * y, w * 0.17, h * 0.08);
        g.fillStyle = '#4a4a4a';
        g.fillRect(w * (x + 0.02), h * (y + 0.03), w * r.od(0.04, 0.13), h * 0.022);
      }
  }
  g.fillStyle = '#ffffff14';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w * 0.5, 0);
  g.lineTo(w * 0.2, h);
  g.lineTo(0, h);
  g.fill();
};
