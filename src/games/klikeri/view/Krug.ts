/** Partija u krug: protiv komšije ili dva igrača na istom telefonu. */
import { Rng } from '../../../lib/rng';
import { doKraja, type Sudar } from '../logic/fizika';
import { CRTA_Y, izZapisa, KRUG, TEREN, tijela, udari, uZapis, zavrsiUdarac, type Partija, type Strana } from '../logic/partija';
import { razmisli, type Tezina } from '../logic/protivnik';
import type { Udarac } from '../logic/udarac';
import { VRSTE } from '../vrste';
import type { Zvuk } from '../zvuk';
import { SPISAK, Vrijeme } from './izgled';
import { tloKruga } from './nacrtaj';
import { panel, type SadrzajPanela } from './panel';
import type { Platno } from './Platno';
import { lik, Stol, type Lik } from './Stol';

/** Red osvojenih i mjesto gdje čeka kliker onog ko nije na redu, od gornje ivice ekrana u jedinicama terena. */
const RED_Y = 82, RED_R = 8.5, CEKA_X = 64, CEKA_Y = 50, CEKA_R = 13;

export interface UlazKruga {
  platno: Platno;
  zvuk: Zvuk;
  vibriraj(ms: number): void;
  partija: Partija;
  /** null = dva igrača na istom telefonu. */
  tezina: Tezina | null;
  uputa: boolean;
  /** Ishod udarca se zna čim je ispaljen i odmah se čuva, pa se loš udarac ne može poništiti izlaskom. */
  sacuvaj(p: Partija): void;
  /** Partija je gotova: upiši je i vrati ploču. `novi` je vrsta koja je upravo stigla u kesu. */
  kraj(p: Partija): SadrzajPanela & { novi?: number };
  meni(): void;
}

export class Krug {
  readonly el = document.createElement('div');
  private readonly stol: Stol;
  private readonly vrijeme = new Vrijeme();
  private readonly klikeri: Lik[];
  private readonly igraci: [Lik, Lik];
  private readonly poruka: HTMLElement;
  private readonly strane: HTMLElement[];
  private readonly rng = new Rng((Math.random() * 2 ** 31) | 0);
  private izbijenihSad = 0;
  private mrtav = false;
  /** Ishod ispaljenog udarca kojim je partija gotova, a na ekranu se još kotrlja. */
  private neupisano: Partija | null = null;

  constructor(private readonly u: UlazKruga) {
    const p = u.partija, imena = this.imena();
    this.el.className = 'kl-ekran';
    this.el.innerHTML = `<div class="kl-hud"><div class="kl-strana"><span>${imena[0]}</span><b></b></div><button class="kl-ikona" aria-label="Meni">${SPISAK}</button><div class="kl-strana kl-desno"><span>${imena[1]}</span><b></b></div></div><p class="kl-poruka" role="status"></p>`;
    this.poruka = this.el.querySelector('.kl-poruka')!;
    this.strane = [...this.el.querySelectorAll<HTMLElement>('.kl-strana')];
    this.el.querySelector<HTMLElement>('.kl-ikona')!.onclick = () => u.meni();
    this.klikeri = p.klikeri.map((t, i) => lik(t, VRSTE[t.vrsta] ?? VRSTE[0]!, i + 1));
    this.igraci = p.igraci.map((t, i) => lik(t, VRSTE[t.vrsta] ?? VRSTE[0]!, i + 20)) as [Lik, Lik];
    this.stol = new Stol(u.platno, {
      teren: TEREN,
      krug: [KRUG.x, KRUG.y, KRUG.r],
      crta: true,
      nacrtaj: tloKruga,
      udarac: (x) => void this.pucaj(x),
      sudar: (s) => this.sudar(s),
      brzina: (v) => u.zvuk.kotrljanje(v),
      izasao: (l) => { if (l !== this.igraci[0] && l !== this.igraci[1]) u.zvuk.izbijen(p.niz + this.izbijenihSad++); },
      nisani: (da) => this.poruka.classList.toggle('kl-tiho', da),
    });
    this.stol.likovi = [...this.klikeri, ...this.igraci];
    this.mjere();
    this.hud();
    u.platno.prikazi(this.stol);
    void this.potez(u.uputa ? 'Povuci svoj kliker unazad i pusti' : undefined);
  }

  private imena(): [string, string] { return this.u.tezina ? ['Ti', 'Komšija'] : ['Igrač 1', 'Igrač 2']; }
  private covjek(s: Strana) { return s === 0 || !this.u.tezina; }

  // ---------- mjesta uz rezultat ----------
  private odVrha(y: number) { const { oy, k } = this.u.platno.mjere; return y - oy / k; }
  private uRedu(s: Strana, i: number): [number, number, number] { const x = 26.5 + i * 19.5; return [s ? 390 - x : x, this.odVrha(RED_Y), RED_R]; }
  private ceka(s: Strana): [number, number, number] { return [s ? 390 - CEKA_X : CEKA_X, this.odVrha(CEKA_Y), CEKA_R]; }

  /** Veličina ekrana se promijenila: klikeri uz rezultat stoje uz vrh ekrana, ostali na terenu. */
  mjere() {
    const n = [0, 0], stavi = (l: Lik, [x, y, r]: [number, number, number]) => { if (!l.let) { l.x = x; l.y = y; l.r = r; } };
    for (const l of this.klikeri) if (l.tijelo.van) { const s = this.u.partija.klikeri[this.klikeri.indexOf(l)]!.ko ?? 0; stavi(l, this.uRedu(s, n[s]++)); }
    this.igraci.forEach((l, s) => { if (l.tijelo.van) stavi(l, this.ceka(s as Strana)); });
  }

  private hud(tekst?: string) {
    const p = this.u.partija;
    this.strane.forEach((el, s) => {
      el.classList.toggle('kl-na', p.pobjednik === null && p.naRedu === s);
      el.querySelector('b')!.textContent = String(p.rezultat[s]);
    });
    if (tekst !== undefined) { this.poruka.textContent = tekst; this.poruka.classList.remove('kl-tiho'); }
  }

  private sudar(s: Sudar) {
    if (s.staklo > 25) { this.u.zvuk.staklo(s.staklo); if (s.staklo > 90) this.u.vibriraj(Math.min(18, 6 + s.staklo / 60)); }
  }

  // ---------- red poteza ----------
  private async potez(tekst?: string) {
    const p = this.u.partija, s = p.naRedu, l = this.igraci[s];
    await this.stol.prebaci(l, l.tijelo.x, CRTA_Y);
    if (this.mrtav) return;
    if (!this.covjek(s)) return this.komsija(l);
    this.hud(tekst ?? (this.u.tezina ? 'Ti si na redu' : `Na redu je ${this.imena()[s]}`));
    this.stol.nisanjen = l;
    this.u.platno.zakazi();
  }

  private async komsija(l: Lik) {
    const p = this.u.partija, g = razmisli(p, this.u.tezina ?? 'lako', this.rng);
    this.hud(p.niz ? 'Komšija gađa ponovo' : 'Komšija nišani');
    let r = g.next();
    while (!r.done) {
      // po malo između kadrova, da ništa ne zastane
      const doo = performance.now() + 5;
      while (!r.done && performance.now() < doo) r = g.next();
      await this.vrijeme.za(0);
    }
    const u = r.value;
    await this.vrijeme.za(260);
    if (this.mrtav) return;
    await this.stol.prebaci(l, u.x, CRTA_Y, l.tijelo.r, 380);
    if (this.mrtav) return;
    this.stol.tudji = l;
    for (let i = 1; i <= 12; i++) {
      this.stol.pokazi({ ...u, jacina: (u.jacina * i) / 12 });
      await this.vrijeme.za(i === 12 ? 260 : 34);
    }
    this.stol.pokazi(null);
    this.stol.tudji = null;
    l.tijelo.x = u.x;
    void this.pucaj(u);
  }

  private async pucaj(u: Udarac) {
    const { partija: p, zvuk } = this.u, ko = p.naRedu, l = this.igraci[ko];
    const ishod = izZapisa(JSON.parse(JSON.stringify(uZapis(p))));
    if (ishod) {
      udari(ishod, u);
      doKraja(tijela(ishod), TEREN);
      zavrsiUdarac(ishod);
      this.u.sacuvaj(ishod);
      if (ishod.pobjednik !== null) this.neupisano = ishod;
    }
    this.izbijenihSad = 0;
    this.hud('');
    udari(p, u);
    await this.stol.smiri();
    if (this.mrtav) return;
    zvuk.kotrljanje(0);
    const bilo = p.rezultat[ko], r = zavrsiUdarac(p);
    const letovi = r.izbijeni.map((m, i) => this.stol.prebaci(this.klikeri[p.klikeri.indexOf(m)]!, ...this.uRedu(ko, bilo + i), 460, i * 80));
    if (!r.ponovo) letovi.push(this.stol.prebaci(l, ...this.ceka(ko)));
    this.hud(p.pobjednik !== null ? '' : this.ishodTekst(r.izbijeni.length, ko));
    await Promise.all(letovi);
    if (this.mrtav) return;
    if (p.pobjednik !== null) return this.kraj();
    void this.potez(r.ponovo && this.covjek(ko) ? this.ishodTekst(r.izbijeni.length, ko) : undefined);
  }

  private ishodTekst(n: number, ko: Strana): string {
    if (!n) return '';
    if (!this.covjek(ko)) return 'Komšija gađa ponovo';
    return this.u.tezina ? (n > 1 ? `Izbijena ${n} odjednom! Gađaš ponovo` : 'Izbijen! Gađaš ponovo') : `${this.imena()[ko]} gađa ponovo`;
  }

  private kraj() {
    this.neupisano = null;
    const p = this.u.partija, k = this.u.kraj(p);
    if (!this.u.tezina || p.pobjednik === 0) this.u.zvuk.pobjeda();
    else this.u.zvuk.poraz();
    if (k.novi !== undefined) this.pokaziNovi(k.novi);
    this.el.append(panel(k));
  }

  /** Novi kliker iz kese se dokotrlja u sredinu kruga. */
  private pokaziNovi(vrsta: number) {
    const l = lik({ x: KRUG.x - 260, y: KRUG.y - 30, vx: 0, vy: 0, r: 58, van: false }, VRSTE[vrsta]!, 3);
    this.stol.likovi = [...this.stol.likovi.filter((x) => x.tijelo.van), l];
    void this.stol.prebaci(l, KRUG.x, KRUG.y - 30, 58, 900);
  }

  unisti() {
    this.mrtav = true;
    // izlazak dok se pobjednički udarac još kotrlja ne smije izbrisati partiju
    if (this.neupisano) this.u.kraj(this.neupisano);
    this.neupisano = null;
    this.vrijeme.ugasi();
    this.u.zvuk.kotrljanje(0);
    this.stol.unisti();
    this.el.remove();
  }
}
