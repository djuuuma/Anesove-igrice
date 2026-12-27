import type { FazaVrha, Izracun, LiderId, Partner, Rub, Signal, Stanje, StanjeIzbora, StanjeSjednice, UlazOkvira } from '../ugovor';
import { FAZE_VRHA, IZBORI, IZLAZ, NAJAVA_MANDATA, PREGOVORI, SJEDNICA } from '../tekst';
import { cujno } from './cujno';
import { html, klasa, nadji, pisi, pokreni, traka, vidljivo, type Satovi } from './dom';
import { otisak, ZNAK_USPJEHA } from './ikone';
import type { Listovi } from './listovi';
import { doletiNovine, novine, penzija, poziv, pozivnica, proslavi, saglasnost, sporazum } from './papirivrha';
import { Poruke, type Stalna, type Vrsta } from './poruke';
import { Pregovori, VIZITKARTA_VISINA } from './pregovori';

/** Koliko saglasnost stoji prije nego što ode sama. */
const SLAVLJE_MS = 4600;
/** Na TV-u se prvo vidi pobjednik, pa tek onda stignu novine. */
const DO_NOVINA_MS = 1300;
const KRATKO_MS = 2300;
/** Uputa izborne noći ode čim je igrač shvatio. */
const LISTICA_ZA_UPUTU = 4;
const STVARNO_MS = 3500;
/** Ko na sjednici drži prst kao za stolom, sazna da ovdje treba udarati. */
const DRZI_MS = 1000;

export type Prelaz = (radi: () => void, o?: { najava?: readonly [string, string]; ceka?: () => Promise<unknown> }) => void;

/**
 * Okvir vrha mandata (plan §6 i §8). Dok traje, tabla, fascikle i pravila mjesta su sklonjeni: ostane ono što se u toj
 * fazi radi i izlaz. Instrumente, TV i ljude crta scena. Svaka faza počne iza zatamnjenja s najavom, dok se scena sprema.
 */
export class Vrh {
  readonly el = html(`<div class="sa-vrh" hidden><header class="sa-zapisnik"><div class="sa-primjerci">${[1, 2, 3].map((n) => `<span class="sa-primjerak"><b>${SJEDNICA.primjerak(n)}</b><i class="sa-zarez">,</i><span class="sa-ovjere"><u></u></span>${otisak(`p-${n}`, '', ZNAK_USPJEHA.zeleni)}</span>`).join('')}</div><button type="button" class="sa-okvir-dugme sa-vrh-izlaz">${IZLAZ.dugme}</button></header></div>`);
  readonly poruke: Poruke;
  private zapisnik = nadji(this.el, '.sa-zapisnik');
  private primjerci = [...this.el.querySelectorAll<HTMLElement>('.sa-primjerak')];
  private ovjere = [...this.el.querySelectorAll<HTMLElement>('.sa-ovjere u')];
  private izlaz = nadji<HTMLButtonElement>(this.el, '.sa-vrh-izlaz');
  private pregovori: Pregovori;
  private faza: FazaVrha | null = null;
  private s: Stanje | null = null;
  private i: Izracun | null = null;
  /** Šta stoji dok nema ničeg novijeg. */
  private uputa: Stalna | null = null;
  private pauza: Stalna | null = null;
  /** Na kraju kruga neko odmah nađe istu zapetu; to je već rečeno porukom o krugu. */
  private krajKruga = false;
  private satDrzi = 0;
  private satPoruke = 0;
  private pitaDo = 0;
  private kraj = false;
  private sprema = new Map<FazaVrha, Promise<unknown>>();
  private gore = 66;

  constructor(private ulaz: UlazOkvira, private satovi: Satovi, private listovi: Listovi, private prelaz: Prelaz) {
    this.poruke = new Poruke(satovi);
    this.pregovori = new Pregovori(ulaz, (p) => this.izbor(p));
    nadji(this.el, '.sa-primjerci').after(this.pregovori.stolovi);
    this.el.append(this.poruke.el, this.pregovori.el);
    this.izlaz.onclick = () => this.napusti();
    window.addEventListener('pointerdown', this.prst, true);
    for (const t of ['pointerup', 'pointercancel'] as const) window.addEventListener(t, this.pusti, true);
  }

  private prst = (e: PointerEvent): void => {
    this.pusti();
    if (this.faza === 'sjednica' && !(e.target as Element).closest('.sa-okvir')) this.satDrzi = this.satovi.za(DRZI_MS, () => this.kratko(SJEDNICA.drzi));
  };
  private pusti = (): void => this.satovi.stani(this.satDrzi);

  unisti(): void {
    window.removeEventListener('pointerdown', this.prst, true);
    for (const t of ['pointerup', 'pointercancel'] as const) window.removeEventListener(t, this.pusti, true);
  }

  get traje(): boolean {
    return this.faza !== null;
  }

  /* ───── ulaz ───── */

  /** Scena se sprema čim se poziv pokaže, pa ulaz ne čeka. */
  private spremi(f: FazaVrha): Promise<unknown> {
    let p = this.sprema.get(f);
    if (!p) this.sprema.set(f, (p = this.ulaz.pripremi(f).catch((e: unknown) => console.warn('Šalter: priprema vrha', e))));
    return p;
  }

  /** Mala pozivnica za kartu i zadnje rješenje; null kad nema poziva. */
  poziv(): HTMLElement | null {
    const f = this.i?.vrh;
    if (!f || this.faza) return null;
    void this.spremi(f);
    return poziv(f, () => this.pozivnica(f));
  }

  private pozivnica(f: FazaVrha): void {
    this.listovi.otvori({
      ime: 'pozivnica', naziv: `Pozivnica ${FAZE_VRHA[f].na}`,
      sadrzaj: pozivnica(f, this.satovi, { kasnije: () => this.listovi.zatvori(), dolazim: () => this.idi(f, () => this.ulaz.izvrsi({ tip: 'vrh' })) }),
    });
    // S rješenja: ono ode, a pozivnica stigne na njegovo mjesto.
    if (this.listovi.ime !== 'pozivnica') this.listovi.zatvori();
  }

  private idi(f: FazaVrha, radi: () => void): void {
    this.prelaz(() => {
      this.listovi.zatvori();
      radi();
    }, { najava: FAZE_VRHA[f].najava, ceka: () => this.spremi(f) });
  }

  private napusti(): void {
    const v = this.s?.vrh;
    if (!v) return;
    // Pita samo kad ima šta propasti: prekinuta sjednica počinje ispočetka.
    if (v.faza === 'sjednica' && (v.krug || v.pecata) && performance.now() > this.pitaDo) {
      this.pitaDo = performance.now() + STVARNO_MS;
      pisi(this.izlaz, IZLAZ.stvarno);
      klasa(this.izlaz, 'sa-crvena', true);
      this.kratko(IZLAZ.pazi, 'crveni', STVARNO_MS);
      this.satovi.za(STVARNO_MS, () => this.vratiIzlaz());
      return;
    }
    cujno('vrata');
    this.prelaz(() => this.ulaz.izvrsi({ tip: 'napusti' }));
  }
  private vratiIzlaz(): void {
    this.pitaDo = 0;
    pisi(this.izlaz, IZLAZ.dugme);
    klasa(this.izlaz, 'sa-crvena', false);
  }

  /* ───── faze ───── */

  /** true = počela je ili završila neka faza. */
  primijeni(s: Stanje, i: Izracun): boolean {
    this.s = s;
    this.i = i;
    const v = s.vrh;
    const f = v?.faza ?? null;
    const nova = f !== this.faza;
    if (nova) this.novaFaza(f, s);
    if (v?.faza === 'sjednica') this.sjednica(v);
    else if (v?.faza === 'izbori') this.izbori(v);
    return nova;
  }

  private novaFaza(f: FazaVrha | null, s: Stanje): void {
    this.faza = f;
    this.kraj = false;
    this.sprema.clear();
    this.vratiIzlaz();
    this.pauza = null;
    this.uputa = null;
    this.satovi.stani(this.satPoruke);
    this.poruke.drzi(null);
    vidljivo(this.el, f !== null);
    if (!f) return;
    this.el.dataset.faza = f;
    vidljivo(nadji(this.el, '.sa-primjerci'), f === 'sjednica');
    vidljivo(this.pregovori.stolovi, f === 'koalicija');
    vidljivo(this.pregovori.el, f === 'koalicija');
    vidljivo(this.zapisnik, f !== 'kraj');
    if (f === 'sjednica' && !s.karijera.prosli.length) this.uputi({ tekst: SJEDNICA.uputa });
    else if (f === 'izbori') this.uputi({ tekst: IZBORI.uputa });
    else if (f === 'koalicija') {
      this.pregovori.pocni(s);
      this.uputi({ tekst: PREGOVORI.uputa });
    } else if (f === 'kraj')
      this.satovi.za(500, () => this.faza === 'kraj' && this.listovi.otvori({ ime: 'penzija', naziv: 'Rješenje o penziji', dodirVani: false, sadrzaj: penzija(this.s!, this.satovi, () => this.prelaz(() => (this.listovi.zatvori(), this.dalje()))) }));
  }

  private dalje = (): void => void this.ulaz.izvrsi({ tip: 'dalje' });

  private uputi(p: Stalna | null): void {
    this.uputa = p;
    this.poruke.drzi(p);
  }

  /** Novija kratka poruka zamijeni stariju, a uputa se poslije vrati. */
  private kratko(tekst: string, vrsta: Vrsta = 'obicna', ms = KRATKO_MS): void {
    if (this.pauza) return;
    this.satovi.stani(this.satPoruke);
    this.poruke.drzi({ tekst, vrsta });
    this.satPoruke = this.satovi.za(ms, () => this.poruke.drzi(this.pauza ?? this.uputa));
  }

  private sjednica(v: StanjeSjednice): void {
    this.primjerci.forEach((p, n) => {
      const gotov = n < v.krug || v.saglasni;
      klasa(p, 'sa-gotov', gotov);
      klasa(p, 'sa-sada', n === v.krug && !v.saglasni);
      traka(this.ovjere[n]!, gotov ? 1 : n === v.krug ? v.pecata / v.treba : 0);
    });
    if (v.zastoj?.zbog === 'pauza') this.poruke.vrijeme(v.zastoj.preostaloMs / v.zastoj.ukupnoMs);
    if (v.saglasni && !this.kraj) {
      this.kraj = true;
      this.saglasni();
    }
  }

  private saglasni(): void {
    const s = this.s!;
    const f: FazaVrha = s.mandat === 1 ? 'izbori' : 'kraj';
    void this.spremi(f);
    const papir = saglasnost(s);
    let otisao = false;
    const zatvoren = () => {
      if (otisao) return;
      otisao = true;
      this.idi(f, this.dalje);
    };
    this.satovi.za(650, () => {
      if (this.faza !== 'sjednica') return;
      this.listovi.otvori({ ime: 'saglasnost', naziv: SJEDNICA.naslov, sadrzaj: papir, otvoren: () => proslavi(papir, this.satovi), zatvoren });
      papir.onclick = () => this.listovi.zatvori();
      this.satovi.za(SLAVLJE_MS, () => this.listovi.ime === 'saglasnost' && this.listovi.zatvori());
    });
  }

  private izbori(v: StanjeIzbora): void {
    if (this.uputa && (v.listica >= LISTICA_ZA_UPUTU || v.protekloMs > v.ukupnoMs / 2)) this.uputi(null);
    if (v.protekloMs < v.ukupnoMs || this.kraj) return;
    this.kraj = true;
    this.uputi(null);
    void this.spremi('koalicija');
    this.satovi.za(DO_NOVINA_MS, () => {
      if (this.faza !== 'izbori') return;
      const e = novine(() => this.idi('koalicija', this.dalje));
      this.listovi.otvori({ ime: 'novine', naziv: IZBORI.novine, dodirVani: false, sadrzaj: e, otvoren: () => doletiNovine(e) });
    });
  }

  /* ───── pregovori ───── */

  lider(l: LiderId | null): void {
    if (this.faza === 'koalicija') this.pregovori.otvori(l);
  }

  private izbor(partneri: readonly Partner[]): void {
    const [a, b] = partneri;
    if (!a || !b) {
      this.uputi({ tekst: PREGOVORI.uputa });
      return;
    }
    const otvori = () => {
      if (this.faza !== 'koalicija') return;
      this.pregovori.otvori(null);
      const potpisano = () => this.prelaz(() => (this.listovi.zatvori(), this.ulaz.izvrsi({ tip: 'koalicija', lideri: [a.lider, b.lider] })), { najava: NAJAVA_MANDATA });
      this.listovi.otvori({ ime: 'sporazum', naziv: 'Koalicioni sporazum', sadrzaj: sporazum(partneri, this.satovi, { potpisano, nazad: () => this.listovi.zatvori() }), otvoren: () => cujno('potpis') });
    };
    this.uputi({ tekst: PREGOVORI.ceka, vrsta: 'slavlje', dodir: otvori });
    this.satovi.za(620, () => this.uputa?.dodir === otvori && otvori());
  }

  /** Escape: prvo vizitkarta, pa ništa; izlaz ima svoje dugme. true = nešto je zatvoreno. */
  nazad(): boolean {
    if (this.faza !== 'koalicija' || !this.pregovori.otvorena) return false;
    this.pregovori.otvori(null);
    return true;
  }

  signal(s: Signal): void {
    if (s.tip !== 'sjednica') return;
    switch (s.sta) {
      case 'valjan':
        if (this.uputa) this.uputi(null);
        pokreni(this.primjerci[Math.min(2, s.krug)]!, [{ transform: 'translateY(3px) scale(1.06)' }, { transform: 'translateY(3px) scale(1.16) rotate(-2deg)', offset: 0.3 }, { transform: 'translateY(3px) scale(1.06)' }], { duration: 200 });
        return;
      case 'krug': {
        const t = SJEDNICA.krug[s.krug - 1];
        const otisakPrimjerka = this.primjerci[s.krug - 1]?.querySelector('.sa-otisak');
        if (otisakPrimjerka) pokreni(otisakPrimjerka, [{ transform: 'rotate(-40deg) scale(3)', opacity: 0 }, { transform: 'rotate(-14deg) scale(.9)', opacity: 1, offset: 0.65 }, { transform: 'rotate(-14deg)', opacity: 1 }], { duration: 260, easing: 'ease-in' });
        this.krajKruga = true;
        if (t) this.kratko(t, 'slavlje', 3400);
        return;
      }
      case 'zapeta':
        if (!this.krajKruga) this.kratko(SJEDNICA.zapeta, 'crveni', 1800);
        return;
      case 'rotacija': this.kratko(SJEDNICA.rotacija); return;
      case 'pauza':
        this.satovi.stani(this.satPoruke);
        this.pauza = { tekst: SJEDNICA.pauza[(s.krug * 7 + s.pecata) % SJEDNICA.pauza.length]!, vrijeme: true };
        this.poruke.drzi(this.pauza);
        return;
      case 'nastavak':
        this.krajKruga = false;
        if (!this.pauza) return;
        this.pauza = null;
        this.poruke.drzi(this.uputa);
    }
  }

  /** Mjere faze; zapisnik se izmjeri jednom, kad se faza ili ekran promijeni. */
  rub(): Rub {
    if (!this.zapisnik.hidden) this.gore = this.zapisnik.offsetTop + this.zapisnik.offsetHeight;
    this.el.style.setProperty('--sa-gore', `${this.gore}px`);
    return { gore: this.faza === 'kraj' ? 0 : this.gore, dolje: this.faza === 'koalicija' ? VIZITKARTA_VISINA : 12, pokriveno: 0 };
  }
}
