/** Kratki zvukovi Solitera, sintetizovani kroz Web Audio (bez audio fajlova). */
export class SoliterSound {
  private ac: AudioContext | null = null;

  constructor(private enabled: boolean) {}

  /** Zvati iz dodira — preglednici tek tada puštaju zvuk. */
  unlock() {
    if (!this.enabled) return;
    try {
      this.ac ??= new AudioContext();
      if (this.ac.state === 'suspended') void this.ac.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }

  destroy() {
    void this.ac?.close().catch(() => {});
    this.ac = null;
    this.enabled = false;
  }

  private tone(freq: number, at: number, dur: number, vol: number, type: OscillatorType, to = freq) {
    const ac = this.ac;
    if (!this.enabled || !ac || ac.state !== 'running') return;
    const t = ac.currentTime + at;
    const osc = ac.createOscillator();
    const env = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  draw() {
    this.tone(520, 0, 0.07, 0.08, 'triangle', 760);
  }
  place() {
    this.tone(240, 0, 0.09, 0.16, 'triangle', 150);
  }
  /** Što je karta viša, ton je viši. */
  foundation(rank: number) {
    const f = 440 * Math.pow(2, rank / 12);
    this.tone(f, 0, 0.16, 0.12, 'sine');
    this.tone(f * 1.5, 0.07, 0.2, 0.1, 'sine');
  }
  /** Završen niz u Spideru. */
  run() {
    [0, 4, 7, 12].forEach((semi, i) =>
      this.tone(523 * Math.pow(2, semi / 12), i * 0.07, 0.22, 0.12, 'sine'),
    );
  }
  undo() {
    this.tone(420, 0, 0.12, 0.09, 'triangle', 260);
  }
  invalid() {
    this.tone(170, 0, 0.12, 0.1, 'square', 120);
  }
  shuffle() {
    for (let i = 0; i < 7; i++) this.tone(300 + i * 35, i * 0.05, 0.05, 0.06, 'triangle');
  }
  win() {
    [0, 4, 7, 12, 16, 19].forEach((semi, i) =>
      this.tone(440 * Math.pow(2, semi / 12), i * 0.11, 0.35, 0.13, 'triangle'),
    );
  }
}
