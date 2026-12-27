import { cujno } from './cujno';
import { html, mirno, pokreni, type Satovi } from './dom';

interface List {
  ime: string;
  sadrzaj: HTMLElement;
  /** Naziv za čitač ekrana. */
  naziv: string;
  /** Dodir pored zatvara (podrazumijevano da). */
  dodirVani?: boolean;
  /** Papir doklizi odozdo, natpis se spusti na lancu. */
  stize?: 'odozdo' | 'odozgo';
  otvoren?: () => void;
  zatvoren?: () => void;
}

/** Predmet preko cijele scene (papir, ormarić, natpis). Uvijek najviše jedan; ostali čekaju red. */
export class Listovi {
  readonly el = html('<div class="sa-zastor" hidden></div>');
  private sada: List | null = null;
  private red: List[] = [];
  private sat = 0;

  constructor(private satovi: Satovi, private promjena: () => void) {
    this.el.addEventListener('click', (e) => {
      // Album zamijeni list ispod prsta: dodirnuto dugme tada više nije u DOM-u, a dodir nije bio „pored“.
      if (e.target instanceof Element && e.target.isConnected && !e.target.closest('.sa-predmet-lista > *') && this.sada?.dodirVani !== false) this.zatvori();
    });
  }

  get otvoren(): boolean {
    return this.sada !== null;
  }
  get ime(): string | null {
    return this.sada?.ime ?? null;
  }

  otvori(l: List): void {
    if (this.sada?.ime === l.ime || this.red.some((x) => x.ime === l.ime)) return;
    if (this.sada) {
      this.red.push(l);
      return;
    }
    this.satovi.stani(this.sat);
    this.ocisti();
    this.sada = l;
    const p = html(`<section class="sa-predmet-lista sa-l-${l.ime}" role="dialog" aria-modal="true" aria-label="${l.naziv}"></section>`);
    p.append(l.sadrzaj);
    this.el.replaceChildren(p);
    this.el.dataset.ime = l.ime;
    this.el.hidden = false;
    if (l.stize !== 'odozgo') cujno('papir');
    pokreni(this.el, [{ opacity: 0 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' });
    if (l.stize === 'odozgo')
      pokreni(p, [{ transform: 'translateY(-105%)' }, { transform: 'translateY(10px) rotate(1.500deg)', offset: 0.5 }, { transform: 'rotate(-1deg)', offset: 0.72 }, { transform: 'rotate(.4deg)', offset: 0.88 }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.35,.6,.4,1)' });
    else pokreni(p, [{ transform: 'translateY(60%) rotate(-7deg)', opacity: 0 }, { transform: 'translateY(-6px) rotate(.6deg)', opacity: 1, offset: 0.72 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.25,.8,.35,1)' });
    l.otvoren?.();
    this.promjena();
  }

  /** Zatvori bez izbora (Escape): ne ide papiru koji traži odgovor. */
  odustani(): void {
    if (this.sada?.dodirVani !== false) this.zatvori();
  }

  zatvori(): void {
    const l = this.sada;
    if (!l) return;
    this.sada = null;
    l.zatvoren?.();
    const sljedeci = this.red.shift();
    if (sljedeci) {
      this.otvori(sljedeci);
      return;
    }
    const p = this.el.firstElementChild;
    const ms = mirno() ? 0 : 220;
    if (p) pokreni(p, [{ transform: 'none', opacity: 1 }, { transform: l.stize === 'odozgo' ? 'translateY(-110%)' : 'translateY(-46%) rotate(5deg)', opacity: l.stize === 'odozgo' ? 1 : 0 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
    pokreni(this.el, [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
    this.el.style.pointerEvents = 'none';
    this.sat = this.satovi.za(ms, () => {
      if (this.sada) return;
      this.el.hidden = true;
      this.el.replaceChildren();
      this.ocisti();
    });
    this.promjena();
  }

  private ocisti(): void {
    this.el.style.pointerEvents = '';
    for (const a of this.el.getAnimations()) a.cancel();
  }
}
