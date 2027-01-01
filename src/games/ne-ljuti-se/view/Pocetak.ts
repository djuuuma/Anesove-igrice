/** Početak: tabla, ko sjedi gdje, kutije i kolika je partija. */
import { igraju, ime, okrenut, opis, promijeni, type Sastav } from '../logic/sastav';
import type { Kutija } from '../logic/stanje';
import { KLASICNA, STRANE, TABLE, tablaPo, type Strana } from '../logic/table';
import type { Postavke } from '../sacuvano';
import { figura } from './figura';
import { ZAMIJENI } from './izgled';
import { list, pravila } from './list';
import { malaTabla, slikaTable } from './table';

const PARTIJE = [[2, 'Brza<small>dvije figure</small>'], [4, 'Puna<small>sve četiri</small>']] as const;
const KUTIJE = [[0, 'Bez kutija'], [3, 'Kutije'], [6, 'Ludnica']] as const;
const izbor = (ime: string, polje: 'cilj' | 'kutija', l: readonly (readonly [number, string])[]) =>
  `<div class="nlj-izbor" role="radiogroup" aria-label="${ime}">${l.map(([n, t]) => `<button type="button" role="radio" data-${polje}="${n}">${t}</button>`).join('')}</div>`;
/** Ti, pa redom kojim se igra. */
const REDOM: readonly Strana[] = [3, 0, 1, 2];
const MJESTA = ['gore lijevo', 'gore desno', 'dole desno', 'dole lijevo'] as const;

export class Pocetak {
  readonly el = document.createElement('section');
  /** Šta je nacrtano na velikoj slici. */
  private slika = '';

  constructor(private p: Postavke, private readonly o: {
    /** Postoji započeta partija. */
    zapoceta: boolean;
    promjena: (p: Postavke) => void;
    nova: () => void;
    nastavi: () => void;
    /** Null kad nema prijave ili baze. */
    uzivo: (() => void) | null;
  }) {
    this.el.className = 'nlj-pocetak';
    this.el.innerHTML = `<div class="nlj-slika"></div>${o.uzivo ? '<button type="button" class="nlj-uzivo" data-sta="uzivo">Uživo</button>' : ''}
<div class="nlj-table" role="radiogroup" aria-label="Tabla">${TABLE.map((t) => `<button type="button" role="radio" data-tabla="${t.id}" aria-label="${t.ime}">${malaTabla(t)}</button>`).join('')}</div>
<div class="nlj-ko"><h2></h2><p></p></div>
<div class="nlj-mjesta"></div>
${izbor('Kutije', 'kutija', KUTIJE)}${izbor('Partija', 'cilj', PARTIJE)}
<div class="nlj-dno"><button type="button" class="nlj-sta" data-sta="pravila" aria-label="Kako se igra">?</button>${o.zapoceta
      ? '<button type="button" data-sta="nova">Nova</button><button type="button" class="nlj-glavno" data-sta="nastavi">Nastavi</button>'
      : '<button type="button" class="nlj-glavno" data-sta="nova">Igraj</button>'}</div>`;
    this.el.addEventListener('click', this.klik);
    this.prikazi();
  }

  private klik = (e: Event) => {
    const { tabla, mjesto, cilj, kutija, sta } = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset ?? {};
    if (tabla) this.promijeni({ tabla });
    else if (mjesto) this.promijeni({ sastav: promijeni(this.p.sastav, +mjesto as Strana) });
    else if (cilj) this.promijeni({ cilj: cilj === '4' ? 4 : 2 });
    else if (kutija) this.promijeni({ kutija: +kutija as Kutija });
    else if (sta === 'pravila') pravila(this.el);
    else if (sta === 'uzivo') this.o.uzivo?.();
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
      : `<button type="button" class="nlj-mjesto nlj-p${p} ${prazno ? 'nlj-prazno' : ''}" data-mjesto="${p}" aria-label="Mjesto ${MJESTA[p]}: ${prazno ? 'prazno' : `${ime(s, p)}, ${s[p] === 'racunar' ? 'računar' : 'prijatelj'}`}">${sadrzaj}${ZAMIJENI}</button>`;
  }

  private prikazi() {
    const { sastav: s, cilj, kutija } = this.p, $ = (k: string) => this.el.querySelector(k)!, fokus = (document.activeElement as HTMLElement | null)?.dataset?.mjesto;
    const tabla = tablaPo(this.p.tabla) ?? KLASICNA, slika = `${tabla.id} ${igraju(s).join()}`;
    if (this.slika !== slika) $('.nlj-slika').innerHTML = slikaTable(tabla, igraju(s));
    this.slika = slika;
    $('.nlj-ko h2').textContent = tabla.ime;
    $('.nlj-ko p').textContent = STRANE.some((p) => okrenut(s, p)) ? 'Ko sjedi gore, njemu se kocka okrene.' : tabla.opis;
    this.el.querySelectorAll<HTMLElement>('[data-tabla]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.tabla === tabla.id)));
    $('.nlj-mjesta').innerHTML = REDOM.map((p) => this.mjesto(s, p)).join('');
    this.el.querySelectorAll<HTMLElement>('[data-cilj]').forEach((b) => b.setAttribute('aria-checked', String(+b.dataset.cilj! === cilj)));
    this.el.querySelectorAll<HTMLElement>('[data-kutija]').forEach((b) => b.setAttribute('aria-checked', String(+b.dataset.kutija! === kutija)));
    if (fokus) this.el.querySelector<HTMLElement>(`[data-mjesto="${fokus}"]`)?.focus();
  }

  /** Partija uživo još traje. */
  ceka() { const b = this.el.querySelector('.nlj-uzivo'); if (b) b.textContent = 'Partija uživo te čeka'; }

  unisti() { this.el.remove(); }
}
