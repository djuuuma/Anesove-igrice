import { LIDERSKE, type LiderId, type Partner, type Stanje, type UlazOkvira } from '../ugovor';
import { LIDER, PREGOVORI } from '../tekst';
import { cujno } from './cujno';
import { atribut, html, klasa, nadji, pisi, pokreni, vidljivo } from './dom';
import { ZNAK } from './ikone';
import { resorIme } from './papirivrha';

/** Koliko vizitkarta uzima pri dnu; scena lidere drži iznad toga i dok nijedna nije otvorena (px). */
export const VIZITKARTA_VISINA = 226;

/**
 * Pregovori: dodir na lidera izvadi njegovu vizitkartu iz kutijice, a izabrani dobije pločicu za stolom. Svi nude isto, pa
 * je na svakoj vizitkarti ista rečenica. Strelice listaju redom kojim sjede, da se do svakog dođe i bez dodira u sceni.
 */
export class Pregovori {
  /** Dolje: kutijica s vizitkartama i izvađena vizitkarta. */
  readonly el = html(`<div class="sa-pregovori"><button type="button" class="sa-kutijica" aria-label="${PREGOVORI.uputa}"><i></i><i></i><i></i><span></span></button>
    <article class="sa-vizitkarta" hidden><p class="sa-viz-stranka"></p><h2></h2><p class="sa-viz-resor"><small>${PREGOVORI.trazi}</small><b></b></p><p class="sa-viz-opis">${PREGOVORI.daje} ${PREGOVORI.dovodi}</p>
    <div class="sa-viz-dno"><button type="button" class="sa-viz-strelica" aria-label="${PREGOVORI.prethodni}">${ZNAK.nazad}</button><button type="button" class="sa-tipka"></button><button type="button" class="sa-viz-strelica sa-desno" aria-label="${PREGOVORI.sljedeci}">${ZNAK.nazad}</button></div></article></div>`);
  /** Gore: dvije stolice partnera. */
  readonly stolovi = html(`<div class="sa-partneri">${'<button type="button" class="sa-partner"><b></b><small></small></button>'.repeat(2)}</div>`);
  private ponuda: readonly Partner[] = [];
  private izabrani: LiderId[] = [];
  private gleda: LiderId | null = null;
  private karta = nadji(this.el, '.sa-vizitkarta');
  private izaberi = nadji<HTMLButtonElement>(this.el, '.sa-tipka');
  private mjesta = [...this.stolovi.querySelectorAll<HTMLButtonElement>('.sa-partner')];

  constructor(private ulaz: UlazOkvira, private promjena: (izabrani: readonly Partner[]) => void) {
    nadji(this.el, '.sa-kutijica').onclick = () => this.otvori(LIDERSKE[0]);
    const [lijevo, desno] = this.el.querySelectorAll<HTMLButtonElement>('.sa-viz-strelica');
    lijevo!.onclick = () => this.listaj(-1);
    desno!.onclick = () => this.listaj(1);
    this.izaberi.onclick = () => this.prebaci();
    this.mjesta.forEach((b, n) => (b.onclick = () => this.izabrani[n] && this.otvori(this.izabrani[n]!)));
  }

  get otvorena(): boolean {
    return this.gleda !== null;
  }

  pocni(s: Stanje): void {
    this.ponuda = s.vrh?.faza === 'koalicija' ? s.vrh.ponuda : [];
    this.izabrani = [];
    this.gleda = null;
    vidljivo(this.karta, false);
    this.pisi();
    this.javi();
  }

  otvori(l: LiderId | null, smjer = 0): void {
    if (l === this.gleda) return;
    this.gleda = l;
    this.javi();
    if (l === null) {
      const a = pokreni(this.karta, [{ transform: 'none' }, { transform: 'translateY(120%) rotate(5deg)' }], { duration: 190, easing: 'ease-in', fill: 'forwards' });
      void a.finished.then(() => {
        if (this.gleda === null) vidljivo(this.karta, false);
        a.cancel();
      }, () => {});
      return;
    }
    cujno('papir');
    this.pisi();
    vidljivo(this.karta, true);
    pokreni(this.karta, [{ transform: smjer ? `translateX(${smjer * 108}%) rotate(${smjer * 5}deg)` : 'translateY(110%) rotate(-6deg)' }, { transform: smjer ? `translateX(${smjer * -6}px)` : 'translateY(-7px) rotate(.6deg)', offset: 0.72 }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.25,.8,.35,1)' });
  }

  private listaj(smjer: number): void {
    const n = LIDERSKE.indexOf(this.gleda!);
    this.otvori(LIDERSKE[(n + smjer + LIDERSKE.length) % LIDERSKE.length]!, smjer);
  }

  private prebaci(): void {
    const l = this.gleda!;
    if (this.izabrani.includes(l)) this.izabrani = this.izabrani.filter((x) => x !== l);
    else this.izabrani = [...this.izabrani.slice(0, 1), l];
    cujno('stvar');
    this.pisi();
    this.javi();
    const b = this.mjesta[this.izabrani.indexOf(l)];
    if (b) pokreni(b, [{ transform: 'translateY(60px) scale(1.5) rotate(-8deg)', opacity: 0 }, { transform: 'translateY(-3px) scale(.96)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'ease-in' });
    this.promjena(this.izabrani.map((x) => this.ponuda.find((p) => p.lider === x)!));
  }

  private javi(): void {
    this.ulaz.izabrani(this.gleda, this.izabrani);
  }

  private pisi(): void {
    this.mjesta.forEach((b, n) => {
      const l = this.izabrani[n];
      klasa(b, 'sa-sjedi', !!l);
      pisi(b.firstElementChild!, l ? LIDER[l].stranka! : PREGOVORI.prazno);
      pisi(b.lastElementChild!, l ? resorIme(this.ponuda, l) : '');
      atribut(b, 'aria-label', l ? `${LIDER[l].ime}, ${LIDER[l].stranka}` : PREGOVORI.prazno);
    });
    const l = this.gleda;
    if (!l) return;
    const sjedi = this.izabrani.includes(l);
    pisi(nadji(this.karta, '.sa-viz-stranka'), LIDER[l].stranka!);
    pisi(nadji(this.karta, 'h2'), LIDER[l].ime);
    pisi(nadji(this.karta, '.sa-viz-resor b'), resorIme(this.ponuda, l));
    pisi(this.izaberi, sjedi ? PREGOVORI.ustani : this.izabrani.length > 1 ? PREGOVORI.umjesto(LIDER[this.izabrani[1]!].stranka!) : PREGOVORI.izaberi);
    klasa(this.izaberi, 'sa-crvena', sjedi);
  }
}
