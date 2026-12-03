/** Kratki sintetizovani zvukovi (Web Audio), bez audio fajlova. */
export class BeSound {
  private ctx: AudioContext | null = null;

  constructor(private readonly on: boolean) {}

  /** Pokreni zvuk na prvom dodiru (preglednici ga inače ne puštaju). */
  unlock() {
    if (!this.on || this.ctx) return;
    try {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      this.ctx = C ? new C() : null;
    } catch {
      this.ctx = null;
    }
  }

  private tone(freq: number, ms: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0, slide = 0) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay / 1000, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + ms / 1000);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + ms / 1000 + 0.02);
  }

  step() { this.tone(330, 60, 'triangle', 0.04); }
  bump() { this.tone(140, 90, 'square', 0.03); }
  exit() { this.tone(520, 160, 'sine', 0.08, 0, 1.8); }
  open() { this.tone(392, 120, 'triangle', 0.06); this.tone(523, 160, 'triangle', 0.06, 90); }
  paint() { this.tone(700, 140, 'sine', 0.05, 0, 0.6); }
  /** Uvod: balon se diže (klizni ton), pa blokovi iskaču u akordu. */
  intro() {
    this.tone(180, 900, 'sine', 0.05, 0, 2.6);
    [523, 587, 659, 784, 880, 1047].forEach((f, i) => this.tone(f, 140, 'triangle', 0.045, 520 + i * 110));
  }
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 260, 'triangle', 0.07, i * 110)); }

  destroy() {
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
