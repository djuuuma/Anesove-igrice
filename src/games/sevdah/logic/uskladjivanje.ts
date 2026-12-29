/**
 * Kad se napredak šalje na nalog: jedan zahtjev u isto vrijeme, a poziv koji stigne usput pokrene još jedan krug.
 * Odgovor se spaja s napretkom kakav je tek kad odgovor stigne, pa pjesma otpjevana u međuvremenu ne propada i bude
 * poslana. Greška se samo zapiše: šalje se opet na sljedeći poziv. Bez DOM-a i mreže.
 */
import { spoji, type Napredak } from './napredak';

export interface UlazUskladjivanja {
  /** Pošalje napredak i vrati ono što je sada na nalogu. */
  posalji(n: Napredak): Promise<Napredak>;
  /** Trenutni napredak na uređaju. */
  procitaj(): Napredak;
  /** Spojeni napredak: sačuvaj ga i pokaži. */
  upisi(n: Napredak): void;
}

export class Uskladjivanje {
  private uToku = false;
  private ponovo = false;
  private ugaseno = false;

  constructor(private readonly u: UlazUskladjivanja) {}

  async pokreni(): Promise<void> {
    if (this.ugaseno) return;
    if (this.uToku) { this.ponovo = true; return; }
    this.uToku = true;
    do {
      this.ponovo = false;
      try {
        const saNaloga = await this.u.posalji(this.u.procitaj());
        if (this.ugaseno) return;
        this.u.upisi(spoji(this.u.procitaj(), saNaloga));
      } catch (e) {
        if (this.ugaseno) return;
        console.warn('Sevdah: napredak nije usklađen s nalogom', e);
      }
    } while (this.ponovo);
    this.uToku = false;
  }

  /** Igra je zatvorena: odgovor koji još stiže se zanemari. */
  ugasi() { this.ugaseno = true; }
}
