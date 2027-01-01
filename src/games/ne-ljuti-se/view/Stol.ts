/** Partija u toku: generator iz pravila javlja šta se desilo, a ovdje se to vidi, čuje i, kad je red na čovjeka, pita. */
import { jePitanje, partija, type Dogadjaj, type Odgovor, type Pitanje } from '../logic/pravila';
import { odluci } from '../logic/racunar';
import type { Ljudi } from '../logic/sastav';
import { cilj, type Stanje } from '../logic/stanje';
import { BROJ_POLJA, STRANE, tablaPo, type Strana } from '../logic/table';
import { ROK_S, uzivo, type DogadjajUzivo, type Odgovoreno, type Upis } from '../logic/uzivo';
import type { Veza } from '../net/veza';
import type { Zvuk } from '../zvuk';
import { MOCI } from '../logic/moci';
import { MENI, SAKA } from './izgled';
import { BACANJE_MS, Kocka } from './Kocka';
import { zavrti } from './kolo';
import { Ploca } from './Ploca';
import { Ritam } from './ritam';

/** Koliko traje jedan korak figure. */
const KORAK_MS = { covjek: 165, racunar: 125 } as const;
/** Uživo: kad toliko upisa čeka, prikaz se preskoči i odmah stigne do sadašnjeg trenutka. */
const ZAOSTATAK = 4;
/** Koliko duže od onoga ko je na potezu čekaju ostali prije nego jave da je rok istekao (on možda još gleda animaciju). */
const DODATNO_S = 10;

export interface StolOpcije {
  stanje: Stanje;
  ljudi: Ljudi;
  zvuk: Zvuk;
  vibriraj: (ms: number) => void;
  /** Početak svakog poteza; null kad je partija gotova. */
  sacuvaj: (st: Stanje | null) => void;
  kraj: (st: Stanje, pobjednik: Strana) => void;
  meni: () => void;
  /** Igra uživo: odluke idu kroz bazu. `prekid` = niko više ne igra. */
  uzivo?: { veza: Veza; ja: Strana; igraci: readonly Strana[]; prekid: () => void };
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
  /** Skloni ono što je ponuđeno na tabli. */
  private cisti: () => void = () => {};
  /** Uživo: predugo me nije bilo, pa umjesto mene igra računar. */
  private odsutan = false;
  /** Uživo: otkucavanje roka. */
  private rok = 0;

  constructor(private readonly o: StolOpcije) {
    const { stanje: st, ljudi } = o;
    this.ploca = new Ploca(tablaPo(st.tabla)!, st.igraju, STRANE.map((s) => ljudi.ime(s)), this.ritam);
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
    if (o.uzivo) {
      const nema = document.createElement('p');
      nema.className = 'nlj-veza';
      nema.textContent = 'Nema veze, pokušavam ponovo';
      nema.hidden = true;
      this.el.append(nema);
      o.uzivo.veza.naVezu = (ima) => { nema.hidden = ima; };
      void this.tokUzivo(o.uzivo);
      document.addEventListener('visibilitychange', this.vidljiv);
    } else void this.tok();
  }

  mjere(c: number) { this.ploca.mjere(c); }

  unisti() {
    this.gotovo = true;
    document.removeEventListener('visibilitychange', this.vidljiv);
    clearInterval(this.rok);
    this.o.uzivo?.veza.ugasi();
    this.ritam.ugasi();
    this.el.remove();
  }

  private ime(s: Strana) { return this.o.ljudi.ime(s); }
  private covjek(s: Strana) { return !this.odsutan && this.o.ljudi.naTelefonu(s); }
  private poruka(t: string) { if (!this.odsutan) this.tekst.textContent = t; }

  private strana(s: Strana) {
    this.ploca.naRedu(s);
    this.dolje.className = `nlj-dolje nlj-p${s}${this.o.ljudi.okrenut(s) ? ' nlj-okrenuto' : ''}`;
  }

  /** Dugmad ispod poruke; odgovor je redni broj dodirnutog. */
  private pitaj(l: readonly (readonly [html: string, klasa?: string])[], raspored = ''): Promise<number> {
    const fokus = this.dugmad.dataset.fokus === '1';
    this.dugmad.className = `nlj-dug ${raspored}`;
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

  /** Uživo: partija ide dalje kad stigne sljedeći upis, moj ili tuđi. */
  private async tokUzivo({ veza, ja, igraci, prekid }: NonNullable<StolOpcije['uzivo']>) {
    const g = uzivo(this.o.stanje, igraci);
    let upis: Upis | undefined, n = 0, brzo = veza.upisi.length > 0, moje: Odgovoreno | undefined, broj = 6;
    while (!this.gotovo) {
      const { value: d, done } = g.next(upis);
      upis = undefined;
      if (done) return d === 'prekid' ? prekid() : undefined;
      if (d.vrsta === 'ceka') {
        n++;
        if (veza.upisi.length - n >= ZAOSTATAK) brzo = true;
        if (brzo) {
          this.odustani();
          upis = veza.upisi[n - 1]!;
          if (n < veza.upisi.length) continue;
          // stigli smo: dalje se opet sve vidi
          brzo = false;
          this.ploca.postavi(this.o.stanje);
          this.strana(this.o.stanje.naRedu);
          this.kocka.pokazi(broj);
          if (this.odsutan) this.vratiSe();
          continue;
        }
        if (!d.ponovo) {
          moje = undefined;
          this.pocniRok(d.strana, () => veza.istek(n));
          if (this.covjek(d.strana)) void (d.pitanje ? this.pitajZa(d.pitanje) : this.cekajBacanje().then(() => 'baci' as const)).then((o) => { moje = o; this.poruka(''); void veza.posalji(n, o); });
          else this.cekamo(d);
        } else if (moje !== undefined) void veza.posalji(n, moje); // neko je u međuvremenu izašao ili se vratio
        upis = await veza.upis(n) ?? undefined;
        if (!upis) return;
        continue;
      }
      if (d.vrsta === 'otisao' || d.vrsta === 'vratio') {
        if (d.strana === ja) this.odsutan = d.vrsta === 'otisao';
        if (!brzo) this.ispisiOdlazak(d.vrsta, d.strana, d.strana === ja);
        continue;
      }
      if (d.vrsta === 'palo') broj = d.broj;
      if (brzo && d.vrsta !== 'kraj') continue;
      this.odustani();
      await this.prikazi(d);
    }
  }

  private cekamo(d: Extract<DogadjajUzivo, { vrsta: 'ceka' }>) {
    const ime = this.ime(d.strana), v = d.pitanje?.vrsta;
    this.ploca.postavi(this.o.stanje);
    if (v) this.poruka(v === 'namjesti' ? `${ime} namješta kocku` : v === 'gdje' ? `${ime} traži mjesto za zamku` : v === 'koga' ? `${ime} bira koga će` : `${ime} bira figuru`);
  }
  private ispisiOdlazak(sta: 'otisao' | 'vratio', s: Strana, ja: boolean) {
    if (!ja) return this.poruka(sta === 'otisao' ? `${this.ime(s)} nije tu, igra računar` : `${this.ime(s)} ponovo igra`);
    this.odustani();
    this.tekst.textContent = sta === 'otisao' ? 'Umjesto tebe igra računar' : 'Ponovo igraš';
    if (sta === 'otisao') void this.pitaj([['Igram ja']]).then(() => this.vratiSe());
  }
  private vratiSe() {
    this.tekst.textContent = 'Vraćaš se u igru';
    void this.o.uzivo?.veza.vrati();
  }
  private vidljiv = () => { if (!document.hidden && this.odsutan) this.vratiSe(); };

  /** Crta koja se smanjuje dok teče rok; na kraju javi da je isteklo, i ponavlja dok baza ne primi. */
  private pocniRok(s: Strana, istek: () => void) {
    const moj = this.covjek(s), ms = (ROK_S + (moj ? 0 : DODATNO_S)) * 1000, crta = document.createElement('div'), pocetak = performance.now();
    this.skloniRok();
    if (moj) {
      crta.className = 'nlj-rok';
      this.dolje.append(crta);
      crta.animate([{ scale: '1 1' }, { scale: '0 1' }], { duration: ms, fill: 'forwards' });
    }
    this.rok = window.setInterval(() => { if (performance.now() - pocetak > ms) istek(); }, 2000);
  }
  private skloniRok() {
    clearInterval(this.rok);
    this.dolje.querySelector('.nlj-rok')?.remove();
  }
  /** Odgovor je stigao ili više ne treba: skloni sve što je ponuđeno. */
  private odustani() {
    this.skloniRok();
    this.naKocku = null;
    this.cisti();
    this.cisti = () => {};
    if (!this.odsutan) this.skloniDugmad();
  }

  private async biraj(p: Pitanje): Promise<Odgovor> {
    if (this.covjek(p.strana)) return this.pitajZa(p);
    await this.ritam.cekaj(130);
    return odluci(this.o.stanje, p);
  }

  private async cekajBacanje() {
    await Promise.race([this.pitaj([['Baci kockicu']]), new Promise<void>((r) => { this.naKocku = r; })]);
    this.naKocku = null;
    this.skloniDugmad();
    this.poruka('');
  }

  private async pitajZa(p: Pitanje): Promise<Odgovor> {
    const st = this.o.stanje, { ploca } = this, s = p.strana;
    ploca.postavi(st);
    if (p.vrsta === 'namjesti') {
      this.poruka('Biraj broj, kocka je namještena');
      return 1 + await this.pitaj([1, 2, 3, 4, 5, 6].map((n) => [String(n)] as const), 'nlj-brojevi');
    }
    return new Promise((r) => {
      const uzmi = (o: Odgovor) => { this.cisti(); this.cisti = () => {}; this.skloniDugmad(); r(o); };
      if (p.vrsta === 'gdje') {
        this.poruka('Dodirni polje za zamku');
        this.cisti = ploca.birajPolje(s, p.polja, uzmi);
      } else if (p.vrsta === 'koga') {
        this.poruka(p.moc === 'pauk' ? 'Koga da pauk odveze?' : 'S kim mijenjaš mjesto?');
        this.cisti = ploca.birajTudju(p.mete, STRANE.map((x) => this.ime(x)), uzmi);
        if (p.moc === 'zamjena') void this.pitaj([['Ostajem gdje sam']]).then(() => uzmi(null));
      } else {
        this.poruka(!p.figure.length ? `Pala je ${p.broj}. Imaš pun živac` : st.feferon[s] ? `Izaberi figuru, ide ${p.broj * 2}` : 'Izaberi figuru');
        this.cisti = ploca.biraj(s, p.figure.map((i) => ({ figura: i, do: cilj(st, s, i, p.broj)! })), uzmi);
        const udri = [`${SAKA}Udri o sto`, 'nlj-saka'] as const;
        if (p.udarac) void this.pitaj(p.figure.length ? [udri] : [udri, ['Neka, dalje']]).then((n) => uzmi(n ? null : 'udari'));
      }
    });
  }

  private async prikazi(d: Dogadjaj): Promise<void> {
    const { stanje: st, zvuk, vibriraj, ljudi } = this.o, { ritam, ploca } = this, s = d.strana, covjek = this.covjek(s), ja = covjek && ljudi.sam;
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
          ploca.postavi(st);
          return ritam.cekaj(d.zasto === 'prvo' ? 200 : 160);
        }
        ploca.postavi(st);
        this.poruka(d.zasto === 'sestica' ? 'Šestica! Bacaš opet' : d.zasto === 'pokusaj' ? 'Probaj opet, treba ti šestica' : `${ja ? 'Ti bacaš' : `${this.ime(s)} baca`}${st.feferon[s] ? ', vrijedi duplo' : ''}`);
        return this.o.uzivo ? undefined : this.cekajBacanje();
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
        if (d.kako === 'izbor') {
          ploca.postavi(st);
          if (!covjek) this.poruka(`${this.ime(s)} bira ${d.broj}`);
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
        this.poruka(d.ko === null ? (ja ? 'Tvoja figura trči kući' : `${this.ime(s)} trči kući`) : ja ? `${this.ime(d.ko)} te vraća kući` : this.covjek(d.ko) ? `${this.ime(s)} ide ispočetka` : `${this.ime(d.ko)} vraća figuru kući`);
        zvuk.ljutnja();
        vibriraj(20);
        await ploca.vrati(s, d.figura, d.od);
        return ritam.cekaj(650);

      case 'pala':
        zvuk.kutija();
        return ploca.padne(st, d.polje);

      case 'preskace':
        ploca.postavi(st);
        this.poruka(ja ? 'Piješ kafu, preskačeš krug' : `${this.ime(s)} pije kafu`);
        return ritam.cekaj(1000);

      case 'kutija': {
        const moc = MOCI.find((m) => m.id === d.moc)!.ime;
        this.poruka(ja ? 'Kutija! Šta li je unutra?' : `${this.ime(s)} otvara kutiju`);
        await ploca.poskoci1(s, d.figura);
        if (this.gotovo) return;
        await zavrti(this.ploca.el, d.moc, { covjek, okrenuto: ljudi.okrenut(s), ritam, zvuk, vibriraj, stalo: () => this.poruka(ja ? moc : `${this.ime(s)}: ${moc}`) });
        return ploca.postavi(st);
      }

      case 'zamka':
        this.poruka(ja ? 'Zamka! Figura ide kući' : `${this.ime(s)} upada u zamku`);
        zvuk.skljoc();
        vibriraj(20);
        return ploca.upadne(s, d.figura);

      case 'postavljena':
        this.poruka(ja ? 'Zamka čeka' : `${this.ime(s)} postavlja zamku`);
        zvuk.skljoc();
        await ploca.postaviZamku(st, d.polje);
        return ritam.cekaj(350);

      case 'prebacena':
        zvuk.hujanje(d.do > d.od);
        await ploca.prebaci(s, d.figura, d.od, d.do, d.kako);
        ploca.postavi(st);
        return ritam.cekaj(250);

      case 'prevezena':
        this.poruka(d.kako === 'camac' ? 'Čamac vozi preko' : 'Klizi!');
        if (d.kako === 'camac') zvuk.camac();
        else zvuk.led();
        await ploca[d.kako](s, d.figura, d.od, d.do);
        return ploca.postavi(st);

      case 'zamjena':
        zvuk.hujanje(true);
        await ploca.zamijeni(s, d.figura, d.od, d.s, d.sOd);
        ploca.postavi(st);
        return ritam.cekaj(250);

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
