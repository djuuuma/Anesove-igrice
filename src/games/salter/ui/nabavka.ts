import { NABAVKA, type Izracun, type NabavkaId, type Signal, type UlazOkvira } from '../ugovor';
import { CRVENI_UPOZORENJE, NABAVKA_TEKST, ODOZGO, PRAZNO } from '../tekst';
import { cijena } from './brojevi';
import { cujno } from './cujno';
import { atribut, html, klasa, nadji, pisi, pokreni, vidljivo, type Satovi } from './dom';
import { marka, trzni } from './dugme';
import { nabavkaCrtez, otisak, ZNAK_USPJEHA } from './ikone';
import type { Poruke } from './poruke';

/** Koliko se stvari vidi odjednom. */
const NA_STRANI = 3;
const PRECRTANO_MS = 620;

/** Crveni telefon bez brojčanika: s njega se samo sluša. */
const TELEFON = `<svg viewBox="0 0 86 50" aria-hidden="true"><path d="M20 47c-4 0-5-3-4-6l7-17c1-3 3-4 6-4h28c3 0 5 1 6 4l7 17c1 3 0 6-4 6z" fill="#b31d18"/><path d="M26 22h34c2 0 3 1 3.500 3l5 13H17.500l5-13c.5-2 1.500-3 3.500-3z" fill="#e2443a"/><path d="M27 24h32l1 3H26z" fill="#fff" fill-opacity=".5"/><circle cx="43" cy="35" r="7.500" fill="#fbf3df"/><circle cx="43" cy="35" r="7.500" fill="none" stroke="#7a100d" stroke-width="1.600"/><path d="M39.500 36.500l3-4 1.500 2 2.500-2.500" fill="none" stroke="#7a100d" stroke-width="1.700" stroke-linecap="round"/><path d="M32 20v-5h5v5zM49 20v-5h5v5z" fill="#7a100d"/><g class="sa-slusalica"><path d="M9 14C9 5 24 3 43 3s34 2 34 11c0 5-3 6-7 6h-6c-4 0-5-2-5-6-10-2-22-2-32 0 0 4-1 6-5 6h-6c-4 0-7-1-7-6z" fill="#c9251e"/><path d="M12 11C16 6 28 5 43 5s27 1 31 6c-8-3-19-4-31-4s-23 1-31 4z" fill="#fff" fill-opacity=".45"/></g></svg>`;

interface Artikal {
  el: HTMLElement;
  kupi: ReturnType<typeof marka>;
}

/**
 * Fascikla „Nabavka“: izlizana strana robnog kataloga s najviše tri stvari. Kupljeno se precrta crvenom
 * olovkom i istrgne, a na njegovo mjesto dođe sljedeće. Poleđina slike (dodir) kaže šta je to.
 */
export class Katalog {
  readonly el = html(`<div class="sa-katalog"></div>`);
  private artikli = new Map<NabavkaId, Artikal>();
  private strana: NabavkaId[] = [];
  private odlazi = new Set<NabavkaId>();
  private zadnji: Izracun | null = null;
  /** Artikal koji kvari Crveni pečat i traži drugi dodir. */
  private cuva: NabavkaId | null = null;
  private upitan = false;
  /** Poznanik „Neko odozgo“: telefon stoji uz jezičke dok se ne potroši. */
  readonly telefon = html<HTMLButtonElement>(`<button type="button" class="sa-telefon" hidden aria-label="${ODOZGO.telefon}: ${ODOZGO.opis}">${TELEFON}</button>`);
  private naVezi = false;

  constructor(private ulaz: UlazOkvira, private satovi: Satovi, private poruke: Poruke) {
    this.telefon.onclick = () => this.veza(!this.naVezi);
  }

  spusti(): void {
    this.veza(false);
  }

  /** Dok je slušalica podignuta, umjesto cijene piše „riješeno“, a dodir završi tu nabavku bez plaćanja. */
  private veza(da: boolean): void {
    if (da === this.naVezi) return;
    this.naVezi = da;
    cujno(da ? 'tipka' : 'stvar');
    klasa(this.telefon, 'sa-na-vezi', da);
    klasa(this.el, 'sa-na-vezi', da);
    if (da) this.poruke.javi(ODOZGO.slusa);
    if (this.zadnji) this.primijeni(this.odozgo, this.zadnji);
  }
  private odozgo = false;

  private napravi(id: NabavkaId): Artikal {
    const t = NABAVKA_TEKST[id];
    const [, koliko = ''] = /(\S*[×+].*)$/.exec(t.efekat) ?? [];
    const el = html(`<article class="sa-artikal sa-boja-${NABAVKA.indexOf(id) % 4}"><button type="button" class="sa-okreni" aria-label="${t.ime}: ${t.opis}"><span class="sa-lice">${nabavkaCrtez(id)}</span><span class="sa-nalicje">${t.opis}</span></button>
      <span class="sa-zvijezda ${koliko.includes('%') ? 'sa-posto' : ''}"><b>${koliko}</b></span><h3>${t.ime}</h3><span class="sa-gubi" hidden>${otisak(`g-${id}`, '', ZNAK_USPJEHA.crveni)}</span>
      <svg class="sa-precrtano" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M8 14C30 32 62 66 93 90M91 12C70 34 34 64 9 92"/></svg></article>`);
    const okreni = nadji(el, '.sa-okreni');
    okreni.onclick = () => {
      cujno('papir');
      okreni.classList.toggle('sa-okrenuto');
    };
    const kupi = marka();
    kupi.el.onclick = () => {
      if (id === this.cuva && !this.upitan && (this.naVezi || kupi.el.classList.contains('sa-moze'))) {
        this.upitan = true;
        pisi(kupi.gore, CRVENI_UPOZORENJE.dugme);
        this.poruke.javi(CRVENI_UPOZORENJE.traka, 'crveni');
        this.satovi.za(6000, () => {
          this.upitan = false;
          pisi(kupi.gore, '');
        });
        return;
      }
      if (!this.naVezi) this.ulaz.izvrsi({ tip: 'kupi', id });
      else if (this.ulaz.izvrsi({ tip: 'odozgo', id })) this.poruke.javi(ODOZGO.odgovor);
    };
    el.append(kupi.el);
    return { el, kupi };
  }

  primijeni(odozgo: boolean, i: Izracun): void {
    this.zadnji = i;
    this.odozgo = odozgo;
    vidljivo(this.telefon, odozgo);
    if (!odozgo) this.veza(false);
    const u = i.crveni.uslov;
    this.cuva = u.tip === 'bezNabavke' && i.crveni.stanje === 'moguce' ? u.id : null;
    const nova = i.nabavka.filter((n) => !n.kupljeno || this.odlazi.has(n.id)).slice(0, NA_STRANI).map((n) => n.id);
    if (nova.join() !== this.strana.join() || !this.el.childElementCount) this.slozi(nova);
    for (const id of this.strana) {
      const n = i.nabavka.find((x) => x.id === id)!;
      const a = this.artikli.get(id)!;
      klasa(a.kupi.el, 'sa-moze', n.moze || this.naVezi);
      vidljivo(nadji(a.el, '.sa-gubi'), id === this.cuva);
      if (n.kupljeno) continue;
      pisi(a.kupi.dolje, this.naVezi ? ODOZGO.marka : cijena(n.cijena));
      atribut(a.kupi.el, 'aria-label', `Kupi: ${NABAVKA_TEKST[id].ime}, ${NABAVKA_TEKST[id].efekat}, ${cijena(n.cijena)} KM${id === this.cuva ? '. Gubi se Crveni pečat.' : ''}`);
    }
  }

  private slozi(nova: NabavkaId[]): void {
    const prije = this.strana;
    const prvi = !this.el.childElementCount;
    this.strana = nova;
    for (const id of nova) if (!this.artikli.has(id)) this.artikli.set(id, this.napravi(id));
    this.el.replaceChildren(...(nova.length ? nova.map((id) => this.artikli.get(id)!.el) : [html(`<p class="sa-katalog-sve">${PRAZNO.nabavkaSve}</p>`)]));
    if (prvi) return;
    nova.forEach((id, n) => {
      const e = this.artikli.get(id)!.el;
      const d = prije.indexOf(id) - n;
      if (!prije.includes(id)) pokreni(e, [{ transform: 'translateX(120px) rotate(7deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' });
      // Tri jednake kolone s razmakom od 10 px, pa se pomak zna bez mjerenja.
      else if (d) pokreni(e, [{ transform: `translateX(calc(${d * 100}% + ${d * 10}px))` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
    });
  }

  signal(s: Signal): void {
    if (s.tip === 'kupljeno') {
      const a = this.artikli.get(s.id);
      if (!a?.el.isConnected) return;
      this.odlazi.add(s.id);
      a.el.classList.add('sa-kupljeno');
      a.el.inert = true;
      pokreni(nadji(a.el, '.sa-precrtano'), [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'none' }], { duration: 130, easing: 'ease-in' });
      pokreni(a.el, [{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.55, easing: 'ease-in' }, { transform: 'translateY(130%) rotate(-16deg)', opacity: 1 }], { duration: PRECRTANO_MS, fill: 'forwards' });
      this.satovi.za(PRECRTANO_MS - 40, () => {
        this.odlazi.delete(s.id);
        if (this.zadnji) this.primijeni(this.odozgo, this.zadnji);
      });
    } else if (s.tip === 'odbijeno' && s.akcija === 'kupi') {
      const a = document.activeElement;
      if (a && this.el.contains(a)) trzni(a);
    }
  }
}
