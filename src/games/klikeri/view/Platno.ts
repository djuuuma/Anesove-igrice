/**
 * Jedno platno za sve ekrane igre: tlo i klikeri (WebGL2 ili rezerva) i preko njega tanko platno za nišan i prašinu.
 * Kadar se crta samo kad ga ekran zatraži; dok sve miruje ne crta se ništa. Ako telefon ne stiže, samo spusti kvalitet.
 */
import { SIRINA, VISINA } from '../logic/partija';
import type { Crtac, Crtani } from './crtac';
import { Rezerva } from './rezerva';
import { Staklo } from './staklo';

/** Prostor iznad terena za rezultat i osvojene klikere, u jedinicama terena. */
export const HUD = 92;

export interface Mjere {
  /** Ekran u CSS pikselima. */
  w: number;
  h: number;
  /** Jedinica terena u pikselima i gdje je na ekranu tačka (0, 0) terena. */
  k: number;
  ox: number;
  oy: number;
}

export interface Prizor {
  /** Nacrtaj tlo; `g` je već u CSS pikselima. */
  tlo(g: CanvasRenderingContext2D, m: Mjere): void;
  /** Pomjeri sve za `dt` sekundi; true = treba još kadrova. */
  kadar(dt: number): boolean;
  /** Šta se crta, u jedinicama terena (`naEkranu`: u CSS pikselima). */
  klikeri(m: Mjere): readonly Crtani[];
  naEkranu?: boolean;
  /** Nišan i prašina; `g` je u jedinicama terena, platno je već obrisano. */
  preko?(g: CanvasRenderingContext2D, m: Mjere): void;
}

/** Od najljepšeg prema najbržem: koraka kroz staklo i gustina piksela. */
const KVALITET = [[16, 2], [10, 2], [10, 1.5]] as const;
const KLJUC = 'klikeri.kvalitet';
const PAMTI_MS = 7 * 86_400_000;
/** Prosjek toliko kadrova zaredom sporiji od ovoga (oko 45 u sekundi) spušta kvalitet. */
const UZORAKA = 45, SPORO_MS = 22;

/** Štednja baterije uspori svaki telefon, pa se slabiji kvalitet pamti samo sedam dana. */
function sacuvanKvalitet(): number {
  try {
    const { n, kad } = JSON.parse(localStorage.getItem(KLJUC) ?? '{}') as { n?: number; kad?: number };
    return n && KVALITET[n] && Date.now() - (kad ?? 0) < PAMTI_MS ? n : 0;
  } catch { return 0; }
}

export class Platno {
  readonly el = document.createElement('div');
  readonly mjere: Mjere = { w: 0, h: 0, k: 1, ox: 0, oy: 0 };
  /** Za mjerenje i test: koliko je kadrova nacrtano. */
  kadrova = 0;
  private donje = document.createElement('canvas');
  private readonly gornje = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private crtac: Crtac;
  private prizor: Prizor | null = null;
  private kvalitet = sacuvanKvalitet();
  private gustina = 1;
  private raf = 0;
  private zadnji = 0;
  private preko = false;
  private vrati = false;
  private mjerenje = { ms: 0, n: 0 };
  private readonly posmatrac: ResizeObserver;

  constructor(private readonly naMjere: (m: Mjere) => void) {
    this.el.className = 'kl-platno';
    this.el.append(this.donje, this.gornje);
    this.g = this.gornje.getContext('2d')!;
    this.crtac = this.napravi();
    this.posmatrac = new ResizeObserver(() => this.izmjeri());
    this.posmatrac.observe(this.el);
    document.addEventListener('visibilitychange', this.vidljivo);
  }

  private napravi(): Crtac {
    try {
      const s = new Staklo(this.donje);
      this.donje.addEventListener('webglcontextlost', this.izgubljen);
      return s;
    } catch (e) {
      console.warn('Klikeri: crta se bez WebGL2', e);
      // platno kojem je tražen WebGL ne može dati obično crtanje
      const novo = document.createElement('canvas');
      this.donje.replaceWith(novo);
      this.donje = novo;
      return new Rezerva(novo);
    }
  }

  /** Telefon je oduzeo grafiku (npr. poslije dugog stajanja u pozadini): probaj na novom platnu. */
  private izgubljen = () => {
    if (document.hidden) { this.vrati = true; return; } // u pozadini se nova grafika ne dobije
    this.vrati = false;
    const novo = document.createElement('canvas');
    this.donje.removeEventListener('webglcontextlost', this.izgubljen);
    this.donje.replaceWith(novo);
    this.donje = novo;
    this.crtac = this.napravi();
    this.postavi();
  };

  prikazi(prizor: Prizor) {
    this.prizor = prizor;
    if (this.mjere.w) this.postavi();
    else this.izmjeri();
  }

  /** Tlo se promijenilo (npr. novi kliker u kesi). */
  novoTlo() {
    const { w, h } = this.mjere;
    if (!this.prizor || !w) return;
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = Math.round(w * this.gustina);
    c.height = Math.round(h * this.gustina);
    g.scale(this.gustina, this.gustina);
    this.prizor.tlo(g, this.mjere);
    this.crtac.tlo(c);
    this.zakazi();
  }

  private izmjeri() {
    const w = this.el.clientWidth, h = this.el.clientHeight, m = this.mjere;
    if (!w || !h || (w === m.w && h === m.h)) return;
    const k = Math.min(w / SIRINA, h / (VISINA + HUD));
    Object.assign(m, { w, h, k, ox: (w - SIRINA * k) / 2, oy: (HUD + Math.max(0, h / k - VISINA - HUD) * 0.4) * k });
    this.naMjere(m);
    this.postavi();
  }

  private postavi() {
    const { w, h } = this.mjere, [koraka, najvise] = KVALITET[this.kvalitet]!;
    if (!w) return;
    this.gustina = Math.min(window.devicePixelRatio || 1, najvise, 4096 / Math.max(w, h));
    this.crtac.koraka = koraka;
    this.crtac.velicina(w, h, this.gustina);
    this.gornje.width = Math.round(w * this.gustina);
    this.gornje.height = Math.round(h * this.gustina);
    this.novoTlo();
    this.odmah();
  }

  /** Traži kadar; više poziva prije kadra je jedan kadar. */
  zakazi() {
    if (this.raf || document.hidden) return;
    this.raf = requestAnimationFrame(this.petlja);
  }

  private petlja = (t: number) => {
    this.raf = 0;
    const proslo = t - this.zadnji, tece = this.zadnji > 0 && proslo < 250;
    this.zadnji = t;
    if (!this.prizor) return;
    const jos = this.prizor.kadar(tece ? Math.min(0.05, proslo / 1000) : 1 / 60);
    this.odmah();
    if (tece && jos) this.izmjeriBrzinu(proslo);
    if (jos) this.zakazi();
    else this.zadnji = 0;
  };

  /** Nacrtaj sad, bez pomjeranja. */
  private odmah() {
    const p = this.prizor, m = this.mjere;
    if (!p || !m.w) return;
    const lista = p.klikeri(m);
    this.crtac.crtaj(p.naEkranu ? lista : lista.map((l) => ({ x: l.x * m.k + m.ox, y: l.y * m.k + m.oy, r: l.r * m.k, vrsta: l.vrsta, o: l.o })));
    this.kadrova++;
    if (!p.preko && !this.preko) return;
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.gornje.width, this.gornje.height);
    this.preko = !!p.preko;
    const s = this.gustina * m.k;
    this.g.setTransform(s, 0, 0, s, m.ox * this.gustina, m.oy * this.gustina);
    p.preko?.(this.g, m);
  }

  private izmjeriBrzinu(ms: number) {
    const s = this.mjerenje;
    s.ms += ms;
    if (++s.n < UZORAKA) return;
    const prosjek = s.ms / s.n;
    this.mjerenje = { ms: 0, n: 0 };
    if (prosjek < SPORO_MS || this.kvalitet >= KVALITET.length - 1) return;
    this.kvalitet++;
    try { localStorage.setItem(KLJUC, JSON.stringify({ n: this.kvalitet, kad: Date.now() })); } catch { /* ne pamti se */ }
    this.postavi();
  }

  private vidljivo = () => {
    this.zadnji = 0;
    if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; }
    else if (this.vrati) this.izgubljen();
    else this.zakazi(); // iPhone zna vratiti prazno platno
  };

  /** Dodir u jedinicama terena. */
  tacka(e: PointerEvent): [x: number, y: number] {
    const b = this.el.getBoundingClientRect(), { k, ox, oy } = this.mjere;
    return [(e.clientX - b.left - ox) / k, (e.clientY - b.top - oy) / k];
  }

  unisti() {
    cancelAnimationFrame(this.raf);
    this.posmatrac.disconnect();
    document.removeEventListener('visibilitychange', this.vidljivo);
    this.donje.removeEventListener('webglcontextlost', this.izgubljen);
    this.crtac.unisti();
    this.prizor = null;
    this.el.remove();
  }
}
