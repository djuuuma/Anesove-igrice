/**
 * Jedna soba uživo na ovom telefonu: redom svi upisi, slanje koje ne odustaje dok nema interneta i povremena
 * provjera za ono što javljanje izmjena propusti.
 */
import type { Odgovoreno, Upis } from '../logic/uzivo';
import { procitajSobu, procitajUpis, tekstGreske, type Api, type Paket, type SobaUzivo } from './api';

/** Koliko često se provjerava, s javljanjem izmjena i bez njega. */
const PROVJERA_MS = { ima: 15_000, nema: 2500 } as const;
const PONOVO_MS = 1500;
const pauza = () => new Promise((r) => setTimeout(r, PONOVO_MS));

export class Veza {
  soba: SobaUzivo;
  /** Bez rupa: upis broj n je na mjestu n − 1. */
  readonly upisi: Upis[] = [];
  /** Soba se promijenila (ko sjedi, počela, zatvorena). */
  naSobu: () => void = () => {};
  /** Ima li veze sa serverom. */
  naVezu: (ima: boolean) => void = () => {};
  private readonly odjava: () => void;
  private readonly cekaju = new Set<() => void>();
  private javlja = false;
  private ugasena = false;
  private tajmer = 0;

  constructor(readonly api: Api, prvo: Paket) {
    this.soba = prvo.soba;
    this.primi(prvo);
    this.odjava = api.slusaj(this.soba.id, {
      upis: (x) => this.dodaj([procitajUpis(x)]),
      soba: (x) => this.novaSoba(x),
      veza: (ima) => { this.javlja = ima; void this.provjeri(); },
    });
    document.addEventListener('visibilitychange', this.vidljiv);
    this.zakazi();
  }

  ugasi() {
    this.ugasena = true;
    clearTimeout(this.tajmer);
    document.removeEventListener('visibilitychange', this.vidljiv);
    this.odjava();
    this.javi();
  }

  /** Upis broj n, kad stigne; null ako je soba u međuvremenu zatvorena. */
  async upis(n: number): Promise<Upis | null> {
    while (!this.ugasena && this.upisi.length < n) await new Promise<void>((r) => this.cekaju.add(r));
    return this.ugasena ? null : this.upisi[n - 1]!;
  }

  /** Šalje dok upis broj n ne postoji, naš ili nečiji. */
  async posalji(n: number, sta: Odgovoreno): Promise<void> {
    while (!this.ugasena && this.upisi.length < n) {
      if (await this.probaj(() => this.api.potez(this.soba.id, n, sta))) return;
      await pauza();
    }
  }
  /** Opet igram ja, a ne računar umjesto mene. */
  async vrati(): Promise<void> {
    while (!this.ugasena && !(await this.probaj(() => this.api.vrati(this.soba.id, this.upisi.length)))) await pauza();
  }
  istek(n: number) { void this.probaj(() => this.api.istek(this.soba.id, n)); }
  provjeri() { return this.probaj(() => this.api.stanje(this.soba.id, this.upisi.length)); }

  /** False samo kad nema veze, pa ima smisla pokušati ponovo. */
  private async probaj(poziv: () => Promise<Paket>): Promise<boolean> {
    try {
      const p = await poziv();
      if (!this.ugasena) this.primi(p);
      this.naVezu(true);
      return true;
    } catch (e) {
      if (this.ugasena) return true;
      if (/nlj_|los_odgovor/.test(tekstGreske(e))) {
        console.warn('Ne ljuti se, uživo:', e);
        return true;
      }
      this.naVezu(false);
      return false;
    }
  }

  private primi(p: Paket) {
    const promjena = JSON.stringify(p.soba) !== JSON.stringify(this.soba);
    this.soba = p.soba;
    this.dodaj(p.upisi);
    if (promjena) this.naSobu();
  }
  private novaSoba(x: unknown) {
    try { this.primi({ soba: procitajSobu(x), upisi: [] }); } catch (e) { console.warn('Ne ljuti se, uživo:', e); }
  }
  private dodaj(novi: readonly Upis[]) {
    let rupa = false;
    for (const u of novi) {
      if (u.n === this.upisi.length + 1) this.upisi.push(u);
      else if (u.n > this.upisi.length) rupa = true;
    }
    this.javi();
    if (rupa) void this.provjeri();
  }
  private javi() {
    const svi = [...this.cekaju];
    this.cekaju.clear();
    for (const r of svi) r();
  }

  private vidljiv = () => { if (!document.hidden) void this.provjeri(); };
  private zakazi() {
    this.tajmer = window.setTimeout(async () => {
      if (!document.hidden) await this.provjeri();
      if (!this.ugasena) this.zakazi();
    }, PROVJERA_MS[this.javlja ? 'ima' : 'nema']);
  }
}
