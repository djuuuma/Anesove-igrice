/** Uživo prije partije: napravi sobu ili uđi s kodom, pa čekaonica u kojoj se vidi ko je stigao. */
import { ispravan, link, sredi } from '../logic/poziv';
import { LIKOVI } from '../logic/sastav';
import { tablaPo, type Strana } from '../logic/table';
import { jeIgrac, ljudi } from '../logic/uzivo';
import { poruka, type Api, type Paket, type SobaUzivo } from '../net/api';
import { Veza } from '../net/veza';
import type { Postavke } from '../sacuvano';
import { figura } from './figura';
import { ZAMIJENI } from './izgled';
import { slikaTable } from './table';

/** Vlasnik, pa redom kojim se igra. */
const REDOM: readonly Strana[] = [3, 0, 1, 2];
const KUTIJE = { 0: ' bez kutija', 3: ' s kutijama', 6: ', ludnica' } as const;
const pojas = (s: Pick<SobaUzivo, 'cilj' | 'kutija'>) => `${s.cilj === 2 ? 'Brza partija' : 'Puna partija'}${KUTIJE[s.kutija]}`;

/** Šta uraditi čim se ekran otvori. */
export type Ulaz = { kod: string } | { opet: string } | null;

export class Uzivo {
  readonly el = document.createElement('section');
  private veza: Veza | null = null;
  private moja: Paket | null = null;
  private greska = '';
  private kod = '';
  private radi = false;
  private gotovo = false;

  constructor(private readonly o: {
    api: Api;
    igrac: string;
    postavke: Postavke;
    ulaz: Ulaz;
    nazad: () => void;
    /** Partija je počela; od sada je veza tuđa briga. */
    igraj: (v: Veza) => void;
  }) {
    this.el.className = 'nlj-pocetak nlj-soba';
    this.el.addEventListener('click', this.klik);
    this.el.addEventListener('submit', (e) => { e.preventDefault(); this.udji(); });
    this.el.addEventListener('input', this.unos);
    const { api, ulaz } = o;
    if (ulaz && 'kod' in ulaz) {
      this.kod = ulaz.kod;
      this.udji();
    } else if (ulaz) void this.uradi(() => api.opet(ulaz.opet));
    else {
      this.prikazi();
      api.moja().then((p) => { this.moja = p; this.ponudiPovratak(); }, () => { /* bez veze: ostaje obična ponuda */ });
    }
  }

  unisti() {
    this.gotovo = true;
    this.veza?.ugasi();
    this.el.remove();
  }

  private unos = (e: Event) => {
    const polje = e.target as HTMLInputElement;
    this.kod = polje.value = sredi(polje.value);
    this.el.querySelector<HTMLButtonElement>('[data-sta=udji]')!.disabled = !this.kod;
  };
  private klik = (e: Event) => {
    const { sta, mjesto } = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset ?? {}, { api } = this.o, soba = this.veza?.soba;
    if (sta === 'nazad') this.o.nazad();
    else if (sta === 'napravi') void this.uradi(() => api.napravi(this.o.postavke));
    else if (sta === 'vrati' && this.moja) this.otvori(this.moja);
    else if (!soba) return;
    else if (sta === 'posalji') void this.posalji(soba.kod);
    else if (sta === 'pocni') void this.uradi(() => api.pocni(soba.id));
    else if (sta === 'izadji') {
      void api.izadji(soba.id).catch((x: unknown) => console.warn('Ne ljuti se, izlazak iz sobe:', x));
      this.o.nazad();
    } else if (mjesto) void this.uradi(() => api.racunar(soba.id, +mjesto as Strana, !soba.mjesta[+mjesto]));
  };

  private udji() {
    if (ispravan(this.kod)) return void this.uradi(() => this.o.api.udji(this.kod));
    this.greska = 'Kod ima četiri znaka.';
    this.prikazi();
  }

  /** Jedan poziv u isto vrijeme; dok traje, dugmad ne rade. */
  private async uradi(poziv: () => Promise<Paket>) {
    if (this.radi) return;
    this.radi = true;
    this.greska = '';
    this.prikazi();
    try {
      const p = await poziv();
      this.radi = false;
      if (!this.gotovo) this.otvori(p);
    } catch (e) {
      this.radi = false;
      this.greska = poruka(e);
      if (!this.gotovo) this.prikazi();
    }
  }

  private otvori(p: Paket) {
    if (this.veza?.soba.id === p.soba.id) this.veza.soba = p.soba;
    else {
      this.veza?.ugasi();
      this.veza = new Veza(this.o.api, p);
      this.veza.naSobu = this.promjena;
    }
    this.promjena();
  }
  private promjena = () => {
    const v = this.veza!;
    if (v.soba.status === 'igra' || v.soba.status === 'gotova') {
      this.veza = null;
      v.naSobu = () => {};
      return this.o.igraj(v);
    }
    if (v.soba.status === 'prekinuta') {
      v.ugasi();
      this.veza = null;
      this.greska = 'Soba je zatvorena.';
    }
    this.prikazi();
  };

  private async posalji(kod: string) {
    const text = `Ne ljuti se, kod sobe: ${kod}`, url = link(location.origin, kod);
    try {
      if (navigator.share) return await navigator.share({ text, url });
      await navigator.clipboard.writeText(`${text}\n${url}`);
      this.greska = 'Kod i link su kopirani.';
      this.prikazi();
    } catch { /* igrač je odustao od dijeljenja */ }
  }

  private mjesto(soba: SobaUzivo, s: Strana) {
    const m = soba.mjesta[s], vlasnik = soba.vlasnik === this.o.igrac, ja = jeIgrac(m) && m.id === this.o.igrac;
    const ime = jeIgrac(m) ? m.ime : m ? LIKOVI[s]!.ime : 'Prazno', opis = ja ? 'ti' : jeIgrac(m) ? 'tu je' : m ? 'računar' : vlasnik ? 'dodaj računar' : 'čeka se';
    const sadrzaj = `<span data-l="${jeIgrac(m) ? 'sretno' : 'mirno'}">${figura(s)}</span><b>${ime}</b><small>${opis}</small>`, klasa = `nlj-mjesto nlj-p${s} ${m ? '' : 'nlj-prazno'}`;
    return vlasnik && !jeIgrac(m) ? `<button type="button" class="${klasa}" data-mjesto="${s}" aria-label="${m ? `${ime}, računar: makni` : 'Prazno mjesto: dodaj računar'}">${sadrzaj}${ZAMIJENI}</button>` : `<div class="${klasa}">${sadrzaj}</div>`;
  }

  /** Samo dugme, bez novog crtanja: neko možda već kuca kod. */
  private ponudiPovratak() {
    const vrati = this.el.querySelector<HTMLElement>('[data-sta=vrati]');
    if (!vrati || !this.moja) return;
    vrati.hidden = false;
    vrati.textContent = `Vrati se u ${this.moja.soba.status === 'ceka' ? 'sobu' : 'partiju'}`;
    this.el.querySelector('[data-sta=napravi]')!.classList.remove('nlj-glavno');
  }

  private prikazi() {
    const soba = this.veza?.soba, { postavke: p, igrac } = this.o, fokus = (document.activeElement as HTMLElement | null)?.dataset, tabla = tablaPo(soba?.tabla ?? p.tabla)!;
    const greska = `<p class="nlj-greska" role="status">${this.greska}</p>`, slika = (igraju: Strana[]) => `<div class="nlj-slika">${slikaTable(tabla, igraju)}</div>`;
    if (soba) {
      const moze = ljudi(soba.mjesta).length > 1, m = soba.mjesta[3];
      this.el.innerHTML = `${slika(REDOM.filter((s) => soba.mjesta[s]))}
<div class="nlj-kod" aria-label="Kod sobe: ${[...soba.kod].join(' ')}">${[...soba.kod].map((z, n) => `<b class="nlj-p${REDOM[n]}">${z}</b>`).join('')}</div>
<button type="button" class="nlj-posalji" data-sta="posalji">Pošalji kod</button>
<div class="nlj-ko"><h2>${tabla.ime}</h2><p>${pojas(soba)}</p></div>
<div class="nlj-mjesta">${REDOM.map((s) => this.mjesto(soba, s)).join('')}</div>${greska}
<div class="nlj-dno"><button type="button" data-sta="izadji">Izađi</button>${soba.vlasnik === igrac
        ? `<button type="button" class="nlj-glavno" data-sta="pocni" ${moze ? '' : 'disabled'}>${moze ? 'Počni' : 'Čekamo društvo'}</button>`
        : `<p>${jeIgrac(m) ? m.ime : 'Vlasnik'} pokreće partiju</p>`}</div>`;
    } else {
      this.el.innerHTML = `${slika([0, 1, 2, 3])}
<div class="nlj-ko"><h2>Uživo</h2><p>Svako na svom telefonu, 2 do 4 igrača.</p></div>
<button type="button" class="nlj-posalji nlj-glavno" data-sta="vrati" hidden></button>
<div class="nlj-nova"><p><b>${tabla.ime}</b>${pojas(p)}</p><button type="button" class="nlj-posalji nlj-glavno" data-sta="napravi">Napravi sobu</button></div>
<form class="nlj-nova"><input aria-label="Kod sobe" placeholder="Kod" value="${this.kod}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="nlj-posalji" data-sta="udji" ${this.kod ? '' : 'disabled'}>Uđi</button></form>${greska}
<div class="nlj-dno"><button type="button" data-sta="nazad">Nazad</button></div>`;
      this.ponudiPovratak();
    }
    this.el.toggleAttribute('inert', this.radi);
    this.el.setAttribute('aria-busy', String(this.radi));
    if (fokus?.sta ?? fokus?.mjesto) this.el.querySelector<HTMLElement>(fokus!.sta ? `[data-sta="${fokus!.sta}"]` : `[data-mjesto="${fokus!.mjesto}"]`)?.focus();
  }
}
