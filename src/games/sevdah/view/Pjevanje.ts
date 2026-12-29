/** Jedna pjesma: najava, pjevanje prstom, slušanje i pauza. Crta samo dok pjesma teče. */
import { Merak, tacnost, uPostotku } from '../logic/merak';
import { frazaU, visina, type Fraza, type Izvedba } from '../logic/pjesma';
import type { Izvodjac } from '../zvuk/izvodjac';
import type { Izbor } from '../zvuk/smjena';
import { cist, IKONE } from './izgled';
import { Traka } from './Traka';

type Stanje = 'najava' | 'spremam' | 'pjeva' | 'slusa' | 'pauza';

export interface UlazPjevanja {
  iz: Izvedba;
  izvodjac: Izvodjac;
  boja: Izbor;
  najbolje: number;
  promijeniBoju(b: Izbor): void;
  /** Pjesma je otpjevana do kraja. */
  gotovo(merak: Merak, ms: number): void;
  pjesme(): void;
}

const ODJEK = 1.1;

export class Pjevanje {
  readonly el = document.createElement('section');
  private readonly traka: Traka;
  private readonly merak: Merak;
  private readonly hud: HTMLElement;
  private readonly panel: HTMLElement;
  private stanje: Stanje = 'najava';
  /** Šta se nastavlja poslije pauze i od kojeg trenutka se pjeva i ocjenjuje. */
  private sam = false;
  private od = 0;
  private t = 0;
  private px = 0;
  private prst: number | null = null;
  private raf = 0;
  private pisano = -1;
  private pocetak = 0;

  constructor(private readonly u: UlazPjevanja) {
    this.merak = new Merak(u.iz.traje);
    this.traka = new Traka(u.iz, (t) => this.sam || this.merak.procvjetalo(t));
    this.el.className = 'sv-pjevanje';
    this.el.innerHTML = `<header class="sv-hud" hidden><button type="button" aria-label="Pauza">${IKONE.stani}</button><b>${cist(u.iz.pjesma.ime)}</b><span></span></header><div class="sv-panel"></div>`;
    this.el.prepend(this.traka.el);
    this.hud = this.el.querySelector('.sv-hud')!;
    this.panel = this.el.querySelector('.sv-panel')!;
    this.hud.querySelector('button')!.addEventListener('click', this.pauza);
    this.el.addEventListener('pointerdown', this.dolje);
    this.el.addEventListener('pointermove', this.pomak);
    this.el.addEventListener('pointerup', this.gore);
    this.el.addEventListener('pointercancel', this.gore);
    document.addEventListener('visibilitychange', this.vidljivo);
    this.najava();
  }

  // ---------- ekrani ----------
  private najava() {
    const { iz, izvodjac, najbolje, boja } = this.u, p = iz.pjesma;
    this.stanje = 'najava';
    this.hud.hidden = true;
    const izbor = (b: Izbor, ime: string) => `<label><input type="radio" name="sv-boja" value="${b}"${b === boja ? ' checked' : ''}><span>${ime}</span></label>`;
    this.panel.innerHTML = `<h2 tabindex="-1">${cist(p.ime)}</h2><p>${cist(p.prica)}${najbolje ? ` Najbolje do sada: ${uPostotku(najbolje)}.` : ''}</p>
      <p class="sv-uputa">Drži prst na traci i prati je lijevo i desno. Digni ga kad pjesma uzme dah.</p>
      <fieldset class="sv-boja"><legend>Melodiju nosi</legend>${izbor('oboje', 'Glas i violina')}${izbor('glas', 'Glas')}${izbor('violina', 'Violina')}</fieldset>
      ${izvodjac.ukljucen ? '' : '<button type="button" class="sv-drugo sv-zvuk">Zvuk je isključen. Uključi ga</button>'}
      <button type="button" class="sv-glavno">Zapjevaj</button><div class="sv-dugmad"><button type="button" class="sv-drugo sv-slusaj">Poslušaj prvo</button><button type="button" class="sv-drugo sv-pjesme">Pjesme</button></div><p class="sv-izvor">${cist(p.izvor)}</p>`;
    this.panel.hidden = false;
    this.na('.sv-glavno', () => void this.kreni(false));
    this.na('.sv-slusaj', () => void this.kreni(true));
    this.na('.sv-pjesme', () => this.u.pjesme());
    this.na('.sv-zvuk', () => { izvodjac.ukljucen = true; this.panel.querySelector('.sv-zvuk')!.remove(); this.mjere(); });
    for (const r of this.panel.querySelectorAll<HTMLInputElement>('input')) r.addEventListener('change', () => { this.u.boja = r.value as Izbor; this.u.promijeniBoju(this.u.boja); });
  }

  private na(sta: string, radnja: () => void) { this.panel.querySelector(sta)?.addEventListener('click', radnja); }

  private pauza = () => {
    if (this.stanje !== 'pjeva' && this.stanje !== 'slusa') return;
    this.stanje = 'pauza';
    this.prst = null;
    cancelAnimationFrame(this.raf);
    this.u.izvodjac.stani();
    // nastavlja se od početka stiha u kojem je stalo
    const f = this.u.iz.fraze.find((q) => q.do > this.t) ?? this.u.iz.fraze[this.u.iz.fraze.length - 1]!;
    this.od = Math.max(this.od, f.od > 0.01 ? f.od : 0);
    this.panel.innerHTML = `<h2 tabindex="-1">Pauza</h2><p>Nastavljaš od početka ovog dijela.</p><button type="button" class="sv-glavno">Nastavi</button><div class="sv-dugmad"><button type="button" class="sv-drugo sv-ispocetka">Ispočetka</button><button type="button" class="sv-drugo sv-pjesme">Pjesme</button></div>`;
    this.panel.hidden = false;
    this.na('.sv-glavno', () => void this.kreni(this.sam, this.od));
    this.na('.sv-ispocetka', () => void this.kreni(this.sam));
    this.na('.sv-pjesme', () => this.u.pjesme());
    this.panel.querySelector('h2')!.focus({ preventScroll: true });
  };

  // ---------- tok ----------
  private async kreni(sam: boolean, od = 0) {
    if (this.stanje === 'spremam') return;
    this.stanje = 'spremam';
    this.panel.hidden = true;
    this.hud.hidden = false;
    this.hud.querySelector('span')!.textContent = sam ? 'slušaj' : '';
    this.pisano = -1;
    this.sam = sam;
    this.od = od;
    this.prst = null;
    this.merak.vrati(od);
    if (!od) this.pocetak = performance.now();
    await this.u.izvodjac.kreni(this.u.iz, this.u.boja, od);
    if (this.stanje !== 'spremam') { this.u.izvodjac.stani(); return; }
    if (document.hidden) { this.stanje = 'pjeva'; this.pauza(); return; }
    this.stanje = sam ? 'slusa' : 'pjeva';
    this.t = this.u.izvodjac.vrijeme();
    this.px = this.ciljX(this.t);
    this.traka.obnovi(this.t);
    this.raf = requestAnimationFrame(this.kadar);
  }

  private frazaZa(t: number): Fraza | null {
    const f = frazaU(this.u.iz, t);
    return f && t >= this.od ? f : null;
  }
  /** Visina na kojoj treba biti prst; na dahu i u uvodu to je početak sljedeće fraze. */
  private cilj(t: number): number | null {
    const f = this.frazaZa(t);
    if (f) return visina(f, t);
    const s = this.u.iz.fraze.find((q) => q.od >= t && q.od >= this.od - 1e-6);
    return s ? visina(s, s.od) : null;
  }
  private ciljX(t: number) { const c = this.cilj(t); return c === null ? this.px : this.traka.x(c); }

  private kadar = () => {
    const t = this.u.izvodjac.vrijeme(), dt = Math.max(0, Math.min(0.25, t - this.t));
    this.t = t;
    if (this.sam) { this.prst = -1; this.px += (this.ciljX(t) - this.px) * Math.min(1, dt * 24); }
    const f = this.frazaZa(t), p = f ? visina(f, t) : 0, dx = f ? this.px - this.traka.x(p) : 0, q = f && this.prst !== null ? tacnost(dx) : 0;
    if (f) {
      if (!this.sam) this.merak.dodaj(t, q, dt);
      // dok je prst na traci glas je čist, a dalje sve više falša
      let slog = f.slogovi[0];
      for (const s of f.slogovi) if (s.t <= t) slog = s;
      this.u.izvodjac.kadar(this.prst === null ? null : p + this.traka.polutonova(dx) * (1 - q), slog ? `${slog.t} ${slog.tekst}` : '');
      if (!this.sam) this.pisiMerak();
    } else this.u.izvodjac.kadar(null, '');
    this.traka.crtaj(t, true, this.prst === null || (this.sam && !f) ? null : { x: this.px, tacnost: f ? q : 1 }, this.cilj(t));
    if (t > this.u.iz.traje + ODJEK) { this.zavrsi(); return; }
    this.raf = requestAnimationFrame(this.kadar);
  };

  private pisiMerak() {
    const m = Math.round(this.merak.promila() / 10);
    if (m === this.pisano) return;
    this.pisano = m;
    this.hud.querySelector('span')!.textContent = uPostotku(this.merak.promila());
  }

  private zavrsi() {
    this.u.izvodjac.stani();
    if (!this.sam) { this.stanje = 'najava'; this.u.gotovo(this.merak, Math.round(performance.now() - this.pocetak)); return; }
    this.sam = false;
    this.merak.vrati(0);
    this.najava();
    this.mjere();
  }

  // ---------- prst ----------
  private lijevo = 0;
  private dolje = (e: PointerEvent) => {
    if (this.stanje !== 'pjeva' || (e.target as Element).closest('button')) return;
    this.lijevo = this.el.getBoundingClientRect().left;
    this.prst = e.pointerId;
    this.px = e.clientX - this.lijevo;
    try { this.el.setPointerCapture(e.pointerId); } catch { /* prst je već dignut */ }
  };
  private pomak = (e: PointerEvent) => { if (e.pointerId === this.prst) this.px = e.clientX - this.lijevo; };
  private gore = (e: PointerEvent) => { if (e.pointerId === this.prst) this.prst = null; };
  private vidljivo = () => { if (document.hidden) this.pauza(); };

  mjere() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.traka.velicina(w, h);
    if (this.stanje === 'najava') {
      const t = this.traka.trenutakZa(h - this.panel.offsetHeight - 40);
      this.traka.obnovi(t);
      this.traka.crtaj(t, false, null, null);
    } else {
      this.traka.obnovi(this.t);
      this.traka.crtaj(this.t, true, null, this.cilj(this.t));
    }
  }
  fokus() { this.panel.querySelector('h2')?.focus({ preventScroll: true }); }

  unisti() {
    this.stanje = 'najava';
    cancelAnimationFrame(this.raf);
    this.u.izvodjac.stani();
    document.removeEventListener('visibilitychange', this.vidljivo);
    this.el.remove();
  }
}
