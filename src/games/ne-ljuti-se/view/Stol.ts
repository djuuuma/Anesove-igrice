/** Partija u toku: generator iz pravila javlja šta se desilo, a ovdje se to vidi, čuje i, kad je red na čovjeka, pita. */
import { jePitanje, partija, type Dogadjaj, type Odgovor, type Pitanje } from '../logic/pravila';
import { odluci } from '../logic/racunar';
import { ime, jeCovjek, jeSam, okrenut, type Sastav } from '../logic/sastav';
import { cilj, type Stanje } from '../logic/stanje';
import { BROJ_POLJA, STRANE, tablaPo, type Strana } from '../logic/table';
import type { Zvuk } from '../zvuk';
import { MENI, SAKA } from './izgled';
import { BACANJE_MS, Kocka } from './Kocka';
import { Ploca } from './Ploca';
import { Ritam } from './ritam';

/** Koliko traje jedan korak figure. */
const KORAK_MS = { covjek: 165, racunar: 125 } as const;

export interface StolOpcije {
  stanje: Stanje;
  sastav: Sastav;
  zvuk: Zvuk;
  vibriraj: (ms: number) => void;
  /** Početak svakog poteza; null kad je partija gotova. */
  sacuvaj: (st: Stanje | null) => void;
  kraj: (st: Stanje, pobjednik: Strana) => void;
  meni: () => void;
}

export class Stol {
  readonly el = document.createElement('section');
  private readonly ritam = new Ritam();
  private readonly kocka = new Kocka(this.ritam);
  private readonly ploca: Ploca;
  private readonly dolje = document.createElement('div');
  private readonly tekst: HTMLElement;
  private readonly dugmad: HTMLElement;
  private gotovo = false;
  /** Računar je na potezu, pa dodir ubrzava. */
  private gledam = false;
  /** Dodir na kocku, kad se čeka bacanje. */
  private naKocku: (() => void) | null = null;

  constructor(private readonly o: StolOpcije) {
    const { stanje: st, sastav } = o;
    this.ploca = new Ploca(tablaPo(st.tabla)!, st.igraju, STRANE.map((s) => ime(sastav, s)), this.ritam);
    this.el.className = 'nlj-stol';
    this.dolje.className = 'nlj-dolje';
    this.dolje.innerHTML = `<div class="nlj-okret"><div class="nlj-uz-kocku"><p aria-live="polite"></p><div class="nlj-dug"></div></div><button type="button" class="nlj-meni" aria-label="Meni">${MENI}</button></div>`;
    this.dolje.firstElementChild!.prepend(this.kocka.el);
    this.tekst = this.dolje.querySelector('p')!;
    this.dugmad = this.dolje.querySelector('.nlj-dug')!;
    this.el.append(this.ploca.el, this.dolje);
    this.dolje.querySelector('.nlj-meni')!.addEventListener('click', (e) => { e.stopPropagation(); o.meni(); });
    this.kocka.el.addEventListener('click', () => this.naKocku?.());
    this.el.addEventListener('click', () => { if (this.gledam) this.ritam.ubrzaj(); });
    this.ploca.postavi(st);
    this.strana(st.naRedu);
    void this.tok();
  }

  mjere(c: number) { this.ploca.mjere(c); }

  unisti() {
    this.gotovo = true;
    this.ritam.ugasi();
    this.el.remove();
  }

  private ime(s: Strana) { return ime(this.o.sastav, s); }
  private covjek(s: Strana) { return jeCovjek(this.o.sastav, s); }
  private poruka(t: string) { this.tekst.textContent = t; }

  private strana(s: Strana) {
    this.ploca.naRedu(s);
    this.dolje.className = `nlj-dolje nlj-p${s}${okrenut(this.o.sastav, s) ? ' nlj-okrenuto' : ''}`;
  }

  /** Dugmad ispod poruke; odgovor je redni broj dodirnutog. */
  private pitaj(l: readonly (readonly [html: string, klasa?: string])[]): Promise<number> {
    const fokus = this.dugmad.dataset.fokus === '1';
    this.dugmad.innerHTML = l.map(([t, k]) => `<button type="button" class="${k ?? ''}">${t}</button>`).join('');
    const svi = [...this.dugmad.querySelectorAll('button')];
    if (fokus) svi[0]?.focus({ preventScroll: true });
    return new Promise((r) => svi.forEach((b, n) => b.addEventListener('click', () => { this.skloniDugmad(); r(n); })));
  }
  private skloniDugmad() {
    // ko igra tastaturom, sljedeće dugme ga dočeka pod prstima
    if (!this.dugmad.firstChild) return;
    this.dugmad.dataset.fokus = this.dugmad.contains(document.activeElement) ? '1' : '';
    this.dugmad.replaceChildren();
  }

  private async tok() {
    const g = partija(this.o.stanje);
    let odgovor: Odgovor | undefined;
    while (!this.gotovo) {
      const { value: d, done } = g.next(odgovor);
      if (done) return;
      odgovor = jePitanje(d) ? await this.biraj(d) : (await this.prikazi(d), undefined);
    }
  }

  private async biraj(p: Pitanje): Promise<Odgovor> {
    const st = this.o.stanje;
    if (p.vrsta !== 'biraj' || !this.covjek(p.strana)) {
      await this.ritam.cekaj(130);
      return odluci(st, p);
    }
    this.poruka(p.figure.length ? 'Izaberi figuru' : `Pala je ${p.broj}. Imaš pun živac`);
    return new Promise((r) => {
      const uzmi = (o: Odgovor) => { cisti(); this.skloniDugmad(); r(o); };
      const cisti = this.ploca.biraj(p.strana, p.figure.map((i) => ({ figura: i, do: cilj(st, p.strana, i, p.broj)! })), uzmi);
      if (!p.udarac) return;
      const udri = [`${SAKA}Udri o sto`, 'nlj-saka'] as const;
      void this.pitaj(p.figure.length ? [udri] : [udri, ['Neka, dalje']]).then((n) => uzmi(n ? null : 'udari'));
    });
  }

  private async prikazi(d: Dogadjaj): Promise<void> {
    const { stanje: st, zvuk, vibriraj, sastav } = this.o, { ritam, ploca } = this, s = d.strana, covjek = this.covjek(s), ja = covjek && jeSam(sastav);
    switch (d.vrsta) {
      case 'red':
        this.o.sacuvaj(st);
        this.strana(s);
        ploca.postavi(st);
        this.gledam = !covjek;
        if (covjek) ritam.brzina = 1;
        return ritam.cekaj(110);

      case 'baci': {
        if (!covjek) {
          this.poruka(`${this.ime(s)} baca`);
          return ritam.cekaj(d.zasto === 'prvo' ? 200 : 160);
        }
        this.poruka(d.zasto === 'sestica' ? 'Šestica! Bacaš opet' : d.zasto === 'pokusaj' ? 'Probaj opet, treba ti šestica' : ja ? 'Ti bacaš' : `${this.ime(s)} baca`);
        const dugme = this.pitaj([['Baci kockicu']]);
        await Promise.race([dugme, new Promise<void>((r) => { this.naKocku = r; })]);
        this.naKocku = null;
        this.skloniDugmad();
        return this.poruka('');
      }

      case 'palo': {
        const kako = d.kako === 'udarac' ? 'udarac' : covjek ? 'covjek' : 'racunar', ms = BACANJE_MS[kako] / ritam.brzina;
        if (d.kako === 'udarac') {
          ploca.postavi(st);
          if (!covjek) this.poruka(`${this.ime(s)} udara o sto!`);
          zvuk.sto();
          vibriraj(30);
          ploca.poskoci();
          if (!ritam.mirno) this.el.animate([{ translate: '0 0' }, { translate: '0 9px' }, { translate: '0 -6px' }, { translate: '0 3px' }, { translate: '0 0' }], 300);
        }
        zvuk.kocka(ms);
        if (covjek && d.kako !== 'udarac') setTimeout(() => vibriraj(8), ms * 0.6);
        return this.kocka.baci(d.broj, kako);
      }

      case 'korak': {
        const ms = KORAK_MS[covjek ? 'covjek' : 'racunar'];
        if (d.od < 0) zvuk.izlazak();
        else zvuk.koraci(s, d.do - d.od, ms / ritam.brzina);
        if (covjek) this.poruka('');
        await ploca.hodaj(s, d.figura, d.od, d.do, ms);
        if (this.gotovo) return;
        if (d.do >= BROJ_POLJA && d.od < BROJ_POLJA) zvuk.kuca();
        return ploca.postavi(st);
      }

      case 'vracena':
        this.poruka(ja && d.ko !== null ? `${this.ime(d.ko)} te vraća kući` : d.ko === null || this.covjek(d.ko) ? `${this.ime(s)} ide ispočetka` : `${this.ime(d.ko)} vraća figuru kući`);
        zvuk.ljutnja();
        vibriraj(20);
        await ploca.vrati(s, d.figura, d.od);
        return ritam.cekaj(650);

      case 'nista':
        this.poruka(covjek ? 'Ne možeš nigdje' : `${this.ime(s)} ne može nigdje`);
        if (covjek) zvuk.nista();
        return ritam.cekaj(700);

      case 'zivac':
        ploca.postavi(st);
        if (!covjek) return;
        this.poruka('Ništa. Raste ti živac');
        zvuk.nista();
        return ritam.cekaj(800);

      case 'kraj':
        this.o.sacuvaj(null);
        await ritam.cekaj(600);
        if (!this.gotovo) this.o.kraj(st, s);
    }
  }
}
