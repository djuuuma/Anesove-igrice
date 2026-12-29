/**
 * Saz, glas i vrijeme pjesme (Web Audio, bez fajlova). Saz su trzane žice po Karplus-Strongu, izračunate jednom po
 * tonu. Glas je pila kroz tri formanta koji prate samoglasnik sloga; violina je ista pila kroz tijelo instrumenta.
 */
import type { Fraza, Izvedba } from '../logic/pjesma';
import { pratnja, uvodDoba, type Trzaj } from './pratnja';
import { Sat } from './sat';
import { smjena, type Boja } from './smjena';

/** Formanti (Hz) po samoglasniku; „r“ je slogotvorno, kao u „crna“. */
const FORMANTI: Readonly<Record<string, readonly [number, number, number]>> = {
  a: [700, 1180, 2650], e: [500, 1720, 2550], i: [330, 2150, 2950], o: [490, 880, 2550], u: [350, 740, 2450], r: [480, 1350, 2100],
};
const VIOLINA = [480, 1250, 2900] as const;
/** Koliko unaprijed se zakazuju žice (s). */
const UNAPRIJED = 0.6;
/** Koliko prije nove fraze se mijenja boja: prethodni ton je tada već utihnuo, a novi još nije počeo. */
const PRIJE_FRAZE = 0.15;

export const hz = (p: number) => 440 * 2 ** (p / 12);
/** Samoglasnik koji se drži: u „cvije-“ je to „e“, u „schö-“ „o“, a u „-ly“ „i“. */
export function samoglasnik(slog: string): string {
  const s = /[aeiouy](?=[^aeiouy]*$)/.exec(slog.normalize('NFD').toLowerCase())?.[0] ?? 'r';
  return s === 'y' ? 'i' : s;
}

interface Zica { b: AudioBuffer; brzina: number }
interface Glas { o1: OscillatorNode; o2: OscillatorNode; vib: GainNode; filteri: BiquadFilterNode[]; pojas: GainNode[]; dno: GainNode; jacina: GainNode; izlaz: GainNode }

function trzana(ac: BaseAudioContext, f: number): Zica {
  const sr = ac.sampleRate, n = Math.floor(sr * 1.9), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
  const N = Math.round(sr / f - 0.5), k = new Float32Array(N);
  let proslo = 0;
  for (let i = 0; i < N; i++) k[i] = proslo = proslo * 0.45 + (Math.random() * 2 - 1) * 0.55;
  for (let i = 0, j = 0; i < n; i++) {
    const m = j + 1 === N ? 0 : j + 1, v = k[j]!;
    k[j] = (v + k[m]!) * 0.5 * 0.9965;
    j = m;
    d[i] = v * Math.min(1, i / 40) * Math.min(1, (n - i) / 2000);
  }
  // kašnjenje je cio broj uzoraka, pa se ostatak visine doda brzinom puštanja
  return { b, brzina: (f * (N + 0.5)) / sr };
}

/** Sve čvorove pravi na zadatom izlazu, pa ga test može snimiti i bez zvučnika. */
export class Instrumenti {
  private readonly zicePoTonu = new Map<number, Zica>();
  private readonly glasovi: Glas;
  private readonly zbir: GainNode;
  boja: Boja = 'glas';
  private slog = '';

  constructor(readonly ac: BaseAudioContext) {
    const komp = ac.createDynamicsCompressor();
    komp.threshold.value = -16;
    komp.connect(ac.destination);
    this.zbir = ac.createGain();
    this.zbir.gain.value = 0.85;
    this.zbir.connect(komp);
    const jeka = ac.createConvolver(), n = Math.floor(ac.sampleRate * 1.4), ir = ac.createBuffer(2, n, ac.sampleRate), mokro = ac.createGain();
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    }
    jeka.buffer = ir;
    mokro.gain.value = 0.15;
    this.zbir.connect(jeka).connect(mokro).connect(komp);
    this.glasovi = this.napraviGlas();
  }

  private napraviGlas(): Glas {
    const { ac } = this, o1 = ac.createOscillator(), o2 = ac.createOscillator(), mix = ac.createGain(), jacina = ac.createGain(), izlaz = ac.createGain();
    const lfo = ac.createOscillator(), vib = ac.createGain(), pojas: GainNode[] = [], filteri: BiquadFilterNode[] = [];
    o1.type = 'sawtooth';
    o2.type = 'triangle';
    lfo.frequency.value = 5.3;
    vib.gain.value = 9;
    lfo.connect(vib);
    vib.connect(o1.detune);
    vib.connect(o2.detune);
    mix.gain.value = 0.5;
    o1.connect(mix);
    o2.connect(mix);
    [5, 9, 11].forEach((q, i) => {
      const f = ac.createBiquadFilter(), k = ac.createGain();
      f.type = 'bandpass';
      f.frequency.value = FORMANTI.a![i]!;
      f.Q.value = q;
      k.gain.value = [1, 0.62, 0.24][i]!;
      mix.connect(f).connect(k).connect(jacina);
      filteri.push(f);
      pojas.push(k);
    });
    const lp = ac.createBiquadFilter(), dno = ac.createGain();
    lp.frequency.value = 520;
    dno.gain.value = 0.32;
    mix.connect(lp).connect(dno).connect(jacina);
    jacina.gain.value = 0;
    jacina.connect(izlaz).connect(this.zbir);
    for (const o of [o1, o2, lfo]) o.start();
    return { o1, o2, vib, filteri, pojas, dno, jacina, izlaz };
  }

  /** Žice se računaju prije pjesme, da u njoj ne bude zastoja. */
  pripremi(tonovi: Iterable<number>) {
    for (const p of tonovi) if (!this.zicePoTonu.has(p)) this.zicePoTonu.set(p, trzana(this.ac, hz(p)));
  }

  trzni({ p, jacina }: Trzaj, kad: number): AudioScheduledSourceNode {
    const { b, brzina } = this.zicePoTonu.get(p)!, s = this.ac.createBufferSource(), k = this.ac.createGain();
    s.buffer = b;
    s.playbackRate.value = brzina;
    k.gain.value = jacina;
    s.connect(k).connect(this.zbir);
    s.start(Math.max(this.ac.currentTime, kad));
    return s;
  }

  odaberi(boja: Boja, kad = this.ac.currentTime) {
    this.boja = boja;
    this.slog = '';
    const v = boja === 'violina', g = this.glasovi;
    g.vib.gain.setValueAtTime(v ? 13 : 9, kad);
    g.dno.gain.setValueAtTime(v ? 0.5 : 0.32, kad);
    g.pojas.forEach((k, i) => k.gain.setValueAtTime((v ? [0.8, 0.8, 0.62] : [1, 0.62, 0.24])[i]!, kad));
    g.filteri.forEach((f, i) => {
      f.Q.setValueAtTime(v ? [1.6, 1.6, 2][i]! : [5, 9, 11][i]!, kad);
      f.frequency.setValueAtTime((v ? VIOLINA : FORMANTI.a!)[i]!, kad);
    });
  }

  /** Otpjevaj visinu `p` (null = tišina) na zadatom slogu; `koliko` 0–1 je glasnoća. */
  pjevaj(p: number | null, slog: string, koliko = 1, kad = this.ac.currentTime) {
    const g = this.glasovi;
    if (p === null) {
      g.jacina.gain.setTargetAtTime(0, kad, 0.05);
      this.slog = '';
      return;
    }
    if (slog !== this.slog) {
      if (this.boja === 'glas') {
        FORMANTI[samoglasnik(slog)]!.forEach((f, i) => g.filteri[i]!.frequency.setTargetAtTime(f, kad, 0.035));
        // suglasnik: glas na trenutak popusti
        if (this.slog && !/^[\d. ]*[aeiou]/i.test(slog)) {
          g.izlaz.gain.setTargetAtTime(0.35, kad, 0.012);
          g.izlaz.gain.setTargetAtTime(1, kad + 0.045, 0.025);
        }
      }
      this.slog = slog;
    }
    g.o1.frequency.setTargetAtTime(hz(p), kad, 0.025);
    g.o2.frequency.setTargetAtTime(hz(p), kad, 0.025);
    g.jacina.gain.setTargetAtTime((this.boja === 'violina' ? 0.34 : 0.55) * koliko, kad, 0.06);
  }
}

export class Izvodjac {
  private ac: AudioContext | null = null;
  private instrumenti: Instrumenti | null = null;
  private readonly sat = new Sat(() => (this.zvuci ? this.ac!.currentTime - (this.ac!.outputLatency || 0) : null));
  private trzaji: Trzaj[] = [];
  private sljedeci = 0;
  private nula = 0;
  private zakazani = new Set<AudioScheduledSourceNode>();
  private odmor = 0;
  private fraze: readonly Fraza[] = [];
  private boje: Boja[] = [];

  constructor(public ukljucen: boolean) {}

  private get zvuci() { return this.ac?.state === 'running'; }

  /**
   * Pozvati na dodir: preglednici tek tada puštaju zvuk. Ako se zvuk ne javi za sekundu (npr. razgovor na telefonu),
   * pjeva se bez njega, a pjesma ne čeka.
   */
  private async probudi() {
    if (!this.ukljucen) return;
    try {
      // iPhone inače utiša Web Audio kad je zvono isključeno
      const sesija = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      // (kad sluša i mikrofon, vrsta je već postavljena)
      if (sesija && sesija.type !== 'play-and-record') sesija.type = 'playback';
      this.ac ??= new AudioContext({ latencyHint: 'interactive' });
      if (!this.zvuci) await Promise.race([this.ac.resume(), new Promise((r) => setTimeout(r, 1000))]);
      this.instrumenti ??= new Instrumenti(this.ac);
    } catch (e) {
      console.warn('Sevdah: nema zvuka', e);
      this.ac = null;
      this.instrumenti = null;
    }
  }

  /** Kreni od trenutka `od` u pjesmi; prije njega ide uvod od jednog takta. */
  async kreni(iz: Izvedba, od = 0) {
    this.stani();
    clearTimeout(this.odmor);
    await this.probudi();
    this.trzaji = pratnja(iz);
    this.fraze = iz.fraze;
    this.boje = smjena(iz);
    const pocetak = od - uvodDoba(iz) * iz.doba;
    if (this.instrumenti && this.zvuci) {
      this.instrumenti.odaberi(this.bojaU(od));
      this.instrumenti.pripremi(new Set(this.trzaji.map((x) => x.p)));
      this.nula = this.ac!.currentTime + 0.12 - pocetak;
    } else this.nula = performance.now() / 1000 - pocetak;
    this.sat.postavi(this.nula);
    this.sljedeci = this.trzaji.findIndex((x) => x.t >= pocetak - 1e-6);
  }

  vrijeme() { return this.sat.vrijeme(); }

  /** Ko pjeva u trenutku `t`, ili na dahu ko upravo dolazi. */
  private bojaU(t: number): Boja {
    let i = this.fraze.length - 1;
    while (i > 0 && this.fraze[i]!.od > t + PRIJE_FRAZE) i--;
    return this.boje[i]!;
  }

  /** Jednom po kadru: zakaži žice koje dolaze i otpjevaj melodiju (null = samo saz). */
  kadar(p: number | null, slog: string, koliko = 1) {
    if (!this.instrumenti || !this.zvuci) return;
    const do_ = this.ac!.currentTime - this.nula + UNAPRIJED;
    for (; this.sljedeci < this.trzaji.length && this.trzaji[this.sljedeci]!.t < do_; this.sljedeci++) {
      const x = this.trzaji[this.sljedeci]!, s = this.instrumenti.trzni(x, this.nula + x.t + Math.random() * 0.007);
      this.zakazani.add(s);
      s.onended = () => this.zakazani.delete(s);
    }
    const boja = this.bojaU(this.vrijeme());
    if (boja !== this.instrumenti.boja) this.instrumenti.odaberi(boja);
    this.instrumenti.pjevaj(p, slog, koliko);
  }

  /** Tišina. Kad i jeka utihne, zvučni sistem se uspava, da u pauzi i na spisku ne troši bateriju. */
  stani() {
    clearTimeout(this.odmor);
    if (this.zvuci) this.odmor = window.setTimeout(() => void this.ac?.suspend().catch(() => {}), 1500);
    this.instrumenti?.pjevaj(null, '');
    for (const s of this.zakazani) { try { s.stop(); } catch { /* još nije krenuo */ } }
    this.zakazani.clear();
    this.trzaji = [];
    this.sljedeci = 0;
  }

  unisti() {
    this.stani();
    clearTimeout(this.odmor);
    const sesija = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (sesija) sesija.type = 'auto';
    void this.ac?.close().catch(() => {});
    this.ac = null;
    this.instrumenti = null;
  }
}
