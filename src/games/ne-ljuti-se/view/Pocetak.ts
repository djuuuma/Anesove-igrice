/** Početak: tabla, ko sjedi gdje i kolika je partija. */
import { igraju, ime, okrenut, opis, promijeni, type Sastav } from '../logic/sastav';
import { KLASICNA, STRANE, tablaPo, type Strana } from '../logic/table';
import type { Postavke } from '../sacuvano';
import { figura } from './figura';
import { list, pravila } from './list';
import { slikaTable } from './table';

const PARTIJE = [[2, 'Brza'], [4, 'Puna']] as const;
/** Ti, pa redom kojim se igra. */
const REDOM: readonly Strana[] = [3, 0, 1, 2];
const MJESTA = ['gore lijevo', 'gore desno', 'dole desno', 'dole lijevo'] as const;

export class Pocetak {
  readonly el = document.createElement('section');

  constructor(private p: Postavke, private readonly o: {
    /** Postoji započeta partija. */
    zapoceta: boolean;
    promjena: (p: Postavke) => void;
    nova: () => void;
    nastavi: () => void;
  }) {
    this.el.className = 'nlj-pocetak';
    this.el.innerHTML = `<div class="nlj-slika"></div>
<div class="nlj-ko"><h2>Ko igra?</h2><p></p></div>
<div class="nlj-mjesta"></div>
<div class="nlj-partija" role="radiogroup" aria-label="Partija">${PARTIJE.map(([n, t]) => `<button type="button" role="radio" data-cilj="${n}">${t}<small>${n === 2 ? 'dvije figure' : 'sve četiri'}</small></button>`).join('')}</div>
<div class="nlj-dno"><button type="button" class="nlj-sta" data-sta="pravila" aria-label="Kako se igra">?</button>${o.zapoceta
      ? '<button type="button" data-sta="nova">Nova</button><button type="button" class="nlj-glavno" data-sta="nastavi">Nastavi</button>'
      : '<button type="button" class="nlj-glavno" data-sta="nova">Igraj</button>'}</div>`;
    this.el.addEventListener('click', this.klik);
    this.prikazi();
  }

  private klik = (e: Event) => {
    const { mjesto, cilj, sta } = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset ?? {};
    if (mjesto) this.promijeni({ sastav: promijeni(this.p.sastav, +mjesto as Strana) });
    else if (cilj) this.promijeni({ cilj: cilj === '4' ? 4 : 2 });
    else if (sta === 'pravila') pravila(this.el);
    else if (sta === 'nastavi') this.o.nastavi();
    else if (sta === 'nova' && this.o.zapoceta) list(this.el, 'Nova partija?', '<p>Započeta partija se briše.</p>', [{ tekst: 'Počni novu', klik: this.o.nova }, { tekst: 'Ipak ne' }]);
    else if (sta === 'nova') this.o.nova();
  };

  private promijeni(sta: Partial<Postavke>) {
    this.p = { ...this.p, ...sta };
    this.o.promjena(this.p);
    this.prikazi();
  }

  private mjesto(s: Sastav, p: Strana) {
    const prazno = s[p] === 'niko', sadrzaj = `<span data-l="${s[p] === 'racunar' ? 'mirno' : 'sretno'}">${figura(p)}</span><b>${prazno ? 'Niko' : ime(s, p)}</b><small>${opis(s, p)}</small>`;
    return s[p] === 'ja'
      ? `<div class="nlj-mjesto nlj-p${p}">${sadrzaj}</div>`
      : `<button type="button" class="nlj-mjesto nlj-p${p} ${prazno ? 'nlj-prazno' : ''}" data-mjesto="${p}" aria-label="Mjesto ${MJESTA[p]}: ${prazno ? 'prazno' : `${ime(s, p)}, ${s[p] === 'racunar' ? 'računar' : 'prijatelj'}`}">${sadrzaj}</button>`;
  }

  private prikazi() {
    const { sastav: s, cilj } = this.p, $ = (k: string) => this.el.querySelector(k)!, fokus = (document.activeElement as HTMLElement | null)?.dataset?.mjesto;
    $('.nlj-slika').innerHTML = slikaTable(tablaPo(this.p.tabla) ?? KLASICNA, igraju(s));
    $('.nlj-ko p').textContent = STRANE.some((p) => okrenut(s, p)) ? 'Ko sjedi gore, njemu se kocka okrene' : 'Dodirni mjesto da promijeniš igrača';
    $('.nlj-mjesta').innerHTML = REDOM.map((p) => this.mjesto(s, p)).join('');
    this.el.querySelectorAll<HTMLElement>('[data-cilj]').forEach((b) => b.setAttribute('aria-checked', String(+b.dataset.cilj! === cilj)));
    if (fokus) this.el.querySelector<HTMLElement>(`[data-mjesto="${fokus}"]`)?.focus();
  }

  unisti() { this.el.remove(); }
}
