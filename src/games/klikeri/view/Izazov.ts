/** Jedan izazov: izbij sve za što manje udaraca, crni ostaju. Pokušaj se ne pamti, samo najbolji rezultat. */
import { najviseUdaraca, noviIzazov, udariIzazov, zavrsiUdaracIzazova, zvjezdice, type MojIzazov, type Nivo, type Zvjezdice } from '../logic/izazov';
import type { Udarac } from '../logic/udarac';
import { udaracTekst } from '../logic/napredak';
import { CRNI, VRSTE } from '../vrste';
import type { Zvuk } from '../zvuk';
import { PONOVO, SPISAK, zvjezdiceSvg } from './izgled';
import { tloIzazova } from './nacrtaj';
import { panel, type SadrzajPanela } from './panel';
import type { Platno } from './Platno';
import { lik, Stol, type Lik } from './Stol';

export interface UlazIzazova {
  platno: Platno;
  zvuk: Zvuk;
  vibriraj(ms: number): void;
  broj: number;
  nivo: Nivo;
  izabran: number;
  uputa: string;
  /** Izazov je riješen: upiši ga i vrati ploču. */
  rijesen(z: Zvjezdice, udaraca: number): SadrzajPanela & { novi?: number };
  ponovo(): void;
  spisak(): void;
}

/** Lijepo različite vrste za klikere u krugu; crni i tamni se izostave. */
const SARENI = [0, 4, 2, 1, 6, 3, 5, 9, 7, 8];

export class Izazov {
  readonly el = document.createElement('div');
  private readonly s: MojIzazov;
  private readonly stol: Stol;
  private readonly klikeri: Lik[];
  private readonly moj: Lik;
  private readonly poruka: HTMLElement;
  private osvojeno = 0;
  private izbijenihSad = 0;
  private mrtav = false;

  constructor(private readonly u: UlazIzazova) {
    const n = u.nivo;
    this.s = noviIzazov(n);
    this.el.className = 'kl-ekran';
    this.el.innerHTML = `<div class="kl-hud"><div class="kl-strana kl-zvrijedi"><span>Izazov ${u.broj}</span><i></i></div><div class="kl-ikone"><button class="kl-ikona" aria-label="Svi izazovi">${SPISAK}</button><button class="kl-ikona" aria-label="Ispočetka">${PONOVO}</button></div><div class="kl-strana kl-desno"><span>Udarci</span><b></b></div></div><p class="kl-poruka" role="status"></p>`;
    this.poruka = this.el.querySelector('.kl-poruka')!;
    const [spisak, ponovo] = this.el.querySelectorAll<HTMLElement>('.kl-ikona');
    spisak!.onclick = () => u.spisak();
    ponovo!.onclick = () => u.ponovo();
    this.klikeri = this.s.klikeri.map((t, i) => lik(t, VRSTE[SARENI[(u.broj + i * 3) % SARENI.length]!]!, i + u.broj));
    this.moj = lik(this.s.moj, VRSTE[u.izabran] ?? VRSTE[0]!, 20);
    this.stol = new Stol(u.platno, {
      teren: n,
      krug: n.krug,
      crta: false,
      nacrtaj: (g, m) => tloIzazova(g, m, n),
      udarac: (x) => void this.pucaj(x),
      sudar: (s) => {
        if (s.staklo > 25) { u.zvuk.staklo(s.staklo); if (s.staklo > 90) u.vibriraj(Math.min(18, 6 + s.staklo / 60)); }
        if (s.zid > 25) u.zvuk.zid(s.zid);
      },
      brzina: (v) => u.zvuk.kotrljanje(v),
      izasao: (l) => { if (this.klikeri.includes(l)) u.zvuk.izbijen(this.osvojeno + this.izbijenihSad++); },
      nisani: (da) => this.poruka.classList.toggle('kl-tiho', da),
    });
    this.stol.likovi = [...this.klikeri, ...this.s.crni.map((t, i) => lik(t, CRNI, i + 9)), this.moj];
    this.stol.nisanjen = this.moj;
    this.hud(u.uputa);
    u.platno.prikazi(this.stol);
  }

  private uRedu(i: number): [number, number, number] { const { oy, k } = this.u.platno.mjere; return [26.5 + i * 19.5, 82 - oy / k, 8.5]; }

  mjere() {
    let i = 0;
    for (const l of this.klikeri) if (l.tijelo.van && !l.let) [l.x, l.y, l.r] = this.uRedu(i++);
  }

  private hud(tekst?: string) {
    const { nivo, udaraca } = this.s, jos = Math.min(najviseUdaraca(nivo), udaraca + (this.s.kraj ? 0 : 1)), z = zvjezdice(nivo, jos);
    const i = this.el.querySelector('.kl-zvrijedi i')!;
    i.innerHTML = zvjezdiceSvg(z);
    this.el.querySelector('.kl-desno b')!.textContent = `${udaraca}/${najviseUdaraca(nivo)}`;
    if (tekst !== undefined) { this.poruka.textContent = tekst; this.poruka.classList.remove('kl-tiho'); }
  }

  private async pucaj(u: Udarac) {
    const s = this.s;
    this.izbijenihSad = 0;
    this.hud('');
    udariIzazov(s, u);
    await this.stol.smiri();
    if (this.mrtav) return;
    this.u.zvuk.kotrljanje(0);
    const vani = zavrsiUdaracIzazova(s), letovi = vani.map((t, i) => this.stol.prebaci(this.klikeri.find((l) => l.tijelo === t)!, ...this.uRedu(this.osvojeno + i), 460, i * 80));
    this.osvojeno += vani.length;
    letovi.push(this.stol.prebaci(this.moj, s.moj.x, s.moj.y));
    this.hud(s.kraj ? '' : this.josTekst());
    await Promise.all(letovi);
    if (this.mrtav) return;
    if (!s.kraj) { this.stol.nisanjen = this.moj; return; }
    if (s.kraj === 'uspjeh') {
      const k = this.u.rijesen(zvjezdice(s.nivo, s.udaraca), s.udaraca);
      this.u.zvuk.pobjeda();
      if (k.novi !== undefined) this.pokaziNovi(k.novi);
      this.el.append(panel(k));
      return;
    }
    this.u.zvuk.poraz();
    this.el.append(panel({
      naslov: s.kraj === 'crni' ? 'Crni je izašao' : 'Nema više udaraca',
      html: `<p>${s.kraj === 'crni' ? 'Crni kliker mora ostati u krugu.' : `Za ovaj izazov imaš ${udaracTekst(najviseUdaraca(s.nivo))}.`}</p>`,
      glavno: { tekst: 'Pokušaj ponovo', klik: () => this.u.ponovo() },
      ostala: [{ tekst: 'Svi izazovi', klik: () => this.u.spisak() }],
    }));
  }

  private josTekst(): string {
    const n = this.s.klikeri.filter((m) => !m.van).length;
    return n === 1 ? 'Još jedan' : `Još ${n}`;
  }

  private pokaziNovi(vrsta: number) {
    const [x, y] = this.u.nivo.krug, l = lik({ x: x - 260, y: y - 20, vx: 0, vy: 0, r: 58, van: false }, VRSTE[vrsta]!, 3);
    this.stol.likovi = [...this.stol.likovi.filter((a) => a.tijelo.van), l];
    void this.stol.prebaci(l, x, y - 20, 58, 900);
  }

  unisti() {
    this.mrtav = true;
    this.u.zvuk.kotrljanje(0);
    this.stol.unisti();
    this.el.remove();
  }
}
