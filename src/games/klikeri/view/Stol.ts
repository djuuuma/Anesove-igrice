/**
 * Teren na ekranu, isti za partiju i izazove: kotrljanje, letovi klikera (na crtu, u red osvojenih), nišan povlačenjem
 * i prašina krede. Pravila ne zna; ekran mu kaže kad se smije nišaniti i šta je udarac.
 */
import { KORAK, korak, miruju, type Sudar, type Teren, type Tijelo } from '../logic/fizika';
import { CRTA_Y, naCrti, R_IGRACA } from '../logic/partija';
import { brzina, odPovlacenja, type Udarac } from '../logic/udarac';
import type { Vrsta } from '../vrste';
import { kotrljaj, okret, type Crtani } from './crtac';
import { mirno } from './izgled';
import type { Mjere, Platno, Prizor } from './Platno';

const TAU = Math.PI * 2;
/** Koliko od crte se dodir još računa kao pomjeranje po crti, i koliko oko klikera ipak kao povlačenje. */
const POJAS = 28, OKO_KLIKERA = 34;
const PRASINE = 14;

interface Let {
  od: [x: number, y: number, r: number];
  doo: [x: number, y: number, r: number];
  proslo: number;
  traje: number;
  gotovo(): void;
}

export interface Lik extends Crtani {
  tijelo: Tijelo;
  /** Je li se zadnji put gledao unutar kruga (za prašinu i zvuk na izlasku). */
  unutra: boolean;
  let: Let | null;
}

export const lik = (tijelo: Tijelo, vrsta: Vrsta, i: number): Lik => ({ x: tijelo.x, y: tijelo.y, r: tijelo.r, vrsta, o: okret(i * 1.7, i * 2.3 + 0.5, i * 0.9), tijelo, unutra: false, let: null });

export interface PostavkeStola {
  teren: Teren;
  krug: readonly [x: number, y: number, r: number];
  /** Smije li se kliker pomjerati po crti. */
  crta: boolean;
  nacrtaj(g: CanvasRenderingContext2D, m: Mjere): void;
  udarac(u: Udarac): void;
  /** Najjači sudari ovog kadra. */
  sudar(s: Sudar): void;
  brzina(v: number): void;
  /** Kliker je u kotrljanju prešao krug. */
  izasao(l: Lik): void;
  /** Igrač je počeo nišaniti (poruka se skloni). */
  nisani?(da: boolean): void;
}

export class Stol implements Prizor {
  likovi: Lik[] = [];
  /** Kliker kojim se gađa; null = ne može se nišaniti. */
  nisanjen: Lik | null = null;
  /** Udarac koji se pokazuje (igračev dok vuče, ili protivnikov prije nego što gađa). */
  private pokazan: Udarac | null = null;
  private povlaci: { id: number; x: number; y: number; crta: boolean } | null = null;
  private kotrlja: (() => void) | null = null;
  private visak = 0;
  private prasina: { x: number; y: number; vx: number; vy: number; t: number; r: number }[] = [];
  private readonly mirno = mirno();

  constructor(private readonly platno: Platno, private readonly o: PostavkeStola) {
    platno.el.addEventListener('pointerdown', this.dolje);
    platno.el.addEventListener('pointermove', this.pomak);
    platno.el.addEventListener('pointerup', this.gore);
    platno.el.addEventListener('pointercancel', this.prekid);
  }

  unisti() {
    this.platno.el.removeEventListener('pointerdown', this.dolje);
    this.platno.el.removeEventListener('pointermove', this.pomak);
    this.platno.el.removeEventListener('pointerup', this.gore);
    this.platno.el.removeEventListener('pointercancel', this.prekid);
  }

  // ---------- prizor ----------
  tlo(g: CanvasRenderingContext2D, m: Mjere) { this.o.nacrtaj(g, m); }
  klikeri() { return this.likovi; }

  kadar(dt: number): boolean {
    if (this.kotrlja) this.kotrljanje(dt);
    for (const l of this.likovi) if (l.let) this.leti1(l, l.let, dt);
    for (const p of this.prasina) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; }
    this.prasina = this.prasina.filter((p) => p.t < 0.55);
    return !!this.kotrlja || this.prasina.length > 0 || this.likovi.some((l) => l.let);
  }

  private kotrljanje(dt: number) {
    const T = this.likovi.filter((l) => !l.tijelo.van), tijela = T.map((l) => l.tijelo), s: Sudar = { staklo: 0, zid: 0 };
    this.visak += dt;
    while (this.visak >= KORAK) { korak(tijela, this.o.teren, s); this.visak -= KORAK; }
    if (s.staklo > 0 || s.zid > 0) this.o.sudar(s);
    const stoje = miruju(tijela), [kx, ky, kr] = this.o.krug;
    let naj = 0;
    for (const l of T) {
      const t = l.tijelo, x = t.x + t.vx * this.visak, y = t.y + t.vy * this.visak;
      if (x === l.x && y === l.y) continue;
      kotrljaj(l, x - l.x, y - l.y);
      l.x = x; l.y = y;
      naj = Math.max(naj, Math.hypot(t.vx, t.vy));
      const unutra = (x - kx) ** 2 + (y - ky) ** 2 < kr * kr;
      if (l.unutra && !unutra) { this.zaprasi(x, y); this.o.izasao(l); }
      l.unutra = unutra;
    }
    this.o.brzina(stoje ? 0 : naj);
    if (!stoje) return;
    const gotovo = this.kotrlja!;
    this.kotrlja = null;
    this.visak = 0;
    gotovo();
  }

  /** Pusti tijela da se smire. `tijela` moraju biti u istom redu u kojem su i u pravilima. */
  smiri(): Promise<void> {
    for (const l of this.likovi) l.unutra = !l.tijelo.van && (l.tijelo.x - this.o.krug[0]) ** 2 + (l.tijelo.y - this.o.krug[1]) ** 2 < this.o.krug[2] ** 2;
    return new Promise((ok) => { this.kotrlja = ok; this.platno.zakazi(); });
  }

  /** Prebaci kliker na drugo mjesto; usput se okreće kao da se kotrlja. */
  prebaci(l: Lik, x: number, y: number, r = l.tijelo.r, ms = 420, kasni = 0): Promise<void> {
    if (l.x === x && l.y === y && l.r === r) return Promise.resolve();
    // kliker koji je otišao daleko van ekrana krene s ivice
    const { ox, oy, w, h, k } = this.platno.mjere, m = 30, ivica = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    l.x = ivica(l.x, -ox / k - m, (w - ox) / k + m);
    l.y = ivica(l.y, -oy / k - m, (h - oy) / k + m);
    return new Promise((gotovo) => {
      l.let = { od: [l.x, l.y, l.r], doo: [x, y, r], proslo: -kasni / 1000, traje: (this.mirno ? 90 : ms) / 1000, gotovo };
      this.platno.zakazi();
    });
  }

  private leti1(l: Lik, t: Let, dt: number) {
    t.proslo += dt;
    if (t.proslo <= 0) return;
    const u = Math.min(1, t.proslo / t.traje), e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
    const x = t.od[0] + (t.doo[0] - t.od[0]) * e, y = t.od[1] + (t.doo[1] - t.od[1]) * e;
    kotrljaj(l, x - l.x, y - l.y);
    l.x = x; l.y = y; l.r = t.od[2] + (t.doo[2] - t.od[2]) * e;
    if (u < 1) return;
    l.let = null;
    t.gotovo();
  }

  private zaprasi(x: number, y: number) {
    if (this.mirno) return;
    const [kx, ky] = this.o.krug, d = Math.hypot(x - kx, y - ky) || 1;
    for (let i = 0; i < PRASINE; i++) this.prasina.push({ x: x + (Math.random() - 0.5) * 16, y: y + (Math.random() - 0.5) * 16, vx: ((x - kx) / d) * 60 + (Math.random() - 0.5) * 90, vy: ((y - ky) / d) * 60 + (Math.random() - 0.5) * 90, t: Math.random() * 0.12, r: 1.2 + Math.random() * 2 });
  }

  // ---------- nišan ----------
  /** Pokaži udarac koji nije igračev; null = skloni. */
  pokazi(u: Udarac | null) { this.pokazan = u; this.platno.zakazi(); }
  /** Lik koji upravo gađa, za crtanje tuđeg nišana. */
  tudji: Lik | null = null;

  private dolje = (e: PointerEvent) => {
    const l = this.nisanjen;
    if (!l || this.povlaci || !e.isPrimary) return;
    const [x, y] = this.platno.tacka(e);
    this.povlaci = { id: e.pointerId, x, y, crta: this.o.crta && Math.abs(y - CRTA_Y) < POJAS && Math.abs(x - l.x) > OKO_KLIKERA };
    try { this.platno.el.setPointerCapture(e.pointerId); } catch { /* prst je već dignut */ }
    if (this.povlaci.crta) this.naCrtu(l, x);
  };

  private naCrtu(l: Lik, x: number) {
    const novi = naCrti(x);
    kotrljaj(l, novi - l.x, 0);
    l.x = l.tijelo.x = novi;
    this.platno.zakazi();
  }

  private pomak = (e: PointerEvent) => {
    const p = this.povlaci, l = this.nisanjen;
    if (!p || !l || e.pointerId !== p.id) return;
    const [x, y] = this.platno.tacka(e);
    if (p.crta) return this.naCrtu(l, x);
    const u = odPovlacenja(x - p.x, y - p.y);
    if (!!u !== !!this.pokazan) this.o.nisani?.(!!u);
    this.pokazi(u);
  };

  private gore = (e: PointerEvent) => {
    if (e.pointerId !== this.povlaci?.id) return;
    this.pomak(e);
    const u = this.povlaci.crta ? null : this.pokazan;
    this.povlaci = null;
    this.pokazi(null);
    if (u && this.nisanjen) { this.nisanjen = null; this.o.udarac(u); }
  };

  private prekid = (e: PointerEvent) => {
    if (e.pointerId !== this.povlaci?.id) return;
    this.povlaci = null;
    if (this.pokazan) this.o.nisani?.(false);
    this.pokazi(null);
  };

  /** Putanja iz iste fizike: do prvog sudara, a poslije zida još malo. */
  private putanja(l: Lik, u: Udarac): { tacke: [number, number][]; meta: Lik | null } {
    const t: Tijelo = { ...l.tijelo, x: l.x, y: l.y, vx: u.dx * brzina(u.jacina), vy: u.dy * brzina(u.jacina), van: false }, tacke: [number, number][] = [], samo = [t], s: Sudar = { staklo: 0, zid: 0 };
    let jos = Infinity;
    for (let i = 0; i < 700 && jos > 0 && (t.vx !== 0 || t.vy !== 0); i++) {
      const v = Math.hypot(t.vx, t.vy);
      korak(samo, this.o.teren, s);
      if (s.zid && jos === Infinity) jos = 90;
      jos -= v * KORAK;
      tacke.push([t.x, t.y]);
      for (const m of this.likovi) if (m !== l && !m.tijelo.van && Math.hypot(m.x - t.x, m.y - t.y) < m.r + l.r) return { tacke, meta: m };
    }
    return { tacke, meta: null };
  }

  preko(g: CanvasRenderingContext2D) {
    g.fillStyle = '#f4f1e8';
    for (const p of this.prasina) { g.globalAlpha = 0.5 * (1 - p.t / 0.55); g.beginPath(); g.arc(p.x, p.y, p.r * (1 + p.t * 2), 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    const l = this.nisanjen ?? this.tudji, u = this.pokazan;
    if (this.o.crta && this.nisanjen && !u) this.strelice(g, this.nisanjen);
    if (!l || !u) return;
    const { tacke, meta } = this.putanja(l, u), kraj = tacke.at(-1);
    g.fillStyle = '#fff';
    let put = 0, px = l.x, py = l.y, sljedeca = l.r + 10;
    for (const [x, y] of tacke) {
      put += Math.hypot(x - px, y - py); px = x; py = y;
      if (put < sljedeca) continue;
      sljedeca += 13;
      g.globalAlpha = Math.max(0.35, 0.95 - put / 700);
      g.beginPath(); g.arc(x, y, 2.5, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    if (kraj) {
      g.strokeStyle = meta ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.5)'; g.lineWidth = 1.8;
      g.beginPath(); g.arc(kraj[0], kraj[1], l.r, 0, TAU); g.stroke();
    }
    g.lineCap = 'round';
    if (kraj && meta) {
      const n = l.r + meta.r, nx = (meta.x - kraj[0]) / n, ny = (meta.y - kraj[1]) / n;
      g.strokeStyle = '#ffe27a'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(meta.x + nx * meta.r, meta.y + ny * meta.r); g.lineTo(meta.x + nx * (meta.r + 34), meta.y + ny * (meta.r + 34)); g.stroke();
    }
    // ručica: dužina i luk oko klikera pokazuju jačinu
    const d = 28 + u.jacina * 44, x = l.x - u.dx * d, y = l.y - u.dy * d;
    g.strokeStyle = '#ffe27a'; g.lineWidth = 4;
    g.beginPath(); g.arc(l.x, l.y, l.r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * u.jacina); g.stroke();
    g.setLineDash([2, 7]); g.beginPath(); g.moveTo(l.x - u.dx * 24, l.y - u.dy * 24); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
    g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 12, 0, TAU); g.stroke();
  }

  /** Dvije strelice uz kliker: može se pomjeriti po crti. */
  private strelice(g: CanvasRenderingContext2D, l: Lik) {
    g.strokeStyle = 'rgba(255,226,122,.9)'; g.lineWidth = 3; g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    for (const s of [-1, 1]) {
      const x = l.x + s * (R_IGRACA + 17);
      if (naCrti(l.x + s) === l.x) continue;
      g.moveTo(x - s * 5, l.y - 8); g.lineTo(x + s * 3, l.y); g.lineTo(x - s * 5, l.y + 8);
    }
    g.stroke();
  }
}
