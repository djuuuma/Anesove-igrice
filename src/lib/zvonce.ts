/**
 * Kratko zvonce i trzaj vibracije pri novoj znački (plan §5). Ton je sintetizovan (Web Audio),
 * bez fajlova. Pozivalac provjerava postavke zvuka i vibracije. Nikad ne baca grešku.
 */
let audio: AudioContext | null = null;

/** Tonovi: [frekvencija Hz, kašnjenje s]. Jako = zlato ili novi nivo (tri tona, duže). */
const SLABO: readonly [number, number][] = [
  [1568, 0],
  [2093, 0.08],
];
const JAKO: readonly [number, number][] = [
  [1319, 0],
  [1760, 0.09],
  [2637, 0.18],
];
/** Djelimični tonovi zvona: [množilac, jačina]. */
const ZVONO: readonly [number, number][] = [
  [1, 1],
  [2.76, 0.28],
  [5.4, 0.08],
];

export function zvonce(jako = false): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    audio ??= new AC();
    const ctx = audio;
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    const master = ctx.createGain();
    master.gain.value = jako ? 0.2 : 0.14;
    master.connect(ctx.destination);
    for (const [f, dt] of jako ? JAKO : SLABO) {
      for (const [mult, amp] of ZVONO) {
        const start = t0 + dt;
        const dur = (jako ? 1.3 : 0.7) / Math.sqrt(mult);
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f * mult;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(amp, start + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        o.connect(g);
        g.connect(master);
        o.start(start);
        o.stop(start + dur + 0.05);
      }
    }
  } catch {
    /* zvuk nije dostupan */
  }
}

export function trzaj(jako = false): void {
  try {
    navigator.vibrate?.(jako ? [25, 50, 35] : 25);
  } catch {
    /* nije podržano */
  }
}
