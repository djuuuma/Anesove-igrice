/** Tabla na ekranu: crtež se nacrta jednom, a figure se pomjeraju samo s `transform`. */
import { korakNa, type Meta } from '../logic/moci';
import { BROJ_POLJA, FIGURA, mjesto, STRANE, type Mjesto, type Strana, type Tabla } from '../logic/table';
import { polje, prijetnji, PUN_ZIVAC, zasticena, type Stanje } from '../logic/stanje';
import { figura, type Lice } from './figura';
import { INK } from './izgled';
import type { Ritam } from './ritam';
import { CAMAC, KUTIJA, slicica } from './slicice';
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
  /** Kutije i zamke na tabli. */
  private readonly predmeti = new Map<string, HTMLElement>();
  /** Čamci po polju s kojeg voze. */
  private readonly camci = new Map<number, HTMLElement>();
  /** Veličina polja u pikselima. */
  private c = 40;
  private st: Stanje | null = null;

  constructor(private readonly tabla: Tabla, igraju: readonly Strana[], imena: readonly string[], private readonly ritam: Ritam) {
    this.el.className = 'nlj-tabla';
    this.mreza.className = 'nlj-mreza';
    this.mreza.innerHTML = `<svg viewBox="0 0 900 1300" aria-hidden="true">${crtez(tabla)}</svg>`;
    this.el.append(this.mreza);
    this.natpisi = STRANE.map((s) => {
      const [x, y] = tabla.natpis[s]!, e = this.dodaj(`nlj-ime nlj-p${s} ${tabla.usko?.includes(s) ? 'nlj-usko' : ''}`, `<span>${imena[s]}</span><u>${'<i></i>'.repeat(PUN_ZIVAC)}</u><s class="nlj-${tabla.uz[s]}"></s>`);
      e.style.left = `calc(var(--c) * ${x + 0.5})`;
      e.style.top = `calc(var(--c) * ${y + 0.5})`;
      e.hidden = !igraju.includes(s);
      return e;
    });
    if (tabla.prevoz?.kako === 'camac') for (const p of Object.keys(tabla.prevoz.polja)) this.camci.set(+p, this.dodaj('nlj-camac', CAMAC));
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
  private figura(s: Strana, i: number): HTMLElement { return this.figure[s]![i]!; }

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
      e.classList.toggle('nlj-ima', st.stit[s]![i]! > 0);
    }));
    this.natpisi.forEach((e, s) => {
      e.querySelectorAll('i').forEach((x, n) => x.classList.toggle('nlj-pun', n < st.zivci[s]!));
      const ceka = ([['kocka', st.namjestena], ['feferon', st.feferon], ['kafa', st.kafa]] as const).filter(([, l]) => l[s]).map(([m]) => m), uz = e.querySelector('s')!;
      if (uz.dataset.ceka !== ceka.join()) {
        uz.dataset.ceka = ceka.join();
        uz.innerHTML = ceka.map(slicica).join('');
      }
    });
    this.postaviPredmete(st);
    for (const [p, e] of this.camci) e.style.transform = this.poz(this.vez(p));
    this.lica();
  }

  /** Gdje čamac čeka: na trećini puta do drugog polja. */
  private vez(p: number): Mjesto {
    const a = this.tabla.put[p]!, b = this.tabla.put[(p + this.tabla.prevoz!.polja[p]!) % BROJ_POLJA]!;
    return [a[0] + (b[0] - a[0]) * 0.33, a[1] + (b[1] - a[1]) * 0.33];
  }

  /** Nacrtaj nove kutije i zamke, a skloni one kojih više nema. */
  private postaviPredmete(st: Stanje) {
    const treba = new Map<string, { polje: number; strana: Strana | null }>([...st.kutije.map((p) => [`k${p}`, { polje: p, strana: null }] as const), ...st.zamke.map((z) => [`z${z.polje}`, z] as const)]);
    for (const [id, e] of this.predmeti) if (!treba.has(id)) { e.remove(); this.predmeti.delete(id); }
    for (const [id, { polje, strana }] of treba) {
      let e = this.predmeti.get(id);
      if (!e) {
        e = strana === null ? this.dodaj('nlj-predmet', KUTIJA) : this.dodaj(`nlj-predmet nlj-zamka nlj-p${strana}`, slicica('zamka'));
        this.predmeti.set(id, e);
      }
      const m = this.tabla.put[polje]!;
      e.style.transform = this.poz(m);
      e.style.zIndex = String(8 + Math.round(m[1] * 4));
    }
  }

  /** Ko je ljut, koga je strah, a ko je već u kući. */
  private lica() {
    const st = this.st, sad = performance.now();
    if (!st) return;
    this.figure.forEach((l, s) => l.forEach((e, i) => {
      const korak = st.figure[s]![i]!;
      const lice: Lice = (this.ljutDo.get(e) ?? 0) > sad ? 'ljuto' : korak >= BROJ_POLJA ? 'sretno' : !zasticena(st, s as Strana, i) && prijetnji(st, s as Strana, korak) ? 'strah' : 'mirno';
      if (e.dataset.l !== lice) e.dataset.l = lice;
    }));
  }

  naRedu(s: Strana) {
    this.mreza.querySelectorAll<SVGElement>('[data-s]').forEach((e) => e.classList.toggle('nlj-na', e.dataset.s === String(s)));
    this.natpisi.forEach((e, p) => e.classList.toggle('nlj-na', p === s));
  }

  async hodaj(s: Strana, i: number, od: number, novi: number, koraku: number) {
    const e = this.figura(s, i), put = od < 0 ? [this.gdje(s, i, -1), this.gdje(s, i, 0)] : Array.from({ length: novi - od + 1 }, (_, n) => this.gdje(s, i, od + n));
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
    const e = this.figura(s, i), a = this.gdje(s, i, od), k = this.gdje(s, i, -1);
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

  // ---------- posebna polja ----------
  /** Figura uskoči u čamac, preveze se, a čamac se zatim vrati. */
  async camac(s: Strana, i: number, od: number, novi: number) {
    const p = polje(s, od), brod = this.camci.get(p)!, e = this.figura(s, i), c = this.c, a = this.gdje(s, i, od), v = this.vez(p), b = this.gdje(s, i, novi);
    e.style.zIndex = '75';
    e.style.transform = this.poz(b);
    await this.ritam.pokret(e, [{ transform: this.poz(a) }, { transform: this.poz([(a[0] + v[0]) / 2, (a[1] + v[1]) / 2], -c * 0.4) }, { transform: this.poz(v, -c * 0.18) }], 260);
    await Promise.all([
      this.ritam.pokret(brod, [{ transform: this.poz(v) }, { transform: this.poz(b) }], 760),
      this.ritam.pokret(e, [{ transform: this.poz(v, -c * 0.18) }, { transform: this.poz(b, -c * 0.18) }], 760),
    ]);
    void this.ritam.pokret(brod, [{ transform: this.poz(b) }, { transform: this.poz(v) }], 900);
  }
  /** Figura nagnuta klizi preko leda. */
  async led(s: Strana, i: number, od: number, novi: number) {
    const e = this.figura(s, i);
    e.style.zIndex = '75';
    e.style.transform = this.poz(this.gdje(s, i, novi));
    await this.ritam.pokret(e, Array.from({ length: novi - od + 1 }, (_, n) => ({ transform: `${this.poz(this.gdje(s, i, od + n))} rotate(${n === novi - od ? 0 : -14}deg)` })), 170 * (novi - od) + 160, 'ease-out');
  }

  // ---------- kutije ----------
  /** Nova kutija padne odozgo i odskoči. */
  async padne(st: Stanje, polje: number) {
    this.postavi(st);
    const e = this.predmeti.get(`k${polje}`)!, m = this.tabla.put[polje]!, c = this.c;
    await this.ritam.pokret(e, [
      { transform: this.poz(m, -c * 7), opacity: 0 },
      { transform: this.poz(m, -c * 5), opacity: 1, offset: 0.15 },
      { transform: this.poz(m), offset: 0.62 },
      { transform: this.poz(m, -c * 0.35), offset: 0.8 },
      { transform: this.poz(m) },
    ], 560, 'ease-in');
  }
  /** Figura na kutiji poskoči prije nego što se kolo zavrti. */
  poskoci1(s: Strana, i: number) {
    return this.ritam.pokret(this.figura(s, i).firstElementChild!, [{ transform: 'scale(1)' }, { transform: 'scale(1.25, .8)' }, { transform: 'translateY(-22px) scale(.95, 1.1)' }, { transform: 'scale(1)' }], 320);
  }
  /** Zamka škljocne i figura se spljošti. */
  upadne(s: Strana, i: number) {
    return this.ritam.pokret(this.figura(s, i).firstElementChild!, [{ transform: 'none' }, { transform: 'translateY(6px) scale(1.2, .7)' }, { transform: 'none' }], 360);
  }
  async postaviZamku(st: Stanje, polje: number) {
    this.postavi(st);
    await this.ritam.pokret(this.predmeti.get(`z${polje}`)!.firstElementChild!, [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'scale(1)' }], 300);
  }

  /** Teleport nestane i iskoči na drugom kraju, a propuh i pauk odvuku figuru putem unazad. */
  async prebaci(s: Strana, i: number, od: number, novi: number, kako: 'teleport' | 'propuh' | 'pauk') {
    const e = this.figura(s, i), a = this.gdje(s, i, od), b = this.gdje(s, i, novi);
    e.style.zIndex = '75';
    if (kako !== 'teleport') {
      e.style.transform = this.poz(b);
      const put = Array.from({ length: od - novi + 1 }, (_, n) => ({ transform: `${this.poz(this.gdje(s, i, od - n), -this.c * 0.12)} rotate(12deg)` }));
      return this.ritam.pokret(e, put, 90 * (od - novi) + 160);
    }
    await this.ritam.pokret(e, [{ transform: `${this.poz(a)} rotate(0deg)`, opacity: 1 }, { transform: `${this.poz(a, 0, 0.05)} rotate(720deg)`, opacity: 0 }], 420, 'ease-in');
    e.style.transform = this.poz(b);
    await this.ritam.pokret(e, [{ transform: `${this.poz(b, 0, 0.05)} rotate(-540deg)`, opacity: 0 }, { transform: `${this.poz(b, 0, 1.25)} rotate(0deg)`, opacity: 1, offset: 0.75 }, { transform: this.poz(b), opacity: 1 }], 480, 'ease-out');
  }
  /** Dvije figure zamijene mjesta, svaka svojom stranom. */
  async zamijeni(s: Strana, i: number, od: number, [s2, i2]: Meta, od2: number) {
    const a = this.gdje(s, i, od), b = this.gdje(s2, i2, od2);
    const preleti = (e: HTMLElement, x: Mjesto, y: Mjesto, strana: number) => {
      e.style.zIndex = '75';
      e.style.transform = this.poz(y);
      return this.ritam.pokret(e, [{ transform: this.poz(x) }, { transform: this.poz([(x[0] + y[0]) / 2 + strana, (x[1] + y[1]) / 2], 0, 1.25) }, { transform: this.poz(y) }], 620);
    };
    await Promise.all([preleti(this.figura(s, i), a, b, 1), preleti(this.figura(s2, i2), b, a, -1)]);
  }

  // ---------- izbor ----------
  /** Element postane dugme: prstom, mišem i tastaturom. Vraća kako se to poništi. */
  private dugme(e: HTMLElement, klasa: string, opis: string, uzmi: () => void): () => void {
    const tipka = (t: KeyboardEvent) => { if (t.key === 'Enter' || t.key === ' ') { t.preventDefault(); uzmi(); } };
    e.classList.add(klasa);
    e.tabIndex = 0;
    e.setAttribute('role', 'button');
    e.setAttribute('aria-label', opis);
    e.addEventListener('click', uzmi);
    e.addEventListener('keydown', tipka);
    return () => {
      e.classList.remove(klasa);
      for (const a of ['tabindex', 'role', 'aria-label']) e.removeAttribute(a);
      e.removeEventListener('click', uzmi);
      e.removeEventListener('keydown', tipka);
    };
  }

  /** Figure koje mogu ići dobiju prsten, a na tabli se vidi gdje bi stale. Dodirnuti se može i jedno i drugo. */
  biraj(s: Strana, izbor: readonly { figura: number; do: number }[], klik: (figura: number) => void): () => void {
    const brisi = izbor.map(({ figura: i, do: novi }) => {
      const cilj = this.dodaj(`nlj-cilj nlj-p${s}`, ''), uzmi = () => klik(i);
      cilj.style.transform = this.poz(this.gdje(s, i, novi));
      cilj.addEventListener('click', uzmi);
      const vrati = this.dugme(this.figura(s, i), 'nlj-moze', `Figura ${i + 1}, ${novi >= BROJ_POLJA ? 'ide u kuću' : novi === 0 ? 'izlazi na start' : `ide na ${novi}. polje od starta`}`, uzmi);
      return () => { cilj.remove(); vrati(); };
    });
    return () => brisi.forEach((f) => f());
  }

  /** Tuđa figura za Pauka i Zamjenu; `klik` dobije redni broj iz `mete`. */
  birajTudju(mete: readonly Meta[], imena: readonly string[], klik: (n: number) => void): () => void {
    const brisi = mete.map(([s, i], n) => this.dugme(this.figura(s, i), 'nlj-meta', `${imena[s]}, figura ${i + 1}`, () => klik(n)));
    return () => brisi.forEach((f) => f());
  }

  /** Polje za zamku: dodir važi za najbliže ponuđeno polje, jer su tačke sitne. */
  birajPolje(s: Strana, polja: readonly number[], klik: (polje: number) => void): () => void {
    const tacke = polja.map((p) => {
      const e = this.dodaj(`nlj-p${s}`, '');
      e.style.transform = this.poz(this.tabla.put[p]!);
      this.dugme(e, 'nlj-tacka', `${korakNa(s, p)}. polje od starta`, () => klik(p));
      return e;
    });
    const dodir = (d: MouseEvent) => {
      const r = this.mreza.getBoundingClientRect(), x = (d.clientX - r.left) / this.c - 0.5, y = (d.clientY - r.top) / this.c - 0.5;
      const daleko = (p: number) => Math.hypot(this.tabla.put[p]![0] - x, this.tabla.put[p]![1] - y), p = polja.reduce((a, b) => (daleko(b) < daleko(a) ? b : a));
      if (daleko(p) < 0.9) klik(p);
    };
    this.mreza.addEventListener('click', dodir);
    return () => {
      tacke.forEach((e) => e.remove());
      this.mreza.removeEventListener('click', dodir);
    };
  }
}
