/**
 * Kako igra čuje pjevača (čisto računanje, bez zvuka): visina iz komadića snimka, ocjena u polutonovima i kašnjenje
 * mikrofona. Oktava se ne gleda: ko pjeva oktavu niže ili više od zapisa, pjeva tačno.
 */
import { visina, type Fraza } from './pjesma';

/** Najdublji i najviši glas koji se traži (Hz). */
const NAJDUBLJE = 75, NAJVISE = 1000;
/** Visina se traži na oko 12 000 uzoraka u sekundi: dovoljno za glas, a četiri puta manje posla. */
const RADNO = 12000;

export interface Cuo { /** Polutonovi od A4; null kad nema jasnog tona. */ p: number | null; /** Jačina (RMS). */ jacina: number }

/**
 * Visina po McLeodovoj metodi: koliko snimak liči na sebe pomaknutog za jednu periodu. `d` je već propušten kroz
 * niskopropusni filter (mikrofon.ts), pa se smije prorijediti.
 */
export function visinaIzUzorka(d: Float32Array, sr: number): Cuo {
  const korak = Math.max(1, Math.round(sr / RADNO)), n = Math.floor(d.length / korak), x = new Float32Array(n), f = sr / korak;
  let zbir = 0, e = 0;
  for (let i = 0; i < n; i++) zbir += x[i] = d[i * korak]!;
  for (let i = 0; i < n; i++) { x[i]! -= zbir / n; e += x[i]! * x[i]!; }
  const jacina = Math.sqrt(e / n), najduza = Math.min(n >> 1, Math.ceil(f / NAJDUBLJE)), sirina = n - najduza - 1;
  if (jacina < 1e-4) return { p: null, jacina };
  const s = new Float32Array(najduza + 2);
  for (let l = 0; l < s.length; l++) {
    let a = 0, m = 0;
    for (let j = 0; j < sirina; j++) { const u = x[j]!, v = x[j + l]!; a += u * v; m += u * u + v * v; }
    s[l] = m ? (2 * a) / m : 0;
  }
  // vrhovi poslije prvog prolaska kroz nulu; uzima se prvi koji je skoro jednako dobar kao najbolji
  const vrhovi: number[] = [];
  let l = 1, naj = 0;
  while (l < najduza && s[l]! > 0) l++;
  for (l = Math.max(l, Math.floor(f / NAJVISE)); l < najduza; l++) if (s[l]! > 0 && s[l]! >= s[l - 1]! && s[l]! > s[l + 1]!) { vrhovi.push(l); naj = Math.max(naj, s[l]!); }
  if (naj < 0.72) return { p: null, jacina };
  const v = vrhovi.find((q) => s[q]! >= naj * 0.88)!, a = s[v - 1]!, b = s[v]!, c = s[v + 1]!, tacno = v + (a - c) / (2 * (a - 2 * b + c));
  return { p: 12 * Math.log2(f / tacno / 440), jacina };
}

/** Za koliko polutonova glas `p` odstupa od najbliže oktave tona `cilj` (−6 do 6). */
export const odstupa = (p: number, cilj: number) => ((((p - cilj + 6) % 12) + 12) % 12) - 6;

/** Do ovoliko polutonova glas je čist i odakle više ne vrijedi ništa. Niko ne pjeva kao klavir. */
export const CIST_GLAS = 0.7, FALS = 2.2;
export const tacnostGlasa = (odstupanje: number) => 1 - Math.max(0, Math.min(1, (Math.abs(odstupanje) - CIST_GLAS) / (FALS - CIST_GLAS)));

/** Koliko polutonova pomjeriti pjesmu da joj sredina padne malo iznad tona koji je pjevaču ugodan (−6 do 5). */
export function pomakZaGlas({ najnize, najvise }: { najnize: number; najvise: number }, ugodno: number): number {
  const p = Math.round(odstupa(ugodno + 3, (najnize + najvise) / 2));
  return p === 6 ? -6 : p;
}

/** Smiruje očitanja: sredina zadnja tri, a kratka rupa (suglasnik) se premosti. */
export class Glas {
  private zadnja: number[] = [];
  private kad = -9;
  private p: number | null = null;
  /** Jačina ispod koje se ne sluša; mjeri se u uvodu, dok svira samo saz. */
  prag = 0.004;
  private tisina: number[] = [];

  slusajTisinu(jacina: number) { this.tisina.push(jacina); }
  postaviPrag() {
    if (this.tisina.length < 10) return;
    const l = this.tisina.sort((a, b) => a - b);
    this.prag = Math.max(0.004, Math.min(0.02, l[l.length >> 1]! * 2));
    this.tisina = [];
  }

  /** Novo očitanje u trenutku `t`; vraća visinu glasa ili null kad se ne pjeva. */
  primi({ p, jacina }: Cuo, t: number): number | null {
    if (p !== null && jacina >= this.prag) {
      // oktavna greška mjerenja nije skok glasa
      if (t - this.kad > 0.3) this.zadnja = [];
      this.zadnja.push(this.zadnja.length ? this.zadnja[this.zadnja.length - 1]! + odstupa(p, this.zadnja[this.zadnja.length - 1]!) : p);
      if (this.zadnja.length > 3) this.zadnja.shift();
      this.kad = t;
      this.p = [...this.zadnja].sort((a, b) => a - b)[this.zadnja.length >> 1]!;
    } else if (t - this.kad > 0.22) this.p = null;
    return this.p;
  }
}

/**
 * Ocjena glasa uz kašnjenje. Od grla do igre prođe 50–350 ms, zavisno od telefona i slušalica, a to se ne može pročitati.
 * Zato se stalno upoređuje šest mogućih kašnjenja i koristi ono s kojim se glas najbolje poklapa s pjesmom.
 */
export class Slusalac {
  static readonly MOGUCA = [0.03, 0.1, 0.17, 0.24, 0.31, 0.38] as const;
  private readonly dobro = Slusalac.MOGUCA.map(() => 0);
  private izbor = 1;

  constructor(private readonly fraze: readonly Fraza[]) {}

  get kasni() { return Slusalac.MOGUCA[this.izbor]!; }

  private fraza(t: number) { return this.fraze.find((f) => t >= f.od && t < f.do); }

  /** Glas `p` se čuo u trenutku `t`. Vraća odstupanje u polutonovima od najbližeg tona u ±70 ms, ili null na dahu. */
  uporedi(p: number, t: number, dt: number): number | null {
    const g = Math.exp(-dt / 7);
    Slusalac.MOGUCA.forEach((k, i) => {
      const f = this.fraza(t - k);
      this.dobro[i] = this.dobro[i]! * g + (f ? tacnostGlasa(odstupa(p, visina(f, t - k))) : 0) * dt;
    });
    let naj = this.izbor;
    this.dobro.forEach((d, i) => { if (d > this.dobro[naj]!) naj = i; });
    if (this.dobro[naj]! > this.dobro[this.izbor]! * 1.04 + 0.05) this.izbor = naj;
    const s = t - this.kasni, f = this.fraza(s);
    if (!f) return null;
    let najbolje = 9;
    for (let q = -0.07; q < 0.08; q += 0.035) {
      const o = odstupa(p, visina(f, Math.max(f.od, Math.min(f.do - 0.001, s + q))));
      if (Math.abs(o) < Math.abs(najbolje)) najbolje = o;
    }
    return najbolje;
  }
}
