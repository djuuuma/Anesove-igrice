/** Zvuk uvoda: kratki sintetizovani tonovi (Web Audio), bez fajlova. Nikad ne baca grešku. */
import { getSoundOn } from '../../lib/sound';
import type { Nota } from './tip';

export interface ZvukUvoda {
  /** Odsviraj note `za` milisekundi od sad. */
  sviraj(note: readonly Nota[], za?: number): void;
  /** Utišaj odmah (uvod je preskočen ili prekinut). */
  utisaj(): void;
  /** Pusti zadnje tonove da se završe, pa oslobodi zvuk. */
  zavrsi(): void;
}

const TIHO: ZvukUvoda = { sviraj() {}, utisaj() {}, zavrsi() {} };

export function zvukUvoda(): ZvukUvoda {
  // Bez dodira (npr. osvježena stranica) preglednik ne pušta zvuk.
  if (!getSoundOn() || navigator.userActivation?.hasBeenActive === false) return TIHO;
  try {
    const ac = new AudioContext();
    if (ac.state === 'suspended') void ac.resume();
    const glavni = ac.createGain();
    glavni.connect(ac.destination);
    let sum: AudioBuffer | null = null;
    const buka = () => {
      if (!sum) {
        sum = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = sum.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const s = ac.createBufferSource();
      s.buffer = sum;
      s.loop = true;
      return s;
    };
    const nota = (n: Nota, za: number) => {
      const od = ac.currentTime + (za + n.t) / 1000 + 0.01;
      const doKraja = od + n.d / 1000;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, od);
      g.gain.exponentialRampToValueAtTime(n.v, od + Math.min(0.012, n.d / 4000));
      g.gain.exponentialRampToValueAtTime(0.0001, doKraja);
      g.connect(glavni);
      let izvor: AudioScheduledSourceNode;
      if ('sum' in n) {
        const f = ac.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = 0.8;
        f.frequency.setValueAtTime(n.sum, od);
        if (n.na) f.frequency.exponentialRampToValueAtTime(n.na, doKraja);
        izvor = buka();
        izvor.connect(f).connect(g);
      } else {
        const o = ac.createOscillator();
        o.type = n.w ?? 'triangle';
        o.frequency.setValueAtTime(n.f, od);
        if (n.na) o.frequency.exponentialRampToValueAtTime(n.na, doKraja);
        izvor = o;
        izvor.connect(g);
      }
      izvor.start(od);
      izvor.stop(doKraja + 0.03);
    };
    const zatvori = () => void ac.close().catch(() => {});
    let gotov = false;
    return {
      sviraj(note, za = 0) {
        if (!gotov) note.forEach((n) => nota(n, za));
      },
      utisaj() {
        if (gotov) return;
        gotov = true;
        glavni.gain.setTargetAtTime(0, ac.currentTime, 0.03);
        setTimeout(zatvori, 200);
      },
      zavrsi() {
        if (gotov) return;
        gotov = true;
        setTimeout(zatvori, 900);
      },
    };
  } catch {
    return TIHO;
  }
}
