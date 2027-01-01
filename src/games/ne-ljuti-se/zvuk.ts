/** Zvukovi igre (Web Audio), bez fajlova. */
import type { Strana } from './logic/table';

/** Svaka strana korača svojim tonom, pa se i bez gledanja čuje čija figura ide. */
const KORAK_HZ = [392, 466, 349, 523] as const;

export class Zvuk {
  private ctx: AudioContext | null = null;
  private sum: AudioBuffer | null = null;

  constructor(private readonly ukljucen: boolean) {}

  /** Pozvati na dodir: preglednici zvuk puštaju tek tada, a iPhone ga gasi kad aplikacija ode u pozadinu. */
  probudi() {
    if (!this.ukljucen) return;
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  private get svira(): AudioContext | null { return this.ctx?.state === 'running' ? this.ctx : null; }

  private ton(hz: number, ms: number, jacina: number, kasni = 0, oblik: OscillatorType = 'triangle', kraj = hz) {
    const c = this.svira;
    if (!c) return;
    const t = c.currentTime + kasni / 1000, o = c.createOscillator(), g = c.createGain();
    o.type = oblik;
    o.frequency.setValueAtTime(hz, t);
    if (kraj !== hz) o.frequency.exponentialRampToValueAtTime(kraj, t + ms / 1000);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(jacina, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + ms / 1000 + 0.02);
  }

  /** Komad šuma kroz filter: drvo, zrak i udarac. */
  private dah(hz: number, ms: number, jacina: number, kasni = 0, kraj = hz, q = 1.2) {
    const c = this.svira;
    if (!c) return;
    if (!this.sum) {
      this.sum = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.sum.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + kasni / 1000, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.sum;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(hz, t);
    if (kraj !== hz) f.frequency.exponentialRampToValueAtTime(kraj, t + ms / 1000);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(jacina, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t, Math.random() * 0.5);
    s.stop(t + ms / 1000 + 0.02);
  }

  /** Kocka po stolu: svaki odskok je tiši i bliži sljedećem. */
  kocka(ms: number) {
    [0.3, 0.55, 0.7, 0.81, 0.9].forEach((t, n) => {
      const j = 0.34 - n * 0.05;
      this.dah(2100 + (n % 2) * 500, 38, j, t * ms, undefined, 2.5);
      this.ton(900 - n * 60, 30, j * 0.16, t * ms, 'square');
    });
  }
  /** `broj` koraka, jedan na svakih `ms`. */
  koraci(s: Strana, broj: number, ms: number) {
    for (let n = 0; n < broj; n++) {
      this.ton(KORAK_HZ[s], 90, 0.09, (n + 1) * ms, 'triangle', KORAK_HZ[s] * 0.75);
      this.dah(700, 26, 0.1, (n + 1) * ms);
    }
  }
  izlazak() { this.ton(392, 110, 0.08, 120); this.ton(587, 200, 0.08, 210); }
  kuca() { [784, 988, 1175].forEach((hz, n) => this.ton(hz, 260, 0.07, n * 85)); }
  /** Vraćena figura: pad pa „pff“. */
  ljutnja() {
    this.ton(520, 420, 0.1, 60, 'sawtooth', 130);
    this.dah(2600, 330, 0.3, 620, 900, 0.8);
  }
  nista() { this.ton(262, 130, 0.06); this.ton(208, 200, 0.06, 120); }
  sto() {
    this.ton(95, 260, 0.5, 0, 'sine', 42);
    this.dah(240, 130, 0.6, 0, 110, 0.7);
    this.dah(3200, 70, 0.1, 50);
  }
  /** Kutija padne na tablu. */
  kutija() { this.ton(330, 90, 0.07, 330, 'triangle', 180); this.dah(500, 60, 0.2, 340); this.ton(300, 60, 0.03, 480, 'triangle', 200); }
  /** Kolo škljoca kad kazaljka pređe u novu plohu; `kad` su trenuci u milisekundama. */
  kolo(kad: readonly number[]) {
    let zadnji = -100;
    for (const t of kad) {
      if (t - zadnji < 32) continue; // na početku je prebrzo da bi se razaznalo
      zadnji = t;
      this.ton(1250, 22, 0.05, t, 'square', 700);
    }
  }
  izaslo(vrsta: 'dobro' | 'lose' | 'haos') {
    const tonovi = vrsta === 'dobro' ? [659, 880, 1319] : vrsta === 'lose' ? [311, 262, 196] : [523, 740, 622];
    tonovi.forEach((hz, n) => this.ton(hz, 240, 0.08, n * 95));
  }
  /** Prebačena figura: naprijed ili nazad kroz zrak. */
  hujanje(gore: boolean) { this.dah(gore ? 500 : 2200, 420, 0.22, 0, gore ? 2600 : 400, 1.4); }
  /** Dva zaveslaja. */
  camac() { for (const t of [180, 620]) { this.dah(700, 260, 0.2, t, 1500, 0.9); this.ton(240, 90, 0.04, t + 60, 'sine', 420); } }
  led() { this.dah(2600, 460, 0.16, 0, 5200, 2.2); this.ton(1400, 300, 0.03, 40, 'sine', 2100); }
  skljoc() { this.dah(3400, 40, 0.35); this.ton(190, 120, 0.16, 0, 'square', 90); }
  pobjeda() { [523, 659, 784, 1047, 1319].forEach((hz, n) => this.ton(hz, 420, 0.08, 80 + n * 105)); }
  poraz() { [392, 370, 349, 262].forEach((hz, n) => this.ton(hz, 300, 0.07, 80 + n * 170)); }

  ugasi() {
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
