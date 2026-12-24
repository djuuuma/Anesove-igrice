import type { Progress } from '../logic/progress';
import { SLEDS, sledById, sledState, type SledId } from '../logic/sleds';
import { kmIkona } from './ikone';

const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
const STATS = ['Brzina', 'Upravljanje', 'Otpornost'];

/**
 * Garaža: sanjkala u mreži, opis i osobine izabranog, dugme „Uzmi“ / „Izaberi“. Gornji dio
 * (`izlog`) je providan: kroz njega se vidi 3D Pahuljko na sanjkalu koje se gleda (crta ga app).
 */
export class GarageScreen {
  readonly el: HTMLDivElement;
  readonly izlog: HTMLDivElement;
  private grid: HTMLDivElement;
  private btn: HTMLButtonElement;
  private p: Progress | null = null;
  private viewing: SledId = 'najlon';

  constructor(parent: HTMLElement, private on: { back(): void; view(id: SledId): void; take(id: SledId): void }) {
    const d = document.createElement('div');
    d.className = 'ls-ekran ls-garaza';
    d.hidden = true;
    d.innerHTML = `<div class="ls-zag"><button class="ls-nazad" aria-label="Nazad na mapu">${BACK}</button><b>Garaža</b>
      <span class="ls-val">${kmIkona(false)}<span class="ls-k"></span></span></div>
      <div class="ls-cilim"></div><div class="ls-izlog"></div>
      <div class="ls-opis"><h3></h3><p></p><div class="ls-stat"></div></div>
      <div class="ls-mreza"></div><div class="ls-akcija"><button></button></div>`;
    parent.appendChild(d);
    this.el = d;
    this.izlog = d.querySelector('.ls-izlog')!;
    this.grid = d.querySelector('.ls-mreza')!;
    this.btn = d.querySelector('.ls-akcija button')!;
    d.querySelector('.ls-nazad')!.addEventListener('click', () => on.back());
    for (const s of SLEDS) {
      const b = document.createElement('button');
      b.className = 'ls-karta-s';
      b.dataset.id = s.id;
      b.innerHTML = '<img alt=""><div></div><small></small>';
      b.querySelector('div')!.textContent = s.name;
      b.addEventListener('click', () => {
        this.viewing = s.id;
        this.on.view(s.id);
        this.render();
      });
      this.grid.appendChild(b);
    }
    this.btn.addEventListener('click', () => this.on.take(this.viewing));
  }

  /** Otvori garažu na izabranom sanjkalu; `thumbs` su sličice sanjkala (data URL po ID-u). */
  show(p: Progress, thumbs: ReadonlyMap<SledId, string>): void {
    this.p = p;
    this.viewing = p.sled;
    for (const b of this.grid.querySelectorAll<HTMLButtonElement>('.ls-karta-s')) {
      const src = thumbs.get(b.dataset.id as SledId);
      if (src) b.querySelector('img')!.src = src;
    }
    this.el.hidden = false;
    this.render();
    this.on.view(this.viewing);
  }

  update(p: Progress): void {
    this.p = p;
    this.render();
  }

  hide(): void {
    this.el.hidden = true;
  }

  private render(): void {
    const p = this.p;
    if (!p) return;
    const s = sledById(this.viewing);
    this.el.querySelector('.ls-k')!.textContent = p.kest.toLocaleString('bs');
    this.el.querySelector('.ls-opis h3')!.textContent = s.name;
    this.el.querySelector('.ls-opis p')!.textContent = s.text;
    this.el.querySelector('.ls-stat')!.innerHTML = STATS.map((n, i) =>
      `<div>${n}</div><span aria-label="${s.stats[i]} od 5">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= s.stats[i] ? 'ls-da' : ''}"></i>`).join('')}</span>`).join('');
    for (const b of this.grid.querySelectorAll<HTMLButtonElement>('.ls-karta-s')) {
      const id = b.dataset.id as SledId, st = sledState(p, id);
      b.setAttribute('aria-pressed', String(id === this.viewing));
      b.classList.toggle('ls-tvoje', st === 'izabrano' || st === 'tvoje');
      b.classList.toggle('ls-zak', st === 'moze' || st === 'malo');
      b.querySelector('small')!.innerHTML = st === 'izabrano' ? 'Izabrano' : st === 'tvoje' ? 'Tvoje' : `${kmIkona(false)}${sledById(id).price}`;
    }
    const st = sledState(p, s.id);
    this.btn.disabled = st === 'izabrano' || st === 'malo';
    this.btn.textContent = st === 'izabrano' ? 'Izabrano ✓' : st === 'tvoje' ? 'Izaberi'
      : st === 'moze' ? `Uzmi za ${s.price} KM` : `Treba još ${s.price - p.kest} KM`;
  }

  destroy(): void {
    this.el.remove();
  }
}
