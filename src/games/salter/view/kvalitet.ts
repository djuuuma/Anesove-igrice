import type { Kvalitet } from '../ugovor';

const KLJUC = 'igrice.salter.kvalitet';

/**
 * Stepenice od najljepše: prvo malo po malo pada oštrina (najviše fizičkih piksela po CSS pikselu), a tek
 * onda sjenke. Preko 1,7 se razlika na telefonu ne vidi, a svaki piksel ga grije.
 */
export const STEPENICE: readonly { nivo: Kvalitet; ostrina: number }[] = [
  { nivo: 2, ostrina: 1.7 }, { nivo: 2, ostrina: 1.5 }, { nivo: 2, ostrina: 1.35 }, { nivo: 1, ostrina: 1.35 }, { nivo: 1, ostrina: 1.2 },
  { nivo: 0, ostrina: 1.2 }, { nivo: 0, ostrina: 1 },
];
const ZADNJA = STEPENICE.length - 1;
/** Ispod ovoliko kadrova u sekundi silazi se stepenicu niže. */
const PRAG: Readonly<Record<Kvalitet, number>> = { 2: 46, 1: 38, 0: 32 };
/** Ovoliko ispod praga: silaze se dvije odjednom. */
const MNOGO = 0.6;
/** Toliko se mjeri; kadrovi mogu biti i iz više odvojenih naleta. */
const PROZOR_MS = 2500;
/** Poslije promjene se prvi kadrovi ne broje. */
const SMIRI_MS = 800;
/** Spuštanje se isplati samo ako donese bar ovoliko puta više kadrova. */
const DOBITAK = 1.1;
/** Zapamćena stepenica važi ovoliko dana, a onda se proba viša. */
const VAZI_MS = 3 * 86_400_000;

export interface Mjerenje {
  fps: number;
  /** Rasipanje trajanja kadra u odnosu na prosjek (0 = svi kadrovi traju isto). */
  rasip: number;
}

export interface Odluka {
  stepen: number;
  /** Koliko je loših mjerenja zaredom. */
  losih: number;
  /** Upravo se sišlo: s koje stepenice i koliko je tada bilo kadrova. */
  proba: { iz: number; fps: number } | null;
  /** Kadrove ograničava uređaj (štednja baterije, pregledač), a ne crtanje. */
  granica: number | null;
}

export const POCETAK: Odluka = { stepen: 0, losih: 0, proba: null, granica: null };

const ustaljeno = (m: Mjerenje) => m.rasip < 0.15 && (Math.abs(m.fps - 30) <= 2 || Math.abs(m.fps - 60) <= 4);

/** Sljedeća stepenica na kojoj se na ekranu te gustine zaista nešto promijeni. */
function niza(stepen: number, gustina: number, za: number): number {
  let s = stepen;
  for (let i = 0; i < za; i++) {
    const { nivo, ostrina } = STEPENICE[s]!;
    let k = s + 1;
    while (k <= ZADNJA && STEPENICE[k]!.nivo === nivo && Math.min(gustina, STEPENICE[k]!.ostrina) === Math.min(gustina, ostrina)) k++;
    if (k > ZADNJA) break;
    s = k;
  }
  return s;
}

/** Jedno mjerenje → nova stepenica. Bez sata i pregledača, da se može provjeriti testom. */
export function odluci(s: Odluka, m: Mjerenje, gustina = 3): Odluka {
  if (s.proba) {
    // Lošija slika bez više kadrova nema smisla: vrati je i zapamti da granica nije u crtanju.
    if (m.fps < s.proba.fps * DOBITAK) return { stepen: s.proba.iz, losih: 0, proba: null, granica: Math.max(m.fps, s.proba.fps) };
    return { ...s, losih: 0, proba: null };
  }
  if (ustaljeno(m)) return { ...s, losih: 0, granica: Math.round(m.fps) };
  const prag = PRAG[STEPENICE[s.stepen]!.nivo];
  if (m.fps >= prag || (s.granica !== null && m.fps >= s.granica * 0.85)) return { ...s, losih: 0 };
  const stepen = niza(s.stepen, gustina, m.fps < prag * MNOGO ? 2 : 1);
  if (stepen === s.stepen) return { ...s, losih: 0 };
  if (s.losih < 1) return { ...s, losih: s.losih + 1 };
  return { stepen, losih: 0, proba: { iz: s.stepen, fps: m.fps }, granica: null };
}

/** Šta se koristi pri ulasku: poslije nekoliko dana opet se proba viša stepenica. */
export function izZapisa(zapis: string | null, sada: number): Odluka {
  try {
    const z = JSON.parse(zapis ?? 'null') as { stepen?: unknown; granica?: unknown; kad?: unknown } | null;
    // Stariji zapis (samo nivo) je iz vremena kad je igra zastajkivala i na dobrim telefonima, pa ne važi.
    if (!z || typeof z !== 'object' || typeof z.kad !== 'number' || typeof z.stepen !== 'number' || !STEPENICE[z.stepen]) return POCETAK;
    if (sada - z.kad > VAZI_MS || sada < z.kad) return { ...POCETAK, stepen: Math.max(0, z.stepen - 2) };
    return { ...POCETAK, stepen: z.stepen, granica: typeof z.granica === 'number' ? z.granica : null };
  } catch {
    return POCETAK;
  }
}

/** Mjeri stvarne kadrove i sam bira kvalitet; izbor na telefonu važi nekoliko dana. */
export class Mjerac {
  private stanje: Odluka;
  fps = 60;
  /** Fizičkih piksela po CSS pikselu na ovom ekranu. */
  gustina = 3;
  private zadnji = 0;
  /** Prošli kadar je tražio punih 60. */
  private punom = false;
  private kadrova = 0;
  private zbir = 0;
  private kvadrati = 0;
  private miruj = 0;

  constructor(private promjena: () => void) {
    let z: string | null = null;
    try {
      z = localStorage.getItem(KLJUC);
    } catch {
      // Bez pamćenja: mjeri ispočetka.
    }
    this.stanje = izZapisa(z, Date.now());
    if (z !== null) this.zapamti();
  }

  get nivo(): Kvalitet {
    return STEPENICE[this.stanje.stepen]!.nivo;
  }

  get ostrina(): number {
    return STEPENICE[this.stanje.stepen]!.ostrina;
  }

  /** Ručni izbor nivoa (provjera u pregledaču). */
  set nivo(k: Kvalitet) {
    this.stanje = { ...POCETAK, stepen: STEPENICE.findIndex((s) => s.nivo === k) };
  }

  private zapamti() {
    try {
      localStorage.setItem(KLJUC, JSON.stringify({ stepen: this.stanje.stepen, granica: this.stanje.granica, kad: Date.now() }));
    } catch {
      // Bez pamćenja: sljedeći put mjeri ispočetka.
    }
  }

  /** Prvi kadrovi i kadrovi u kojima se nešto veliko gradi se ne računaju. */
  preskoci() {
    this.zadnji = this.kadrova = this.zbir = this.kvadrati = 0;
  }

  /** @param tempo koliko kadrova scena sada traži. Kad traži 30, razmak od 33 ms nije spor telefon. */
  kadar(tempo: number) {
    const s = performance.now();
    const d = s - this.zadnji;
    const punom = this.punom;
    this.punom = tempo >= 60;
    this.zadnji = s;
    // Pauza, skriven tab ili ručno vrćenje kadrova: počni mjeriti ispočetka.
    if (d > 250 || d < 2 || s < this.miruj) {
      this.kadrova = this.zbir = this.kvadrati = 0;
      return;
    }
    // Rijetke kadrove (mirna scena ili okvir preko nje, tada ih je 10) ne broji, ali ni ne zaboravi ranije.
    if (!punom || Math.abs(d - 100) < 9) return;
    this.kadrova++;
    this.zbir += d;
    this.kvadrati += d * d;
    if (this.zbir < PROZOR_MS) return;
    const prosjek = this.zbir / this.kadrova;
    const rasip = Math.sqrt(Math.max(0, this.kvadrati / this.kadrova - prosjek * prosjek)) / prosjek;
    this.fps = Math.round(1000 / prosjek);
    this.kadrova = this.zbir = this.kvadrati = 0;
    const prije = this.stanje;
    this.stanje = odluci(prije, { fps: this.fps, rasip }, this.gustina);
    // Dok proba traje, ništa se ne pamti: tek ishod govori je li telefon zaista spor.
    if (!this.stanje.proba && (prije.proba || prije.granica !== this.stanje.granica)) this.zapamti();
    if (this.stanje.stepen === prije.stepen) return;
    this.miruj = s + SMIRI_MS;
    this.promjena();
  }
}
