import type { Savjet } from '../logic/savjet';
import type { Pitanje } from '../logic/savjet.radnik';

/** Traži savjet u Web Workeru. Radnik se pravi na prvo pitanje i čeka sljedeća; jedno pitanje u isto vrijeme. */
export class TrazilacSavjeta {
  private radnik: Worker | null = null;
  private odgovori: ((h: Savjet | null) => void) | null = null;

  /** null = radnik se nije učitao (npr. nema interneta); sljedeće pitanje pokušava ponovo. */
  pitaj(p: Pitanje): Promise<Savjet | null> {
    return new Promise((ok) => {
      this.odgovori = ok;
      try {
        if (!this.radnik) {
          this.radnik = new Worker(new URL('../logic/savjet.radnik.ts', import.meta.url), { type: 'module' });
          this.radnik.onmessage = ({ data }: MessageEvent<Savjet>) => this.stiglo(data);
          this.radnik.onerror = () => this.ugasi();
        }
        this.radnik.postMessage(p);
      } catch {
        this.ugasi();
      }
    });
  }

  /** Prekini i traženje koje je u toku (odgovor je null). */
  ugasi() {
    this.radnik?.terminate();
    this.radnik = null;
    this.stiglo(null);
  }

  private stiglo(h: Savjet | null) {
    const ok = this.odgovori;
    this.odgovori = null;
    ok?.(h);
  }
}
