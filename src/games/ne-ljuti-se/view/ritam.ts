/** Animacije i čekanja jedne partije: sve se može ubrzati dodirom i ugasiti kad se ekran zatvori. */
import { mirno } from './izgled';

const BRZO = 3.2;

export class Ritam {
  /** Dijeli trajanje svega; 1 = obično. */
  brzina = 1;
  readonly mirno = mirno();
  private ugasen = false;
  private readonly zive = new Set<Animation>();
  private readonly cekanja = new Set<() => void>();

  /** Završno stanje elementa treba biti upisano prije poziva: uz smanjeno kretanje se vidi samo ono. */
  async pokret(el: Element, kadrovi: Keyframe[], ms: number, easing = 'ease-in-out'): Promise<void> {
    if (this.ugasen) return;
    if (this.mirno) return this.cekaj(Math.min(ms, 250));
    const a = el.animate(kadrovi, { duration: ms, easing });
    a.playbackRate = this.brzina;
    this.zive.add(a);
    await a.finished.catch(() => {});
    this.zive.delete(a);
  }

  cekaj(ms: number): Promise<void> {
    if (this.ugasen) return Promise.resolve();
    return new Promise((gotovo) => {
      const kraj = () => { clearTimeout(t); this.cekanja.delete(kraj); gotovo(); };
      const t = setTimeout(kraj, ms / this.brzina);
      this.cekanja.add(kraj);
    });
  }

  /** Ne čekaj više ono što se upravo čeka; brzina ostaje ista. */
  preskoci() { for (const kraj of [...this.cekanja]) kraj(); }

  ubrzaj() {
    if (this.brzina > 1) return;
    this.brzina = BRZO;
    for (const a of this.zive) a.updatePlaybackRate(BRZO);
    this.preskoci();
  }

  ugasi() {
    this.ugasen = true;
    for (const a of this.zive) a.cancel();
    this.preskoci();
  }
}
