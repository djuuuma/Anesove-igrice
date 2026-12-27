import * as THREE from 'three';
import { hex, type Gradja } from './gradja';
import { NA_VJETRU } from './napolju';
import { tamnije } from './predmeti';
import { grudva } from './ravan';
import { cetvorougao, type T3 } from './uprava';

/** Dijelovi pročelja i ulice za zgrade uprave; mjere su u metrima, pročelje gleda prema +z. */
const I = new THREE.Matrix4();

export interface OpisOtvora {
  okvir: string;
  /** Koliko okvir viri oko otvora. */
  rub?: number;
  sjaj?: number;
  luk?: boolean;
  /** Boja sprosaka; bez nje je staklo u jednom komadu. */
  sprosci?: string;
  resetka?: string;
  klupica?: string;
  staklo?: readonly [string, string];
}

/** Prozor u okviru, s lukom ili bez njega; (x, y) je sredina dna otvora na ravni zida `z`. */
export function otvorUZidu(g: Gradja, x: number, y: number, w: number, h: number, z: number, o: OpisOtvora) {
  const r = o.rub ?? 0.16, X = w / 2, [s0, s1] = o.staklo ?? ['#33424f', '#7f97a8'];
  const oblik = (e: number, zz: number, boje: readonly [string, string]) => {
    const R = X + e, vrh = o.luk ? y + h - X : y + h + e, t: T3[] = [[x - R, y - e, zz], [x + R, y - e, zz]], b = [boje[0], boje[0]];
    if (o.luk) for (let k = 0; k <= 8; k++) t.push([x + Math.cos((k / 8) * Math.PI) * R, vrh + Math.sin((k / 8) * Math.PI) * R, zz]);
    else t.push([x + R, vrh, zz], [x - R, vrh, zz]);
    while (b.length < t.length) b.push(boje[1]);
    g.lice(t, b, I);
  };
  oblik(r, z + 0.02, [o.okvir, o.okvir]);
  oblik(0.03, z + 0.028, ['#3a3f45', '#23282e']);
  g.sjaj = o.sjaj ?? 0.3;
  oblik(-0.03, z + 0.036, [s0, s1]);
  g.sjaj = 0;
  if (o.sprosci) {
    const b = 0.07;
    g.lice(cetvorougao(x - b / 2, y, x + b / 2, y + h - 0.04, z + 0.045), o.sprosci);
    for (const q of [y + h * (o.luk ? 0.58 : 0.66), y]) g.lice(cetvorougao(x - X, q, x + X, q + b, z + 0.046), o.sprosci);
    for (const s of [-1, 1]) g.lice(cetvorougao(x + s * (X - b / 2) - b / 2, y, x + s * (X - b / 2) + b / 2, y + h - (o.luk ? X : 0), z + 0.046), o.sprosci);
  }
  if (o.resetka) {
    const n = Math.max(3, Math.round(w / 0.24));
    for (let i = 1; i < n; i++) g.lice(cetvorougao(x - X + (i / n) * w - 0.018, y, x - X + (i / n) * w + 0.018, y + h, z + 0.09), o.resetka);
    for (let i = 1; i < 5; i++) g.lice(cetvorougao(x - X, y + (i / 5) * h - 0.018, x + X, y + (i / 5) * h + 0.018, z + 0.092), o.resetka);
  }
  if (o.klupica) g.kutija(x, y - r - 0.06, z + 0.1, w + r * 2 + 0.16, 0.1, 0.24, o.klupica, undefined, { bez: 'z' });
}

/** Vijenac: redovi jedan iznad drugog, `[visina, koliko viri, boja]`. */
export function vijenac(g: Gradja, x0: number, x1: number, y: number, z: number, redovi: readonly (readonly [number, number, string])[]) {
  for (const [h, d, boja] of redovi) {
    g.kutija((x0 + x1) / 2, y, z + d / 2 - 0.01, x1 - x0 + d * 2, h, d + 0.02, boja, undefined, { bez: 'z' });
    y += h;
  }
}

/** Zid jednog polja (širina `W`) s otvorom ispod luka; `potkova` ga suzi pri dnu kao na maurskim lukovima. */
export function zidSLukom(g: Gradja, x: number, y0: number, y1: number, W: number, w: number, h: number, z: number, boja: string, potkova = 0) {
  const r = w / 2, yc = y0 + h - r, s = r * Math.cos(potkova), od = -potkova, d = Math.PI + 2 * potkova, n = 12;
  for (const k of [-1, 1]) g.lice(k < 0 ? cetvorougao(x - W / 2, y0, x - s, yc - r * Math.sin(potkova), z) : cetvorougao(x + s, y0, x + W / 2, yc - r * Math.sin(potkova), z), boja);
  // Od luka do ruba polja: prvo bočno, pa gore.
  const naRub = (a: number): T3 => {
    const c = Math.cos(a), q = Math.sin(a), k = Math.min(Math.abs(c) < 1e-4 ? 1e9 : W / 2 / Math.abs(c), q > 1e-4 ? (y1 - yc) / q : 1e9);
    return q <= 0 ? [x + Math.sign(c) * (W / 2), yc + q * r, z] : [x + c * k, yc + q * k, z];
  };
  const ugao = Math.atan2(y1 - yc, W / 2);
  const uglovi = [...Array.from({ length: n + 1 }, (_, k) => od + (k / n) * d), ugao, Math.PI - ugao].sort((a, b) => a - b);
  for (let k = 0; k < uglovi.length - 1; k++) {
    const a = uglovi[k]!, b = uglovi[k + 1]!;
    if (b - a < 1e-4) continue;
    g.lice([[x + Math.cos(a) * r, yc + Math.sin(a) * r, z], naRub(a), naRub(b), [x + Math.cos(b) * r, yc + Math.sin(b) * r, z]], boja);
  }
}

/** Prsten oko luka od klesanaca koji se smjenjuju; `d` je debljina, `od`–`do` uglovi. */
export function prsten(g: Gradja, x: number, yc: number, r: number, d: number, z: number, boje: readonly string[], n = 11, od = 0, doU = Math.PI, dubina = 0) {
  for (let k = 0; k < n; k++) {
    const a = od + (k / n) * (doU - od), b = od + ((k + 1) / n) * (doU - od), boja = boje[k % boje.length]!;
    const q = (u: number, R: number, zz: number): T3 => [x + Math.cos(u) * R, yc + Math.sin(u) * R, zz];
    g.lice([q(a, r, z), q(a, r + d, z), q(b, r + d, z), q(b, r, z)], boja);
    // Donja strana luka, da se vidi debljina zida.
    if (dubina) g.lice([q(a, r, z - dubina), q(a, r, z), q(b, r, z), q(b, r, z - dubina)], tamnije(boja, 0.8));
  }
}

/** Stub s bazom i kapitelom. */
export function stup(g: Gradja, x: number, y: number, z: number, h: number, r: number, boja: string, strana = 8) {
  const t = tamnije(boja, 0.86);
  g.obrtno(x, y, z, [[r * 1.6, 0, t], [r * 1.5, r * 0.9, boja], [r, r * 1.3, boja], [r * 0.9, h - r * 2.6, boja], [r * 1.1, h - r * 2.4, t], [r * 1.9, h - r * 0.5, boja], [r * 1.9, h, boja]], strana, undefined, true);
}

/** Popločan pravougaonik u dvije boje. */
export function ploce(g: Gradja, x0: number, x1: number, z0: number, z1: number, nx: number, nz: number, boje: readonly string[], y = 0.02) {
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * dx, z = z0 + j * dz;
    g.lice([[x, y, z + dz], [x + dx, y, z + dz], [x + dx, y, z], [x, y, z]], boje[(i * 7 + j * 5 + ((i * j) % 3)) % boje.length]!);
  }
}

/** Tlo pred zgradom: pločnik do ivičnjaka, cesta s isprekidanom crtom i prostor s druge strane. */
export function ulica(g: Gradja, o: { plocnik: string; cesta: string; preko: string; mrlje?: string; crta?: boolean; do?: number }) {
  const kraj = o.do ?? 46;
  g.lice([[-46, 0, 8.6], [46, 0, 8.6], [46, 0, -16], [-46, 0, -16]], o.plocnik);
  g.kutija(0, -0.12, 8.65, 92, 0.13, 0.22, '#b9b6ae', undefined, { bez: 'dzlr' });
  g.lice([[-46, -0.1, 14.4], [46, -0.1, 14.4], [46, -0.1, 8.7], [-46, -0.1, 8.7]], o.cesta);
  if (o.crta) for (let i = -8; i < 8; i++) g.lice([[i * 4, -0.09, 11.62], [i * 4 + 2, -0.09, 11.62], [i * 4 + 2, -0.09, 11.48], [i * 4, -0.09, 11.48]], '#e9e6dc');
  g.kutija(0, -0.12, 14.5, 92, 0.13, 0.22, '#b9b6ae', undefined, { bez: 'dzlr' });
  const a = hex(o.preko), b = hex(o.mrlje ?? tamnije(o.preko, 0.88));
  g.polje(18, 8, (u, v, q) => q.set(-40 + 80 * u, 0.02 + (o.mrlje ? 0.06 * Math.sin(u * 40 + v * 9) : 0), 14.6 + (kraj - 14.6) * v), (u, v, _p, c) => c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(u * 37 + v * 13) * Math.sin(v * 21 + u * 9)));
}

export interface OpisPadine {
  x: readonly [number, number];
  z: number;
  vrh(x: number): number;
  magla: number;
  /** Koliko se slika terena ponovi po metru. */
  gust: number;
  s: number;
  boje?: readonly [string, string];
  /** Krošnje po grebenu: boje, koliko ih je i koliko su velike. */
  krosnje?: readonly [readonly [string, string, string], number, number];
  dno?: number;
  dubina?: number;
}

/** Brdo iza zgrade, obloženo slikom terena. */
export function padina(g: Gradja, o: OpisPadine) {
  const [x0, x1] = o.x, dno = o.dno ?? 0, D = o.dubina ?? 16, gore = hex(o.boje?.[0] ?? '#ffffff'), dolje = hex(o.boje?.[1] ?? '#d4dcc8');
  g.magla = o.magla;
  g.polje(30, 7, (u, v, q) => {
    const x = x0 + (x1 - x0) * u, y = o.vrh(x);
    q.set(x, dno + (y - dno) * (1 - v), o.z + v * D + 2 * Math.sin(x * 0.12 + o.s) * v);
  }, (_u, v, _p, c) => c.copy(gore).lerp(dolje, v), (u, v) => [(x0 + (x1 - x0) * u) * o.gust + o.s, 1 - v * 0.9]);
  if (o.krosnje) {
    const [boje, kom, vel] = o.krosnje;
    for (let i = 0; i < kom; i++) {
      const x = x0 + ((i + 0.5 + 0.4 * Math.sin(i * 9.1)) / kom) * (x1 - x0), r = vel * (0.6 + 0.6 * Math.abs(Math.sin(i * 5.3)));
      grudva(g, x, o.vrh(x) + r * 0.2, o.z + 0.4, r, boje, 6, i);
    }
  }
  g.magla = 0;
}

/** Čempres: vitak i taman, malo se njiše. */
export function cempres(g: Gradja, x: number, z: number, h: number, sjeme = 0) {
  g.mice(NA_VJETRU, x, 0, z, (sjeme * 0.37) % 1, () => {
    g.obrtno(x, 0, z, [[0.02 * h, 0, '#5a4632'], [0.02 * h, 0.05 * h, '#5a4632'], [0.075 * h, 0.09 * h, '#1f3a26'], [0.1 * h, 0.34 * h, '#2c4f30'], [0.085 * h, 0.62 * h, '#38613a'], [0.04 * h, 0.88 * h, '#4d7a45'], [0, h, '#5d8a4e']], 9, undefined, true, sjeme);
  });
}

/** Ulična svjetiljka s nekoliko staklenih kugli ili fenjera na lukovima. */
export function kandelabar(g: Gradja, x: number, z: number, o: { h?: number; boja?: string; kugle?: boolean; krakova?: number } = {}) {
  const h = o.h ?? 4.2, boja = o.boja ?? '#23282c', n = o.krakova ?? 3;
  g.obrtno(x, 0, z, [[0.2, 0, boja], [0.2, 0.3, boja], [0.1, 0.5, boja], [0.07, 1.2, boja], [0.05, h, boja], [0.09, h + 0.05, boja]], 8, undefined, true);
  for (let k = 0; k < n; k++) {
    const a = n === 1 ? 0 : (k / n) * Math.PI * 2 + 0.3, R = n === 1 ? 0 : 0.55, q = x + Math.sin(a) * R, w = z + Math.cos(a) * R, y = h + (n === 1 ? 0.1 : 0.12);
    if (R) g.kutija(x + Math.sin(a) * R * 0.5, h - 0.05, z + Math.cos(a) * R * 0.5, Math.abs(Math.sin(a)) * R + 0.05, 0.05, Math.abs(Math.cos(a)) * R + 0.05, boja);
    g.sjaj = 0.8;
    g.obrtno(q, y, w, o.kugle ? [[0.06, 0, '#e9edf0'], [0.2, 0.12, '#f4f6f6'], [0.2, 0.26, '#fbfcfc'], [0, 0.38, '#ffffff']] : [[0.1, 0, '#cdd5d8'], [0.17, 0.4, '#e9eef0']], o.kugle ? 8 : 6, undefined, true);
    g.sjaj = 0;
    if (!o.kugle) g.obrtno(q, y + 0.4, w, [[0.23, 0, boja], [0.05, 0.2, boja], [0, 0.32, boja]], 6);
  }
}

/** Žbun ili cvjetna gredica od grudvi. */
export function zbun(g: Gradja, x: number, z: number, r: number, boje: readonly [string, string, string], kom = 4, y = 0) {
  for (let i = 0; i < kom; i++) grudva(g, x + Math.sin(i * 2.4) * r * 0.7, y + r * 0.55, z + Math.cos(i * 2.4) * r * 0.4, r * (0.6 + 0.25 * Math.sin(i * 3.7)), boje, 7, i, undefined, 1);
}
