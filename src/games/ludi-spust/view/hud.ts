/** HUD preko 3D prikaza: kestenovi, ponovni start, traka napretka, snaga praćke, uputa, poruke i paneli. */

const RESTART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.5v5h-5"/></svg>';
/** Pečeni kesten (obični ili zlatni). */
export const KES = (gold: boolean) => `<svg viewBox="-1 -1.15 2 2.1"><path d="M0-.95C.38-.72.76-.36.76.06C.76.5.42.72 0 .72C-.42.72-.76.5-.76.06C-.76-.36-.38-.72 0-.95Z" fill="${gold ? '#d3a23a' : '#6b3a1f'}"/><ellipse cx="0" cy=".46" rx=".6" ry=".25" fill="${gold ? '#f6ecd0' : '#d9c3a0'}"/><path d="M-.2-.58L.2-.26M.2-.58L-.2-.26" stroke="${gold ? '#f6ecd0' : '#d9c3a0'}" stroke-width=".1" stroke-linecap="round"/></svg>`;
const STAR = (on: boolean) => `<svg viewBox="0 0 24 24"><path d="M12 2.2l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.2l-6 3.3 1.3-6.7-5-4.6 6.8-.8z" fill="${on ? '#d3a23a' : 'rgba(31,47,74,.15)'}" stroke="${on ? '#8f4a1c' : 'rgba(31,47,74,.3)'}" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const MAPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/></svg>';
const FLAG = '<svg viewBox="0 0 34 34"><rect x="3" y="2" width="2.5" height="31" rx="1" fill="#1f2f4a"/><rect x="5" y="3" width="26" height="16" fill="#1f2f4a"/><path d="M18 4.5l9 6.5-9 6.5-9-6.5z" fill="#7d1f2c"/><path d="M18 8l4.2 3-4.2 3-4.2-3z" fill="#d3a23a"/><path d="M5 3h3l-3 3zM31 3h-3l3 3zM5 19h3l-3-3zM31 19h-3l3-3z" fill="#efe3c8"/></svg>';

export class Hud {
  readonly el: HTMLDivElement;
  private knob: HTMLElement;
  private fill: HTMLElement;
  private pw: SVGPathElement;
  private pt: SVGTextElement;
  private toastEl: HTMLElement;
  private kesB: HTMLElement;
  private zlEl: HTMLElement;
  private zl: Element[] = [];
  private lastK = -1;
  private lastG = -1;
  private bumpTimer = 0;
  private panel: HTMLDivElement | null = null;
  private toastTimer = 0;
  private lastP = -1;
  private lastPower = -1;

  constructor(parent: HTMLElement, on: { restart(): void; map(): void }) {
    const d = document.createElement('div');
    d.className = 'ls-hud';
    d.innerHTML = `
      <div class="ls-kes" aria-label="Kestenovi">${KES(false)}<b>0</b><span class="ls-zl"></span></div>
      <button class="ls-okr ls-na-mapu" aria-label="Mapa">${MAPA}</button>
      <button class="ls-okr" aria-label="Ispočetka">${RESTART}</button>
      <div class="ls-prog"><div class="ls-zast">${FLAG}</div><div class="ls-fill"></div><div class="ls-knob">0%</div></div>
      <div class="ls-snaga"><small>SNAGA</small><svg viewBox="0 0 210 118">
        <path d="M22 106A83 83 0 0 1 188 106" fill="none" stroke="rgba(31,47,74,.35)" stroke-width="18" stroke-linecap="round" pathLength="100"/>
        <path d="M22 106A83 83 0 0 1 188 106" fill="none" stroke="#4f8a5b" stroke-width="18" pathLength="100" stroke-dasharray="10 100" stroke-dashoffset="-90"/>
        <path class="ls-pw" d="M22 106A83 83 0 0 1 188 106" fill="none" stroke="#c06b2c" stroke-width="12" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100"/>
        <text class="ls-pt" x="105" y="100" text-anchor="middle" font-size="30" font-weight="800" fill="#1f2f4a">0%</text>
      </svg></div>
      <div class="ls-uputa"><span>Povuci Pahuljka prema dolje i pusti</span></div>
      <div class="ls-toast" role="status"></div>`;
    parent.appendChild(d);
    this.el = d;
    const $ = <T extends Element>(s: string) => d.querySelector(s) as T;
    this.knob = $('.ls-knob');
    this.fill = $('.ls-fill');
    this.pw = $('.ls-pw');
    this.pt = $('.ls-pt');
    this.toastEl = $('.ls-toast');
    this.kesB = $('.ls-kes b');
    this.zlEl = $('.ls-zl');
    $<HTMLButtonElement>('.ls-okr:not(.ls-na-mapu)').addEventListener('click', (e) => {
      e.stopPropagation();
      on.restart();
    });
    $<HTMLButtonElement>('.ls-na-mapu').addEventListener('click', (e) => {
      e.stopPropagation();
      on.map();
    });
  }

  /** Mjesta za zlatne kestenove (broj zlatnih na nivou). */
  setGoldenSlots(n: number): void {
    this.zlEl.innerHTML = KES(true).repeat(n);
    this.zlEl.hidden = n === 0;
    this.zl = [...this.zlEl.querySelectorAll('svg')];
    this.lastK = -1;
    this.lastG = -1;
  }

  /** Napredak 0–1 od starta do cilja. */
  progress(p: number): void {
    const pc = Math.round(p * 100);
    if (pc === this.lastP) return;
    this.lastP = pc;
    this.knob.textContent = `${pc}%`;
    this.knob.style.bottom = `calc(3px + ${p} * (100% - 6px))`;
    this.fill.style.height = `calc(${p} * (100% - 6px))`;
  }

  /** Broj kestenova i zlatnih kestenova; kad broj poraste, kratko poskoči. */
  chestnuts(k: number, gold: number): void {
    if (k !== this.lastK) {
      this.kesB.textContent = String(k);
      if (k > this.lastK && this.lastK >= 0) {
        this.kesB.classList.add('ls-skok');
        clearTimeout(this.bumpTimer);
        this.bumpTimer = window.setTimeout(() => this.kesB.classList.remove('ls-skok'), 150);
      }
      this.lastK = k;
    }
    if (gold !== this.lastG) {
      this.zl.forEach((z, i) => z.classList.toggle('ls-da', i < gold));
      this.lastG = gold;
    }
  }

  /** Snaga praćke 0–1; zeleno od 90 %. */
  power(p: number): void {
    const pc = Math.round(p * 100);
    if (pc === this.lastPower) return;
    this.lastPower = pc;
    this.pw.setAttribute('stroke-dasharray', `${(p * 100).toFixed(1)} 100`);
    this.pw.setAttribute('stroke', p >= 0.9 ? '#4f8a5b' : '#c06b2c');
    this.pt.textContent = `${pc}%`;
  }

  toast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('ls-vid');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('ls-vid'), 1300);
  }

  get hasPanel(): boolean {
    return this.panel !== null;
  }

  /**
   * Panel: naslov, zvjezdice (0 = bez), tekst, tabela (posljednji red je zbir ako `total`),
   * napomene (svaka u svom redu) i dugmad (prvo je sporedno ako ih je više).
   */
  showPanel(title: string, opts: {
    stars?: number;
    text?: string;
    rows?: [string, string][];
    total?: [string, string];
    notes?: { text: string; strong?: boolean }[];
    buttons: { label: string; onClick: () => void }[];
  }): void {
    this.hidePanel();
    const p = document.createElement('div');
    p.className = 'ls-panel';
    const el = (tag: string, cls: string, text = '') => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      e.textContent = text;
      return e;
    };
    const pin = el('div', 'ls-pin');
    pin.append(el('h3', '', title));
    if (opts.stars) {
      const z = el('div', 'ls-zvj');
      z.setAttribute('aria-label', `Zvjezdice: ${opts.stars} od 3`);
      z.innerHTML = [0, 1, 2].map((i) => STAR(i < opts.stars!)).join('');
      pin.append(z);
    }
    if (opts.text) pin.append(el('p', '', opts.text));
    if (opts.rows || opts.total) {
      const t = el('table', 'ls-bod');
      const row = ([a, b]: [string, string], cls = '') => {
        const tr = el('tr', cls);
        tr.append(el('td', '', a), el('td', '', b));
        t.append(tr);
      };
      opts.rows?.forEach((r) => row(r));
      if (opts.total) row(opts.total, 'ls-uk');
      pin.append(t);
    }
    opts.notes?.forEach((n, i) => pin.append(el('p', `${n.strong ? 'ls-rek' : 'ls-nap'}${i ? ' ls-dalje' : ''}`, n.text)));
    const dug = el('div', 'ls-dug');
    opts.buttons.forEach((b, i) => {
      const btn = el('button', opts.buttons.length > 1 && i === 0 ? 'ls-sek' : '', b.label);
      btn.addEventListener('click', b.onClick);
      dug.append(btn);
    });
    pin.append(dug);
    p.append(el('div', 'ls-cilim'), pin, el('div', 'ls-cilim'));
    this.el.appendChild(p);
    this.panel = p;
  }

  hidePanel(): void {
    this.panel?.remove();
    this.panel = null;
  }

  destroy(): void {
    clearTimeout(this.toastTimer);
    clearTimeout(this.bumpTimer);
    this.el.remove();
  }
}
