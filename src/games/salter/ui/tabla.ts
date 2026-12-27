import type { Izracun, MjestoId, PecatUspjeha, Signal, Stanje } from '../ugovor';
import { grbUrl } from '../view/mjesta';
import { MJESTA_TEKST, PECATI_USPJEHA, zadatakCrvenog } from '../tekst';
import { Brojcanik } from './brojcanik';
import { cijena, novac, vrijeme } from './brojevi';
import { atribut, html, klasa, nadji, pisi, pokreni, pomak, vidljivo } from './dom';
import { otisak, ZNAK_USPJEHA } from './ikone';

const UZ_LENJIR = ['plavi', 'crveni'] as const;

/**
 * Gornja tabla od oraha: mjesto, brojčanik i školski lenjir po kojem crvena olovka vuče do cilja.
 * Uz lenjir su dva neotisnuta pečata (Plavi i Crveni); šta traže, piše na dodir.
 */
export class Tabla {
  readonly el: HTMLElement;
  private brojcanik = new Brojcanik();
  private ploca: HTMLElement;
  private cilj: HTMLElement;
  private iznos: HTMLElement;
  private olovka: HTMLElement;
  private trag: HTMLElement;
  private pecati: Record<(typeof UZ_LENJIR)[number], HTMLElement>;
  private mjesto: MjestoId | null = null;
  private opisano = 0;
  private saCiljem = false;
  private zadnje: { s: Stanje; i: Izracun } | null = null;

  constructor(o: { mjesto: () => void; rjesenje: () => void; reci: (tekst: string, vrsta: 'obicna' | 'plavi' | 'crveni') => void }) {
    this.el = html(`<header class="sa-tabla">${'<i class="sa-vijak"></i>'.repeat(4)}
      <div class="sa-tabla-red"><button type="button" class="sa-ploca"><span class="sa-grb"></span><b></b></button></div>
      <div class="sa-tabla-red sa-tabla-cilj" hidden>
        <button type="button" class="sa-lenjir"><span class="sa-lenjir-trag"><i></i></span><b></b><span class="sa-olovka"><i></i></span></button>
        ${UZ_LENJIR.map((p) => `<button type="button" class="sa-pecatic sa-u-${p}" data-p="${p}">${otisak(`t-${p}`, '', ZNAK_USPJEHA[p])}</button>`).join('')}
      </div></header>`);
    this.ploca = nadji(this.el, '.sa-ploca');
    this.ploca.after(this.brojcanik.el);
    this.cilj = nadji(this.el, '.sa-lenjir');
    this.iznos = nadji(this.cilj, ':scope > b');
    this.trag = nadji(this.el, '.sa-lenjir-trag i');
    this.olovka = nadji(this.el, '.sa-olovka');
    this.pecati = { plavi: nadji(this.el, '[data-p=plavi]'), crveni: nadji(this.el, '[data-p=crveni]') };
    this.ploca.onclick = o.mjesto;
    this.cilj.onclick = () => {
      const z = this.zadnje;
      if (!z) return;
      if (z.i.napredak >= 1) o.rjesenje();
      else o.reci(`Za premještaj treba ${cijena(z.i.cilj)} KM. Imate ${novac(z.s.zaradjeno)}.`, 'obicna');
    };
    for (const p of UZ_LENJIR) this.pecati[p].onclick = () => this.zadnje && o.reci(this.uslov(p, this.zadnje.s, this.zadnje.i), p);
  }

  private uslov(p: 'plavi' | 'crveni', s: Stanje, i: Izracun): string {
    const ime = `${PECATI_USPJEHA[p].ime} pečat`;
    if (this.ima(p, s)) return `${ime} je Vaš. Štele +${PECATI_USPJEHA[p].stele}.`;
    if (p === 'plavi') return i.plaviPreostaloMs === null ? `${ime}: rok je prošao. Kao i svaki.` : `${ime}: premještaj za još ${vrijeme(i.plaviPreostaloMs)}.`;
    return i.crveni.stanje === 'propao' ? `${ime} više nije moguć. Printer radi.` : `${ime}: ${zadatakCrvenog(i.crveni.uslov)}.`;
  }

  private ima(p: PecatUspjeha, s: Stanje): boolean {
    return s.uspjeh.includes(p) || (s.karijera.pecati[s.mjesto]?.includes(p) ?? false);
  }

  /** `cilj` = lenjir se pojavi tek kad ima šta da mjeri. Vraća true kad je tabla promijenila visinu. */
  primijeni(s: Stanje, i: Izracun, cilj: boolean): boolean {
    this.zadnje = { s, i };
    if (s.mjesto !== this.mjesto) this.novoMjesto(s.mjesto);
    this.brojcanik.postavi(s.km, i.prihod);
    const sada = Date.now();
    if (sada - this.opisano > 3000) {
      this.opisano = sada;
      atribut(this.brojcanik.el, 'aria-label', `${novac(s.km)} KM, ${novac(i.prihod)} u sekundi`);
    }
    const visina = cilj !== this.saCiljem;
    this.saCiljem = cilj;
    vidljivo(this.cilj.parentElement!, cilj);
    if (!cilj) return visina;
    const dio = Math.round(Math.min(1, i.napredak) * 400) / 400;
    pomak(this.trag, `scaleX(${dio.toFixed(4)})`);
    pomak(this.olovka, `translateX(${(dio * 100).toFixed(2)}%)`);
    const gotovo = i.napredak >= 1;
    klasa(this.cilj, 'sa-gotovo', gotovo);
    pisi(this.iznos, gotovo ? 'PREMJEŠTAJ' : cijena(i.cilj));
    atribut(this.cilj, 'aria-label', gotovo ? 'Premještaj je spreman, otvori rješenje' : `Do premještaja ${Math.floor(dio * 100)} posto`);
    const propao = { plavi: i.plaviPreostaloMs === null, crveni: i.crveni.stanje === 'propao' };
    for (const p of UZ_LENJIR) {
      const ima = this.ima(p, s);
      klasa(this.pecati[p], 'sa-ima', ima);
      klasa(this.pecati[p], 'sa-propao', !ima && propao[p]);
      atribut(this.pecati[p], 'aria-label', `${PECATI_USPJEHA[p].ime} pečat${ima ? ', osvojen' : propao[p] ? ', više nije moguć' : ''}`);
    }
    klasa(this.pecati.plavi, 'sa-hitno', !this.ima('plavi', s) && i.plaviPreostaloMs !== null && i.plaviPreostaloMs < 60_000);
    return visina;
  }

  private novoMjesto(m: MjestoId): void {
    this.mjesto = m;
    const url = grbUrl(m);
    nadji(this.el, '.sa-grb').innerHTML = url ? `<img src="${url}" alt="">` : '';
    klasa(this.ploca, 'sa-mesing', !url);
    klasa(this.ploca, 'sa-dugo', MJESTA_TEKST[m].ime.length + (url ? 2 : 0) > 8);
    pisi(nadji(this.ploca, 'b'), MJESTA_TEKST[m].ime);
    atribut(this.ploca, 'aria-label', `${MJESTA_TEKST[m].ime}: natpis na vratima i kraj rada`);
  }

  signal(s: Signal): void {
    if (s.tip === 'odbijeno' && (s.akcija === 'zaposli' || s.akcija === 'kupi' || s.akcija === 'stolica'))
      pokreni(this.brojcanik.el, [{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 180 });
    else if (s.tip === 'uspjeh' && s.pecat !== 'zeleni')
      pokreni(nadji(this.pecati[s.pecat], '.sa-otisak'), [{ transform: 'rotate(-30deg) scale(3)', opacity: 0 }, { transform: 'rotate(-12deg) scale(.9)', opacity: 1, offset: 0.65 }, { transform: 'rotate(-12deg)', opacity: 1 }], { duration: 260, easing: 'ease-in' });
  }

  unisti(): void {
    this.brojcanik.unisti();
  }
}
