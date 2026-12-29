/** Spisak izazova: četiri dvorišta po deset, kružići kredom sa zvjezdicama. */
import type { Dvoriste } from '../logic/izazov';
import { NAJVISE_ZVJEZDICA, otvoren, PO_DVORISTU, prviNerijesen, ukupnoZvjezdica, zvjezdicaTekst, type Napredak } from '../logic/napredak';
import { NAZAD, zvjezdiceSvg } from './izgled';

const DVORISTA: readonly (readonly [Dvoriste, ime: string, opis: string])[] = [
  ['skola', 'Škola', 'Pravo, ukoso i dva odjednom'],
  ['garaze', 'Garaže', 'Zid odbija kliker'],
  ['park', 'Park', 'Trava usporava'],
  ['carsija', 'Čaršija', 'Nizbrdica vuče u stranu'],
];

export class Spisak {
  readonly el = document.createElement('div');
  private tajmer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly otvori: (nivo: number) => void, private readonly nazad: () => void) {
    this.el.className = 'kl-ekran kl-spisak';
    this.el.addEventListener('click', this.klik);
  }

  prikazi(n: Napredak) {
    const sljedeci = prviNerijesen(n);
    const nivo = (k: number) => {
      const r = n.nivoi[k], otv = otvoren(n, k), stanje = r ? `riješen, ${zvjezdicaTekst(r.zvjezdice)}` : otv ? 'otvoren' : 'zaključan';
      return `<button class="kl-nivo${r ? ' kl-rijesen' : ''}${k === sljedeci ? ' kl-sljedeci' : ''}" data-nivo="${k}" aria-label="Izazov ${k}, ${stanje}"${otv ? '' : ' aria-disabled="true"'}><b>${k}</b>${zvjezdiceSvg(r?.zvjezdice ?? 0)}</button>`;
    };
    this.el.innerHTML = `<header class="kl-zag"><button class="kl-ikona" data-nazad aria-label="Meni">${NAZAD}</button><h2>Izazovi</h2><span>${ukupnoZvjezdica(n)}/${NAJVISE_ZVJEZDICA}</span></header>
<div class="kl-dvorista">${DVORISTA.map(([id, ime, opis], d) => `<section class="kl-${id}"><h3>${ime}<span>${opis}</span></h3><div class="kl-deset">${Array.from({ length: PO_DVORISTU }, (_, i) => nivo(d * PO_DVORISTU + i + 1)).join('')}</div></section>`).join('')}</div>
<p class="kl-obavijest" role="status" hidden></p>`;
    // otvori na dvorištu u kojem se igra
    if (sljedeci && sljedeci > PO_DVORISTU) requestAnimationFrame(() => this.el.querySelector(`[data-nivo="${sljedeci}"]`)?.closest('section')?.scrollIntoView({ block: 'start' }));
  }

  private klik = (e: MouseEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if ('nazad' in b.dataset) return this.nazad();
    if (b.getAttribute('aria-disabled') !== 'true') return this.otvori(Number(b.dataset.nivo));
    const p = this.el.querySelector<HTMLElement>('.kl-obavijest')!;
    p.textContent = `Izazov ${b.dataset.nivo} je zaključan. Prvo riješi neki od otvorenih.`;
    p.hidden = false;
    clearTimeout(this.tajmer);
    this.tajmer = setTimeout(() => { p.hidden = true; }, 3200);
  };

  unisti() {
    clearTimeout(this.tajmer);
    this.el.remove();
  }
}
