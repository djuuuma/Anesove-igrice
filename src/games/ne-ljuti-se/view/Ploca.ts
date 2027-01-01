/** Tabla na ekranu: crtež se nacrta jednom, a figure se pomjeraju samo s `transform`. */
import { BROJ_POLJA, FIGURA, mjesto, STRANE, type Mjesto, type Strana, type Tabla } from '../logic/table';
import { prijetnji, PUN_ZIVAC, type Stanje } from '../logic/pravila';
import { figura, type Lice } from './figura';
import { INK } from './izgled';
import type { Ritam } from './ritam';
import { crtez } from './table';

/** Visina table u poljima: 13 redova i mjesto za glave iznad prvog. */
export const VISINA = 13.72;
const LJUTNJA_MS = 2600;
const U_KUCI = 0.86;

export class Ploca {
  readonly el = document.createElement('div');
  private readonly mreza = document.createElement('div');
  private readonly figure: HTMLElement[][];
  private readonly natpisi: HTMLElement[];
  private readonly ljutDo = new Map<HTMLElement, number>();
  /** Veličina polja u pikselima. */
  private c = 40;
  private st: Stanje | null = null;

  constructor(private readonly tabla: Tabla, igraju: readonly Strana[], imena: readonly string[], private readonly ritam: Ritam) {
    this.el.className = 'nlj-tabla';
    this.mreza.className = 'nlj-mreza';
    this.mreza.innerHTML = `<svg viewBox="0 0 900 1300" aria-hidden="true">${crtez(tabla)}</svg>`;
    this.el.append(this.mreza);
    this.natpisi = STRANE.map((s) => {
      const [x, y] = tabla.natpis[s]!, e = this.dodaj(`nlj-ime nlj-p${s}`, `<span>${imena[s]}</span><u>${'<i></i>'.repeat(PUN_ZIVAC)}</u>`);
      e.style.left = `calc(var(--c) * ${x + 0.5})`;
      e.style.top = `calc(var(--c) * ${y + 0.5})`;
      e.hidden = !igraju.includes(s);
      return e;
    });
    this.figure = STRANE.map((s) => (igraju.includes(s) ? Array.from({ length: FIGURA }, () => this.dodaj(`nlj-f nlj-p${s}`, figura(s))) : []));
  }

  private dodaj(klasa: string, html: string) {
    const e = document.createElement('div');
    e.className = klasa;
    e.innerHTML = html;
    this.mreza.append(e);
    return e;
  }

  private poz([x, y]: Mjesto, dy = 0, mjera = 1) {
    return `translate3d(${((x + 0.5) * this.c).toFixed(1)}px,${((y + 0.5) * this.c + dy).toFixed(1)}px,0) scale(${mjera})`;
  }
  private gdje(s: Strana, i: number, korak: number): Mjesto { return mjesto(this.tabla, s, i, korak); }

  mjere(c: number) {
    this.c = c;
    if (this.st) this.postavi(this.st);
  }

  /** Sve na svoje mjesto prema stanju, bez animacije. */
  postavi(st: Stanje) {
    this.st = st;
    this.figure.forEach((l, s) => l.forEach((e, i) => {
      const korak = st.figure[s]![i]!, m = this.gdje(s as Strana, i, korak);
      e.style.transform = this.poz(m, 0, korak >= BROJ_POLJA ? U_KUCI : 1);
      e.style.zIndex = String(10 + Math.round(m[1] * 4));
    }));
    this.natpisi.forEach((e, s) => e.querySelectorAll('i').forEach((x, n) => x.classList.toggle('nlj-pun', n < st.zivci[s]!)));
    this.lica();
  }

  /** Ko je ljut, koga je strah, a ko je već u kući. */
  private lica() {
    const st = this.st, sad = performance.now();
    if (!st) return;
    this.figure.forEach((l, s) => l.forEach((e, i) => {
      const korak = st.figure[s]![i]!;
      const lice: Lice = (this.ljutDo.get(e) ?? 0) > sad ? 'ljuto' : korak >= BROJ_POLJA ? 'sretno' : prijetnji(st, s as Strana, korak) ? 'strah' : 'mirno';
      if (e.dataset.l !== lice) e.dataset.l = lice;
    }));
  }

  naRedu(s: Strana) {
    this.mreza.querySelectorAll<SVGElement>('[data-s]').forEach((e) => e.classList.toggle('nlj-na', e.dataset.s === String(s)));
    this.natpisi.forEach((e, p) => e.classList.toggle('nlj-na', p === s));
  }

  async hodaj(s: Strana, i: number, od: number, novi: number, koraku: number) {
    const e = this.figure[s]![i]!, put = od < 0 ? [this.gdje(s, i, -1), this.gdje(s, i, 0)] : Array.from({ length: novi - od + 1 }, (_, n) => this.gdje(s, i, od + n));
    const kadrovi: Keyframe[] = [];
    put.forEach((m, n) => {
      const dalje = put[n + 1];
      kadrovi.push({ transform: this.poz(m, 0, od + n >= BROJ_POLJA ? U_KUCI : 1) });
      if (dalje) kadrovi.push({ transform: this.poz([(m[0] + dalje[0]) / 2, (m[1] + dalje[1]) / 2], -this.c * 0.45, 1.05) });
    });
    e.style.zIndex = '75';
    e.style.transform = kadrovi.at(-1)!.transform as string;
    await this.ritam.pokret(e, kadrovi, (put.length - 1) * koraku, 'linear');
  }

  /** Vraćena figura se zavrti kroz zrak do kuće, pocrveni i opsuje. */
  async vrati(s: Strana, i: number, od: number) {
    const e = this.figure[s]![i]!, a = this.gdje(s, i, od), k = this.gdje(s, i, -1);
    this.ljutDo.set(e, performance.now() + LJUTNJA_MS);
    e.dataset.l = 'ljuto';
    e.style.zIndex = '80';
    e.style.transform = this.poz(k);
    if (!this.ritam.mirno) this.el.animate([{ translate: '0 0' }, { translate: '0 5px' }, { translate: '0 -3px' }, { translate: '0 0' }], 200);
    await this.ritam.pokret(e, [
      { transform: `${this.poz(a)} rotate(0deg)` },
      { transform: `${this.poz([(a[0] + k[0]) / 2, Math.min(a[1], k[1]) - 0.6], 0, 1.4)} rotate(200deg)`, offset: 0.5 },
      { transform: `${this.poz(k)} rotate(360deg)` },
    ], 640);
    if (this.st) this.postavi(this.st);
    this.psovka(k);
    setTimeout(() => this.lica(), LJUTNJA_MS + 100);
  }
  private psovka(m: Mjesto) {
    const o = this.dodaj('nlj-oblak', `<svg viewBox="0 0 96 62" aria-hidden="true"><path d="M14 4H82Q93 4 93 15V34Q93 45 82 45H46L32 59 33 45H14Q3 45 3 34V15Q3 4 14 4Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><text x="48" y="34" text-anchor="middle" fill="${INK}">#@%&amp;!</text></svg>`);
    o.style.transform = this.poz([Math.min(m[0], 6.6), Math.max(m[1], 1.6)]);
    setTimeout(() => o.remove(), 1500);
  }

  /** Neko je udario o sto: sve poskoči. */
  poskoci() {
    if (this.ritam.mirno) return;
    this.figure.flat().forEach((e, n) => e.firstElementChild!.animate([
      { transform: 'translateY(0)' },
      { transform: `translateY(-${10 + ((n * 7) % 9)}px) rotate(${((n % 3) - 1) * 9}deg)` },
      { transform: 'translateY(0)' },
    ], 330));
  }

  /** Figure koje mogu ići dobiju prsten, a na tabli se vidi gdje bi stale. Dodirnuti se može i jedno i drugo. */
  biraj(s: Strana, izbor: readonly { figura: number; do: number }[], klik: (figura: number) => void): () => void {
    const brisi = izbor.map(({ figura: i, do: novi }) => {
      const e = this.figure[s]![i]!, cilj = this.dodaj(`nlj-cilj nlj-p${s}`, ''), uzmi = () => klik(i);
      const tipka = (t: KeyboardEvent) => { if (t.key === 'Enter' || t.key === ' ') { t.preventDefault(); uzmi(); } };
      cilj.style.transform = this.poz(this.gdje(s, i, novi));
      cilj.addEventListener('click', uzmi);
      e.classList.add('nlj-moze');
      e.tabIndex = 0;
      e.setAttribute('role', 'button');
      e.setAttribute('aria-label', `Figura ${i + 1}, ${novi >= BROJ_POLJA ? 'ide u kuću' : novi === 0 ? 'izlazi na start' : `ide na ${novi}. polje od starta`}`);
      e.addEventListener('click', uzmi);
      e.addEventListener('keydown', tipka);
      return () => {
        cilj.remove();
        e.classList.remove('nlj-moze');
        for (const a of ['tabindex', 'role', 'aria-label']) e.removeAttribute(a);
        e.removeEventListener('click', uzmi);
        e.removeEventListener('keydown', tipka);
      };
    });
    return () => brisi.forEach((f) => f());
  }
}
