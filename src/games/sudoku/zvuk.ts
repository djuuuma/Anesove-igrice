/** Kratki, tihi zvukovi (Web Audio), bez fajlova. */
export class Zvuk {
  private ctx: AudioContext | null = null;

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

  private ton(hz: number, ms: number, jacina: number, kasni = 0, oblik: OscillatorType = 'sine', kraj = hz) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime + kasni / 1000, o = c.createOscillator(), g = c.createGain();
    o.type = oblik;
    o.frequency.setValueAtTime(hz, t);
    if (kraj !== hz) o.frequency.exponentialRampToValueAtTime(kraj, t + ms / 1000);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(jacina, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + ms / 1000 + 0.02);
  }

  biljeska() { this.ton(1250, 45, 0.03); }
  upis() { this.ton(520, 90, 0.08, 0, 'triangle', 660); }
  jedinica() { this.ton(660, 220, 0.06, 90); this.ton(990, 320, 0.05, 170); }
  greska() { this.ton(190, 200, 0.09, 0, 'triangle', 130); }
  kraj() { [523, 659, 784, 1047, 1319].forEach((hz, k) => this.ton(hz, 420, 0.07, 120 + k * 105, 'triangle')); }

  ugasi() {
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
