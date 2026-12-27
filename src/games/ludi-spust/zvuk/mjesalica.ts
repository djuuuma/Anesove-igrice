import { clamp } from '../logic/math';
import type { Snimak } from './alat';
import { nacrtaj, type Kljuc } from './nacrtaj';
import type { Petlja } from './petlje';
import { oblika, type Ime } from './uzorci';

/**
 * Pušta gotove zvukove. Crta ih radnik (`radnik.ts`) jednom, pri otvaranju igre, a ovdje se samo
 * puštaju i miješaju: nema oscilatora, filtera ni odjeka uživo, da se telefon ne grije.
 */

/** Najviše jednokratnih zvukova odjednom; kad ih je više, najstariji utihne. */
const GLASOVA = 26;
/** Petlja koja je ovoliko sekundi nečujna stane, da ne troši ništa. */
const PETLJA_STANE = 1.5;
/** Sve ispod ovoga se ne čuje. */
const TIHO = 0.0015;

export const uJacinu = (db: number): number => 10 ** (db / 20);

export interface Pusti {
  /** Jačina u dB prema zajedničkoj glasnoći svih uzoraka. */
  db?: number;
  /** Oblik zvuka; bez njega nasumičan. */
  n?: number;
  /** Množilac visine (i brzine). */
  visina?: number;
  /** −1 lijevo, 1 desno. */
  strana?: number;
  /** Počni za ovoliko sekundi. */
  kasni?: number;
  /** Preskoči ovoliko sekundi s početka. */
  od?: number;
}

/** Koliko se čuje petlja: jačina (0 = ne), visina i strana. */
export interface Sloj {
  a: number;
  v?: number;
  s?: number;
}

interface Glas {
  izvor: AudioBufferSourceNode;
  g: GainNode;
  kraj: number;
}

interface Trajni {
  izvor: AudioBufferSourceNode;
  g: GainNode;
  p: StereoPannerNode;
  a: number;
  v: number;
  s: number;
  tihoOd: number;
}

export class Mjesalica {
  private efekti: GainNode;
  /** Klizanje i vjetar: na velikom udarcu se nakratko stišaju, da se udarac čuje. */
  private trajno: GainNode;
  private okolina: GainNode;
  private baferi = new Map<Kljuc, AudioBuffer>();
  private trazeno = new Set<Kljuc>();
  private glasovi: Glas[] = [];
  private petlje = new Map<Petlja, Trajni>();
  private radnik: Worker | null = null;
  private sat = 0;
  private pauziran = false;

  /** `ctx` je OfflineAudioContext samo u probi (`uzivo` = false), kad se vožnja snima brže od stvarnog vremena. */
  constructor(private ctx: BaseAudioContext, private uzivo = true) {
    const kraj = ctx.createDynamicsCompressor();
    kraj.threshold.value = -11;
    kraj.knee.value = 9;
    kraj.ratio.value = 9;
    kraj.attack.value = 0.002;
    kraj.release.value = 0.16;
    // preglednik poslije kompresora sam pojača zvuk, pa ga ovo vrati ispod granice pucanja
    const izlaz = ctx.createGain();
    izlaz.gain.value = 0.8;
    kraj.connect(izlaz).connect(ctx.destination);
    const sabirnica = () => {
      const g = ctx.createGain();
      g.connect(kraj);
      return g;
    };
    this.efekti = sabirnica();
    this.trajno = sabirnica();
    this.okolina = sabirnica();
    if (!uzivo) return;
    try {
      this.radnik = new Worker(new URL('./radnik.ts', import.meta.url), { type: 'module' });
      this.radnik.onmessage = ({ data }: MessageEvent<{ kljuc: Kljuc; s: Snimak }>) => this.stiglo(data.kljuc, data.s);
      this.radnik.onerror = () => this.bezRadnika();
    } catch {
      this.radnik = null;
    }
  }

  get sada(): number {
    return this.ctx.currentTime;
  }

  // ---------- crtanje ----------

  /** Nacrtaj unaprijed, ovim redom. */
  spremi(kljucevi: readonly Kljuc[]): void {
    for (const k of kljucevi) {
      if (this.baferi.has(k) || this.trazeno.has(k)) continue;
      if (!this.uzivo) {
        this.stiglo(k, nacrtaj(k, this.ctx.sampleRate));
        continue;
      }
      this.trazeno.add(k);
      this.radnik?.postMessage({ kljuc: k, sr: this.ctx.sampleRate });
    }
    if (this.uzivo && !this.radnik) this.bezRadnika();
  }

  /** Radnik se nije učitao: zvukovi se crtaju ovdje, jedan po jedan između kadrova. */
  private bezRadnika(): void {
    this.radnik?.terminate();
    this.radnik = null;
    window.clearTimeout(this.sat);
    this.sat = window.setTimeout(this.dalje, 80);
  }

  private dalje = (): void => {
    const [k] = this.trazeno;
    if (k === undefined) return;
    this.stiglo(k, nacrtaj(k, this.ctx.sampleRate));
    this.sat = window.setTimeout(this.dalje, 80);
  };

  private stiglo(k: Kljuc, s: Snimak): void {
    this.trazeno.delete(k);
    const b = this.ctx.createBuffer(2, s.l.length, s.sr);
    b.copyToChannel(s.l, 0);
    b.copyToChannel(s.d, 1);
    this.baferi.set(k, b);
  }

  /** Petlja koja više neće trebati (drugi svijet, drugo sanjkalo): pusti memoriju. */
  zaboravi(ime: Petlja): void {
    const p = this.petlje.get(ime);
    if (p) this.stani(ime, p, 0.4);
    this.baferi.delete(ime);
  }

  // ---------- jednokratni zvuci ----------

  pusti(ime: Ime, o: Pusti = {}): void {
    if (this.pauziran || (this.uzivo && this.ctx.state !== 'running')) return;
    const sada = this.sada;
    const n = clamp(o.n ?? Math.floor(Math.random() * oblika(ime)), 0, oblika(ime) - 1);
    const bafer = this.baferi.get(`${ime}:${n}`);
    // prvih par sekundi se još crta; zvuk koji zakasni gori je od nikakvog
    if (!bafer) return;
    this.glasovi = this.glasovi.filter((g) => g.kraj > sada);
    if (this.glasovi.length >= GLASOVA) this.utihni(this.glasovi.shift()!, 0.03);
    const izvor = this.ctx.createBufferSource();
    izvor.buffer = bafer;
    const v = o.visina ?? 1;
    izvor.playbackRate.value = v;
    const g = this.ctx.createGain();
    g.gain.value = uJacinu(o.db ?? 0);
    izvor.connect(g);
    if (o.strana) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = clamp(o.strana, -1, 1);
      g.connect(p).connect(this.efekti);
    } else g.connect(this.efekti);
    const kad = sada + (o.kasni ?? 0), od = clamp(o.od ?? 0, 0, bafer.duration);
    izvor.start(kad, od);
    this.glasovi.push({ izvor, g, kraj: kad + (bafer.duration - od) / v });
  }

  private utihni({ izvor, g }: { izvor: AudioBufferSourceNode; g: GainNode }, zaS: number): void {
    g.gain.setTargetAtTime(0, this.sada, zaS / 3);
    izvor.stop(this.sada + zaS * 1.6);
  }

  /** Ponovni start ili izlaz iz nivoa: sve što još zvoni brzo utihne. */
  prekini(): void {
    for (const g of this.glasovi) this.utihni(g, 0.1);
    this.glasovi = [];
  }

  /** Stišaj klizanje i vjetar za `db` na `traje` sekundi, pa ih vrati. */
  stisaj(db: number, traje: number, vrati = 0.22): void {
    const g = this.trajno.gain, t = this.sada;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(uJacinu(db), t, 0.015);
    g.setTargetAtTime(1, t + traje, vrati);
  }

  // ---------- petlje ----------

  /** Postavi petlju: prvi put krene, a kad dugo nije čujna, stane. `zaS` = koliko brzo stigne do nove jačine. */
  petlja(ime: Petlja, { a, v = 1, s = 0 }: Sloj, zaS = 0.07): void {
    const t = this.sada;
    let p = this.petlje.get(ime);
    if (!p) {
      if (a < TIHO || (this.uzivo && this.ctx.state !== 'running')) return;
      const bafer = this.baferi.get(ime);
      if (!bafer) return;
      const izvor = this.ctx.createBufferSource(), g = this.ctx.createGain(), pan = this.ctx.createStereoPanner();
      izvor.buffer = bafer;
      izvor.loop = true;
      izvor.playbackRate.value = v;
      g.gain.value = 0;
      pan.pan.value = s;
      izvor.connect(g).connect(pan).connect(ime.startsWith('svijet') ? this.okolina : this.trajno);
      izvor.start(t, Math.random() * bafer.duration);
      p = { izvor, g, p: pan, a: 0, v, s, tihoOd: 0 };
      this.petlje.set(ime, p);
    }
    if (a < TIHO) {
      if (p.a !== 0) {
        p.a = 0;
        p.tihoOd = t;
        p.g.gain.setTargetAtTime(0, t, zaS);
      } else if (t - p.tihoOd > PETLJA_STANE + zaS * 5) this.stani(ime, p, 0.05);
      return;
    }
    // svaka promjena je novi zapis u rasporedu preglednika, pa se šalju samo one koje se čuju
    if (Math.abs(a - p.a) > 0.03 * Math.max(a, p.a, 0.02)) {
      p.a = a;
      p.g.gain.setTargetAtTime(a, t, zaS);
    }
    if (Math.abs(v - p.v) > 0.008) {
      p.v = v;
      p.izvor.playbackRate.setTargetAtTime(v, t, 0.06);
    }
    if (Math.abs(s - p.s) > 0.04) {
      p.s = s;
      p.p.pan.setTargetAtTime(s, t, 0.06);
    }
  }

  private stani(ime: Petlja, p: Trajni, zaS: number): void {
    this.utihni(p, zaS);
    this.petlje.delete(ime);
  }

  // ---------- pauza i gašenje ----------

  /** Preglednik zvuk pušta tek poslije dodira, a iPhone ga zna i sam zaustaviti (poziv, druga aplikacija). */
  probudi(): void {
    if (this.pauziran || this.ctx.state === 'running' || this.ctx.state === 'closed') return;
    void (this.ctx as AudioContext).resume?.().catch(() => {});
  }

  pauza(da: boolean): void {
    this.pauziran = da;
    if (da) void (this.ctx as AudioContext).suspend?.().catch(() => {});
    else this.probudi();
  }

  ugasi(): void {
    this.pauziran = true;
    window.clearTimeout(this.sat);
    this.radnik?.terminate();
    this.trazeno.clear();
    this.glasovi = [];
    this.petlje.clear();
    this.baferi.clear();
    void (this.ctx as AudioContext).close?.().catch(() => {});
  }
}
