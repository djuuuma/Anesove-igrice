import { novac } from './brojevi';
import { html, klasa, pisi, pomak } from './dom';

const BUBNJEVA = 6;
/** Cifre skoče najviše deset puta u sekundi: okretanje u svakom kadru grije telefon (plan §12). */
const RAZMAK_MS = 100;
/** Od ovog iznosa brojčanik mijenja mjeru; prikaz je uvijek šest cifara: „001,234 mil. KM“. */
const MJERE = [
  [1e12, 'bil.'],
  [1e9, 'mlrd.'],
  [1e6, 'mil.'],
] as const;

/**
 * Mehanički brojčanik: šest bubnjeva s ciframa koje škljocnu na novi iznos, bez okretanja između.
 */
export class Brojcanik {
  readonly el: HTMLElement;
  private trake: HTMLElement[];
  private kucista: HTMLElement[];
  private jedinica: HTMLElement;
  private prihod: HTMLElement;
  private odvoj: HTMLElement;
  private mjera = -1;
  private x = 0;
  private sat = 0;
  private crtano = 0;

  constructor() {
    const cifre = [...'0123456789'].map((c) => `<b>${c}</b>`).join('');
    this.el = html(`<div class="sa-brojcanik" role="img">
      <div class="sa-bubnjevi">${`<span class="sa-bubanj"><i>${cifre}</i></span>`.repeat(BUBNJEVA)}<em>.</em></div>
      <span class="sa-jedinica"><b>KM</b><small></small></span></div>`);
    this.kucista = [...this.el.querySelectorAll<HTMLElement>('.sa-bubanj')];
    this.trake = this.kucista.map((k) => k.firstElementChild as HTMLElement);
    this.jedinica = this.el.querySelector('.sa-jedinica b')!;
    this.prihod = this.el.querySelector('small')!;
    this.odvoj = this.el.querySelector('em')!;
    this.kucista[2]!.after(this.odvoj);
  }

  postavi(v: number, prihod: number): void {
    pisi(this.prihod, prihod > 0 ? `+${novac(prihod)}/s` : '');
    const n = MJERE.findIndex(([j]) => v >= j);
    const cilj = Math.min(999_999, Math.floor(n < 0 ? v : v / (MJERE[n]![0] / 1000)));
    if (n !== this.mjera) {
      this.mjera = n;
      pisi(this.jedinica, n < 0 ? 'KM' : `${MJERE[n]![1]} KM`);
      pisi(this.odvoj, n < 0 ? '.' : ',');
      klasa(this.el, 'sa-velika', n >= 0);
    } else if (cilj === this.x) return;
    this.x = cilj;
    if (this.sat) return;
    const jos = RAZMAK_MS - (performance.now() - this.crtano);
    if (jos <= 0) this.crtaj();
    else this.sat = window.setTimeout(() => this.crtaj(), jos);
  }

  private crtaj(): void {
    this.sat = 0;
    this.crtano = performance.now();
    let desetka = 1;
    for (let k = 0; k < BUBNJEVA; k++) {
      const i = BUBNJEVA - 1 - k;
      pomak(this.trake[i]!, `translateY(${(-((Math.floor(this.x / desetka) % 10) / 10) * 100).toFixed(1)}%)`);
      // Vodeće nule su blijede (u milionima su prije zareza).
      klasa(this.kucista[i]!, 'sa-prazan', this.x < desetka && k > (this.mjera < 0 ? 0 : 3));
      desetka *= 10;
    }
  }

  unisti(): void {
    window.clearTimeout(this.sat);
  }
}
