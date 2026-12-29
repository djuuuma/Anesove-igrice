/**
 * Vrijeme pjesme. Mjerilo je sat zvuka, ali on na nekim telefonima skače u koracima od 10–20 ms, pa bi traka
 * trzala. Zato vrijeme teče po satu preglednika i polako se poravnava sa zvukom.
 */
export class Sat {
  private nula = 0;
  private razlika: number | null = null;

  /** `zvuk` vraća sat zvuka u sekundama ili null kad zvuka nema. */
  constructor(private readonly zvuk: () => number | null, private readonly sada: () => number = () => performance.now() / 1000) {}

  /** Trenutak zvučnog sata (ili sata preglednika, bez zvuka) u kojem je pjesma na nuli. */
  postavi(nula: number) {
    this.nula = nula;
    this.razlika = null;
  }

  /** Vrijeme pjesme u sekundama; prije početka je negativno. */
  vrijeme(): number {
    const p = this.sada(), z = this.zvuk();
    if (z === null) return p - this.nula;
    const r = z - p;
    if (this.razlika === null || Math.abs(r - this.razlika) > 0.08) this.razlika = r;
    else this.razlika += (r - this.razlika) * 0.04;
    return p + this.razlika - this.nula;
  }
}
