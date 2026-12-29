/** Jedna pjesma: najava, pjevanje u mikrofon, slušanje i pauza. Crta samo dok pjesma teče ili se namješta glas. */
import { Merak, uPostotku } from '../logic/merak';
import { frazaU, razvij, visina, type Fraza, type Izvedba, type Pjesma } from '../logic/pjesma';
import { Glas, pomakZaGlas, Slusalac, tacnostGlasa } from '../logic/sluh';
import type { Izvodjac } from '../zvuk/izvodjac';
import type { Mikrofon, Smetnja } from '../zvuk/mikrofon';
import { cist, IKONE } from './izgled';
import { Traka } from './Traka';

type Stanje = 'najava' | 'spremam' | 'glas' | 'pjeva' | 'slusa' | 'pauza';

export interface UlazPjevanja {
  pjesma: Pjesma;
  izvodjac: Izvodjac;
  mikrofon: Mikrofon;
  slusalice: boolean;
  /** Ton koji je pjevaču ugodan (polutonovi od A4); null dok se ne namjesti. */
  ugodno: number | null;
  najbolje: number;
  promijeniSlusalice(da: boolean): void;
  promijeniUgodno(p: number): void;
  /** Pjesma je otpjevana do kraja. */
  gotovo(iz: Izvedba, merak: Merak, ms: number): void;
  pjesme(): void;
}

const ODJEK = 1.1;
/** U uvodu glas da prvi ton (s), pa se do pjesme mjeri koliko je soba bučna. */
const INTONACIJA = 1.2;
/** Melodija u slušalicama je tiša od pjevača; za namještanje glasa treba ovoliko sekundi tona. */
const TIHO = 0.4, DOSTA_GLASA = 1.1;
/** Toliko sekundi trake bez glasa, pa igra kaže da ne čuje. */
const NE_CUJEM = 4;

const SMETNJE: Readonly<Record<Smetnja, readonly [string, string]>> = {
  zabranjen: ['Mikrofon nije dozvoljen', 'Bez njega te igra ne čuje. Dozvoli mikrofon za ovu stranicu u postavkama preglednika (ikona pored adrese) ili telefona, pa pokušaj ponovo.'],
  nema: ['Mikrofon se ne javlja', 'Možda ga koristi druga aplikacija ili poziv. Zatvori je, pa pokušaj ponovo.'],
  nepodrzan: ['Ovaj preglednik nema mikrofon', 'Otvori igru u Chromeu ili Safariju. Pjesmu i ovdje možeš poslušati.'],
};

export class Pjevanje {
  readonly el = document.createElement('section');
  private iz!: Izvedba;
  private traka!: Traka;
  private merak!: Merak;
  private readonly hud: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly javka: HTMLElement;
  private stanje: Stanje = 'najava';
  /** Šta se nastavlja poslije pauze i od kojeg trenutka se pjeva i ocjenjuje. */
  private sam = false;
  private od = 0;
  private t = 0;
  private px = 0;
  private raf = 0;
  private pisano = -1;
  private pocetak = 0;
  private glas = new Glas();
  private slusalac!: Slusalac;
  private bezGlasa = 0;
  /** Previsoka pjesma se svira oktavu niže; pjevaču se oktava ionako ne računa. */
  private oktava = 0;

  constructor(private readonly u: UlazPjevanja) {
    this.el.className = 'sv-pjevanje';
    this.el.innerHTML = `<header class="sv-hud" hidden><button type="button" aria-label="Pauza">${IKONE.stani}</button><b>${cist(u.pjesma.ime)}</b><span></span></header><p class="sv-javka" role="status" hidden>Ne čujem te. Pjevaj glasnije ili primakni telefon.</p><div class="sv-panel"></div>`;
    this.hud = this.el.querySelector('.sv-hud')!;
    this.panel = this.el.querySelector('.sv-panel')!;
    this.javka = this.el.querySelector('.sv-javka')!;
    this.hud.querySelector('button')!.addEventListener('click', this.pauza);
    document.addEventListener('visibilitychange', this.vidljivo);
    this.namjesti();
    this.najava();
  }

  /** Pjesma u visini ovog pjevača. Slika trake je ista, mijenja se samo ono što se čuje i traži. */
  private namjesti() {
    const { pjesma, ugodno } = this.u, zapis = razvij(pjesma), pomak = ugodno === null ? 0 : pomakZaGlas(zapis, ugodno);
    this.iz = pomak ? razvij({ ...pjesma, ton: (pjesma.ton ?? 0) + pomak }) : zapis;
    this.oktava = this.iz.najvise > 8 ? -12 : 0;
    this.merak = new Merak(this.iz.traje);
    this.slusalac = new Slusalac(this.iz.fraze);
    this.traka?.el.remove();
    this.traka = new Traka(this.iz, (t) => this.sam || this.merak.procvjetalo(t));
    this.el.prepend(this.traka.el);
  }

  // ---------- ekrani ----------
  private pokazi(html: string) {
    this.panel.innerHTML = html;
    this.panel.hidden = false;
    this.na('.sv-pjesme', () => this.u.pjesme());
  }
  private na(sta: string, radnja: () => void) { this.panel.querySelector(sta)?.addEventListener('click', radnja); }

  private najava() {
    const { izvodjac, najbolje, slusalice, pjesma: p, ugodno } = this.u;
    this.stanje = 'najava';
    this.hud.hidden = this.javka.hidden = true;
    const izbor = (da: boolean, ime: string) => `<label><input type="radio" name="sv-kuda" value="${da ? 1 : ''}"${da === slusalice ? ' checked' : ''}><span>${ime}</span></label>`;
    this.pokazi(`<h2 tabindex="-1">${cist(p.ime)}</h2><p>${cist(p.prica)}${najbolje ? ` Najbolje do sada: ${uPostotku(najbolje)}.` : ''}</p>
      <p class="sv-uputa">Pjevaj naglas. Loptica je tvoj glas: ulijevo je dublje, udesno više. Drži je na traci.</p>
      <fieldset class="sv-izbor"><legend>Kako slušaš</legend>${izbor(false, 'Preko zvučnika')}${izbor(true, 'Imam slušalice')}</fieldset>
      ${izvodjac.ukljucen ? '' : '<button type="button" class="sv-drugo sv-zvuk">Zvuk je isključen. Uključi ga</button>'}
      <button type="button" class="sv-glavno">Zapjevaj</button><div class="sv-dugmad"><button type="button" class="sv-drugo sv-slusaj">Poslušaj prvo</button><button type="button" class="sv-drugo sv-pjesme">Pjesme</button></div>
      ${ugodno === null ? '' : '<button type="button" class="sv-visina">Preduboko ili previsoko? Namjesti visinu</button>'}<p class="sv-izvor">${cist(p.izvor)}</p>`);
    this.na('.sv-glavno', () => void this.zapjevaj());
    this.na('.sv-slusaj', () => void this.kreni(true));
    this.na('.sv-visina', () => void this.zapjevaj(true));
    this.na('.sv-zvuk', () => { izvodjac.ukljucen = true; this.panel.querySelector('.sv-zvuk')!.remove(); this.mjere(); });
    for (const r of this.panel.querySelectorAll<HTMLInputElement>('input')) r.addEventListener('change', () => { this.u.slusalice = !!r.value; this.u.promijeniSlusalice(!!r.value); });
  }

  private smetnja(s: Smetnja) {
    const [naslov, tekst] = SMETNJE[s];
    this.stanje = 'najava';
    this.hud.hidden = true;
    this.pokazi(`<h2 tabindex="-1">${naslov}</h2><p>${tekst}</p>${s === 'nepodrzan' ? '' : '<button type="button" class="sv-glavno">Pokušaj ponovo</button>'}<div class="sv-dugmad"><button type="button" class="sv-drugo sv-slusaj">Poslušaj pjesmu</button><button type="button" class="sv-drugo sv-pjesme">Pjesme</button></div>`);
    this.na('.sv-glavno', () => void this.zapjevaj());
    this.na('.sv-slusaj', () => void this.kreni(true));
    this.fokus();
    this.mjere();
  }

  private pauza = () => {
    if (this.stanje === 'glas') { cancelAnimationFrame(this.raf); this.u.mikrofon.ukljuci(false); this.najava(); this.mjere(); return; }
    if (this.stanje !== 'pjeva' && this.stanje !== 'slusa') return;
    this.stanje = 'pauza';
    cancelAnimationFrame(this.raf);
    this.u.izvodjac.stani();
    this.u.mikrofon.ukljuci(false);
    this.javka.hidden = true;
    // nastavlja se od početka stiha u kojem je stalo
    const f = this.iz.fraze.find((q) => q.do > this.t) ?? this.iz.fraze[this.iz.fraze.length - 1]!;
    this.od = Math.max(this.od, f.od > 0.01 ? f.od : 0);
    this.pokazi('<h2 tabindex="-1">Pauza</h2><p>Nastavljaš od početka ovog dijela.</p><button type="button" class="sv-glavno">Nastavi</button><div class="sv-dugmad"><button type="button" class="sv-drugo sv-ispocetka">Ispočetka</button><button type="button" class="sv-drugo sv-pjesme">Pjesme</button></div>');
    this.na('.sv-glavno', () => void this.nastavi(this.od));
    this.na('.sv-ispocetka', () => void this.nastavi(0));
    this.fokus();
  };

  // ---------- mikrofon ----------
  /** Otvori mikrofon na dodir; vraća da li igra sluša. */
  private async slusaj(): Promise<boolean> {
    this.stanje = 'spremam';
    const s = await this.u.mikrofon.otvori(this.u.slusalice);
    if (this.stanje !== 'spremam') { this.u.mikrofon.ukljuci(false); return false; }
    if (s) { this.smetnja(s); return false; }
    // sakrivena aplikacija zatvara mikrofon i dok telefon još pita za dozvolu
    if (!this.u.mikrofon.otvoren) { this.najava(); this.mjere(); return false; }
    return true;
  }

  private async zapjevaj(ponovo = false) {
    if (this.stanje !== 'najava' || !(await this.slusaj())) return;
    if (this.u.ugodno === null || ponovo) this.namjestanje(); else await this.kreni(false);
  }

  private async nastavi(od: number) {
    if (this.stanje !== 'pauza') return;
    if (this.sam || (await this.slusaj())) await this.kreni(this.sam, od);
  }

  /** Pjevač zapjeva u visini koja mu prija, a pjesma se pomjeri prema njoj. */
  private namjestanje() {
    this.stanje = 'glas';
    this.pokazi('<h2 tabindex="-1">Zapjevaj „aaa“</h2><p>Drži jedan ton, onako kako ti je najlakše. Pjesmu ću pomjeriti prema tvom glasu.</p><div class="sv-glasnoca" role="img" aria-label="Koliko je tona snimljeno"><i></i></div><button type="button" class="sv-drugo sv-preskoci">Preskoči</button>');
    this.na('.sv-preskoci', () => { cancelAnimationFrame(this.raf); void this.kreni(false); });
    this.fokus();
    this.mjere();
    const puni = this.panel.querySelector<HTMLElement>('.sv-glasnoca i')!, tonovi: number[] = [], glas = new Glas();
    let dosta = 0, proslo = performance.now();
    glas.prag = 0.008;
    const kadar = () => {
      const sada = performance.now(), dt = Math.min(0.1, (sada - proslo) / 1000), p = glas.primi(this.u.mikrofon.slusaj(), sada / 1000);
      proslo = sada;
      // klizanje i govor se ne broje: ton mora stajati
      const zadnji = tonovi[tonovi.length - 1];
      if (p !== null) { if (zadnji !== undefined && Math.abs(p - zadnji) < 0.6) dosta += dt; tonovi.push(p); if (tonovi.length > 90) tonovi.shift(); }
      puni.style.transform = `scaleX(${Math.min(1, dosta / DOSTA_GLASA)})`;
      if (dosta < DOSTA_GLASA) { this.raf = requestAnimationFrame(kadar); return; }
      const ugodno = tonovi.sort((a, b) => a - b)[tonovi.length >> 1]!;
      this.u.ugodno = ugodno;
      this.u.promijeniUgodno(ugodno);
      this.namjesti();
      this.mjere();
      void this.kreni(false);
    };
    this.raf = requestAnimationFrame(kadar);
  }

  // ---------- tok ----------
  private async kreni(sam: boolean, od = 0) {
    this.stanje = 'spremam';
    this.panel.hidden = true;
    this.hud.hidden = false;
    this.hud.querySelector('span')!.textContent = sam ? 'slušaj' : '';
    this.pisano = -1;
    this.sam = sam;
    this.od = od;
    this.bezGlasa = 0;
    this.glas = new Glas();
    this.merak.vrati(od);
    if (!od) this.pocetak = performance.now();
    if (sam) this.u.mikrofon.ukljuci(false);
    await this.u.izvodjac.kreni(this.iz, od);
    if (this.stanje !== 'spremam') { this.u.izvodjac.stani(); return; }
    this.stanje = sam ? 'slusa' : 'pjeva';
    if (document.hidden) { this.pauza(); return; }
    this.uvodOd = this.t = this.u.izvodjac.vrijeme();
    this.px = this.ciljX(this.t);
    this.mjere();
    this.raf = requestAnimationFrame(this.kadar);
  }
  private uvodOd = 0;

  private frazaZa(t: number): Fraza | null {
    const f = frazaU(this.iz, t);
    return f && t >= this.od ? f : null;
  }
  /** Visina trake na crti; na dahu i u uvodu to je početak sljedeće fraze. */
  private cilj(t: number): number | null {
    const f = this.frazaZa(t);
    if (f) return visina(f, t);
    const s = this.iz.fraze.find((q) => q.od >= t && q.od >= this.od - 1e-6);
    return s ? visina(s, s.od) : null;
  }
  private ciljX(t: number) { const c = this.cilj(t); return c === null ? this.px : this.traka.x(c); }

  private kadar = () => {
    const t = this.u.izvodjac.vrijeme(), dt = Math.max(0, Math.min(0.25, t - this.t));
    this.t = t;
    const cilj = this.cilj(t), odstupa = this.sam ? 0 : this.cuj(t, dt);
    this.sviraj(t);
    if (odstupa !== null) this.px += (this.traka.x((cilj ?? 0) + odstupa) - this.px) * Math.min(1, dt * 18);
    this.traka.crtaj(t, true, odstupa === null || cilj === null ? null : { x: this.px, tacnost: tacnostGlasa(odstupa) }, cilj, this.sam ? t : t - this.slusalac.kasni);
    if (t > this.iz.traje + ODJEK) { this.zavrsi(); return; }
    this.raf = requestAnimationFrame(this.kadar);
  };

  /** Šta pjevač pjeva sada i koliko to vrijedi. Vraća odstupanje u polutonovima, null kad se glas ne čuje. */
  private cuj(t: number, dt: number): number | null {
    const c = this.u.mikrofon.slusaj();
    if (t < this.od - 0.2) {
      if (t > this.uvodOd + INTONACIJA + 0.3) this.glas.slusajTisinu(c.jacina);
      return null;
    }
    this.glas.postaviPrag();
    const p = this.glas.primi(c, t), o = p === null ? null : this.slusalac.uporedi(p, t, dt);
    const s = t - this.slusalac.kasni;
    if (this.frazaZa(s)) {
      this.merak.dodaj(s, o === null ? 0 : tacnostGlasa(o), dt);
      this.pisiMerak();
      this.bezGlasa = p === null ? this.bezGlasa + dt : 0;
      this.javka.hidden = this.bezGlasa < NE_CUJEM;
    }
    return o;
  }

  /**
   * Melodija se čuje cijela samo kad igra pjeva sama. Uz pjevača ide tiho u slušalicama, a preko zvučnika nikako,
   * jer bi je mikrofon čuo i ocijenio umjesto njega.
   */
  private sviraj(t: number) {
    const { izvodjac, slusalice } = this.u, f = this.frazaZa(t);
    if (f && (this.sam || slusalice)) {
      let slog = f.slogovi[0];
      for (const s of f.slogovi) if (s.t <= t) slog = s;
      izvodjac.kadar(visina(f, t) + this.oktava, slog ? `${slog.t} ${slog.tekst}` : '', this.sam ? 1 : TIHO);
    } else if (!this.sam && t < Math.min(this.uvodOd + INTONACIJA, this.od - 0.6)) izvodjac.kadar((this.cilj(this.od) ?? 0) + this.oktava, 'a', 0.7);
    else izvodjac.kadar(null, '');
  }

  private pisiMerak() {
    const m = this.merak.promila(), pisi = Math.round(m / 10);
    if (pisi === this.pisano) return;
    this.pisano = pisi;
    this.hud.querySelector('span')!.textContent = uPostotku(m);
  }

  private zavrsi() {
    this.u.izvodjac.stani();
    this.u.mikrofon.ukljuci(false);
    if (!this.sam) { this.stanje = 'najava'; this.u.gotovo(this.iz, this.merak, Math.round(performance.now() - this.pocetak)); return; }
    this.sam = false;
    this.merak.vrati(0);
    this.najava();
    this.mjere();
  }

  private vidljivo = () => {
    if (!document.hidden) return;
    this.pauza();
    this.u.mikrofon.zatvori();
  };

  mjere() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.traka.velicina(w, h);
    if (this.stanje === 'pjeva' || this.stanje === 'slusa' || this.stanje === 'pauza') {
      this.traka.obnovi(this.t);
      this.traka.crtaj(this.t, true, null, this.cilj(this.t));
    } else {
      const t = this.traka.trenutakZa(h - this.panel.offsetHeight - 40);
      this.traka.obnovi(t);
      this.traka.crtaj(t, false, null, null);
    }
  }
  fokus() { this.panel.querySelector('h2')?.focus({ preventScroll: true }); }

  unisti() {
    this.stanje = 'najava';
    cancelAnimationFrame(this.raf);
    this.u.izvodjac.stani();
    this.u.mikrofon.ukljuci(false);
    document.removeEventListener('visibilitychange', this.vidljivo);
    this.el.remove();
  }
}
