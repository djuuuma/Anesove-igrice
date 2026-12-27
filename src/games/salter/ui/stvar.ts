import { cujno } from './cujno';
import { html, mirno, nadji, pokreni, traka, vidljivo, type Satovi } from './dom';
import { predmet, type PredmetId } from './predmeti';

/** Predmet koji stigne na sto i čeka dodir, s papirnim privjeskom na kojem piše šta hoće. */
export class Stvar {
  readonly el = html('<div class="sa-stvari"></div>');
  private sada: { id: PredmetId; el: HTMLElement; rok: HTMLElement } | null = null;

  constructor(private satovi: Satovi) {}

  get id(): PredmetId | null {
    return this.sada?.id ?? null;
  }

  /** Čelnik i sanduk čekaju dok igrač ne nađe vremena, a događaji imaju rok. */
  get strpljiva(): boolean {
    return this.id === 'celnik' || this.id === 'sanduk';
  }

  stigla(id: PredmetId, tekst: string, dodir: () => void): void {
    this.skloni();
    const e = html(`<button type="button" class="sa-stvar"><span class="sa-stvar-predmet">${predmet(id)}</span><span class="sa-privjesak"><span></span><i></i></span></button>`);
    nadji(e, '.sa-privjesak > span').textContent = tekst;
    e.onclick = dodir;
    const rok = nadji(e, '.sa-privjesak > i');
    this.sada = { id, el: e, rok };
    vidljivo(rok, !this.strpljiva);
    this.el.append(e);
    cujno('stvar');
    pokreni(
      nadji(e, '.sa-stvar-predmet'),
      [
        { transform: 'translateY(-190px) rotate(-14deg)', opacity: 0, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: 'translateY(0) rotate(3deg)', opacity: 1, offset: 0.46, easing: 'ease-out' },
        { transform: 'translateY(-15px) rotate(-3deg)', opacity: 1, offset: 0.66, easing: 'ease-in' },
        { transform: 'translateY(0) rotate(1deg)', opacity: 1, offset: 0.86 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 620 },
    );
    pokreni(nadji(e, '.sa-privjesak'), [{ transform: 'rotate(38deg) scale(.5)', opacity: 0 }, { transform: 'rotate(-5deg)', opacity: 1, offset: 0.6 }, { transform: 'rotate(2deg)', opacity: 1, offset: 0.82 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: mirno() ? 0 : 260, easing: 'ease-out', fill: 'backwards' });
  }

  vrijeme(dio: number): void {
    if (this.sada) traka(this.sada.rok, dio);
  }

  skloni(): void {
    const s = this.sada;
    if (!s) return;
    this.sada = null;
    s.el.style.pointerEvents = 'none';
    pokreni(s.el, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-40px, 30px) rotate(-10deg)', opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
    this.satovi.za(170, () => s.el.remove());
  }
}
