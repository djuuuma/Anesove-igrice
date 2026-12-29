/** Zvuk stakla na asfaltu (Web Audio), bez fajlova. */
const NAJVISE_ODJEDNOM = 6;

export class Zvuk {
  private ctx: AudioContext | null = null;
  private sum: { izvor: AudioBufferSourceNode; jacina: GainNode } | null = null;
  private svira = 0;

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
    if (!c || c.state !== 'running' || this.svira >= NAJVISE_ODJEDNOM * 2) return;
    const t = c.currentTime + kasni / 1000, o = c.createOscillator(), g = c.createGain();
    o.type = oblik;
    o.frequency.setValueAtTime(hz, t);
    if (kraj !== hz) o.frequency.exponentialRampToValueAtTime(kraj, t + ms / 1000);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(jacina, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(c.destination);
    this.svira++;
    o.onended = () => { this.svira--; };
    o.start(t);
    o.stop(t + ms / 1000 + 0.02);
  }

  /** Dva klikera; `v` je brzina sudara. */
  staklo(v: number) {
    const j = Math.min(1, v / 700), hz = 2500 + Math.random() * 500;
    this.ton(hz, 60 + j * 60, 0.03 + j * 0.1);
    this.ton(hz * 1.62, 35 + j * 40, 0.015 + j * 0.06);
    if (j > 0.45) this.ton(620, 45, j * 0.05, 0, 'triangle', 380);
  }
  zid(v: number) { this.ton(240, 80, 0.04 + Math.min(1, v / 600) * 0.1, 0, 'triangle', 130); }
  izbijen(koji: number) { this.ton(660 * 2 ** (Math.min(7, koji) * (2 / 12)), 180, 0.07, 0, 'triangle'); }
  otkljucan() { [784, 1047, 1568].forEach((hz, k) => this.ton(hz, 300, 0.06, k * 90, 'triangle')); }
  pobjeda() { [523, 659, 784, 1047, 1319].forEach((hz, k) => this.ton(hz, 420, 0.07, 80 + k * 105, 'triangle')); }
  poraz() { [440, 392, 330].forEach((hz, k) => this.ton(hz, 320, 0.06, 80 + k * 160, 'triangle')); }

  /** Kotrljanje: tih šum koji prati brzinu; 0 = tišina. */
  kotrljanje(v: number) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    if (!this.sum) {
      if (v <= 0) return;
      const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
      let z = 0;
      for (let i = 0; i < d.length; i++) d[i] = (z = z * 0.96 + (Math.random() * 2 - 1) * 0.12);
      const izvor = c.createBufferSource(), jacina = c.createGain(), filter = c.createBiquadFilter();
      izvor.buffer = b;
      izvor.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.7;
      jacina.gain.value = 0;
      izvor.connect(filter).connect(jacina).connect(c.destination);
      izvor.start();
      this.sum = { izvor, jacina };
    }
    this.sum.jacina.gain.setTargetAtTime(Math.min(1, v / 700) * 0.16, c.currentTime, 0.03);
    if (v <= 0) {
      this.sum.izvor.stop(c.currentTime + 0.25);
      this.sum = null;
    }
  }

  ugasi() {
    this.sum = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
