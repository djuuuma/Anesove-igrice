/**
 * Posao po komadima. `yield` je mjesto gdje smije stati; `yield true` znači da u ovom kadru nema šta raditi
 * (čeka radnika, karticu ili sljedeći kadar), a `yield 'mirno'` da je sljedeći komad velik i ne može se
 * podijeliti, pa čeka trenutak kad igrač ništa ne dira.
 */
export type Komadi = Generator<boolean | void | 'mirno', void>;

interface Posao {
  kljuc: string;
  g: Komadi;
  vazno: number;
  velik: boolean;
}

/** Uradi sve odjednom. */
export function dovrsi<T>(g: Generator<unknown, T>): T {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** Sve što bi igru zaustavilo da se radi odjednom, radi se unaprijed, po komadić u mirnim kadrovima. */
export class Poslovi {
  private red: Posao[] = [];

  /** Isti ključ se ne dodaje dvaput. Veće `vazno` ide prvo. */
  dodaj(kljuc: string, vazno: number, napravi: () => Komadi) {
    if (this.ima(kljuc)) return;
    const i = this.red.findIndex((x) => x.vazno < vazno);
    this.red.splice(i < 0 ? this.red.length : i, 0, { kljuc, g: napravi(), vazno, velik: false });
  }

  ima(kljuc: string): boolean {
    return this.red.some((p) => p.kljuc === kljuc);
  }

  /** Ima li poslova bar toliko važnih. */
  imaVaznih(od: number): boolean {
    return this.red.some((p) => p.vazno >= od);
  }

  /** Prekini posao; njegov `finally` počisti za sobom. */
  otkazi(kljuc: string) {
    const i = this.red.findIndex((p) => p.kljuc === kljuc);
    if (i >= 0) this.red.splice(i, 1)[0]!.g.return();
  }

  /** Radi dok ne istekne `ms`; bar jedan komad, ako ga ima. Velike komade radi samo kad je `mirno`. */
  korak(ms: number, mirno: boolean) {
    const od = performance.now();
    const cekaju = new Set<Posao>();
    for (;;) {
      const p = this.red.find((x) => !cekaju.has(x) && (mirno || !x.velik));
      if (!p) return;
      let r: IteratorResult<boolean | void | 'mirno', void>;
      try {
        r = p.g.next();
      } catch (e) {
        this.izbaci(p);
        throw e;
      }
      p.velik = r.value === 'mirno';
      if (r.done) this.izbaci(p);
      else if (r.value === true) cekaju.add(p);
      if (performance.now() - od >= ms) return;
    }
  }

  private izbaci(p: Posao) {
    const i = this.red.indexOf(p);
    if (i >= 0) this.red.splice(i, 1);
  }

  unisti() {
    const r = this.red;
    this.red = [];
    for (const p of r) p.g.return();
  }
}
