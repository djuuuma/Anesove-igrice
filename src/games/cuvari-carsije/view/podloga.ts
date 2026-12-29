/**
 * Slike odozgo, nacrtane iz podataka mape: naslikano tlo (kamen, trava, zemlja, sokaci, sjena uz
 * zidove), mapa svjetla (gdje noću pada svjetlo fenjera i prozora) i sličica mape za meni.
 * Zamućenje se radi smanjivanjem i povećavanjem cijelog sloja: `ctx.filter` u Safariju nije pouzdan, a
 * zamućenje po kući je stotinama puta sporije.
 */
import * as THREE from 'three';
import type { Mapa, Tacka } from '../maps/types';
import { hsh } from './kit';
import { U } from './materijal';
import { cumOf, tackaNa } from './oblici';

type C2 = CanvasRenderingContext2D;
/** Dio svijeta koji pokriva slika (m). */
interface Okvir { x: number; z: number; w: number; h: number }

export const okvirMape = (m: Mapa): Okvir => {
  const v = m.vidljivo;
  return { x: v.minx - 70, z: v.minz - 110, w: v.maxx - v.minx + 140, h: v.maxz - v.minz + 175 };
};

function platno(w: number, h: number): [HTMLCanvasElement, C2] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}
/** Crtaj u metrima mape. */
const uMetrima = (g: C2, o: Okvir) => g.setTransform(g.canvas.width / o.w, 0, 0, g.canvas.height / o.h, (-o.x * g.canvas.width) / o.w, (-o.z * g.canvas.height) / o.h);

const put = (g: C2, p: Tacka[]) => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); };
const poligon = (g: C2, p: Tacka[], boja: string, rub = 0) => { put(g, p); g.closePath(); g.fillStyle = boja; g.fill(); if (rub) { g.strokeStyle = boja; g.lineWidth = rub; g.lineJoin = 'round'; g.stroke(); } };
const linija = (g: C2, p: Tacka[], w: number, boja: string) => { put(g, p); g.strokeStyle = boja; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };

/** Zamuti cijelo platno: `koraka` puta ga prepolovi, pa isto toliko puta udvostruči. */
function zamuti(c: HTMLCanvasElement, koraka: number): HTMLCanvasElement {
  const nivoi: HTMLCanvasElement[] = [c];
  for (let i = 0; i < koraka; i++) { const a = nivoi[i], [b, g] = platno(a.width / 2, a.height / 2); g.drawImage(a, 0, 0, b.width, b.height); nivoi.push(b); }
  let sad = nivoi[koraka];
  for (let i = koraka - 1; i >= 0; i--) { const [b, g] = platno(nivoi[i].width, nivoi[i].height); g.imageSmoothingQuality = 'high'; g.drawImage(sad, 0, 0, b.width, b.height); sad = b; }
  return sad;
}
/** Nacrtaj sloj na pomoćno platno upola manje rezolucije, zamuti ga i stavi preko slike. */
function mekiSloj(g: C2, o: Okvir, koraka: number, crtaj: (h: C2) => void, nacin: GlobalCompositeOperation = 'source-over', alfa = 1) {
  const [c, h] = platno(g.canvas.width / 2, g.canvas.height / 2);
  uMetrima(h, o); crtaj(h);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alfa; g.globalCompositeOperation = nacin;
  g.drawImage(zamuti(c, koraka), 0, 0, g.canvas.width, g.canvas.height);
  g.restore();
}

/** Mekane okrugle mrlje jedne boje (jedna sličica se samo razvlači: brže od preliva po mrlji). */
const cetkice = new Map<string, HTMLCanvasElement>();
function mrlja(g: C2, x: number, z: number, r: number, boja: string, alfa: number) {
  let c = cetkice.get(boja);
  if (!c) {
    const [k, h] = platno(64, 64); const s = h.createRadialGradient(32, 32, 0, 32, 32, 32);
    s.addColorStop(0, boja); s.addColorStop(0.55, `${boja}88`); s.addColorStop(1, `${boja}00`); h.fillStyle = s; h.fillRect(0, 0, 64, 64);
    c = k; cetkice.set(boja, c);
  }
  g.globalAlpha = alfa; g.drawImage(c, x - r, z - r, r * 2, r * 2); g.globalAlpha = 1;
}

export const BOJA_TRAVE = '#7f9a52';

/** Tlo mape: `sitnice` = i mrlje i sjena (za sličicu u meniju ne treba). */
function slikajTlo(g: C2, m: Mapa, o: Okvir) {
  const PW = m.sirinaPuta;
  uMetrima(g, o);
  // kamen: topla osnova s mrljama
  g.fillStyle = '#cbb996'; g.fillRect(o.x, o.z, o.w, o.h);
  for (let i = 0; i < 620; i++) mrlja(g, o.x + hsh(i + 9) * o.w, o.z + hsh(i + 9.5) * o.h, 3 + hsh(i) * 11, ['#e4d4b2', '#ab9877', '#bda482', '#d6c2a0'][i % 4], 0.3);
  // trava svuda gdje nema kuća, sokaka, puta ni trga
  mekiSloj(g, o, 1, (h) => {
    h.fillStyle = BOJA_TRAVE; h.fillRect(o.x, o.z, o.w, o.h);
    for (let i = 0; i < 900; i++) mrlja(h, o.x + hsh(i) * o.w, o.z + hsh(i + 0.5) * o.h, 3 + hsh(i + 3) * 11, ['#64853f', '#97ad62', '#a9a968', '#577a3a', '#8aa257'][i % 5], 0.42);
    mekiSloj(h, o, 3, (k) => {
      const c = '#000';
      for (const b of m.zgrade) poligon(k, b.p, c, 6.5);
      for (const u of m.ulice) linija(k, u.p, u.w + 7, c);
      for (const p of m.putevi) linija(k, p.tacke, PW + 15, c);
      for (const zn of m.znamenitosti) { k.fillStyle = c; k.beginPath(); k.arc(zn.x, zn.z, zn.r ? 24 : 17, 0, 7); k.fill(); }
      for (const r of m.rijeka) linija(k, r, m.sirinaRijeke + 13, c);
    }, 'destination-out');
  });
  // drveće: busen trave i zemlja oko stabla
  for (const [x, z, s] of m.drvece) {
    for (let k = 0; k < 7; k++) mrlja(g, x + (hsh(x + k) - 0.5) * 6, z + (hsh(z + k) - 0.5) * 6, 3.4 * s, k % 2 ? '#6f8f47' : '#8aa658', 0.7);
    mrlja(g, x, z, 2.2, '#6b5236', 0.9);
  }
  // sokaci i trotoari
  for (const u of m.ulice) linija(g, u.p, u.w + 1, '#a8977b');
  for (const u of m.ulice) linija(g, u.p, u.w, '#d9caac');
  for (const u of m.ulice) linija(g, u.p, u.w * 0.4, 'rgba(236,224,198,.5)');
  for (const p of m.putevi) linija(g, p.tacke, PW + 6, '#d3c3a4');
  for (const r of m.rijeka) linija(g, r, m.sirinaRijeke + 9, '#b3a68e');
  // prema rubu slike sve prelazi u travu, kao obronak oko nje
  mekiSloj(g, o, 4, (h) => {
    const r = 26; h.fillStyle = BOJA_TRAVE;
    h.fillRect(o.x, o.z, o.w, r); h.fillRect(o.x, o.z + o.h - r, o.w, r); h.fillRect(o.x, o.z, r, o.h); h.fillRect(o.x + o.w - r, o.z, r, o.h);
  });
  // sjena uz zidove, ispod drveća i uz put (kontakt s tlom)
  mekiSloj(g, o, 2, (h) => {
    for (const b of m.zgrade) poligon(h, b.p, 'rgba(48,32,42,.85)', 3.6);
    for (const p of m.putevi) linija(h, p.tacke, PW + 2.6, 'rgba(56,40,36,.7)');
    for (const [x, z, s] of m.drvece) mrlja(h, x, z, 4.6 * s, '#2c2a30', 0.55);
    for (const [x, z] of m.fenjeri) mrlja(h, x, z, 1.4, '#2c2030', 0.8);
  }, 'source-over', 0.72);
}

export function teksturaTla(m: Mapa, velicina = 2048): THREE.CanvasTexture {
  const o = okvirMape(m), [c, g] = platno(velicina, velicina);
  slikajTlo(g, m, o);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false;
  return t;
}

/** Mapa svjetla i zrno: postavi ih za sve sjenčare (`U`). */
export function pripremiSvjetlo(m: Mapa): THREE.Texture[] {
  const o = okvirMape(m), v = m.vidljivo;
  U.uOkvir.value.set(o.x, o.z, 1 / o.w, 1 / o.h);
  U.uVidljivo.value.set(v.minx, v.minz, v.maxx, v.maxz);
  const [c, g] = platno(1024, 1024);
  uMetrima(g, o);
  g.fillStyle = '#000'; g.fillRect(o.x, o.z, o.w, o.h); g.globalCompositeOperation = 'lighter';
  for (const b of m.zgrade) b.p.forEach((a, i) => {
    const d = b.p[(i + 1) % b.p.length], l = Math.hypot(d[0] - a[0], d[1] - a[1]);
    for (let s = 1.5; s < l; s += 3) if (hsh(a[0] * 7 + s) > 0.35) mrlja(g, a[0] + ((d[0] - a[0]) * s) / l, a[1] + ((d[1] - a[1]) * s) / l, 5.5, '#ff9a3c', 0.3);
  });
  for (const [x, z] of m.fenjeri) { mrlja(g, x, z, 21, '#ffb055', 0.72); mrlja(g, x, z, 7.5, '#ffe0a0', 0.6); }
  const sjaj = new THREE.CanvasTexture(c);
  sjaj.colorSpace = THREE.SRGBColorSpace; sjaj.flipY = false;
  U.uSjaj.value = sjaj;

  // crveno: kamene ploče; zeleno: oblaci (oba se ponavljaju bez ruba)
  const [zc, zg] = platno(512, 512);
  zg.fillStyle = '#800000'; zg.fillRect(0, 0, 512, 512);
  const R = 8;
  for (let j = 0; j < R; j++) {
    const n = 6, y = (j * 512) / R;
    for (let i = -1; i <= n; i++) {
      const w = 512 / n, x = i * w + (j % 2) * w * 0.5, s = Math.round(96 + hsh(((i + n) % n) * 31 + j * 7) * 84);
      zg.fillStyle = `rgb(${s},0,0)`; zg.beginPath(); zg.roundRect(x + 2, y + 2, w - 4, 512 / R - 4, 9); zg.fill();
      zg.fillStyle = `rgba(${s + 60},0,0,.3)`; zg.beginPath(); zg.roundRect(x + 5, y + 4, w - 12, 14, 7); zg.fill();
    }
  }
  zg.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const x = hsh(i + 1) * 512, y = hsh(i + 2.5) * 512, r = 50 + hsh(i + 4) * 90;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) mrlja(zg, x + ox, y + oy, r, '#00a000', 0.55);
  }
  const zrno = new THREE.CanvasTexture(zc);
  zrno.wrapS = zrno.wrapT = THREE.RepeatWrapping; zrno.anisotropy = 4;
  U.uZrno.value = zrno;
  return [sjaj, zrno];
}

const sliciceMapa = new Map<string, string>();
const BOJA_ZNAMENITOSTI: Record<string, string> = { vijecnica: '#7c8f8a', 'sahat-kula': '#e6dabd' };
/** Već nacrtana sličica mape, ako je ima (mapa se u meniju učitava naknadno). */
export const gotovaSlicica = (id: string): string | undefined => sliciceMapa.get(id);
/** Sličica mape za meni: ulice, kuće, put i rijeka odozgo, kao na karti. */
export function slicicaMape(m: Mapa, w = 240, h = 150): string {
  const ima = sliciceMapa.get(m.id);
  if (ima) return ima;
  const v = m.vidljivo, sir = v.maxx - v.minx, o: Okvir = { x: v.minx, z: 0, w: sir, h: (sir * h) / w };
  // isječak oko onoga po čemu se mapa prepozna (bezistan, Vijećnica, račva), inače oko sredine puta
  const p = m.putevi[0], dio = p.natkriveno?.[0] ?? p.racva, vij = m.zgrade.find((b) => b.vrsta === 'vijecnica');
  const q = dio && tackaNa(p.tacke, cumOf(p.tacke), (dio[0] + dio[1]) / 2);
  const sr: Tacka = vij ? [0, vij.p.reduce((s, k) => s + k[1], 0) / vij.p.length] : q ? [q.x, q.z] : p.tacke[Math.round(p.tacke.length * 0.55)];
  o.z = Math.min(v.maxz - o.h, Math.max(v.minz, sr[1] - o.h / 2));
  const [c, g] = platno(w * 2, h * 2);
  uMetrima(g, o);
  g.fillStyle = '#cdbb98'; g.fillRect(o.x, o.z, o.w, o.h);
  for (const [x, z, s] of m.drvece) mrlja(g, x, z, 7 * s, '#7f9a52', 0.9);
  for (const u of m.ulice) linija(g, u.p, u.w, '#e0d2b4');
  for (const r of m.rijeka) { linija(g, r, m.sirinaRijeke + 5, '#a89a80'); linija(g, r, m.sirinaRijeke, '#3f8590'); linija(g, r, m.sirinaRijeke * 0.35, 'rgba(160,215,215,.35)'); }
  for (const q of m.putevi) { linija(g, q.tacke, m.sirinaPuta + 2.4, '#e9dcc0'); linija(g, q.tacke, m.sirinaPuta, '#8d8172'); }
  for (const b of m.zgrade) { g.save(); g.translate(1.6, 2.2); poligon(g, b.p, 'rgba(40,24,30,.45)'); g.restore(); }
  m.zgrade.forEach((b, i) => {
    poligon(g, b.p, b.vrsta ? BOJA_ZNAMENITOSTI[b.vrsta] ?? '#8d9aa0' : ['#c96a48', '#d9794f', '#b95f42', '#cf7a56'][i % 4]);
    if (b.vrsta === 'vijecnica') { linija(g, [...b.p, b.p[0]], 1.4, '#e9bd62'); g.fillStyle = '#8fc4c6'; g.beginPath(); g.arc(sr[0] + b.p.reduce((s, k) => s + k[0], 0) / b.p.length, sr[1], 7, 0, 7); g.fill(); g.strokeStyle = '#f4e8ca'; g.lineWidth = 0.9; g.stroke(); }
    if (b.krov) { // sljeme
      const [cx, cz, ux, uz, a, q] = b.krov, e = Math.max(0, a - q);
      linija(g, [[cx - ux * e, cz - uz * e], [cx + ux * e, cz + uz * e]], 0.7, 'rgba(255,225,190,.75)');
    }
  });
  // bezistan: olovni svod iznad puta
  for (const { tacke, natkriveno } of m.putevi) for (const [od, doo] of natkriveno ?? []) {
    const d = cumOf(tacke), k = tacke.filter((_, i) => d[i] >= od && d[i] <= doo);
    linija(g, k, 16.4, '#e6dabd'); linija(g, k, 14, '#87939a'); linija(g, k, 4.5, '#a7b3b8');
    for (let s = od; s <= doo; s += 12) { const a = tackaNa(tacke, d, s), b = tackaNa(tacke, d, s + 1), nx = -(b.z - a.z) * 7.4, nz = (b.x - a.x) * 7.4; linija(g, [[a.x - nx, a.z - nz], [a.x + nx, a.z + nz]], 0.9, '#e6dabd'); }
  }
  for (const [x, z, s] of m.drvece) { mrlja(g, x + 1, z + 1.5, 3.8 * s, '#2c3020', 0.6); g.fillStyle = '#6f9345'; g.beginPath(); g.arc(x, z, 2.5 * s, 0, 7); g.fill(); g.fillStyle = '#8fb158'; g.beginPath(); g.arc(x - 0.6, z - 0.8, 1.4 * s, 0, 7); g.fill(); }
  const url = c.toDataURL('image/jpeg', 0.86);
  sliciceMapa.set(m.id, url);
  return url;
}
