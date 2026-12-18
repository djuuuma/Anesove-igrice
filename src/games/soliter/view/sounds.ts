/**
 * Zvukovi Solitera „Kristal“: marimba i zvončići, sintetizovani kroz Web Audio (bez audio fajlova).
 * Visoki tonovi idu redom iz pentatonske ljestvice, pa se uvijek slažu jedan s drugim.
 */

/** C-dur pentatonika od C5 naviše; 13 tonova, za karte od asa do kralja. */
const PENTA = [
  523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32, 2637,
];
/** Prizvuci zvona: omjer frekvencije i jačina. */
const BELL: [number, number][] = [
  [1, 1],
  [2.76, 0.45],
  [5.4, 0.22],
  [8.93, 0.1],
];
/** Tonovi iznad ovoga se ne čuju na telefonu, a mogu zvučati kao šum. */
const MAX_FREQ = 16_000;

export class SoliterSound {
  private ac: AudioContext | null = null;
  private out: AudioNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  constructor(private enabled: boolean) {}

  /** Zvati iz dodira — preglednici tek tada puštaju zvuk. */
  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.ac) {
        const ac = new AudioContext();
        // Kompresor sprečava krčanje kad zazvoni više zvona odjednom.
        const comp = ac.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.ratio.value = 4;
        comp.connect(ac.destination);
        const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.ac = ac;
        this.out = comp;
        this.noiseBuf = buf;
      }
      if (this.ac.state === 'suspended') void this.ac.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }

  destroy() {
    void this.ac?.close().catch(() => {});
    this.ac = null;
    this.out = null;
    this.enabled = false;
  }

  /** Početak zvuka; null kad se ne smije ili ne može svirati. */
  private at(delay: number) {
    const ac = this.ac;
    if (!this.enabled || !ac || !this.out || ac.state !== 'running') return null;
    return { ac, out: this.out, t: ac.currentTime + 0.01 + delay };
  }

  private envelope(gain: GainNode, t: number, vol: number, dur: number, attack: number) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  private tone(freq: number, delay: number, dur: number, vol: number, type: OscillatorType = 'sine') {
    const p = this.at(delay);
    if (!p || freq > MAX_FREQ) return;
    const osc = p.ac.createOscillator();
    const env = p.ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, p.t);
    this.envelope(env, p.t, vol, dur, 0.005);
    osc.connect(env).connect(p.out);
    osc.start(p.t);
    osc.stop(p.t + dur + 0.05);
  }

  private noise(delay: number, dur: number, vol: number, type: BiquadFilterType, freq: number, q = 1) {
    const p = this.at(delay);
    if (!p || !this.noiseBuf) return;
    const src = p.ac.createBufferSource();
    const filter = p.ac.createBiquadFilter();
    const env = p.ac.createGain();
    src.buffer = this.noiseBuf;
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    this.envelope(env, p.t, vol, dur, 0.002);
    src.connect(filter).connect(env).connect(p.out);
    src.start(p.t, Math.random() * 0.8);
    src.stop(p.t + dur + 0.05);
  }

  /** Staklasto zvono: osnovni ton i neharmonijski prizvuci koji brže nestaju. */
  private bell(freq: number, delay: number, dur: number, vol: number) {
    BELL.forEach(([ratio, weight], i) =>
      this.tone(freq * ratio, delay, dur / (1 + i * 0.8), vol * weight),
    );
  }

  /** Drvena pločica: mekan ton, kratak visok prizvuk i tihi udarac. */
  private marimba(freq: number, delay: number, vol: number) {
    this.tone(freq, delay, 0.4, vol);
    this.tone(freq * 3.99, delay, 0.09, vol * 0.3);
    this.noise(delay, 0.015, vol * 0.4, 'bandpass', Math.min(freq * 6, 8000), 2);
  }

  /** Karta spuštena u kolonu. */
  place() {
    this.marimba(261.63, 0, 0.4);
  }
  /** Nova karta iz špila. */
  draw() {
    this.tone(2637, 0, 0.05, 0.06);
    this.tone(3951, 0, 0.03, 0.03);
  }
  /** Karta se okrenula licem gore. */
  flip(delay = 0) {
    this.marimba(392, delay, 0.25);
    this.marimba(523.25, delay + 0.05, 0.25);
  }
  /** Što je karta viša, zvono je više. */
  foundation(rank: number) {
    this.bell(PENTA[Math.max(0, Math.min(PENTA.length - 1, rank))], 0, 1.1, 0.13);
  }
  /** Završen niz u Spideru: glisando zvona. */
  run() {
    PENTA.forEach((f, i) => this.bell(f, i * 0.035, 0.7, 0.08));
  }
  undo() {
    this.marimba(523.25, 0, 0.3);
    this.marimba(392, 0.08, 0.3);
  }
  invalid() {
    this.marimba(98, 0, 0.45);
    this.noise(0, 0.05, 0.2, 'lowpass', 500, 0.7);
  }
  /** Miješanje i dijeljenje: brzi niz pločica. */
  shuffle() {
    for (let i = 0; i < 10; i++) this.marimba(PENTA[i % 6] / 2, i * 0.045, 0.2);
  }
  /** Savjet pokazuje potez. */
  hint() {
    this.bell(PENTA[7], 0, 0.5, 0.06);
    this.bell(PENTA[9], 0.07, 0.5, 0.05);
  }
  /** Dobijeni savjeti: iskrice visokih zvona. */
  hintsGained() {
    [10, 11, 12, 11, 12].forEach((k, i) => this.bell(PENTA[k], i * 0.06, 0.6, 0.06));
  }
  /** Medalja etape zasja. */
  medal() {
    this.bell(PENTA[5], 0, 1.2, 0.12);
    this.bell(PENTA[8], 0.08, 1.2, 0.09);
  }
  /** Pobjeda ili novi rekord: zvona u usponu, pa akord. */
  win() {
    [0, 2, 3, 5, 7].forEach((k, i) => this.bell(PENTA[k], i * 0.1, 1.4, 0.12));
    [0, 2, 3, 5].forEach((k) => this.bell(PENTA[k], 0.6, 1.8, 0.06));
  }
}
