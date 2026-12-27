import { GRANE, type GranaId, type Izracun, type Signal, type Stanje, type UlazOkvira } from '../ugovor';
import { GRANE_TEKST, STELE, stelaDaje } from '../tekst';
import { STELE_RIJEC, uz } from './brojevi';
import { cujno } from './cujno';
import { atribut, html, klasa, nadji, pisi, pokreni, vidljivo } from './dom';
import { marka, trzni } from './dugme';
import { SLIKA_STELE } from './slikestela';

const KORAKA = 4;
const X = [50, 150, 250, 350] as const;

/** Stablo naslikano na tapetu: iz jednog debla četiri grane, svaka kroz svoje četiri slike. */
const STABLO = `<svg class="sa-stablo-crtez" viewBox="0 0 400 440" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round">${[['#3a2210', 1], ['#6d4622', 0.62], ['#9a6a38', 0.2]].map(([boja, m]) => `<g stroke="${boja}"><path d="M200 470C196 430 204 410 200 392" stroke-width="${46 * Number(m)}"/>${X.map((x, n) => `<path d="M200 ${404 - Math.abs(1.5 - n) * 6}C${200 + (x - 200) * 0.5} ${392 - Math.abs(1.5 - n) * 4} ${x} ${388} ${x} 330C${x + (n % 2 ? 9 : -9)} 260 ${x + (n % 2 ? -8 : 8)} 180 ${x} 40" stroke-width="${17 * Number(m)}"/>`).join('')}</g>`).join('')}</g>
<g fill="#5d7348">${X.flatMap((x, n) => [74, 112, 158, 204, 250, 298, 352].map((y, i) => { const s = (i + n) % 2 ? 1 : -1; return `<path d="M${x} ${y}q${s * 14}-15 ${s * 33}-9q${s * -9} 16-${s * 33} 9Z"/>`; })).join('').replaceAll('--', '')}</g></svg>`;

interface Ram {
  el: HTMLButtonElement;
  platno: HTMLElement;
  cijena: HTMLElement;
  grana: GranaId;
  korak: number;
}

/**
 * Fascikla „Štele“: porodično stablo sa šesnaest slika. Kupljena slika visi u zlatnom ramu, sljedeća
 * je prekrivena i na njoj visi cijena, a dalje su prazni ramovi. Dolje je jedna pločica: ko je to,
 * šta donosi (jedan red) i dugme.
 */
export class FasciklaStela {
  readonly el = html(`<div class="sa-stele"><div class="sa-stele-vrh"><p class="sa-stele-broj"></p><button type="button" class="sa-stele-vrati" hidden>${STELE.vrati}</button></div>
    <div class="sa-stablo">${STABLO}${GRANE.map((g, n) => `<div class="sa-grana" style="--n:${n}"><h3>${GRANE_TEKST[g].ime}</h3></div>`).join('')}</div>
    <div class="sa-stele-dno"><p><b></b><span></span></p><i></i></div></div>`);
  private broj = nadji(this.el, '.sa-stele-broj');
  private vrati = nadji<HTMLButtonElement>(this.el, '.sa-stele-vrati');
  private ime = nadji(this.el, '.sa-stele-dno b');
  private daje = nadji(this.el, '.sa-stele-dno span');
  private rijec = nadji(this.el, '.sa-stele-dno i');
  private kupi = marka('sa-marka-stela');
  private ramovi: Ram[] = [];
  private izabran: { g: GranaId; k: number } | null = null;
  private zadnje: { s: Stanje; i: Izracun } | null = null;

  constructor(private ulaz: UlazOkvira) {
    this.el.querySelectorAll('.sa-grana').forEach((stub, n) => {
      const grana = GRANE[n]!;
      for (let korak = KORAKA - 1; korak >= 0; korak--) {
        const el = html<HTMLButtonElement>(`<button type="button" class="sa-ram" style="--k:${korak};--s:${(korak + n) % 2 ? 1 : -1}" aria-label="${GRANE_TEKST[grana].koraci[korak]}: ${stelaDaje(grana, korak)}"><span class="sa-ram-platno"></span><em></em></button>`);
        el.onclick = () => this.izaberi(grana, korak);
        nadji(stub, 'h3').before(el);
        this.ramovi.push({ el, platno: nadji(el, '.sa-ram-platno'), cijena: nadji(el, 'em'), grana, korak });
      }
    });
    nadji(this.el, '.sa-stele-dno').append(this.kupi.el);
    this.kupi.el.onclick = () => {
      const x = this.izabran;
      if (!x || !this.zadnje) return;
      if (this.zadnje.i.stele[x.g].moze) this.ulaz.izvrsi({ tip: 'stela', grana: x.g });
      else trzni(this.kupi.el);
    };
    this.vrati.onclick = () => this.ulaz.izvrsi({ tip: 'vratiStele' });
  }

  static moze(i: Izracun): boolean {
    return GRANE.some((g) => i.stele[g].moze);
  }

  /** Kad se fascikla otvori, izabrano je ono što se može uzeti sad. */
  otvorena(): void {
    this.izabran = null;
    if (this.zadnje) this.primijeni(this.zadnje.s, this.zadnje.i);
  }

  private izaberi(g: GranaId, k: number): void {
    this.izabran = { g, k };
    cujno('tipka');
    if (this.zadnje) this.primijeni(this.zadnje.s, this.zadnje.i);
  }

  private podrazumijevano(s: Stanje, i: Izracun): { g: GranaId; k: number } {
    const po = GRANE.filter((g) => i.stele[g].cijena !== null).sort((a, b) => i.stele[a].cijena! - i.stele[b].cijena!);
    const g = po[0] ?? 'rodbina';
    return { g, k: Math.min(KORAKA - 1, s.karijera.koraci[g]) };
  }

  primijeni(s: Stanje, i: Izracun): void {
    this.zadnje = { s, i };
    const k = s.karijera.koraci;
    const x = (this.izabran ??= this.podrazumijevano(s, i));
    pisi(this.broj, i.slobodnihStela > 0 ? STELE.imate(uz(i.slobodnihStela, STELE_RIJEC)) : STELE.opis);
    klasa(this.broj, 'sa-ima', i.slobodnihStela > 0);
    vidljivo(this.vrati, i.vracanjeStela && GRANE.some((g) => k[g] > 0));
    for (const r of this.ramovi) {
      const ima = r.korak < k[r.grana];
      const red = r.korak === k[r.grana];
      if ((ima || red) && !r.platno.firstElementChild) r.platno.innerHTML = SLIKA_STELE[r.grana][r.korak]!;
      klasa(r.el, 'sa-ima', ima);
      klasa(r.el, 'sa-na-redu', red);
      klasa(r.el, 'sa-moze', red && i.stele[r.grana].moze);
      klasa(r.el, 'sa-izabran', r.grana === x.g && r.korak === x.k);
      pisi(r.cijena, red ? String(i.stele[r.grana].cijena ?? '') : '');
    }
    const ime = GRANE_TEKST[x.g].koraci[x.k]!;
    const daje = stelaDaje(x.g, x.k);
    pisi(this.ime, ime);
    pisi(this.daje, daje);
    const naRedu = x.k === k[x.g];
    vidljivo(this.kupi.el, naRedu);
    vidljivo(this.rijec, !naRedu);
    pisi(this.rijec, x.k < k[x.g] ? STELE.visi : STELE.prvo(GRANE_TEKST[x.g].koraci[k[x.g]] ?? ''));
    if (naRedu) {
      const c = i.stele[x.g].cijena ?? 0;
      pisi(this.kupi.gore, STELE.kupi);
      pisi(this.kupi.dolje, uz(c, STELE_RIJEC));
      klasa(this.kupi.el, 'sa-moze', i.stele[x.g].moze);
      atribut(this.kupi.el, 'aria-label', `${ime}, ${daje}: ${uz(c, STELE_RIJEC)}`);
    }
  }

  /** Slika se okači: padne, zanjiše se na ekseru i smiri. Pločica ostaje na njoj, da se vidi šta je stiglo. */
  signal(s: Signal): void {
    if (s.tip !== 'stela') return;
    const n = this.ramovi.find((r) => r.grana === s.grana && r.korak === s.korak - 1);
    if (!n) return;
    pokreni(n.el, [{ transform: 'translateY(-34px) scale(1.35) rotate(-9deg)', opacity: 0.2 }, { transform: 'translateY(3px) scale(1) rotate(7deg)', opacity: 1, offset: 0.4 }, { transform: 'rotate(-4deg)', offset: 0.62 }, { transform: 'rotate(2deg)', offset: 0.82 }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.3,.7,.4,1)' });
  }
}
