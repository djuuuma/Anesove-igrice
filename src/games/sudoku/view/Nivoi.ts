/** Spisak nivoa: četiri težine po pet nivoa i jedno dugme za sljedeći nivo. */
import { BROJ_NIVOA, otvoren, prviNerijesen, ukupnoZvjezdica, zvjezdicaTekst, type Napredak } from '../logic/napredak';
import { PO_TEZINI, TEZINE, zvjezdiceSvg } from './izgled';

/** Dijelovi spiska koji se mijenjaju s napretkom. */
const DIJELOVI = '.su-grupa h2, .su-nivo, .su-dno .su-sirina > :last-child';
const ATRIBUTI = ['class', 'data-nivo', 'aria-label', 'aria-disabled'];

export class Nivoi {
  readonly el = document.createElement('div');
  private porukaTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly otvori: (nivo: number) => void) {
    this.el.className = 'su-nivoi';
    this.el.addEventListener('click', this.klik);
  }

  /** `zapocet` = zadnja započeta partija, koju nudi veliko dugme. */
  prikazi(napredak: Napredak, zapocet: number | null) {
    clearTimeout(this.porukaTimer);
    this.el.innerHTML = this.html(napredak, zapocet);
  }

  /** Napredak je stigao s naloga dok je spisak na ekranu: dugmad ostaju ista, pa se dodir, fokus i poruka ne izgube. */
  osvjezi(napredak: Napredak, zapocet: number | null) {
    const novo = document.createElement('div');
    novo.innerHTML = this.html(napredak, zapocet);
    const stari = [...this.el.querySelectorAll(DIJELOVI)], novi = [...novo.querySelectorAll(DIJELOVI)];
    if (stari.at(-1)?.tagName !== novi.at(-1)?.tagName) return this.prikazi(napredak, zapocet); // upravo je riješeno svih 20
    stari.forEach((el, k) => {
      if (el.isEqualNode(novi[k])) return;
      for (const a of ATRIBUTI) {
        const v = novi[k].getAttribute(a);
        if (v === null) el.removeAttribute(a);
        else el.setAttribute(a, v);
      }
      el.innerHTML = novi[k].innerHTML;
    });
  }

  private html(napredak: Napredak, zapocet: number | null): string {
    const sljedeci = zapocet ?? prviNerijesen(napredak);
    const nivo = (n: number) => {
      const r = napredak[n], otv = otvoren(napredak, n);
      const stanje = r ? `riješen, ${zvjezdicaTekst(r.zvjezdice)}` : otv ? 'otvoren' : 'zaključan';
      return `<button class="su-nivo ${r ? 'su-rijesen' : otv ? 'su-otvoren' : 'su-zakljucan'}${n === sljedeci ? ' su-sljedeci' : ''}" data-nivo="${n}" aria-label="Nivo ${n}, ${stanje}"${otv ? '' : ' aria-disabled="true"'}>${n}${r ? zvjezdiceSvg(r.zvjezdice) : ''}</button>`;
    };
    const grupa = (t: number) => {
      const prvi = t * PO_TEZINI + 1, zv = ukupnoZvjezdica(napredak, prvi, prvi + PO_TEZINI - 1);
      return `<section class="su-grupa" style="--su-k:${TEZINE[t].boja};--su-m:${TEZINE[t].broj}"><div class="su-sirina"><h2>${TEZINE[t].ime}${zv ? `<span>${zv} od ${PO_TEZINI * 3} zvjezdica</span>` : ''}</h2><div class="su-pet">${Array.from({ length: PO_TEZINI }, (_, k) => nivo(prvi + k)).join('')}</div></div></section>`;
    };
    const dno = sljedeci === null
      ? `<p class="su-sve"><b>Svih ${BROJ_NIVOA} nivoa je riješeno</b>${ukupnoZvjezdica(napredak)} od ${BROJ_NIVOA * 3} zvjezdica</p>`
      : `<p class="su-poruka" role="status"></p><button class="su-glavno" data-nivo="${sljedeci}">${zapocet ? 'Nastavi' : 'Igraj'} nivo ${sljedeci}</button>`;
    return `${TEZINE.map((_, t) => grupa(t)).join('')}<div class="su-dno" style="--su-k:${TEZINE[TEZINE.length - 1].boja}"><div class="su-sirina">${dno}</div></div>`;
  }

  private klik = (e: MouseEvent) => {
    const dugme = (e.target as HTMLElement).closest<HTMLElement>('[data-nivo]');
    if (!dugme) return;
    if (dugme.getAttribute('aria-disabled') !== 'true') return this.otvori(Number(dugme.dataset.nivo));
    const poruka = this.el.querySelector('.su-poruka');
    if (!poruka) return;
    poruka.textContent = `Nivo ${dugme.dataset.nivo} je zaključan. Prvo riješi neki od otvorenih.`;
    clearTimeout(this.porukaTimer);
    this.porukaTimer = setTimeout(() => { poruka.textContent = ''; }, 3500);
  };

  unisti() {
    clearTimeout(this.porukaTimer);
    this.el.remove();
  }
}
