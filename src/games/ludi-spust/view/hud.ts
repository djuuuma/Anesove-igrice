import { CILIM_TIME, DUPLO_TIME, MAGNET_TIME, RAKETA_TIME } from '../logic/constants';
import { POWER_TYPES, type PowerType } from '../logic/level';
import type { RideState } from '../logic/ride';
import { kmIkona } from './ikone';

/**
 * HUD preko 3D prikaza: marke, brzina, aktivna pojačanja, ponovni start, traka napretka, snaga
 * praćke, uputa, poruke i paneli.
 */

const RESTART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.5v5h-5"/></svg>';
const STAR = (on: boolean) => `<svg viewBox="0 0 24 24"><path d="M12 2.2l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.2l-6 3.3 1.3-6.7-5-4.6 6.8-.8z" fill="${on ? '#d3a23a' : 'rgba(31,47,74,.15)'}" stroke="${on ? '#8f4a1c' : 'rgba(31,47,74,.3)'}" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const MAPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/></svg>';
const FLAG = '<svg viewBox="0 0 34 34"><rect x="3" y="2" width="2.5" height="31" rx="1" fill="#1f2f4a"/><rect x="5" y="3" width="26" height="16" fill="#1f2f4a"/><path d="M18 4.5l9 6.5-9 6.5-9-6.5z" fill="#7d1f2c"/><path d="M18 8l4.2 3-4.2 3-4.2-3z" fill="#d3a23a"/><path d="M5 3h3l-3 3zM31 3h-3l3 3zM5 19h3l-3-3zM31 19h-3l3-3z" fill="#efe3c8"/></svg>';

/** Ikone pojačanja (24×24, iste boje kao predmeti na stazi). */
const POJ_IKONA: Record<PowerType, string> = {
  magnet: '<path d="M4 4h5v8a3 3 0 0 0 6 0V4h5v8a8 8 0 0 1-16 0z" fill="#d23a45"/><path d="M4 4h5v4H4zM15 4h5v4h-5z" fill="#eef0f2"/>',
  stit: '<path d="M12 1.8c2.6 1.7 5.4 2.3 8.4 2.2v7.6c0 5-3.3 8.4-8.4 10.6-5.1-2.2-8.4-5.6-8.4-10.6V4c3 .1 5.8-.5 8.4-2.2z" fill="#d3a23a"/><path d="M12 4c2 1.2 4.2 1.8 6.5 1.8v5.8c0 3.9-2.5 6.6-6.5 8.5-4-1.9-6.5-4.6-6.5-8.5V5.8C7.8 5.8 10 5.2 12 4z" fill="#2b7a9b"/><path d="M12 6.8l3.6 4.9-3.6 4.9-3.6-4.9z" fill="#efe3c8"/><path d="M12 9.2l1.8 2.5-1.8 2.5-1.8-2.5z" fill="#7d1f2c"/>',
  raketa: '<path d="M12 1.5c2.8 2 4 5 4 8.5v5H8v-5c0-3.5 1.2-6.5 4-8.5z" fill="#efe3c8"/><path d="M12 1.5c1.7 1.2 2.8 2.8 3.4 4.7H8.6C9.2 4.3 10.3 2.7 12 1.5z" fill="#d23a45"/><path d="M8 10.5L4.5 14.5V17L8 15zM16 10.5l3.5 4V17L16 15z" fill="#d23a45"/><circle cx="12" cy="10" r="1.8" fill="#2b7a9b"/><path d="M9 16h6l-3 6.5z" fill="#f2a03a"/>',
  duplo: '<circle cx="12" cy="12" r="10" fill="#d3a23a"/><circle cx="12" cy="12" r="7.8" fill="#7d1f2c"/><text x="12" y="16.2" text-anchor="middle" font-size="11.5" font-weight="800" fill="#efe3c8">2×</text>',
  cilim: '<path d="M7.5 5.5h13l-4 13H1z" fill="#efe3c8"/><path d="M8.5 6.8h10.2l-3.3 10.4H3.7z" fill="#a52a3a"/><path d="M10 8.3h6.6L14.3 15.7H6z" fill="#1f2f4a"/><path d="M11.7 9l3 2.800-4.2 3.300-2.600-2.7z" fill="#d3a23a"/><path d="M3 21c3-1.3 5 .7 8 0s4.500-1.5 7-.5" fill="none" stroke="#efe3c8" stroke-width="1.3" stroke-linecap="round"/>',
};
/** Koliko sekundi traje koje pojačanje (štit traje do prvog udarca). */
const POJ_TRAJE: Record<PowerType, number> = {
  magnet: MAGNET_TIME, stit: 0, raketa: RAKETA_TIME, duplo: DUPLO_TIME, cilim: CILIM_TIME,
};
/** Pred kraj ikona pojačanja treperi (s). */
const POJ_KRAJ = 1.5;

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
  private brzEl: HTMLElement;
  private lastV = -1;
  private poj = {} as Record<PowerType, { el: HTMLElement; ring: SVGElement; on: boolean; q: number; kraj: boolean }>;

  constructor(parent: HTMLElement, on: { restart(): void; map(): void }) {
    const d = document.createElement('div');
    d.className = 'ls-hud';
    d.innerHTML = `
      <div class="ls-kes" aria-label="Marke">${kmIkona(false)}<b>0</b><span class="ls-zl"></span></div>
      <div class="ls-lijevo"><div class="ls-brz"><b>0</b> km/h</div><div class="ls-poj">${POWER_TYPES.map((p) => `<div class="ls-p ls-p-${p}" hidden><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" class="ls-trag"/><circle cx="22" cy="22" r="19" class="ls-prst" pathLength="100"/><svg x="9" y="9" width="26" height="26" viewBox="0 0 24 24">${POJ_IKONA[p]}</svg></svg></div>`).join('')}</div></div>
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
    this.brzEl = $('.ls-brz b');
    for (const p of POWER_TYPES) {
      const e = $<HTMLElement>(`.ls-p-${p}`);
      this.poj[p] = { el: e, ring: e.querySelector('.ls-prst')!, on: false, q: -1, kraj: false };
    }
    $<HTMLButtonElement>('.ls-okr:not(.ls-na-mapu)').addEventListener('click', (e) => {
      e.stopPropagation();
      on.restart();
    });
    $<HTMLButtonElement>('.ls-na-mapu').addEventListener('click', (e) => {
      e.stopPropagation();
      on.map();
    });
  }

  /** Mjesta za kovanice od 2 KM (koliko ih je na nivou). */
  setGoldenSlots(n: number): void {
    this.zlEl.innerHTML = kmIkona(true).repeat(n);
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

  /** Broj kovanica od 1 KM i od 2 KM; kad broj poraste, kratko poskoči. */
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

  /** Brzina vožnje (m/s) kao km/h. */
  brzina(v: number): void {
    const k = Math.round(Math.max(0, v) * 3.6);
    if (k === this.lastV) return;
    this.lastV = k;
    this.brzEl.textContent = String(k);
  }

  /** Aktivna pojačanja: ikona s obručem koji se prazni; novo dođe na dno niza, pred kraj treperi. */
  pojacanja(c: RideState): void {
    for (const p of POWER_TYPES) {
      const o = this.poj[p], ost = c[p], on = ost > 0;
      if (on !== o.on) {
        o.on = on;
        o.el.hidden = !on;
        if (on) o.el.parentElement!.append(o.el);
      }
      if (!on) continue;
      const q = POJ_TRAJE[p] ? Math.round((ost / POJ_TRAJE[p]) * 100) : 100;
      if (q !== o.q) {
        o.q = q;
        o.ring.setAttribute('stroke-dasharray', `${q} 100`);
      }
      const kraj = POJ_TRAJE[p] > 0 && ost < POJ_KRAJ;
      if (kraj !== o.kraj) {
        o.kraj = kraj;
        o.el.classList.toggle('ls-istice', kraj);
      }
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
   * marke koje idu u garažu (nisu bodovi), napomene (svaka u svom redu) i dugmad (prvo je sporedno ako ih je više).
   */
  showPanel(title: string, opts: {
    stars?: number;
    text?: string;
    rows?: [string, string][];
    total?: [string, string];
    garaza?: { iznos: number; dodatno: string };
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
    if (opts.garaza) {
      const g = el('div', 'ls-gar');
      g.innerHTML = kmIkona(false);
      const t = el('span', '', 'U garažu');
      if (opts.garaza.dodatno) t.append(el('small', '', opts.garaza.dodatno));
      g.append(t, el('b', '', `+${opts.garaza.iznos} KM`));
      pin.append(g);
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
