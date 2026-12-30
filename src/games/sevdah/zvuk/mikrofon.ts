/**
 * Mikrofon. Snimak ne ide nikud: zadnjih 40 ms stoji u memoriji samo dok se iz njih ne izračuna visina glasa.
 * Ima svoj zvučni sistem, pa radi i kad je zvuk igre isključen.
 */
import { visinaIzUzorka, type Cuo } from '../logic/sluh';

export type Smetnja = 'zabranjen' | 'nema' | 'nepodrzan';
type Sesija = { type: string };
const sesija = () => (navigator as Navigator & { audioSession?: Sesija }).audioSession;

export class Mikrofon {
  private ac: AudioContext | null = null;
  private tok: MediaStream | null = null;
  private uho: AnalyserNode | null = null;
  private uzorak = new Float32Array(2048);
  private slusalice = false;
  private poziv = 0;

  get otvoren() { return !!this.uho && this.tok!.getAudioTracks().some((t) => t.readyState === 'live'); }

  /** Pozvati na dodir. Vraća null kad sluša, inače zašto ne može. */
  async otvori(slusalice: boolean): Promise<Smetnja | null> {
    if (this.otvoren && this.slusalice === slusalice) { this.ukljuci(true); return null; }
    this.zatvori();
    const poziv = ++this.poziv;
    if (!navigator.mediaDevices?.getUserMedia) return 'nepodrzan';
    try {
      // iPhone: „playback“ iz izvodjac.ts ne dozvoljava snimanje
      const s = sesija();
      if (s) s.type = 'play-and-record';
      const ac = new AudioContext();
      this.ac = ac;
      void ac.resume().catch(() => {});
      // bez slušalica mikrofon čuje i saz iz zvučnika, pa telefon treba da ga oduzme
      const tok = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: !slusalice, noiseSuppression: false, autoGainControl: false } });
      if (poziv !== this.poziv) { tok.getTracks().forEach((t) => t.stop()); return null; }
      this.tok = tok;
      this.slusalice = slusalice;
      if (ac.state !== 'running') await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 1000))]);
      const visoko = ac.createBiquadFilter(), nisko = ac.createBiquadFilter(), nisko2 = ac.createBiquadFilter(), uho = ac.createAnalyser();
      visoko.type = 'highpass';
      visoko.frequency.value = 70;
      for (const f of [nisko, nisko2]) f.frequency.value = 1800;
      uho.fftSize = 2048;
      ac.createMediaStreamSource(tok).connect(visoko).connect(nisko).connect(nisko2).connect(uho);
      this.uho = uho;
      return null;
    } catch (e) {
      const ime = (e as DOMException).name;
      this.zatvori();
      if (ime === 'NotAllowedError' || ime === 'SecurityError') return 'zabranjen';
      console.warn('Sevdah: mikrofon ne radi', e);
      return 'nema';
    }
  }

  /** Šta se čuje u ovom trenutku. */
  slusaj(): Cuo {
    if (!this.uho) return { p: null, jacina: 0 };
    this.uho.getFloatTimeDomainData(this.uzorak);
    return visinaIzUzorka(this.uzorak, this.ac!.sampleRate);
  }

  /** U pauzi mikrofon ne sluša, ali dozvola ostaje. */
  ukljuci(da: boolean) {
    this.tok?.getAudioTracks().forEach((t) => { t.enabled = da; });
    if (da) void this.ac?.resume().catch(() => {}); else void this.ac?.suspend().catch(() => {});
  }

  zatvori() {
    this.poziv++;
    this.tok?.getTracks().forEach((t) => t.stop());
    void this.ac?.close().catch(() => {});
    this.tok = this.ac = this.uho = null;
    const s = sesija();
    if (s?.type === 'play-and-record') s.type = 'playback';
  }
}
