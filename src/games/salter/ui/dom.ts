/** Mali alat za DOM: pravljenje, upis samo kad se vrijednost promijenila i bazen za lebdeće brojeve. */

export function html<T extends Element = HTMLElement>(kod: string): T {
  const t = document.createElement('template');
  t.innerHTML = kod.trim();
  return t.content.firstElementChild as T;
}

export function nadji<T extends Element = HTMLElement>(u: ParentNode, sta: string): T {
  const e = u.querySelector<T>(sta);
  if (!e) throw new Error(`Šalter: nema ${sta}`);
  return e;
}

const upisano = new WeakMap<Element, Map<string, string>>();

function novo(e: Element, sta: string, v: string): boolean {
  let m = upisano.get(e);
  if (!m) upisano.set(e, (m = new Map()));
  if (m.get(sta) === v) return false;
  m.set(sta, v);
  return true;
}

export function pisi(e: Element, tekst: string): void {
  if (novo(e, 't', tekst)) e.textContent = tekst;
}

export function klasa(e: Element, ime: string, da: boolean): void {
  if (novo(e, `.${ime}`, da ? '1' : '')) e.classList.toggle(ime, da);
}

export function vidljivo(e: HTMLElement, da: boolean): void {
  if (novo(e, 'h', da ? '1' : '')) e.hidden = !da;
}

export function atribut(e: Element, ime: string, v: string | null): void {
  if (!novo(e, `@${ime}`, v ?? '\0')) return;
  if (v === null) e.removeAttribute(ime);
  else e.setAttribute(ime, v);
}

export function pomak(e: HTMLElement | SVGElement, transform: string): void {
  if (novo(e, 'x', transform)) e.style.transform = transform;
}

/** Traka 0–1 kroz `transform`, zaokružena da se DOM ne dira bez vidljive razlike. */
export const traka = (e: HTMLElement, v: number, osa: 'X' | 'Y' = 'X'): void =>
  pomak(e, `scale${osa}(${(Math.round(Math.max(0, Math.min(1, v)) * 250) / 250).toFixed(3)})`);

const upit = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** Igrač je u telefonu tražio manje pokreta. */
export const mirno = (): boolean => upit?.matches ?? false;

/** Kratka animacija samo kroz `transform` i `opacity`; uz „manje pokreta“ ostaje samo prelaz providnosti. */
export function pokreni(e: Element, kadrovi: Keyframe[], o: KeyframeAnimationOptions): Animation {
  if (mirno()) kadrovi = kadrovi.map((k) => ({ opacity: k.opacity ?? 1, ...(k.offset === undefined ? {} : { offset: k.offset }) }));
  return e.animate(kadrovi, o);
}

/** Tajmeri okvira: svi se gase odjednom. */
export class Satovi {
  private svi = new Set<number>();

  za(ms: number, f: () => void): number {
    const id = window.setTimeout(() => {
      this.svi.delete(id);
      f();
    }, ms);
    this.svi.add(id);
    return id;
  }

  stani(id: number): void {
    window.clearTimeout(id);
    this.svi.delete(id);
  }

  ugasi(): void {
    for (const id of this.svi) window.clearTimeout(id);
    this.svi.clear();
  }
}

/** Stalan broj elemenata koji se stalno iznova koriste, redom od najstarijeg. Svaki ima najviše jednu animaciju. */
export class Bazen {
  private i = 0;
  // Pamte se ovdje: `getAnimations()` bi pri svakom pečatu tražio preračun stila.
  private animacije = new WeakMap<HTMLElement, Animation>();
  readonly svi: HTMLElement[];

  constructor(domacin: HTMLElement, broj: number, klase: string) {
    this.svi = Array.from({ length: broj }, () => {
      const e = document.createElement('span');
      e.className = klase;
      domacin.append(e);
      return e;
    });
  }

  sljedeci(): HTMLElement {
    const e = this.svi[this.i]!;
    this.i = (this.i + 1) % this.svi.length;
    this.stani(e);
    return e;
  }

  stani(e: HTMLElement): void {
    this.animacije.get(e)?.cancel();
  }

  pokreni(e: HTMLElement, kadrovi: Keyframe[], o: KeyframeAnimationOptions): void {
    this.animacije.set(e, e.animate(kadrovi, o));
  }
}
