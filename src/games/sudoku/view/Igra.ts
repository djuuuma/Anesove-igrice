/** Jedan nivo: tabla, alati, brojevi i ploča ispod table (uputa, savjet, pauza, kraj). */
import { iconSvg } from '../../../lib/icons';
import { countWord } from '../../../lib/rijeci';
import { BROJ_NIVOA, type Najbolje } from '../logic/napredak';
import {
  gotoviBrojevi, jeGreska, mozeObrisati, NAJVISE_MS, novaPartija, obrisi, ponisti, rijesena, upisi, zabiljezi, zvjezdice,
  type Nivo, type Partija,
} from '../logic/partija';
import { nadjiSavjet, type Savjet } from '../logic/savjet';
import { JEDINICE, POLJA, SUSJEDI, bit, jediniceOd, kolona, red } from '../logic/tabla';
import type { Zvuk } from '../zvuk';
import { mirno, PAUZA, satTekst, STRELICA, tezinaNivoa, zvjezdiceSvg } from './izgled';

const BROJEVI = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const STRELICE: Record<string, [red: number, kolona: number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

export interface IgraOpcije {
  nivo: Nivo;
  /** Započeta partija, ili null za novu. */
  partija: Partija | null;
  /** Pokaži pravilo prije prve partije. */
  uputa: boolean;
  zvuk: Zvuk;
  vibriraj(uzorak: number | number[]): void;
  sacuvaj(p: Partija): void;
  /** Upiše rezultat; vraća najbolje do sada (s ovim), sve zvjezdice i sljedeći nivo, ili null poslije zadnjeg. */
  rijesen(r: Najbolje): { najbolje: Najbolje; ukupno: number; sljedeci: number | null };
  sviNivoi(): void;
  igraj(nivo: number): void;
}

type Ploca = 'uputa' | 'savjet' | 'pauza' | 'kraj';

export class Igra {
  readonly el = document.createElement('div');
  private p: Partija;
  private izabrano: number;
  private biljezi = false;
  private ploca: Ploca | null = null;
  private savjet: Savjet | null = null;
  private gotovo = false;
  /** Početak mjerenja (performance.now), null dok vrijeme stoji. */
  private od: number | null = null;
  private readonly sat: ReturnType<typeof setInterval>;
  private krajTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly polja: HTMLButtonElement[];
  private readonly brojevi: HTMLButtonElement[];
  private readonly vrijeme: HTMLElement;
  private readonly tabla: HTMLElement;
  private readonly plocaEl: HTMLElement;

  constructor(private readonly o: IgraOpcije) {
    const t = tezinaNivoa(o.nivo.broj);
    this.p = o.partija ?? novaPartija(o.nivo);
    this.izabrano = this.p.polja.indexOf(0);
    this.el.className = 'su-igra';
    this.el.style.setProperty('--su-k', t.boja);
    this.el.style.setProperty('--su-m', t.broj);
    const alat = (ime: string, ikona: string, tekst: string) => `<button data-alat="${ime}">${ikona}<span>${tekst}</span></button>`;
    this.el.innerHTML = `
      <header class="su-zag su-sirina">
        <button class="su-kvadrat" data-alat="nazad" aria-label="Svi nivoi">${STRELICA}</button>
        <h2>Nivo ${o.nivo.broj}<span>${t.ime}</span></h2>
        <button class="su-sat" data-alat="pauza" aria-label="Pauza"><time></time>${PAUZA}</button>
      </header>
      <div class="su-tabla" role="group" aria-label="Sudoku tabla">${JEDINICE.slice(18).map((k) => `<div class="su-kutija">${k.map((i) => `<button class="su-polje" data-i="${i}"></button>`).join('')}</div>`).join('')}</div>
      <div class="su-dolje su-sirina">
        <div class="su-alati">${alat('ponisti', iconSvg('ponisti'), 'Poništi')}${alat('obrisi', iconSvg('obrisi'), 'Obriši')}${alat('biljeske', iconSvg('olovka'), 'Bilješke')}${alat('savjet', iconSvg('savjet'), 'Savjet')}</div>
        <div class="su-brojevi" role="group" aria-label="Brojevi">${BROJEVI.map((d) => `<button data-broj="${d}">${d}</button>`).join('')}</div>
        <div class="su-ploca" aria-live="polite"></div>
      </div>`;
    this.polja = [...this.el.querySelectorAll<HTMLButtonElement>('.su-polje')].sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i));
    this.brojevi = [...this.el.querySelectorAll<HTMLButtonElement>('[data-broj]')];
    this.vrijeme = this.el.querySelector('time')!;
    this.tabla = this.el.querySelector('.su-tabla')!;
    this.plocaEl = this.el.querySelector('.su-ploca')!;
    this.el.addEventListener('click', this.klik);
    window.addEventListener('keydown', this.tipka);
    window.addEventListener('pagehide', this.zapamti);
    document.addEventListener('visibilitychange', this.vidljivost);
    this.sat = setInterval(this.otkucaj, 1000);
    if (o.uputa) this.otvoriPlocu('uputa', 'Popuni prazna polja brojevima od 1 do 9. U svakom redu, koloni i kutiji svaki broj ide samo jednom.', ['nastavi', 'Počni']);
    else this.pokreniSat();
    this.crtaj();
    this.otkucaj();
  }

  unisti() {
    clearInterval(this.sat);
    clearTimeout(this.krajTimer);
    this.zapamti();
    window.removeEventListener('keydown', this.tipka);
    window.removeEventListener('pagehide', this.zapamti);
    document.removeEventListener('visibilitychange', this.vidljivost);
    this.el.remove();
  }

  // ---------- vrijeme ----------
  private ms = () => Math.min(NAJVISE_MS, this.p.ms + (this.od === null ? 0 : performance.now() - this.od));
  private pokreniSat() { if (!document.hidden && !this.gotovo) this.od ??= performance.now(); }
  private zaustaviSat() { this.p = { ...this.p, ms: this.ms() }; this.od = null; }
  private otkucaj = () => { if (!document.hidden) this.vrijeme.textContent = satTekst(this.ms()); };
  private zapamti = () => { if (!this.gotovo) this.o.sacuvaj({ ...this.p, ms: this.ms() }); };
  /** Vrijeme stoji dok se aplikacija ne vidi i dok je otvorena uputa, savjet ili pauza. */
  private vidljivost = () => {
    if (document.hidden) { this.zaustaviSat(); this.zapamti(); }
    else if (!this.ploca) this.pokreniSat();
  };

  // ---------- unos ----------
  private klik = (e: MouseEvent) => {
    this.o.zvuk.probudi();
    const { i, broj, alat } = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset ?? {};
    if (i !== undefined) this.izaberi(Number(i));
    else if (broj !== undefined) this.broj(Number(broj));
    else if (alat !== undefined) this.alat(alat);
  };

  private tipka = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    this.o.zvuk.probudi();
    if (e.key === 'Escape' && this.ploca === 'savjet') return this.zatvoriPlocu();
    if (this.ploca || this.gotovo) return;
    const smjer = STRELICE[e.key];
    if (smjer) {
      const r = red(this.izabrano) + smjer[0], k = kolona(this.izabrano) + smjer[1];
      if (r >= 0 && r < 9 && k >= 0 && k < 9) this.izaberi(r * 9 + k);
      if (this.tabla.contains(document.activeElement)) this.polja[this.izabrano].focus();
      e.preventDefault();
    } else if (/^[1-9]$/.test(e.key)) this.broj(Number(e.key));
    else if (e.key === 'Backspace' || e.key === 'Delete') this.alat('obrisi');
  };

  private izaberi(i: number) {
    if (this.gotovo || this.ploca === 'pauza' || this.ploca === 'uputa') return;
    this.izabrano = i;
    if (this.ploca === 'savjet') this.zatvoriPlocu();
    this.crtaj();
  }

  private broj(d: number) {
    if (this.ploca || this.gotovo) return;
    if (this.biljezi) {
      if (this.promijeni(zabiljezi(this.p, this.izabrano, d))) this.o.zvuk.biljeska();
    } else this.upisiBroj(this.izabrano, d);
  }

  private alat(ime: string) {
    if (ime === 'nazad') return this.o.sviNivoi();
    if (ime === 'sljedeci') return this.o.igraj(Number(this.plocaEl.dataset.sljedeci));
    if (ime === 'nastavi') return this.zatvoriPlocu();
    if (ime === 'upisi' && this.savjet) {
      const { polje, broj } = this.savjet;
      this.zatvoriPlocu();
      return this.upisiBroj(polje, broj);
    }
    if (ime === 'ispocetka') {
      this.p = novaPartija(this.o.nivo);
      this.izabrano = this.p.polja.indexOf(0);
      this.biljezi = false;
      this.zapamti();
      this.zatvoriPlocu();
      return this.otkucaj();
    }
    if (this.ploca || this.gotovo) return;
    if (ime === 'ponisti') {
      const zadnji = this.p.istorija.at(-1);
      if (zadnji) this.izabrano = zadnji[0][0];
      this.promijeni(ponisti(this.p));
    } else if (ime === 'obrisi') this.promijeni(obrisi(this.o.nivo, this.p, this.izabrano));
    else if (ime === 'biljeske') { this.biljezi = !this.biljezi; this.crtaj(); }
    else if (ime === 'savjet') this.pokaziSavjet();
    else if (ime === 'pauza') this.otvoriPlocu('pauza', '<b>Pauza</b>', ['nastavi', 'Nastavi'], ['ispocetka', 'Počni nivo ispočetka']);
  }

  private promijeni(nova: Partija): boolean {
    if (nova === this.p) return false;
    this.p = nova;
    this.crtaj();
    this.zapamti();
    return true;
  }

  private upisiBroj(i: number, d: number) {
    const greske = this.p.greske;
    this.izabrano = i;
    if (!this.promijeni(upisi(this.o.nivo, this.p, i, d))) return;
    const el = this.polja[i].firstElementChild;
    if (this.p.greske > greske) {
      this.o.zvuk.greska();
      this.o.vibriraj(60);
      if (!mirno()) el?.animate([0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 260);
      return;
    }
    this.o.zvuk.upis();
    if (!mirno()) el?.animate([{ transform: 'scale(.55)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1.2)' });
    if (rijesena(this.o.nivo, this.p)) return this.zavrsi(i);
    const pune = jediniceOd(i).filter((u) => JEDINICE[u].every((j) => this.p.polja[j] === this.o.nivo.rjesenje[j]));
    if (!pune.length) return;
    this.o.zvuk.jedinica();
    this.talas(i, new Set(pune.flatMap((u) => JEDINICE[u])), [{ filter: 'none' }, { filter: 'brightness(.84)' }, { filter: 'none' }], 140, 42);
  }

  /** Kratak talas preko polja, od `i` prema van. */
  private talas(i: number, polja: Iterable<number>, kadrovi: Keyframe[], kasni: number, korak: number) {
    if (mirno()) return;
    for (const j of polja) this.polja[j].animate(kadrovi, { duration: 420, delay: kasni + korak * Math.hypot(red(i) - red(j), kolona(i) - kolona(j)), easing: 'ease-out' });
  }

  // ---------- ploča ispod table ----------
  private otvoriPlocu(ploca: Ploca, html: string, glavno: [alat: string, tekst: string], drugo?: [alat: string, tekst: string]) {
    this.zaustaviSat();
    this.ploca = ploca;
    this.plocaEl.innerHTML = `<div class="su-tekst">${html}</div><button class="su-glavno" data-alat="${glavno[0]}">${glavno[1]}</button>${drugo ? `<button class="su-link" data-alat="${drugo[0]}">${drugo[1]}</button>` : ''}`;
    this.el.dataset.ploca = ploca;
  }

  private zatvoriPlocu() {
    this.ploca = null;
    this.savjet = null;
    delete this.el.dataset.ploca;
    this.plocaEl.textContent = '';
    this.pokreniSat();
    this.crtaj();
  }

  private pokaziSavjet() {
    const s = nadjiSavjet(this.p.polja, this.o.nivo.rjesenje, this.izabrano);
    if (!s) return;
    this.savjet = s;
    this.izabrano = s.polje;
    this.p = { ...this.p, savjeti: this.p.savjeti + 1 };
    this.otvoriPlocu('savjet', s.tekst, ['upisi', `Upiši ${s.broj}`], ['nastavi', 'Upisaću sam']);
    this.zapamti();
    this.crtaj();
  }

  private zavrsi(i: number) {
    this.zaustaviSat();
    this.gotovo = true;
    const { greske, savjeti } = this.p, r: Najbolje = { zvjezdice: zvjezdice(this.p), ms: Math.max(1, Math.round(this.p.ms)) };
    const { najbolje, ukupno, sljedeci } = this.o.rijesen(r);
    this.crtaj();
    this.otkucaj();
    this.o.zvuk.kraj();
    this.o.vibriraj([30, 60, 30, 60, 90]);
    this.talas(i, POLJA, [{ transform: 'none' }, { transform: 'scale(1.14)', zIndex: 2 }, { transform: 'none' }], 200, 55);
    const pomoc = [
      greske ? `${greske} ${countWord(greske, ['greška', 'greške', 'grešaka'])}` : 'bez greške',
      ...(savjeti ? [`${savjeti} ${countWord(savjeti, ['savjet', 'savjeta', 'savjeta'])}`] : []),
    ].join(', ');
    const dodatak = sljedeci === null ? `Ukupno ${ukupno} od ${BROJ_NIVOA * 3} zvjezdica.` : r.zvjezdice < 3 ? 'Tri zvjezdice su za nivo bez greške i savjeta.' : najbolje.ms < r.ms ? `Najbolje vrijeme je ${satTekst(najbolje.ms)}.` : '';
    this.krajTimer = setTimeout(() => {
      this.plocaEl.dataset.sljedeci = String(sljedeci ?? '');
      this.otvoriPlocu(
        'kraj',
        `${zvjezdiceSvg(r.zvjezdice)}<b>${sljedeci === null ? 'Riješeno je svih 20 nivoa' : 'Riješeno'}</b><span>Vrijeme ${satTekst(r.ms)}, ${pomoc}</span>${dodatak ? `<span class="su-dodatak">${dodatak}</span>` : ''}`,
        sljedeci === null ? ['nazad', 'Svi nivoi'] : ['sljedeci', `Igraj nivo ${sljedeci}`],
        sljedeci === null ? undefined : ['nazad', 'Svi nivoi'],
      );
    }, mirno() ? 0 : 1000);
  }

  // ---------- crtanje ----------
  private crtaj() {
    const { nivo } = this.o, { polja, biljeske } = this.p, s = this.savjet;
    // uz obrazac se isti brojevi ne ističu, da se vide samo polja o kojima tekst govori
    const isti = s ? (s.obrazac ? 0 : s.broj) : polja[this.izabrano], uz = new Set(s ? s.oznacena : SUSJEDI[this.izabrano]);
    POLJA.forEach((i) => {
      const d = polja[i], greska = jeGreska(nivo, this.p, i), el = this.polja[i];
      const klase = ['su-polje'];
      if (!nivo.zadato[i] && d) klase.push('su-moj');
      if (greska) klase.push('su-greska');
      if (!this.gotovo) {
        if (i === this.izabrano) klase.push('su-izabrano');
        else if (isti && d === isti) klase.push('su-isti');
        else if (uz.has(i)) klase.push(s?.obrazac ? 'su-obrazac' : 'su-uz');
      }
      el.className = klase.join(' ');
      el.tabIndex = i === this.izabrano ? 0 : -1;
      const b = biljeske[i];
      const html = d ? `<span>${d}</span>` : b ? `<span class="su-biljeske">${BROJEVI.map((n) => `<i>${b & bit(n) ? n : ''}</i>`).join('')}</span>` : '';
      if (el.dataset.sta !== html) { el.innerHTML = html; el.dataset.sta = html; }
      const stanje = d ? `${d}${greska ? ', pogrešno' : nivo.zadato[i] ? ', zadato' : ''}` : b ? `bilješke ${BROJEVI.filter((n) => b & bit(n)).join(' ')}` : 'prazno';
      el.setAttribute('aria-label', `Red ${red(i) + 1}, kolona ${kolona(i) + 1}, ${stanje}`);
      if (i === this.izabrano) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    });
    const gotovi = gotoviBrojevi(nivo, this.p);
    this.brojevi.forEach((b, k) => { b.disabled = gotovi.includes(k + 1); });
    const alat = (ime: string) => this.el.querySelector<HTMLButtonElement>(`.su-alati [data-alat="${ime}"]`)!;
    alat('ponisti').disabled = this.p.istorija.length === 0;
    alat('obrisi').disabled = !mozeObrisati(nivo, this.p, this.izabrano);
    alat('biljeske').setAttribute('aria-pressed', String(this.biljezi));
    this.el.classList.toggle('su-biljezi', this.biljezi);
  }
}
