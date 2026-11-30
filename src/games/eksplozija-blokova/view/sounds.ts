/**
 * Zvukovi igre Složi!, sintetizovani kroz Web Audio (bez audio fajlova).
 * Combo zvuk raste za jedan ton pentatonske ljestvice sa svakim većim comboom.
 */

type Wave = OscillatorType;

interface ToneOpts {
  freq: number;
  /** Kašnjenje u sekundama od "sada". */
  at?: number;
  dur: number;
  vol?: number;
  type?: Wave;
  /** Klizanje frekvencije do ove vrijednosti tokom trajanja. */
  slideTo?: number;
  attack?: number;
  /** Blagi vibrato (Hz dubine). */
  vibrato?: number;
}

const A4 = 440;
/** Frekvencija za polutonski pomak od A4. */
const note = (semi: number) => A4 * Math.pow(2, semi / 12);

/** Durska pentatonika (u polutonovima), više oktava. */
const PENTA = [0, 2, 4, 7, 9];
const pentaStep = (i: number) => Math.floor(i / PENTA.length) * 12 + PENTA[i % PENTA.length];

/** Osnova combo ljestvice: G3 (oktavu niže nego ranije — prije je bilo previsoko). */
const COMBO_ROOT = -14;
/** Nakon ovoga combo i dalje zvuči uzbudljivo, ali ne odlazi u piskutave visine. */
const COMBO_MAX_STEP = 7;

export class SloziSound {
  private ac: AudioContext | null = null;
  private out: GainNode | null = null;

  constructor(private enabled: boolean) {}

  /** Zvati iz korisničkog gesta (dodir) — browseri tek tada puštaju zvuk. */
  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.ac) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) {
          this.enabled = false;
          return;
        }
        this.ac = new AC();
        const comp = this.ac.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        this.out = this.ac.createGain();
        this.out.gain.value = 0.55;
        this.out.connect(comp).connect(this.ac.destination);
      }
      if (this.ac.state === 'suspended') void this.ac.resume();
    } catch {
      this.enabled = false;
    }
  }

  destroy() {
    void this.ac?.close().catch(() => {});
    this.ac = null;
  }

  private ready(): AudioContext | null {
    if (!this.enabled || !this.ac || !this.out || this.ac.state !== 'running') return null;
    return this.ac;
  }

  private tone(o: ToneOpts) {
    const ac = this.ready();
    if (!ac) return;
    const t = ac.currentTime + (o.at ?? 0);
    const attack = o.attack ?? 0.005;
    const vol = o.vol ?? 0.3;

    const osc = ac.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t + o.dur);

    if (o.vibrato) {
      const lfo = ac.createOscillator();
      const depth = ac.createGain();
      lfo.frequency.value = 7;
      depth.gain.value = o.vibrato;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + o.dur + 0.05);
    }

    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);

    osc.connect(env).connect(this.out!);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  }

  /** Kratki šum (klik, "šuš"), opcionalno filtriran. */
  private noise(at: number, dur: number, vol: number, freq: number, q = 1, sweepTo?: number) {
    const ac = this.ready();
    if (!ac) return;
    const t = ac.currentTime + at;
    const len = Math.ceil(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const env = ac.createGain();
    env.gain.setValueAtTime(vol, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(env).connect(this.out!);
    src.start(t);
    src.stop(t + dur);
  }

  /** "Zvonce" — osnovni ton + tihi viši alikvot. */
  private bell(freq: number, at: number, dur: number, vol: number) {
    this.tone({ freq, at, dur, vol, type: 'sine' });
    this.tone({ freq: freq * 2.01, at, dur: dur * 0.6, vol: vol * 0.35, type: 'sine' });
  }

  // ---------- Događaji igre ----------

  /** Uzimanje komada iz ladice. */
  pickUp() {
    this.tone({ freq: 520, slideTo: 780, dur: 0.08, vol: 0.12, type: 'sine' });
  }

  /** Komad pušten van table — vraća se u ladicu. */
  dropBack() {
    this.tone({ freq: 420, slideTo: 260, dur: 0.12, vol: 0.1, type: 'triangle' });
  }

  /** Komad spušten na tablu (bez brisanja). */
  place() {
    this.tone({ freq: 190, slideTo: 120, dur: 0.11, vol: 0.32, type: 'triangle' });
    this.noise(0, 0.04, 0.12, 2400, 0.8);
  }

  /** Obrisane linije bez comboa (ili prvi korak comboa). */
  clear(lines: number) {
    this.place();
    const notes = [0, 4, 7, 12, 16];
    const count = Math.min(notes.length, 2 + lines);
    for (let i = 0; i < count; i++) {
      this.bell(note(3 + notes[i]), 0.04 + i * 0.055, 0.35, 0.2);
    }
    this.noise(0.03, 0.25, 0.05, 6000, 0.7);
  }

  /**
   * Combo ×n (n ≥ 2): poseban, svjetliji zvuk.
   * Svaki veći combo kreće jedan pentatonski korak više.
   */
  combo(n: number, lines: number) {
    this.place();
    const step = Math.min(Math.max(0, n - 2), COMBO_MAX_STEP);
    const base = COMBO_ROOT + pentaStep(step);
    const count = 4 + Math.min(lines - 1, 2);
    for (let i = 0; i < count; i++) {
      const f = note(base + pentaStep(i));
      const at = 0.03 + i * 0.06;
      // Trokutasti talas je mekši od kvadratnog; zvonce u istoj oktavi, ne oktavu više
      this.tone({ freq: f, at, dur: 0.24, vol: 0.16, type: 'triangle', attack: 0.004 });
      this.bell(f, at, 0.4, 0.09);
    }
    // Završni "šuš" prema gore — što veći combo, to viši (ali ne piskav)
    const end = 0.03 + count * 0.06;
    this.noise(end - 0.05, 0.3, 0.06, 900 + step * 150, 1.2, 3500 + step * 250);
    this.bell(note(base + 12), end, 0.6, 0.12);
  }

  /** Combo izgubljen — kratko "uuh" prema dolje. */
  comboLost() {
    this.tone({ freq: note(-5), slideTo: note(-12), dur: 0.35, vol: 0.13, type: 'triangle', vibrato: 6 });
    this.tone({ freq: note(-9), slideTo: note(-17), at: 0.05, dur: 0.35, vol: 0.08, type: 'sine' });
  }

  /** Uvod: zvuk koji raste dok se logo nadima. */
  introBuild() {
    this.noise(0.1, 1.1, 0.05, 400, 1.2, 4200);
    this.tone({ freq: 110, slideTo: 440, at: 0.1, dur: 1.1, vol: 0.06, type: 'triangle', attack: 0.6, vibrato: 4 });
  }

  /** Uvod: eksplozija — dubok udar, „bum“ šum i zvonca. */
  introBoom() {
    this.tone({ freq: 150, slideTo: 45, dur: 0.45, vol: 0.4, type: 'sine', attack: 0.003 });
    this.noise(0, 0.6, 0.22, 900, 0.6, 180);
    [0, 4, 7, 12].forEach((s, i) => this.bell(note(15 + s), 0.08 + i * 0.05, 0.5, 0.1));
  }

  /** Novi stil blokova — svjetlucavo „vuuš“ prema gore. */
  skinChange() {
    this.noise(0, 0.7, 0.05, 1500, 1.4, 6000);
    [0, 7, 12, 16, 19].forEach((s, i) => this.bell(note(3 + s), 0.05 + i * 0.07, 0.5, 0.08));
  }

  /** Čista tabla — mala fanfara. */
  perfect() {
    const seq = [0, 4, 7, 12, 7, 12, 16, 19];
    seq.forEach((s, i) => this.bell(note(3 + s), 0.35 + i * 0.07, 0.45, 0.16));
    this.noise(0.35, 0.8, 0.06, 5000, 0.6, 9000);
  }

  /** Nova tri komada u ladici. */
  refill() {
    [0, 0.06, 0.12].forEach((at, i) =>
      this.tone({ freq: 600 + i * 140, slideTo: 900 + i * 160, at, dur: 0.07, vol: 0.08, type: 'sine' }),
    );
  }

  /** Komadi iz ladice nemaju gdje stati — dvostruko „ne-ne“. */
  stuck() {
    [0, 0.16].forEach((at) =>
      this.tone({ freq: 196, slideTo: 165, at, dur: 0.13, vol: 0.09, type: 'square' }),
    );
  }

  /** Blokovi otpadaju s table. */
  fall() {
    this.noise(0, 0.9, 0.07, 2600, 0.9, 260);
    this.tone({ freq: 330, slideTo: 70, dur: 0.9, vol: 0.14, type: 'triangle' });
    [0.18, 0.36, 0.55].forEach((at, i) =>
      this.tone({ freq: 150 - i * 25, slideTo: 90 - i * 15, at, dur: 0.1, vol: 0.12, type: 'triangle' }),
    );
  }

  /** Kucanje dok se rezultat broji; p = 0..1 napredak (ton raste). */
  tick(p: number) {
    this.tone({ freq: 620 + p * 760, dur: 0.045, vol: 0.06, type: 'sine' });
  }

  /** Rezultat je upravo pretekao stari rekord. */
  recordPassed() {
    [0, 7, 12].forEach((s, i) => this.bell(note(3 + s), i * 0.06, 0.5, 0.17));
    this.noise(0, 0.35, 0.06, 1800, 1, 6500);
  }

  /** Blok sjeda na krunu; p = 0..1 koliko je krune složeno (ton raste). */
  crownBlock(p: number) {
    this.tone({ freq: note(-9 + pentaStep(Math.round(p * 10))), dur: 0.12, vol: 0.12, type: 'triangle' });
    this.noise(0, 0.03, 0.06, 2600, 0.8);
  }

  /** Novi rekord: dubok udar, pa fanfara koja se penje i završi dugim akordom. */
  recordFanfare() {
    this.tone({ freq: 160, slideTo: 42, dur: 0.6, vol: 0.4, type: 'sine', attack: 0.003 });
    this.noise(0, 0.8, 0.2, 1000, 0.6, 160);
    // Tri kratka razložena akorda (I – IV – V), pa dugi završni I
    const chords = [
      [0, 4, 7],
      [5, 9, 12],
      [7, 11, 14],
    ];
    chords.forEach((chord, k) => {
      const at = 0.3 + k * 0.3;
      this.tone({ freq: note(-21 + chord[0]), at, dur: 0.3, vol: 0.16, type: 'triangle' });
      chord.forEach((s, i) => {
        this.tone({ freq: note(-9 + s), at: at + i * 0.07, dur: 0.26, vol: 0.06, type: 'square' });
        this.bell(note(3 + s), at + i * 0.07, 0.45, 0.1);
      });
    });
    const end = 1.25;
    this.tone({ freq: note(-21), at: end, dur: 1.6, vol: 0.2, type: 'triangle' });
    [0, 4, 7, 12].forEach((s) => {
      this.tone({ freq: note(-9 + s), at: end, dur: 1.2, vol: 0.045, type: 'square', attack: 0.02, vibrato: 3 });
      this.bell(note(3 + s), end, 1.8, 0.08);
    });
    [12, 16, 19, 24].forEach((s, i) => this.bell(note(3 + s), end + 0.15 + i * 0.08, 0.7, 0.06));
    this.noise(end, 1.4, 0.05, 5000, 0.6, 9000);
  }

  /** Vatromet — tiho, da ne nadjača fanfaru. */
  firework() {
    this.tone({ freq: 120, slideTo: 50, dur: 0.25, vol: 0.12, type: 'sine', attack: 0.003 });
    this.noise(0, 0.3, 0.07, 1400, 0.6, 300);
    this.noise(0.08, 0.4, 0.025, 6000, 0.8, 3500);
  }

  /** Kraj partije bez rekorda: tužna silazna melodija. */
  gameOver() {
    const seq = [7, 4, 0, -5];
    seq.forEach((s, i) =>
      this.tone({ freq: note(-2 + s), at: 0.15 + i * 0.18, dur: 0.32, vol: 0.16, type: 'triangle', vibrato: i === 3 ? 5 : 0 }),
    );
  }
}
