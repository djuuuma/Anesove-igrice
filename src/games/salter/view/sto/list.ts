import { Rng } from '../../../../lib/rng';
import type { MjestoId, StanjePapira, TekstPapira } from '../../ugovor';
import { drvo, Slucaj } from '../alat/teksture';
import { crtajZastavu, type Stil } from '../prostor/crtezi';
import { crtajZid } from '../prostor/crtezi-mjesta';

/**
 * Crtanje velikih slika (list, otisak, zid, drvo) na platno. Bez DOM-a: isti kod radi u radniku
 * (`slike.radnik.ts`), pa pečatanje ne čeka na slova, a gdje radnika nema, na glavnoj niti.
 */

/** Platno na kojem je list nacrtan. */
export const PW = 760;
export const PH = 929;
/** Sredina mjesta za pečat (M. P.) na platnu. */
export const MP_X = 548;
export const MP_Y = 792;
/** Strana maske otiska. */
export const VEL = 512;
/** Grb na listu: sredina i visina; na masci otiska je kvadrat ove strane. */
export const GRB = { x: 84, y: 84, h: 88 } as const;
export const GRB_MASKE = 220;

export const PISACA = '"American Typewriter","Cutive Mono","Courier New",Courier,monospace';
export const RUKOPIS = '"Segoe Print","Bradley Hand","Noteworthy","Dancing Script","Comic Sans MS",cursive';
export const SERIF = 'Georgia,"Noto Serif","Times New Roman",serif';

type G = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Platno = HTMLCanvasElement | OffscreenCanvas;
export type Podloga = 'bijeli' | 'kalendar';

/** Niz slučajnih brojeva (isti kao `Slucaj` iz alata). */
export class Niz extends Rng {
  n(): number {
    return this.next();
  }
  od(a: number, b: number): number {
    return a + this.next() * (b - a);
  }
  iz<T>(niz: readonly T[]): T {
    return niz[Math.floor(this.next() * niz.length)]!;
  }
}

/** Platno u običnoj memoriji: pikseli se odmah čitaju, pa grafička kartica ne crta slova. */
function novoPlatno(w: number, h: number): [Platno, G] {
  const c = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(w, h);
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true }) as G];
}

/** Neutralan znak kad grba nema: brdo u štitu (nije stvarni grb). */
function znak(g: G, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-10, -12);
  g.lineTo(10, -12);
  g.lineTo(10, 2);
  g.quadraticCurveTo(9, 10, 0, 14);
  g.quadraticCurveTo(-9, 10, -10, 2);
  g.closePath();
  g.lineWidth = 1.8;
  g.stroke();
  g.beginPath();
  g.moveTo(-9, 4);
  g.lineTo(-3, -5);
  g.lineTo(1, 1);
  g.lineTo(4, -3);
  g.lineTo(9, 4);
  g.stroke();
  g.restore();
}

/** Vlakna, pregib i vodeni žig: isti za sve papire, pa se nacrta jednom. */
function crtajPodlogu(g: G, vrsta: Podloga, r: Niz) {
  const w = PW;
  const h = PH;
  const b = g.createLinearGradient(0, 0, w, h);
  b.addColorStop(0, vrsta === 'bijeli' ? '#fffaeb' : '#f6e6c4');
  b.addColorStop(1, vrsta === 'bijeli' ? '#f4ead2' : '#e8d3a6');
  g.fillStyle = b;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    g.strokeStyle = r.n() > 0.5 ? '#bfa97726' : '#ffffff80';
    g.lineWidth = r.od(0.5, 1.4);
    const x = r.n() * w;
    const y = r.n() * h;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + r.od(-9, 9), y + r.od(-5, 5), x + r.od(-18, 18), y + r.od(-8, 8));
    g.stroke();
  }
  if (vrsta === 'kalendar') {
    // Poleđina starog kalendara prosijava kroz papir.
    g.globalAlpha = 0.13;
    g.fillStyle = '#7a2b22';
    g.save();
    g.scale(-1, 1);
    g.font = `700 330px ${SERIF}`;
    g.textAlign = 'center';
    g.fillText('17', -w / 2, h * 0.6);
    g.font = `700 60px ${SERIF}`;
    g.fillText('MART 1994.', -w / 2, h * 0.24);
    g.restore();
    g.globalAlpha = 1;
  }
  // Pregib po sredini: tamna pa svijetla linija.
  const p = g.createLinearGradient(0, h / 2 - 22, 0, h / 2 + 22);
  p.addColorStop(0, '#a88b5600');
  p.addColorStop(0.48, '#a88b5633');
  p.addColorStop(0.5, '#ffffffaa');
  p.addColorStop(0.56, '#ffffff33');
  p.addColorStop(1, '#ffffff00');
  g.fillStyle = p;
  g.fillRect(0, h / 2 - 22, w, 44);
  // Tamniji rubovi od prstiju.
  for (const [x, y, q] of [[0, 0, 150], [w, h, 210], [w, 0, 120], [0, h, 170]] as const) {
    const s = g.createRadialGradient(x, y, 0, x, y, q);
    s.addColorStop(0, '#b0905a3a');
    s.addColorStop(1, '#b0905a00');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
  }
}

/** Najveći font (do `max`) kojim tekst stane u širinu. */
function stani(g: G, t: string, max: number, sirina: number, font: (v: number) => string) {
  g.font = font(max);
  const s = g.measureText(t).width;
  if (s > sirina) g.font = font(Math.floor((max * sirina) / s));
}

/** Redovi za potpis tri člana: osnovica na platnu (isti red ima `RED_POTPISA` u dvorani). */
const POTPISI_Y = [712, 793, 874] as const;

/** Izborna noć: kućice i ono što je birač u njih upisao. Ko je na listiću i kako se zove piše u tekstovima. */
function listic(g: G, t: TekstPapira, r: Niz) {
  const redovi = t.polja.slice(0, 4);
  const bira = Math.floor(r.n() * redovi.length);
  const kako = r.n();
  const plava = '#12307f';
  redovi.forEach(({ ime, vrijednost }, i) => {
    const y = 330 + i * 84;
    g.fillStyle = i % 2 ? '#d9cba455' : '#cdbb8c55';
    g.fillRect(40, y, PW - 80, 78);
    g.strokeStyle = '#2e261f';
    g.lineWidth = 4;
    g.strokeRect(62, y + 15, 48, 48);
    g.fillStyle = '#17120f';
    g.textAlign = 'left';
    stani(g, ime, 38, PW - 230, (v) => `700 ${v}px ${SERIF}`);
    g.fillText(ime, 136, y + (vrijednost ? 38 : 51));
    if (vrijednost) {
      g.fillStyle = '#5a5044';
      stani(g, vrijednost, 25, PW - 230, (v) => `italic ${v}px ${SERIF}`);
      g.fillText(vrijednost, 136, y + 66);
    }
    g.fillStyle = '#8d8272';
    g.textAlign = 'right';
    g.font = `700 30px ${PISACA}`;
    g.fillText(`${i + 1}.`, PW - 58, y + 49);
    if (i !== bira) return;
    // Većina stavi iks, neko kvačicu, a neko zaokruži cijeli red.
    g.strokeStyle = plava;
    g.lineWidth = 7;
    g.lineCap = g.lineJoin = 'round';
    g.save();
    g.translate(86, y + 39);
    g.rotate(r.od(-0.12, 0.12));
    g.beginPath();
    if (kako < 0.6) {
      g.moveTo(-27, -29);
      g.quadraticCurveTo(2, 4, 28, 27);
      g.moveTo(27, -32);
      g.quadraticCurveTo(-4, 2, -26, 30);
    } else if (kako < 0.85) {
      g.moveTo(-25, -4);
      g.quadraticCurveTo(-10, 8, -5, 25);
      g.quadraticCurveTo(8, -20, 38, -40);
    } else g.ellipse(250, 0, 318, 42, 0, 0.3, Math.PI * 2 + 0.5);
    g.stroke();
    g.restore();
  });
  // Crtični kod: niko ga nema čime očitati.
  g.fillStyle = '#17120f';
  for (let x = 56; x < 330; ) {
    const d = r.od(2, 9);
    g.fillRect(x, 742, d, 92);
    x += d + r.od(3, 8);
  }
}

/** Potpis podnosioca: svaki put drugačiji, uvijek nečitak. */
function potpis(g: G, r: Niz) {
  g.strokeStyle = '#8d8272';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(48, 862);
  g.lineTo(330, 862);
  g.stroke();
  g.fillStyle = '#453c33';
  g.font = `23px ${SERIF}`;
  g.fillText('potpis podnosioca', 189, 889);
  g.strokeStyle = '#1f3d92';
  g.lineWidth = 3.6;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  let sx = r.od(64, 90);
  g.moveTo(sx, 846);
  const slova = 3 + Math.floor(r.n() * 4);
  for (let i = 0; i < slova; i++) {
    const v = r.od(26, i ? 58 : 92);
    const nx = sx + r.od(24, 44);
    g.bezierCurveTo(sx + 6, 846 - v, sx + r.od(20, 34), 846 - v * r.od(0.5, 1.1), nx - 8, 846 + r.od(-4, 9));
    g.quadraticCurveTo(nx - 2, 846 - v * 0.4, nx, 846 + r.od(-12, 4));
    sx = nx;
  }
  if (r.n() > 0.4) g.quadraticCurveTo(sx - 70, 872, sx - r.od(100, 170), 866);
  g.stroke();
}

/** Nacrta papir: zaglavlje, naslov, polja pisana rukom, potpis i mjesto pečata. */
function crtajList(g: G, t: TekstPapira, p: StanjePapira, crtajGrb: () => void) {
  const r = new Niz(p.sjeme * 7 + 3);
  const crna = '#17120f';
  const saglasnost = p.vrsta === 'saglasnost';
  g.textBaseline = 'alphabetic';
  g.strokeStyle = g.fillStyle = crna;
  // Državni papiri nose zastavu, a ne grb mjesta u kojem se pečataju.
  if (p.vrsta) {
    g.save();
    g.translate(40, 48);
    crtajZastavu(g as CanvasRenderingContext2D, 92, 62);
    g.restore();
    g.lineWidth = 1.5;
    g.strokeRect(40, 48, 92, 62);
  } else crtajGrb();
  g.strokeStyle = g.fillStyle = crna;
  g.textAlign = 'left';
  g.font = `700 29px ${SERIF}`;
  g.fillText('Bosna i Hercegovina', 142, 74);
  stani(g, t.zaglavlje, 26, 400, (v) => `${v}px ${SERIF}`);
  g.fillText(t.zaglavlje, 142, 108);
  g.textAlign = 'right';
  g.font = `700 27px ${PISACA}`;
  g.save();
  g.translate(PW - 40, 74);
  g.rotate(r.od(-0.02, 0.02));
  g.fillText(t.broj, 0, 0);
  g.restore();
  g.fillStyle = '#3a332c';
  g.fillRect(40, 142, PW - 80, 3);
  g.fillRect(40, 149, PW - 80, 1.5);

  // Naslov otkucan mašinom: slova malo skaču i dvaput su udarena.
  g.fillStyle = crna;
  g.textAlign = 'center';
  stani(g, t.naslov, 86, PW - 120, (v) => `700 ${v}px ${PISACA}`);
  g.fillText(t.naslov, PW / 2, 236);
  g.globalAlpha = 0.35;
  g.fillText(t.naslov, PW / 2 + 1.6, 237);
  g.globalAlpha = 1;
  let y = 236;
  for (const red of t.podnaslov.slice(0, 2)) {
    y += 47;
    stani(g, red, 41, PW - 90, (v) => `${v}px ${SERIF}`);
    g.fillText(red, PW / 2, y);
  }

  const polja = p.vrsta === 'listic' ? [] : t.polja.slice(0, 4);
  if (p.vrsta === 'listic') listic(g, t, r);
  y = 382;
  const korak = polja.length > 3 ? 68 : 76;
  for (const { ime, vrijednost } of polja) {
    g.textAlign = 'left';
    g.fillStyle = '#2e261f';
    stani(g, `${ime}:`, 32, 200, (v) => `700 ${v}px ${PISACA}`);
    g.fillText(`${ime}:`, 44, y);
    g.fillStyle = '#8d8272';
    for (let x = 240; x < PW - 44; x += 9) g.fillRect(x, y + 8, 4.5, 2);
    g.fillStyle = '#12307f';
    g.save();
    g.translate(248, y + r.od(-3, 1));
    g.rotate(r.od(-0.014, 0.008));
    stani(g, vrijednost, 45, PW - 296, (v) => `700 ${v}px ${RUKOPIS}`);
    g.fillText(vrijednost, 0, 0);
    g.restore();
    y += korak;
  }

  // Sitna slova koja niko ne čita.
  g.fillStyle = '#6b6052';
  for (let i = 0; i < (p.vrsta === 'listic' || (saglasnost && t.napomena) ? 0 : 2); i++)
    for (let x = 44; x < (i ? 340 : PW - 60); ) {
      const d = r.od(16, 66);
      g.fillRect(x, y - 14 + i * 21, d, 4);
      x += d + 9;
    }

  // Mjesto pečata.
  g.strokeStyle = '#a2957d';
  g.fillStyle = '#a2957d';
  g.lineWidth = 2.4;
  g.setLineDash([9, 8]);
  g.beginPath();
  g.arc(MP_X, MP_Y, 112, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.textAlign = 'center';
  g.font = `30px ${SERIF}`;
  g.fillText('M. P.', MP_X, MP_Y + 10);

  if (saglasnost) {
    // Tri prazna reda čekaju tri potpisa.
    g.fillStyle = '#8d8272';
    for (const yy of POTPISI_Y) g.fillRect(44, yy, 366, 2.5);
    g.fillStyle = '#6b6052';
    g.font = `20px ${SERIF}`;
    for (const yy of POTPISI_Y) g.fillText('član Predsjedništva', 227, yy + 22);
  } else if (!p.vrsta) potpis(g, r);

  if (t.napomena) {
    // Dopisano crvenom olovkom, preko svega.
    g.save();
    g.translate(56, saglasnost ? 632 : 742);
    g.rotate(-0.045);
    g.fillStyle = g.strokeStyle = '#b3261e';
    g.textAlign = 'left';
    g.globalAlpha = 0.88;
    const rijeci = t.napomena.split(' ');
    const redovi: string[] = [];
    g.font = `700 33px ${RUKOPIS}`;
    for (const w of rijeci) {
      const z = redovi[redovi.length - 1];
      if (z !== undefined && g.measureText(`${z} ${w}`).width < 352) redovi[redovi.length - 1] = `${z} ${w}`;
      else redovi.push(w);
    }
    redovi.slice(0, 2).forEach((w, i) => {
      stani(g, w, 33, 356, (v) => `700 ${v}px ${RUKOPIS}`);
      g.fillText(w, 0, (i - redovi.length + 1) * 40);
    });
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-4, 14);
    g.quadraticCurveTo(150, 4, 330, 13);
    g.stroke();
    g.restore();
  }
  if (p.jezik) {
    // Tri verzije istog papira: savijen ugao s oznakom jezika.
    const j = { bs: ['BOS', '#2f5d8c'], hr: ['HRV', '#8c2f2a'], sr: ['СРП', '#3f6b45'] }[p.jezik];
    g.save();
    g.translate(PW, PH);
    g.fillStyle = j[1]!;
    g.beginPath();
    g.moveTo(0, -150);
    g.lineTo(0, 0);
    g.lineTo(-150, 0);
    g.fill();
    g.rotate(-Math.PI / 4);
    g.fillStyle = '#fffaeb';
    g.textAlign = 'center';
    g.font = `700 36px ${SERIF}`;
    g.fillText(j[0]!, 0, -28);
    g.restore();
  }
  const q = r.n();
  if (q < 0.34) {
    // Mrlja od fildžana.
    const x = r.od(470, 690);
    const yy = r.od(180, 330);
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = `rgba(122,74,30,${0.1 + i * 0.05})`;
      g.lineWidth = 11 - i * 4;
      g.beginPath();
      g.arc(x, yy, 58 + i * 1.5, r.od(0, 1), r.od(4.6, 6.1));
      g.stroke();
    }
    g.fillStyle = 'rgba(122,74,30,.16)';
    g.beginPath();
    g.arc(x - 78, yy + 40, 7, 0, 7);
    g.arc(x - 94, yy + 26, 3.6, 0, 7);
    g.fill();
  }
  if (q > 0.55) {
    // Spajalica.
    const x = r.iz([120, 380, 620]);
    g.save();
    g.translate(x, 2);
    g.rotate(r.od(-0.12, 0.12));
    for (const [c, dx, w] of [['#00000033', 3, 6], ['#7f878a', 0, 5.5], ['#e9eeef', -1, 1.8]] as const) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(dx - 13, -4);
      g.lineTo(dx - 13, 66);
      g.arc(dx, 66, 13, Math.PI, 0, true);
      g.lineTo(dx + 13, 14);
      g.arc(dx + 3, 14, 10, 0, Math.PI, true);
      g.lineTo(dx - 7, 54);
      g.stroke();
    }
    g.restore();
  }
}

/**
 * Otisak kao maska (bijelo = tinta). Oko grba uvijek piše „ŠALTER · ANESOVE IGRICE · <MJESTO>“, nikad
 * tekst pravog službenog pečata (plan §2). `puna` = pečat s tintom: gušći, oštriji i s kapljicama.
 */
function crtajMasku(g: G, ime: string, grb: Platno | null, puna: boolean, r: Niz) {
  const w = VEL;
  const h = VEL;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  const R = w * 0.45;
  g.strokeStyle = g.fillStyle = '#fff';
  const prsten = (rr: number, d: number) => {
    g.lineWidth = d;
    g.beginPath();
    g.arc(0, 0, rr, 0, Math.PI * 2);
    g.stroke();
  };
  prsten(R, 11);
  prsten(R * 0.91, 4);
  prsten(R * 0.61, 4);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const t = `ŠALTER · ANESOVE IGRICE · ${ime} · `;
  g.font = `700 ${Math.min(46, 1450 / t.length)}px "Arial Narrow",Arial,"Roboto Condensed",sans-serif`;
  for (let i = 0; i < t.length; i++) {
    g.save();
    g.rotate((i / t.length) * Math.PI * 2);
    g.fillText(t[i]!, 0, -R * 0.755);
    g.restore();
  }
  if (grb) g.drawImage(grb, -R * 0.42, -R * 0.52, R * 0.84, R * 0.84);
  else znak(g, 0, -R * 0.08, 6.4);
  g.font = '700 38px Arial,sans-serif';
  g.fillText('1', 0, R * 0.46);
  // Nejednaka tinta: sitne rupe, vlakna papira i slabiji rub na jednoj strani.
  g.fillStyle = g.strokeStyle = '#000';
  const rupa = puna ? 900 : 3400;
  for (let i = 0; i < rupa; i++) {
    g.globalAlpha = r.od(0.1, puna ? 0.45 : 0.85);
    g.beginPath();
    g.arc(r.od(-R, R) * 1.05, r.od(-R, R) * 1.05, r.od(0.5, puna ? 1.8 : 2.8), 0, 7);
    g.fill();
  }
  for (let i = 0; i < (puna ? 40 : 160); i++) {
    g.globalAlpha = r.od(0.15, 0.5);
    g.lineWidth = r.od(0.6, 1.8);
    const x = r.od(-R, R);
    const y = r.od(-R, R);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + r.od(-20, 20), y + r.od(-8, 8), x + r.od(-34, 34), y + r.od(-14, 14));
    g.stroke();
  }
  g.globalAlpha = 1;
  if (!puna) {
    const l = g.createLinearGradient(-R, -R * 0.8, R, R * 0.9);
    l.addColorStop(0, '#000000b8');
    l.addColorStop(0.32, '#00000000');
    l.addColorStop(0.86, '#00000000');
    l.addColorStop(1, '#00000070');
    g.fillStyle = l;
    g.fillRect(-w / 2, -h / 2, w, h);
  } else {
    // Višak tinte: razmazan rub i kapljice.
    g.strokeStyle = g.fillStyle = '#fff';
    g.globalAlpha = 0.4;
    g.lineWidth = 9;
    g.beginPath();
    g.arc(3, 4, R * 1.02, 0.3, 1.9);
    g.stroke();
    g.globalAlpha = 0.9;
    for (let i = 0; i < 16; i++) {
      const a = r.od(0, 6.28);
      const d = R * r.od(1.04, 1.1);
      g.beginPath();
      g.arc(Math.cos(a) * d, Math.sin(a) * d, r.od(1.5, 5), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }
}

/** Grb mjesta, već rasterizovan na glavnoj niti (radnik ne može otvoriti SVG). */
export interface GrbPikseli {
  /** Isječak lista s grbom, u pikselima platna. */
  list: ImageData;
  x: number;
  y: number;
  maska: ImageData;
}

/** Jedna narudžba; radnik vrati piksele s istim brojem `id`. */
export type Posao =
  | { sta: 'list'; id: number; tekst: TekstPapira | null; papir: StanjePapira | null; podloga: Podloga }
  | { sta: 'otisak'; id: number; ime: string; puna: boolean }
  | { sta: 'zid'; id: number; mjesto: MjestoId; stil: Stil; v: number }
  | { sta: 'drvo'; id: number; koje: number; v: number };

/** Lamperija, orah, sto i staro drvo. */
export const DRVO = [
  drvo('#a06a3d', '#6a3d20', 170, 1), drvo('#c98a58', '#6b3517', 110, 1), drvo('#8a5530', '#4a2814', 260, 4), drvo('#8d7a62', '#463528', 300, 5),
] as const;

/** Sve što crta: pamti podloge i grb, a vraća gole piksele (RGBA, prvi red je gore). */
export class Slikar {
  private g: G;
  private w: number;
  private h: number;
  private podloge = new Map<Podloga, Platno>();
  private grb: { list: Platno; x: number; y: number; maska: Platno } | null = null;

  constructor(private k: number) {
    this.w = Math.round(PW * k);
    this.h = Math.round(PH * k);
    this.g = novoPlatno(this.w, this.h)[1];
  }

  postaviGrb(p: GrbPikseli | null) {
    this.grb = null;
    if (!p) return;
    const [list, g] = novoPlatno(p.list.width, p.list.height);
    g.putImageData(p.list, 0, 0);
    // Otisak ima jednu boju: tamni dijelovi grba su puna tinta, svijetli slaba.
    const [maska, m] = novoPlatno(p.maska.width, p.maska.height);
    const d = p.maska.data;
    for (let i = 0; i < d.length; i += 4) {
      const sv = (d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11) / 255;
      d[i + 3] = d[i + 3]! * Math.min(1, Math.max(0.05, 1.25 - sv * 1.25));
      d[i] = d[i + 1] = d[i + 2] = 255;
    }
    m.putImageData(p.maska, 0, 0);
    this.grb = { list, x: p.x, y: p.y, maska };
  }

  private podloga(v: Podloga): Platno {
    let c = this.podloge.get(v);
    if (!c) {
      const [p, g] = novoPlatno(PW, PH);
      crtajPodlogu(g, v, new Niz(7));
      this.podloge.set(v, (c = p));
    }
    return c;
  }

  nacrtaj(z: Posao): Uint8Array {
    switch (z.sta) {
      case 'list': return this.list(z.tekst, z.papir, z.podloga);
      case 'otisak': return this.otisak(z.ime, z.puna);
      case 'zid': return this.kvadrat(z.v, (g) => crtajZid(z.mjesto, z.stil, g, 1024, 1024, new Niz(7)));
      case 'drvo': return this.kvadrat(z.v, (g) => DRVO[z.koje]!(g as CanvasRenderingContext2D, 1024, 1024, new Slucaj(7)));
    }
  }

  /** Slika 1024 × 1024, umanjena na `v`. */
  private kvadrat(v: number, crtaj: (g: G) => void): Uint8Array {
    const g = novoPlatno(v, v)[1];
    g.scale(v / 1024, v / 1024);
    crtaj(g);
    return new Uint8Array(g.getImageData(0, 0, v, v).data.buffer);
  }

  /** `t` = null: prazan list. */
  private list(t: TekstPapira | null, p: StanjePapira | null, v: Podloga): Uint8Array {
    const g = this.g;
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(this.podloga(v), 0, 0);
    if (t && p)
      crtajList(g, t, p, () => {
        const b = this.grb;
        if (!b) return znak(g, GRB.x, GRB.y - GRB.h * 0.04, GRB.h / 27);
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(b.list, b.x, b.y);
        g.restore();
      });
    return new Uint8Array(g.getImageData(0, 0, this.w, this.h).data.buffer);
  }

  /** Jedan bajt po pikselu: koliko je tu tinte. */
  private otisak(ime: string, puna: boolean): Uint8Array {
    const g = novoPlatno(VEL, VEL)[1];
    crtajMasku(g, ime, this.grb?.maska ?? null, puna, new Niz(puna ? 19 : 7));
    const d = g.getImageData(0, 0, VEL, VEL).data;
    const o = new Uint8Array(VEL * VEL);
    for (let i = 0; i < o.length; i++) o[i] = d[i * 4]!;
    return o;
  }
}
