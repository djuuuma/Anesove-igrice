/**
 * Traka melodije. Unaprijed se crta u komade visine pola ekrana, u tri sloja: `a` svila ispred crte na kojoj
 * se pjeva, `b` ono iza nje (pusta traka na koju se dodaje vez) i `c` cijela izvezena traka. Kadar samo slaže komade, iz `c` prepiše
 * komadić koji je tačno otpjevan i doda listiće i ruže koji upravo niču.
 *
 * Visina na ekranu je srazmjerna vremenu, pa svaki komadić pjesme zauzima tačno određene redove piksela.
 */
import { KORAK } from '../logic/merak';
import { visina, type Fraza, type Izvedba } from '../logic/pjesma';
import { rasporediNatpise } from './natpisi';
import { BOJE, izmedju, krug, listic, mirno, NASLOV, omjer, pecati, TEKST, utisni, type Pecat } from './izgled';

type Platno = CanvasRenderingContext2D;
type Sloj = 'a' | 'b' | 'c';
interface Tacka { t: number; x: number; nx: number; ny: number }
interface Ukras { t: number; x: number; ugao: number; ruza: number }
interface Natpis { t: number; do: number; x: number; lijevo: boolean; tekst: string }
export interface Loptica { x: number; tacnost: number }

const MARGINA = 40, RASTE = 0.28;
/** Veličina slova sloga koji se upravo pjeva i ostalih; natpis stoji malo iznad početka sloga. */
const SADA = 38, SLOVA = 31, POCETAK = 0.05;

export class Traka {
  readonly el = document.createElement('canvas');
  /** Mjesto na kojem se pjeva, u pikselima od vrha. */
  crta = 0;
  private readonly g: Platno;
  private w = 0; private h = 0; private k = 2;
  /** Koliko piksela traka pređe u sekundi i koliko je širok poluton. */
  private brzina = 1; private korakTona = 1;
  private sirina = 34;
  private hk = 1; private tk = 1;
  private readonly slojevi = new Map<string, HTMLCanvasElement>();
  private slobodni: HTMLCanvasElement[] = [];
  private tacke: Tacka[][] = [];
  private ukrasi: Ukras[] = [];
  private natpisi: Natpis[] = [];
  private dahovi: { t: number; x: number }[] = [];
  private ruze: Pecat[] = [];
  private otpjevano = 0;
  private sljedeciUkras = 0;
  private nicu: Ukras[] = [];
  private readonly mirno = mirno();
  /** Dio ekrana koji traka pređe u sekundi: u brzoj pjesmi malo više, da slogovi ne stoje zbijeni. */
  private readonly hod: number;

  constructor(private readonly iz: Izvedba, private readonly procvjetalo: (t: number) => boolean) {
    this.el.className = 'sv-traka';
    this.g = this.el.getContext('2d')!;
    const d = iz.fraze.flatMap((f) => f.slogovi.map((s) => s.d)).sort((a, b) => a - b);
    this.hod = izmedju(0.085 / d[d.length >> 1]!, 0.19, 0.24);
  }

  x(p: number) { return this.w / 2 + (p - (this.iz.najnize + this.iz.najvise) / 2) * this.korakTona; }
  /** Trenutak pjesme u kojem je njen početak na visini `y`. */
  trenutakZa(y: number) { return (y - this.crta) / this.brzina; }

  velicina(w: number, h: number) {
    this.w = w; this.h = h; this.k = omjer();
    this.el.width = Math.round(w * this.k);
    this.el.height = Math.round(h * this.k);
    this.crta = Math.round(h * 0.68);
    this.brzina = h * this.hod;
    this.korakTona = Math.min(25, (Math.min(w, 430) - 116) / (this.iz.najvise - this.iz.najnize + 0.6));
    this.sirina = Math.min(34, w * 0.09);
    this.hk = Math.ceil(h / 2);
    this.tk = this.hk / this.brzina;
    this.ruze = pecati();
    this.tacke = this.iz.fraze.map((f) => this.izracunaj(f));
    this.rasporedi();
    this.slojevi.clear();
    this.slobodni = [];
  }

  private izracunaj(f: Fraza): Tacka[] {
    const l: Tacka[] = [], n = Math.ceil((f.do - f.od) / 0.03);
    for (let i = 0; i <= n; i++) { const t = f.od + ((f.do - f.od) * i) / n; l.push({ t, x: this.x(visina(f, t)), nx: 0, ny: 0 }); }
    l.forEach((p, i) => {
      const q = l[Math.max(0, i - 1)]!, s = l[Math.min(n, i + 1)]!, dx = s.x - q.x, dy = -(s.t - q.t) * this.brzina, m = Math.hypot(dx, dy) || 1;
      p.nx = -dy / m; p.ny = dx / m;
    });
    return l;
  }

  /** Listići dvaput u dobi, ruža na svakom slogu, a na dugom slogu tri; natpis uz početak sloga. */
  private rasporedi() {
    const { iz } = this, korak = iz.doba / Math.max(2, Math.round(iz.doba / 0.27));
    this.ukrasi = []; this.dahovi = [];
    iz.fraze.forEach((f, k) => {
      for (let i = Math.ceil((f.od + 0.1) / korak); i * korak < f.do - 0.05; i++) {
        const s = i % 2 ? 1 : -1;
        this.ukrasi.push({ t: i * korak, x: this.x(visina(f, i * korak)), ugao: (s > 0 ? 0 : Math.PI) - 0.5 * s, ruza: -1 });
      }
      f.slogovi.forEach((s, i) => {
        const mjesta = s.d > 1.1 ? [[0.12, 0], [s.d * 0.5, 1], [s.d * 0.86, 2]] : [[Math.min(0.16, s.d / 2), i % 2]];
        for (const [d, r] of mjesta as [number, number][]) this.ukrasi.push({ t: s.t + d, x: this.x(visina(f, s.t + d)), ugao: 0, ruza: r });
      });
      const s = iz.fraze[k + 1];
      if (s && s.od - f.do > 0.35) this.dahovi.push({ t: (f.do + s.od) / 2, x: (this.x(visina(f, f.do)) + this.x(visina(s, s.od))) / 2 });
    });
    this.ukrasi.sort((a, b) => a.t - b.t || a.ruza - b.ruza);
    this.g.font = `400 ${SADA}px ${NASLOV}`;
    const slogovi = iz.fraze.flatMap((f) => f.slogovi);
    const mjesta = rasporediNatpise(
      slogovi.map((s) => ({ y: (s.t + POCETAK) * this.brzina, sirina: this.g.measureText(s.tekst).width })),
      this.tacke.flat().map((p) => ({ x: p.x, y: p.t * this.brzina })),
      this.sirina * 0.5 + 9,
      this.w,
    );
    this.natpisi = slogovi.map((s, i) => ({ t: s.t, do: s.t + s.d, tekst: s.tekst, ...mjesta[i]! }));
  }

  // ---------- komadi ----------
  private komad(sloj: Sloj, i: number): HTMLCanvasElement {
    const ime = sloj + i;
    let el = this.slojevi.get(ime);
    if (!el) {
      const w = this.el.width, h = Math.round(this.hk * this.k);
      el = this.slobodni.pop() ?? document.createElement('canvas');
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
      this.nacrtaj(el.getContext('2d')!, sloj, i);
      this.slojevi.set(ime, el);
    }
    return el;
  }

  private nacrtaj(x: Platno, sloj: Sloj, i: number) {
    const { k, sirina: s } = this, od = i * this.tk - MARGINA / this.brzina, do_ = (i + 1) * this.tk + MARGINA / this.brzina;
    x.setTransform(k, 0, 0, k, 0, 0);
    x.clearRect(0, 0, this.w, this.hk);
    x.lineCap = x.lineJoin = 'round';
    const y = (t: number) => this.hk - (t - i * this.tk) * this.brzina;
    for (const sve of this.tacke) {
      if (sve[0]!.t > do_ || sve[sve.length - 1]!.t < od) continue;
      const a = Math.max(0, sve.findIndex((p) => p.t >= od)), kraj = sve.findIndex((p) => p.t > do_), l = sve.slice(a, kraj < 0 ? undefined : kraj + 1);
      const crta = (boja: string, w: number, dx = 0, dolje = 0) => {
        x.strokeStyle = boja;
        x.lineWidth = w;
        x.beginPath();
        for (const p of l) x.lineTo(p.x + p.nx * dx + dolje / 2, y(p.t) + p.ny * dx + dolje);
        x.stroke();
      };
      const bod = (dx: number) => {
        // šav se nastavlja iz komada u komad, pa se mjeri od početka fraze
        let put = 0;
        for (let j = 1; j <= a; j++) { const p = sve[j - 1]!, q = sve[j]!; put += Math.hypot(q.x - p.x + (q.nx - p.nx) * dx, (q.t - p.t) * this.brzina - (q.ny - p.ny) * dx); }
        x.setLineDash([5, 5]);
        x.lineDashOffset = put;
        x.lineCap = 'butt';
        crta(BOJE.bod, 1.6, dx);
        x.setLineDash([]);
        x.lineCap = 'round';
      };
      if (sloj === 'a') {
        crta('rgba(70, 6, 26, .38)', s, 0, 6);
        crta(BOJE.traka, s);
        crta(BOJE.sjaj, s * 0.59, 2);
        crta(BOJE.svila, s * 0.18, s * 0.18);
        bod(s * 0.4);
        bod(-s * 0.4);
      } else {
        const b = s * 0.82;
        crta('rgba(70, 6, 26, .3)', b + 2, 0, 5);
        crta(sloj === 'b' ? BOJE.pusta : BOJE.vezena, b);
        if (sloj === 'c') crta(BOJE.loza, 4.5);
      }
    }
    if (sloj !== 'c') {
      x.font = `700 18px ${TEKST}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = 'rgba(255, 233, 218, .72)';
      for (const d of this.dahovi) if (d.t > od && d.t < do_) x.fillText('dah', d.x, y(d.t));
    }
  }

  /** Komadić pjesme od `t` je tačno otpjevan: prepiši te redove iz izvezene trake. */
  private izvezi(t: number) {
    const { k, w } = this, r = (v: number) => Math.round(v * this.brzina * k), kapa = this.sirina / this.brzina;
    // na početku i kraju fraze ide i zaobljeni kraj trake
    const od = this.iz.fraze.some((f) => f.od >= t && f.od < t + KORAK) ? t - kapa : t, do_ = this.iz.fraze.some((f) => f.do > t && f.do <= t + 2 * KORAK) ? t + KORAK + kapa : t + KORAK;
    for (let i = Math.floor(od / this.tk); i <= Math.floor((do_ - 1e-9) / this.tk); i++) {
      const b = this.komad('b', i), c = this.komad('c', i), h = b.height, dolje = h - (r(od) - i * h), gore = h - (r(do_) - i * h);
      const y0 = Math.max(0, gore), y1 = Math.min(h, dolje);
      if (y1 <= y0) continue;
      const x = b.getContext('2d')!;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, y0, w * k, y1 - y0);
      x.drawImage(c, 0, y0, w * k, y1 - y0, 0, y0, w * k, y1 - y0);
    }
  }

  private ukras(x: Platno, u: Ukras, y: number, starost: number) {
    const q = izmedju(starost / RASTE, 0, 1);
    if (u.ruza < 0) listic(x, u.x, y, 19 * q, u.ugao);
    else utisni(x, this.ruze[u.ruza]!, u.x, y, q >= 1 ? 1 : this.mirno ? q : 1.25 * Math.sin(q * 1.95));
  }

  /** Ukras je narastao: ostaje utisnut u traku (i u susjedni komad, ako je na sastavu). */
  private utisniUkras(u: Ukras) {
    for (const i of new Set([-24, 24].map((d) => Math.floor((u.t + d / this.brzina) / this.tk)))) {
      const x = this.komad('b', i).getContext('2d')!;
      x.setTransform(this.k, 0, 0, this.k, 0, 0);
      this.ukras(x, u, this.hk - (u.t - i * this.tk) * this.brzina, RASTE);
    }
  }

  /** Traka kreće od trenutka `t`: ono prije njega je već otpjevano. */
  obnovi(t: number) {
    for (const el of this.slojevi.values()) this.slobodni.push(el);
    this.slojevi.clear();
    this.nicu = [];
    const od = t - (this.h - this.crta + 2 * MARGINA) / this.brzina;
    this.otpjevano = Math.max(0, Math.floor(od / KORAK));
    this.sljedeciUkras = this.ukrasi.findIndex((u) => u.t >= od);
    if (this.sljedeciUkras < 0) this.sljedeciUkras = this.ukrasi.length;
  }

  // ---------- kadar ----------
  /**
   * `glas` null = ne čuje se; `cilj` je visina trake na crti (prsten koji pokazuje gdje treba biti glas). Vez niče do
   * trenutka `ocijenjeno`, koji za `t` kasni koliko i mikrofon.
   */
  crtaj(t: number, uToku: boolean, glas: Loptica | null, cilj: number | null, ocijenjeno = t) {
    const { g: x, k, w, h, crta } = this;
    for (; (this.otpjevano + 1) * KORAK <= ocijenjeno; this.otpjevano++) if (this.procvjetalo((this.otpjevano + 0.5) * KORAK)) this.izvezi(this.otpjevano * KORAK);
    for (let u = this.ukrasi[this.sljedeciUkras]; u && u.t + KORAK <= ocijenjeno; u = this.ukrasi[++this.sljedeciUkras]) if (this.procvjetalo(u.t)) this.nicu.push(u);
    this.nicu = this.nicu.filter((u) => { const gotov = ocijenjeno - u.t - KORAK >= RASTE; if (gotov) this.utisniUkras(u); return !gotov; });

    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, this.el.width, this.el.height);
    const hk = Math.round(this.hk * k), yCrte = Math.round(crta * k), pomak = Math.round(t * this.brzina * k);
    // komad -1 nosi zaobljen početak trake
    const prvi = Math.max(-1, Math.floor((pomak - (this.el.height - yCrte)) / hk)), zadnji = Math.floor((pomak + yCrte) / hk), svi = Math.ceil((this.iz.traje + 1) / this.tk);
    for (const ime of [...this.slojevi.keys()]) {
      const i = Number(ime.slice(1));
      if (i < prvi || (ime[0] !== 'b' && (i + 1) * hk < pomak - hk / 2)) { this.slobodni.push(this.slojevi.get(ime)!); this.slojevi.delete(ime); }
    }
    for (let i = prvi; i <= Math.min(zadnji, svi); i++) {
      const vrh = yCrte - ((i + 1) * hk - pomak), dno = vrh + hk;
      if (vrh < yCrte) { const v = Math.min(hk, yCrte - vrh); x.drawImage(this.komad('a', i), 0, 0, w * k, v, 0, vrh, w * k, v); }
      if (dno > yCrte) { const o = Math.max(0, yCrte - vrh); x.drawImage(this.komad('b', i), 0, o, w * k, hk - o, 0, vrh + o, w * k, hk - o); }
    }
    // sljedeći komad se sprema unaprijed, po jedan sloj u kadru
    const novi = ([['a', zadnji + 1], ['b', Math.floor(pomak / hk) + 1], ['c', Math.floor(pomak / hk) + 1]] as const).find(([s, i]) => i >= 0 && i <= svi && !this.slojevi.has(s + i));
    if (uToku && novi) this.komad(novi[0], novi[1]);

    x.setTransform(k, 0, 0, k, 0, 0);
    const y = (v: number) => crta - (v - t) * this.brzina;
    for (const u of this.nicu) this.ukras(x, u, y(u.t), ocijenjeno - u.t - KORAK);
    x.textBaseline = 'middle';
    for (const n of this.natpisi) {
      const yn = y(n.t + POCETAK);
      if (yn < -30) break;
      if (yn > h + 30) continue;
      const sad = uToku && t >= n.t && t < n.do;
      x.font = `400 ${sad ? SADA : SLOVA}px ${NASLOV}`;
      x.textAlign = n.lijevo ? 'right' : 'left';
      x.fillStyle = sad ? BOJE.zlato : uToku && t >= n.do ? 'rgba(255, 233, 218, .45)' : BOJE.krem;
      x.fillText(n.tekst, n.x, yn);
    }
    if (uToku) this.nacrtajGlas(x, t, glas, cilj);
  }

  private nacrtajGlas(x: Platno, t: number, glas: Loptica | null, cilj: number | null) {
    const { w, crta } = this;
    x.strokeStyle = 'rgba(255, 233, 218, .22)';
    x.lineWidth = 2;
    x.setLineDash([2, 8]);
    x.beginPath();
    x.moveTo(16, crta);
    x.lineTo(w - 16, crta);
    x.stroke();
    x.setLineDash([]);
    if (glas) {
      const dobro = glas.tacnost > 0.3;
      if (dobro && !this.mirno) {
        const z = (t * 2.2 + 99) % 1;
        x.strokeStyle = `rgba(255, 198, 92, ${0.7 * (1 - z)})`;
        x.lineWidth = 4;
        x.beginPath();
        x.arc(glas.x, crta, 20 + z * 26, 0, Math.PI * 2);
        x.stroke();
      }
      krug(x, glas.x + 2, crta + 4, 21, 'rgba(70, 6, 26, .4)');
      krug(x, glas.x, crta, 21, dobro ? BOJE.safran : '#e8748c');
      krug(x, glas.x, crta, 9, BOJE.svila);
    } else if (cilj !== null) {
      x.strokeStyle = BOJE.safran;
      x.lineWidth = 3.5;
      x.beginPath();
      x.arc(this.x(cilj), crta, 21, 0, Math.PI * 2);
      x.stroke();
    }
  }

  /** Mjere brzine (skripta za provjeru). */
  get komada() { return this.slojevi.size + this.slobodni.length; }
}
