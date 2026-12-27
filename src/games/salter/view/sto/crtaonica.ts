import { Slikar, type GrbPikseli, type Posao } from './list';
import type { Odgovor, Zahtjev } from './slike.radnik';

type BezBroja<T> = T extends Posao ? Omit<T, 'id'> : never;
type Primi = (px: Uint8Array) => void;

interface Narudzba {
  z: Posao;
  primi: Primi;
  /** Poslano radniku; ostale čekaju kod nas, pa se zastarjele mogu otkazati. */
  poslano: boolean;
}

/** Toliko slika radnik ima unaprijed: dok jedna stiže, druga se već crta. */
const U_RADU = 2;
/** Radnik koji se ovoliko ne javi (i u satu i u kadrovima) je mrtav, pa se crta ovdje. */
const CEKAJ_S = 1.5;

/**
 * Listovi, otisci, zidovi i drvo se crtaju u radniku, a ovdje stignu gotovi pikseli: slanje u teksturu
 * traje oko milisekundu, dok crtanje slova na glavnoj niti traje deset i osjeti se na svakom pečatu.
 * Bez radnika (stariji pregledač) isti kod crta na glavnoj niti.
 */
export class Crtaonica {
  private radnik: Worker | null = null;
  private slikar: Slikar | null = null;
  private red = new Map<number, Narudzba>();
  private stigli: { n: Narudzba; px: Uint8Array }[] = [];
  private broj = 0;
  private grb: GrbPikseli | null = null;
  private ceka = 0;
  private odJavljanja = 0;

  /** @param k koliko je platno lista manje od `PW` × `PH`. */
  constructor(readonly k: number) {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
      this.slikar = new Slikar(k);
      return;
    }
    try {
      const r = new Worker(new URL('./slike.radnik.ts', import.meta.url), { type: 'module' });
      r.onmessage = ({ data }: MessageEvent<Odgovor>) => {
        this.ceka = 0;
        const n = this.red.get(data.id);
        this.red.delete(data.id);
        if (n) this.stigli.push({ n, px: data.px });
        this.posalji();
      };
      r.onerror = r.onmessageerror = () => this.bezRadnika();
      this.radnik = r;
      r.postMessage({ sta: 'pocni', k } satisfies Zahtjev);
    } catch {
      this.slikar = new Slikar(k);
    }
  }

  /** Naruči sliku; `primi` se javi iz `korak` u nekom od sljedećih kadrova. Vraća broj za `otkazi`. */
  naruci(z: BezBroja<Posao>, primi: Primi): number {
    const id = ++this.broj;
    this.red.set(id, { z: { ...z, id } as Posao, primi, poslano: false });
    this.posalji();
    return id;
  }

  /** Ta slika više nikome ne treba. */
  otkazi(id: number) {
    if (!id) return;
    this.red.delete(id);
    this.stigli = this.stigli.filter((s) => s.n.z.id !== id);
  }

  postaviGrb(grb: GrbPikseli | null) {
    this.grb = grb;
    this.slikar?.postaviGrb(kopija(grb));
    this.radnik?.postMessage({ sta: 'grb', grb } satisfies Zahtjev);
  }

  /** Slika je zamijenjena novom. */
  vrati(px: Uint8Array | null | undefined) {
    if (px?.byteLength) this.radnik?.postMessage({ sta: 'vrati', px } satisfies Zahtjev, [px.buffer]);
  }

  private posalji() {
    if (!this.radnik) return;
    let radi = 0;
    for (const n of this.red.values()) if (n.poslano) radi++;
    // List je uvijek preči od zidova.
    for (const list of [true, false])
      for (const n of this.red.values()) {
        if (radi >= U_RADU) return;
        if (n.poslano || (n.z.sta === 'list') !== list) continue;
        n.poslano = true;
        radi++;
        this.radnik.postMessage(n.z satisfies Zahtjev);
      }
  }

  private bezRadnika() {
    if (!this.radnik) return;
    this.radnik.onmessage = this.radnik.onerror = this.radnik.onmessageerror = null;
    this.radnik.terminate();
    this.radnik = null;
    this.slikar = new Slikar(this.k);
    this.slikar.postaviGrb(kopija(this.grb));
  }

  /**
   * Jednom po kadru preda najviše jednu gotovu sliku (jedno slanje u teksturu); vraća je li je bilo.
   * @param prvo list koji je igraču pod rukom.
   */
  korak(dt: number, prvo = 0): boolean {
    if (this.radnik && this.red.size && !this.stigli.length) {
      if (!this.ceka) this.odJavljanja = performance.now();
      this.ceka += Math.min(0.05, dt);
      if (this.ceka > CEKAJ_S && performance.now() - this.odJavljanja > CEKAJ_S * 1000) this.bezRadnika();
    }
    if (this.slikar) {
      // Bez radnika list mora biti gotov u istom kadru, a ostalo ide jedno po jedno.
      let jedan = false;
      for (const [id, n] of [...this.red]) {
        if (n.z.sta !== 'list' && jedan) continue;
        jedan ||= n.z.sta !== 'list';
        this.red.delete(id);
        n.primi(this.slikar.nacrtaj(n.z));
      }
    }
    if (!this.stigli.length) return false;
    const i = Math.max(0, this.stigli.findIndex((s) => s.n.z.id === prvo));
    const [s] = this.stigli.splice(i, 1);
    s!.n.primi(s!.px);
    return true;
  }

  unisti() {
    this.red.clear();
    this.stigli = [];
    if (this.radnik) this.radnik.onmessage = this.radnik.onerror = this.radnik.onmessageerror = null;
    this.radnik?.terminate();
    this.radnik = null;
    this.slikar = null;
  }
}

/** `Slikar` mijenja piksele maske, a oni mogu zatrebati još jednom (ako radnik otkaže). */
const kopija = (g: GrbPikseli | null): GrbPikseli | null =>
  g && { ...g, maska: new ImageData(new Uint8ClampedArray(g.maska.data), g.maska.width, g.maska.height) };
