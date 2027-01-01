/**
 * Zvukovi (plan §11): kratki sintetizovani zvukovi (Web Audio), bez audio fajlova. Pištaljka
 * kad krene talas i kad Komandir viče „Svi stoj!“, sirena za bossa, harmonika za pobjedu,
 * zvono tramvaja kad talas prođe, „puf“ kad protivnik nestane, zveckanje fildžana kad neko prođe.
 * Isključeno ako je zvuk ugašen u postavkama (`ctx.soundOn`).
 */
import type { KodSposobnosti } from '../data/nadogradnje';

/** Fraza koju svira Harmonikaš, nota po taktu (Hz). */
const FRAZA = [440, 554, 587, 659, 587, 554, 466, 440, 587, 698, 659, 554, 587, 466, 440, 440];

export class CcZvuk {
  private ctx: AudioContext | null = null;
  private sum: AudioBuffer | null = null;
  /** Posljednji put kad je svirao zvuk te vrste (da gomila ne pravi buku). */
  private zadnji = new Map<string, number>();
  /** Dokle je stigla Harmonikaševa fraza. */
  private nota = 0;

  constructor(private readonly ukljucen: boolean) {}

  /** Pokreni zvuk na prvom dodiru (preglednici ga inače ne puštaju). */
  otkljucaj(): void {
    if (!this.ukljucen) return;
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {}); return; }
    try {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      this.ctx = C ? new C() : null;
    } catch {
      this.ctx = null;
    }
  }

  /** Najviše jednom u `ms` milisekundi za istu vrstu zvuka. */
  private smije(k: string, ms: number): boolean {
    const c = this.ctx;
    if (!c) return false;
    const sad = c.currentTime * 1000;
    if (sad - (this.zadnji.get(k) ?? -1e9) < ms) return false;
    this.zadnji.set(k, sad);
    return true;
  }

  private ton(f: number, ms: number, tip: OscillatorType = 'sine', jacina = 0.06, kasni = 0, klizi = 0): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + kasni / 1000, o = c.createOscillator(), g = c.createGain();
    o.type = tip;
    o.frequency.setValueAtTime(f, t);
    if (klizi) o.frequency.exponentialRampToValueAtTime(f * klizi, t + ms / 1000);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(jacina, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + ms / 1000 + 0.02);
  }

  /** Šum kroz filter (puf, voda, vjetar). */
  private sum_(ms: number, f: number, jacina: number, kasni = 0, q = 0.8, klizi = 0): void {
    const c = this.ctx;
    if (!c) return;
    if (!this.sum) {
      this.sum = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.sum.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + kasni / 1000, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.sum;
    fl.type = 'bandpass';
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (klizi) fl.frequency.exponentialRampToValueAtTime(f * klizi, t + ms / 1000);
    g.gain.setValueAtTime(jacina, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    s.connect(fl).connect(g).connect(c.destination);
    s.start(t, Math.random() * 0.5);
    s.stop(t + ms / 1000 + 0.02);
  }

  /** Nota harmonike: dva malo raštimana „sawtooth“ tona kroz mekši filter. */
  private harmonika(f: number, ms: number, kasni = 0, jacina = 0.035): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + kasni / 1000, fl = c.createBiquadFilter(), g = c.createGain();
    fl.type = 'lowpass';
    fl.frequency.value = 2200;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(jacina, t + 0.04);
    g.gain.setValueAtTime(jacina, t + ms / 1000 - 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    fl.connect(g).connect(c.destination);
    for (const d of [-6, 6]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = d;
      o.connect(fl);
      o.start(t);
      o.stop(t + ms / 1000 + 0.02);
    }
  }

  /** Pištaljka: visok ton s brzim treperenjem. */
  private pistaljka(ms: number, kasni = 0, jacina = 0.03): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + kasni / 1000, o = c.createOscillator(), lfo = c.createOscillator(), dub = c.createGain(), g = c.createGain();
    o.type = 'square';
    o.frequency.value = 2650;
    lfo.frequency.value = 32;
    dub.gain.value = 140;
    lfo.connect(dub).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(jacina, t + 0.02);
    g.gain.setValueAtTime(jacina, t + ms / 1000 - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(c.destination);
    for (const x of [o, lfo]) { x.start(t); x.stop(t + ms / 1000 + 0.02); }
  }

  // ---------- događaji ----------

  /** „Pusti ih!“: dva kratka zviždanja pištaljke. */
  talas(): void { this.pistaljka(160); this.pistaljka(380, 230); }
  /** Komandir: „Svi stoj!“ */
  stoj(): void { if (this.smije('stoj', 400)) this.pistaljka(300); }
  /** Boss na mapi: sirena gore-dolje. */
  sirena(): void {
    if (!this.smije('sirena', 3000)) return;
    for (let i = 0; i < 3; i++) {
      this.ton(620, 420, 'triangle', 0.035, i * 840, 1.45);
      this.ton(900, 420, 'triangle', 0.035, i * 840 + 420, 0.69);
    }
  }
  /** Veliki pauk diže toranj: „bip-bip“ i vitlo. */
  odnio(): void {
    if (!this.smije('odnio', 600)) return;
    for (const k of [0, 240, 480]) this.ton(988, 130, 'square', 0.03, k);
    this.ton(90, 900, 'sawtooth', 0.045, 60, 2.6);
    this.sum_(700, 420, 0.05, 100, 1.4, 2);
  }
  /** Protivnik nestao: „puf“ (veći za vozila i bossa). */
  puf(veliki = false): void {
    if (!this.smije(veliki ? 'puf+' : 'puf', veliki ? 80 : 55)) return;
    this.sum_(veliki ? 380 : 170, veliki ? 500 : 900, veliki ? 0.16 : 0.07, 0, 0.7, 0.4);
    this.ton(veliki ? 110 : 220, veliki ? 260 : 120, 'sine', veliki ? 0.09 : 0.04, 0, 0.5);
  }
  /** Skinut sloj: tiši i viši „puf“ koji ide naviše (nije gotovo, neko izlazi); oklop zvecne kao lim. */
  skini(oklop = false): void {
    if (oklop && this.smije('oklop', 90)) { this.ton(880, 160, 'triangle', 0.03, 0, 0.7); this.ton(1420, 120, 'square', 0.008, 20, 0.7); }
    if (!this.smije('skini', 60)) return;
    this.sum_(110, 1500, 0.035, 0, 0.9, 1.5);
    this.ton(330, 90, 'sine', 0.028, 0, 1.7);
  }
  /** Neko je prošao: zvecne fildžan. */
  fildzan(): void {
    if (!this.smije('fildzan', 120)) return;
    this.ton(2350, 180, 'triangle', 0.035);
    this.ton(3150, 140, 'triangle', 0.025, 40);
    this.sum_(90, 4200, 0.03, 0, 2);
  }
  /** Talas preživljen: zvono tramvaja „cin-cin“. */
  zvono(): void {
    for (const k of [0, 170]) { this.ton(1318, 520, 'sine', 0.05, k); this.ton(1976, 360, 'sine', 0.025, k); this.ton(2637, 200, 'sine', 0.012, k); }
  }
  /** Toranj postavljen: drveni „tak“. */
  postavi(): void { this.ton(190, 90, 'triangle', 0.08, 0, 0.6); this.sum_(60, 1400, 0.05, 0, 1.2); }
  /** Nadogradnja: dva tona gore. */
  nadogradi(): void { this.ton(523, 110, 'triangle', 0.05); this.ton(784, 160, 'triangle', 0.05, 90); }
  /** KM: kasa, prodaja. */
  pare(): void { if (this.smije('pare', 70)) { this.ton(1568, 90, 'square', 0.02); this.ton(2093, 140, 'square', 0.018, 60); } }
  /** Ne može (nema KM, loše mjesto). */
  ne(): void { if (this.smije('ne', 200)) this.ton(160, 140, 'square', 0.03); }
  /** Bačena tacna: tihi „cin“ bakra. */
  tacna(): void {
    if (!this.smije('tacna', 170)) return;
    const f = 1180 + Math.random() * 140;
    this.ton(f, 150, 'triangle', 0.013);
    this.ton(f * 2.41, 110, 'sine', 0.007);
  }
  /** Takt Harmonikaša: sljedeća nota tihe (naše) fraze; od „Pojačala“ kratak rok akord, a „Dert“ zajeca naniže. */
  takt(rok: boolean, dert: boolean): void {
    if (!this.smije('takt', 320)) return;
    if (dert) { this.harmonika(294, 260, 0, 0.013); this.harmonika(277, 420, 230, 0.013); return; }
    const f = FRAZA[this.nota++ % FRAZA.length];
    this.harmonika(f, 340, 0, 0.012);
    if (rok) for (const k of [0.25, 0.375]) this.ton(f * k, 190, 'sawtooth', 0.016);
  }
  /** Šahisti: figura spuštena na put, tihi drveni „tak“. */
  figura(): void { if (this.smije('figura', 140)) { this.ton(260, 60, 'triangle', 0.03, 0, 0.7); this.sum_(35, 1700, 0.02, 0, 1.4); } }
  /** Figura se prevrnula: dva drvena „klok“. */
  figuraPala(): void {
    if (!this.smije('figura-', 90)) return;
    for (const [k, f] of [[0, 520], [85, 390]]) { this.ton(f, 70, 'triangle', 0.035, k, 0.75); this.sum_(30, 2200, 0.02, k, 1.6); }
  }
  /** Kazan tresne na put: duboko bakreno zvono. */
  kazan(): void {
    this.puf(true);
    for (const [k, j, ms] of [[1, 0.09, 1100], [1.51, 0.045, 800], [2.76, 0.02, 500]]) this.ton(147 * k, ms, 'sine', j);
  }
  /** Sposobnost: zamah, pa nešto po vrsti. */
  sposobnost(kod: KodSposobnosti): void {
    this.sum_(320, 600, 0.06, 0, 0.6, 3);
    if (kod === 'zima') [1760, 2217, 2637, 3520].forEach((f, i) => this.ton(f, 260, 'sine', 0.02, 80 + i * 60));
    else if (kod === 'poplava') this.sum_(900, 700, 0.09, 60, 0.4, 0.5);
    else if (kod === 'kisa-cevapa') this.sum_(800, 3500, 0.05, 60, 0.5);
    else if (kod === 'jato') for (let i = 0; i < 6; i++) this.sum_(70, 1800, 0.05, 60 + i * 75, 1.5);
    else if (kod === 'pazar') { this.pare(); this.ton(2637, 400, 'sine', 0.03, 120); }
    else if (kod === 'sofra') this.puf(true);
    else if (kod === 'kazan') this.ton(1100, 650, 'sine', 0.025, 60, 0.35);
    else if (kod === 'sah-mat') { for (const k of [60, 190]) { this.ton(300, 90, 'triangle', 0.07, k, 0.6); this.sum_(50, 1500, 0.06, k, 1.2); } this.ton(98, 700, 'sine', 0.11, 330, 0.6); this.puf(true); this.ton(1318, 500, 'sine', 0.025, 420); }
    else if (kod === 'sevdalinka') [[440, 420], [554, 420], [587, 700], [554, 300], [466, 300], [440, 900]].reduce((k, [f, ms]) => { this.harmonika(f, ms, k, 0.028); this.harmonika(f / 2, ms, k, 0.014); return k + ms * 0.92; }, 60);
    else if (kod === 'koncert') for (const [k, f] of [[60, 110], [330, 110], [600, 147]]) { for (const m of [1, 1.5, 2, 4]) this.ton(f * m, k === 600 ? 800 : 230, 'sawtooth', 0.028, k); this.sum_(120, 180, 0.12, k, 0.7); }
    else this.ton(196, 260, 'sawtooth', 0.03, 60, 1.3);
  }
  /** Pobjeda: harmonika, vesela fraza u duru. */
  pobjeda(): void {
    const n: [number, number][] = [[392, 160], [523, 160], [659, 160], [784, 320], [659, 160], [784, 520]];
    let k = 0;
    for (const [f, ms] of n) { this.harmonika(f, ms, k); this.harmonika(f / 2, ms, k, 0.02); k += ms; }
  }
  /** Poraz: harmonika, tužna silazna fraza. */
  poraz(): void {
    const n: [number, number][] = [[440, 260], [415, 260], [392, 260], [330, 700]];
    let k = 0;
    for (const [f, ms] of n) { this.harmonika(f, ms, k, 0.03); k += ms; }
  }

  destroy(): void {
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
