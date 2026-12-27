import type { Signal, Stanje, UlazOkvira } from '../ugovor';
import { CELNICI, CELNIK_SALE, KABINET, MJESTA_TEKST } from '../tekst';
import { html, pokreni, vidljivo } from './dom';
import type { Poruke } from './poruke';
import type { Stvar } from './stvar';

/** Čelnik mjesta: dolazak uz bljeskalice, a kad je slobodan, na sto stignu mikrofoni. */
export class Nacelnik {
  /** Bljesak fotoaparata preko scene. */
  readonly bljesak = html('<div class="sa-bljesak" hidden></div>');
  private sala = 0;

  constructor(private ulaz: UlazOkvira, private stvar: Stvar, private poruke: Poruke) {}

  /** Mikrofoni čekaju da se sa stola skloni sve drugo. */
  primijeni(s: Stanje, slobodanSto: boolean): void {
    const spreman = s.salteri.kabinet.zaposleni > 0 && s.celnik >= 1;
    if (spreman && slobodanSto && this.stvar.id === null) this.stvar.stigla('celnik', KABINET.spreman(MJESTA_TEKST[s.mjesto].celnik), () => this.ulaz.izvrsi({ tip: 'celnik' }));
    else if (this.stvar.id === 'celnik' && !(spreman && slobodanSto)) this.stvar.skloni();
  }

  signal(sig: Signal, s: Stanje): void {
    if (sig.tip !== 'celnik' || sig.faza === 'spreman') return;
    if (sig.faza === 'dolazak') this.poruke.javi(KABINET.dolazak(CELNICI[s.mjesto].ime), 'slavlje');
    else {
      const sale = CELNIK_SALE[s.mjesto];
      if (sale.length) this.poruke.javi(sale[this.sala++ % sale.length]!, 'slavlje');
    }
    this.slikaj(sig.faza === 'dolazak' ? 3 : 2);
  }

  slikaj(puta: number): void {
    vidljivo(this.bljesak, true);
    const a = pokreni(this.bljesak, [{ opacity: 0 }, { opacity: 0.6, offset: 0.1 }, { opacity: 0 }], { duration: 300, iterations: puta });
    void a.finished.then(() => vidljivo(this.bljesak, false), () => {});
  }
}
