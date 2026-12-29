/** Kraj pjesme: merak, presuda i cijela pjesma izvezena onako kako je otpjevana. */
import { presuda, uPostotku } from '../logic/merak';
import type { Izvedba } from '../logic/pjesma';
import { cijelaPjesma } from './vez';

export interface UlazKraja {
  iz: Izvedba;
  merak: number;
  /** Najbolji merak prije ove izvedbe. */
  prije: number;
  dobro(t: number): boolean;
  opet(): void;
  pjesme(): void;
}

export class Kraj {
  readonly el = document.createElement('section');
  private readonly platno: HTMLCanvasElement;

  constructor(private readonly u: UlazKraja) {
    const { merak, prije } = u, poruka = merak > prije ? (prije ? `Bolje nego do sada (${uPostotku(prije)}).` : '') : merak < prije ? `Najbolje do sada: ${uPostotku(prije)}.` : '';
    this.el.className = 'sv-kraj';
    this.el.innerHTML = `<h2 tabindex="-1">${uPostotku(merak)}<span>meraka</span></h2><p>${presuda(merak)}${poruka ? ` <span>${poruka}</span>` : ''}</p><div class="sv-slika"><canvas role="img" aria-label="Izvezena pjesma: ${uPostotku(merak)} cvijeta"></canvas></div><div class="sv-dugmad"><button type="button" class="sv-glavno">Još jednom</button><button type="button" class="sv-drugo">Pjesme</button></div>`;
    this.platno = this.el.querySelector('canvas')!;
    this.el.querySelector('.sv-glavno')!.addEventListener('click', () => u.opet());
    this.el.querySelector('.sv-drugo')!.addEventListener('click', () => u.pjesme());
  }

  mjere() {
    const s = this.platno.parentElement!;
    if (s.clientWidth && s.clientHeight) cijelaPjesma(this.platno, s.clientWidth, s.clientHeight, this.u.iz, this.u.dobro);
  }
  fokus() { this.el.querySelector('h2')!.focus({ preventScroll: true }); }
  unisti() { this.el.remove(); }
}
