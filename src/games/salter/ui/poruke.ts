import type { Stanje, UlazOkvira } from '../ugovor';
import { UPUTA } from '../tekst';
import { html, nadji, pokreni, traka, type Satovi } from './dom';
import { PORTRET } from './portreti';

export type Vrsta = 'obicna' | 'slavlje' | 'plavi' | 'crveni';

export interface Stalna {
  tekst: string;
  /** Slika onoga ko govori. */
  foto?: string;
  vrsta?: Vrsta;
  /** Traka vremena uz donju ivicu. */
  vrijeme?: boolean;
  dodir?: () => void;
}

const ZASTARI_MS = 9000;

/**
 * Jedno jedino mjesto za poruke: traka papira koja izađe ispod table. Uvijek najviše jedna, do dva kratka
 * reda. `javi` je kratka obavijest koja čeka red, a `drzi` ostaje dok je ne skloni onaj ko ju je postavio.
 */
export class Poruke {
  readonly el = html('<div class="sa-poruke" role="status"></div>');
  private red: { tekst: string; vrsta: Vrsta; kad: number }[] = [];
  private stalna: Stalna | null = null;
  private sada: HTMLElement | null = null;
  private crta: HTMLElement | null = null;
  private sat = 0;
  private cekaj = false;

  constructor(private satovi: Satovi) {}

  /** Je li mjesto prazno (tada stranka smije govoriti). */
  get slobodno(): boolean {
    return this.sada === null;
  }

  javi(tekst: string, vrsta: Vrsta = 'obicna'): void {
    if (this.red.some((p) => p.tekst === tekst)) return;
    // Ko čeka predugo, više nije vijest.
    if (this.red.length > 1) this.red.shift();
    this.red.push({ tekst, vrsta, kad: performance.now() });
    this.dalje();
  }

  /** Preko svega što stoji ili čeka; stalna poruka se poslije vrati. */
  odmah(tekst: string): void {
    this.skloni();
    this.red.unshift({ tekst, vrsta: 'obicna', kad: performance.now() });
    this.dalje(true);
  }

  drzi(p: Stalna | null): void {
    if (p === this.stalna) return;
    this.stalna = p;
    this.skloni();
    this.dalje();
  }

  /** Skloni samo svoju poruku, ako je još ona tu. */
  pusti(p: Stalna): void {
    if (this.stalna === p) this.drzi(null);
  }

  vrijeme(dio: number): void {
    if (this.crta) traka(this.crta, dio);
  }

  /** Novo mjesto: ono što je čekalo više nije vijest. */
  ocisti(): void {
    this.red = [];
    if (!this.stalna) this.skloni();
  }

  /** Dok je papir preko ekrana, poruke čekaju. */
  zastani(da: boolean): void {
    if (da === this.cekaj) return;
    this.cekaj = da;
    if (da) this.skloni();
    else this.dalje();
  }

  private dalje(prijeStalne = false): void {
    if (this.sada || this.cekaj) return;
    if (this.stalna && !prijeStalne) {
      const p = this.stalna;
      const e = html(`<${p.dodir ? 'button type="button"' : 'div'} class="sa-poruka ${p.foto ? 'sa-poruka-foto' : `sa-poruka-${p.vrsta ?? 'obicna'}`}">${p.foto ? `<span class="sa-foto">${p.foto}</span>` : ''}<span class="sa-poruka-tekst"></span>${p.vrijeme ? '<i class="sa-poruka-vrijeme"></i>' : ''}</${p.dodir ? 'button' : 'div'}>`);
      nadji(e, '.sa-poruka-tekst').textContent = p.tekst;
      if (p.dodir) e.onclick = p.dodir;
      this.pokazi(e);
      return;
    }
    const sada = performance.now();
    const p = this.red.shift();
    if (!p) return;
    if (sada - p.kad > ZASTARI_MS) {
      this.dalje();
      return;
    }
    const e = html(`<div class="sa-poruka sa-poruka-${p.vrsta}"><span class="sa-poruka-tekst"></span></div>`);
    nadji(e, '.sa-poruka-tekst').textContent = p.tekst;
    this.pokazi(e);
    this.sat = this.satovi.za(1500 + p.tekst.length * 38, () => {
      this.skloni();
      this.dalje();
    });
  }

  private pokazi(e: HTMLElement): void {
    this.sada = e;
    this.crta = e.querySelector('.sa-poruka-vrijeme');
    this.el.append(e);
    pokreni(e, [{ transform: 'translateY(-115%)', opacity: 1 }, { transform: 'translateY(5px)', offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.25,.8,.35,1)' });
  }

  private skloni(): void {
    const e = this.sada;
    if (!e) return;
    this.sada = this.crta = null;
    this.satovi.stani(this.sat);
    e.style.pointerEvents = 'none';
    pokreni(e, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-115%)', opacity: 1 }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
    this.satovi.za(150, () => e.remove());
  }
}

/** Sabinina uputa: poruka stigne tek kad ono o čemu govori postoji, a ode čim igrač to uradi. */
export class Uputa {
  private sada = -1;
  private pocetak = { pecata: 0, zaposlenih: 0, nabavki: 0, kad: 0 };

  constructor(private ulaz: UlazOkvira, private poruke: Poruke) {}

  primijeni(s: Stanje, ima: { salteri: boolean; nabavka: boolean }): void {
    const n = s.uputa;
    if (n >= UPUTA.length) {
      if (this.sada >= 0) this.poruke.drzi(null);
      this.sada = -1;
      return;
    }
    const zaposlenih = Object.values(s.salteri).reduce((z, x) => z + x.zaposleni, 0);
    if (n !== this.sada) {
      const vrijeme = n === 0 || (n === 1 && ima.salteri) || (n === 2 && s.tinta >= 1) || (n === 3 && ima.nabavka) || n === 4;
      if (!vrijeme) {
        if (this.sada >= 0) this.poruke.drzi(null);
        this.sada = -1;
        return;
      }
      this.sada = n;
      this.pocetak = { pecata: s.pecata, zaposlenih, nabavki: s.nabavka.length, kad: s.igranoMs };
      this.poruke.drzi({ tekst: UPUTA[n]!, foto: PORTRET.sabina, dodir: () => this.ulaz.izvrsi({ tip: 'uputa' }) });
      return;
    }
    const p = this.pocetak;
    const uradio =
      (n === 0 && s.pecata >= p.pecata + 10) ||
      (n === 1 && zaposlenih > p.zaposlenih) ||
      (n === 2 && s.tintaPecata > 0) ||
      (n === 3 && s.nabavka.length > p.nabavki) ||
      (n === 4 && s.igranoMs > p.kad + 9000);
    if (uradio) this.ulaz.izvrsi({ tip: 'uputa' });
  }
}
