import { LEVELS, WORLD_NAMES } from '../levels';
import { isOpen, totalStars, type Progress } from '../logic/progress';
import { kmIkona } from './ikone';
import { rng } from './util3d';

/** Pet svjetova po deset nivoa (plan §4); mjesta bez nivoa (ako ih ikad bude) su zaključani krugovi. */
const WORLDS = WORLD_NAMES;
const SLOTS = 50;
const W = 375;
const H = 1800;
const px = (t: number) => 187 + 108 * Math.sin(t * Math.PI * 10);
const py = (t: number) => 1760 - t * 1720;
/** Donja ivica pojasa svijeta `k` (0 = Mahala na dnu). */
const yb = (k: number) => 1760 - 344 * k;
const STAR = 'M0-12l3.5 7.4 8.1.9-6 5.5 1.6 8L0 5.8l-7.2 4 1.6-8-6-5.5 8.1-.9z';
const SANKE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 15h15a3 3 0 0 0 3-3"/><path d="M5 15l-1 3h15"/><path d="M8 15v-4h8v4"/></svg>';

/** Pozadina mape (pojasevi svjetova, kuće, most, žičara, bob-staza) se ne mijenja, pa se pravi jednom. */
let background = '';

function drawBackground(): string {
  if (background) return background;
  const r = rng(99);
  const bands: [string, string][] = [['#f3d2b3', '#e9e2d8'], ['#bcdcee', '#e6eef2'], ['#b97a6c', '#e8b98f'], ['#38557a', '#c99b5c'], ['#0a1120', '#22365a']];
  let s = '<defs><pattern id="ls-cil" width="28" height="14" patternUnits="userSpaceOnUse"><rect width="28" height="14" fill="#1f2f4a"/><path d="M14 1L26 7L14 13L2 7Z" fill="#7d1f2c"/><path d="M14 4L20 7L14 10L8 7Z" fill="#d3a23a"/><path d="M0 0H4L0 4ZM28 0H24L28 4ZM0 14H4L0 10ZM28 14H24L28 10Z" fill="#efe3c8"/></pattern>';
  bands.forEach(([a, b], i) => { s += `<linearGradient id="ls-b${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`; });
  s += '</defs>';
  bands.forEach((_, i) => {
    const top = i === 4 ? 0 : yb(i + 1), bot = i === 0 ? H : yb(i);
    s += `<rect x="0" y="${top}" width="${W}" height="${bot - top}" fill="url(#ls-b${i})"/>`;
  });
  const far = (x: number, y: number) => {
    for (let t = 0; t <= 1; t += 0.005) if (Math.abs(py(t) - y) < 40 && Math.abs(px(t) - x) < 52) return false;
    return true;
  };
  const scatter = (n: number, y0: number, y1: number, fn: (x: number, y: number) => string) => {
    for (let k = 0, tries = 0; k < n && tries++ < 600;) {
      const x = 16 + r() * 343, y = y0 + r() * (y1 - y0);
      if (far(x, y)) { s += fn(x, y); k++; }
    }
  };
  const f = (v: number) => v.toFixed(1);
  // Mahala: kuće s krovovima pod snijegom i džamija
  scatter(18, yb(1) + 40, yb(0) + 20, (x, y) => `<g transform="translate(${f(x)} ${f(y)})"><rect x="-9" y="-12" width="18" height="12" fill="${r() < 0.5 ? '#f4efe6' : '#e9dcc6'}"/><path d="M-11-12H11L6-21H-6Z" fill="#5b4636"/><path d="M-8-15H8L6-21H-6Z" fill="#fbfaf6"/><rect x="-3" y="-8" width="4" height="4" fill="#f5cf86"/></g>`);
  s += '<g transform="translate(320 1540)"><rect x="-3" y="-60" width="6" height="60" fill="#f3f0ea"/><rect x="-5" y="-46" width="10" height="3" fill="#f3f0ea"/><path d="M-4-60H4L0-76Z" fill="#6c7a80"/><path d="M-30 0A20 20 0 0 1 10 0Z" fill="#7c8b8d"/></g>';
  // Čaršija: dućani i kupole
  scatter(14, yb(2) + 40, yb(1) - 10, (x, y) => `<g transform="translate(${f(x)} ${f(y)})"><rect x="-12" y="-10" width="24" height="10" fill="#d8cbb5"/><path d="M-14-10H14L10-16H-10Z" fill="#7a5a45"/><rect x="-9" y="-8" width="8" height="5" fill="#f5cf86"/></g>`);
  for (const [x, y] of [[50, 1180], [330, 1300]]) s += `<g transform="translate(${x} ${y})"><path d="M-22 0A22 22 0 0 1 22 0Z" fill="#76848c"/><rect x="-26" y="0" width="52" height="12" fill="#d8cbb5"/><rect x="26" y="-52" width="5" height="64" fill="#f3f0ea"/><path d="M25-52H32L28.5-66Z" fill="#6c7a80"/></g>`;
  // Stari most: rijeka pod ledom i kameni luk
  const ry = 900, bx = px((1760 - ry) / 1720);
  s += `<rect x="0" y="${ry - 26}" width="${W}" height="52" fill="#5c8492"/><path d="M0 ${ry - 8}H375M0 ${ry + 10}H375" stroke="#8fb3c0" stroke-width="2" stroke-dasharray="18 14"/>`;
  s += `<path d="M${f(bx - 60)} ${ry + 26}Q${f(bx)} ${ry - 70} ${f(bx + 60)} ${ry + 26}L${f(bx + 48)} ${ry + 26}Q${f(bx)} ${ry - 44} ${f(bx - 48)} ${ry + 26}Z" fill="#c9b9a1"/><path d="M${f(bx - 64)} ${ry - 14}Q${f(bx)} ${ry - 54} ${f(bx + 64)} ${ry - 14}" stroke="#b5a48b" stroke-width="10" fill="none"/>`;
  scatter(12, yb(3) + 40, yb(2) - 10, (x, y) => (Math.abs(y - ry) < 44 ? '' : `<g transform="translate(${f(x)} ${f(y)})"><rect x="-8" y="-11" width="16" height="11" fill="#c9b29c"/><path d="M-10-11H10L0-20Z" fill="#7b6a5c"/><path d="M-6-14H6L0-20Z" fill="#f6eee8"/></g>`));
  // Planina: četinari i žičara
  scatter(34, yb(4) + 30, yb(3) - 10, (x, y) => `<g transform="translate(${f(x)} ${f(y)})"><path d="M-8 0H8L0-22Z" fill="#2f5d4a"/><path d="M-4-10H4L0-22Z" fill="#fbfaf6"/></g>`);
  s += '<path d="M10 700L365 420" stroke="#2b2f36" stroke-width="2"/>';
  for (const k of [0.2, 0.5, 0.8]) s += `<g transform="translate(${f(10 + 355 * k)} ${f(700 - 280 * k)})"><path d="M0 0V8" stroke="#2b2f36" stroke-width="2"/><rect x="-8" y="8" width="16" height="12" rx="3" fill="#7d1f2c"/><rect x="-5" y="11" width="10" height="5" fill="#f5cf86"/></g>`;
  // Bob-staza: zvijezde, mjesec, betonsko korito s grafitima i lampioni
  for (let i = 0; i < 60; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * 360)}" r="${(0.6 + r() * 1.3).toFixed(2)}" fill="#fff8e6" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
  s += '<circle cx="320" cy="70" r="20" fill="#f4ecd6"/><circle cx="328" cy="64" r="17" fill="#0a1120"/>';
  const bob = 'M-10 240C80 150 140 330 230 240S330 120 390 170';
  s += `<path d="${bob}" stroke="#959da6" stroke-width="30" fill="none"/><path d="${bob}" stroke="#7fa6c3" stroke-width="16" fill="none"/>`;
  for (const [x, y, c] of [[40, 204, '#d3a23a'], [120, 262, '#c0392b'], [205, 258, '#3aa0a0'], [300, 168, '#8e5aa8']] as const) s += `<path d="M${x - 9} ${y}l7-6 9 4 -4 7z" fill="${c}"/>`;
  for (const [x, y] of [[90, 320], [260, 300], [340, 230]]) s += `<circle cx="${x}" cy="${y}" r="14" fill="#f08c46" opacity=".25"/><ellipse cx="${x}" cy="${y}" rx="5" ry="7" fill="#e0763a"/>`;
  // staza kroz sve svjetove
  let d = '';
  for (let t = 0; t <= 1.0001; t += 0.004) d += (d ? 'L' : 'M') + f(px(t)) + ' ' + f(py(t));
  s += `<path d="${d}" stroke="#fbfaf6" stroke-width="30" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#a6cde1" stroke-width="20" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#fbfaf6" stroke-width="2" fill="none" stroke-dasharray="6 10" opacity=".8"/>`;
  WORLDS.forEach((n, i) => {
    s += `<g transform="translate(84 ${f(py(0.2 * i + 0.05))})"><rect x="-74" y="-15" width="148" height="30" rx="6" fill="url(#ls-cil)"/><rect x="-60" y="-12" width="120" height="24" rx="12" fill="#efe3c8"/><text y="6" text-anchor="middle" font-size="14" font-weight="800" fill="#7d1f2c">${i + 1} · ${n}</text></g>`;
  });
  background = s;
  return s;
}

/** Nivo na kojem igrač „stoji“: prvi otvoreni koji još nije završen (ili posljednji napravljeni). */
export function currentLevel(p: Progress, ids: readonly string[]): number {
  const i = ids.findIndex((id) => !(id in p.levels));
  return i < 0 ? ids.length - 1 : i;
}

/** Mapa svjetova: jedna staza od mahale gore do bob-staze, nivoi kao krugovi uz nju, ★ ispod. */
export class MapScreen {
  readonly el: HTMLDivElement;
  private karta: HTMLDivElement;
  private zv: HTMLElement;
  private kes: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer = 0;
  private ids: string[] = LEVELS.map((l) => l.id);
  private p: Progress | null = null;

  constructor(parent: HTMLElement, private on: { play(i: number): void; locked(): void; garage(): void }) {
    const d = document.createElement('div');
    d.className = 'ls-ekran ls-mapa';
    d.hidden = true;
    d.innerHTML = `<div class="ls-zag"><b>Mapa</b><span class="ls-val ls-zv"></span><span class="ls-val">${kmIkona(false)}<span class="ls-k"></span></span>
      <button class="ls-zag-btn" aria-label="Garaža">${SANKE}<span>Garaža</span></button></div>
      <div class="ls-cilim"></div><div class="ls-karta"></div><div class="ls-toast" role="status"></div>`;
    parent.appendChild(d);
    this.el = d;
    this.karta = d.querySelector('.ls-karta')!;
    this.zv = d.querySelector('.ls-zv')!;
    this.kes = d.querySelector('.ls-k')!;
    this.toastEl = d.querySelector('.ls-toast')!;
    d.querySelector('.ls-zag-btn')!.addEventListener('click', () => on.garage());
    this.karta.addEventListener('click', this.onClick);
    this.karta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') this.onClick(e);
    });
  }

  show(p: Progress): void {
    this.p = p;
    const ids = this.ids, cur = currentLevel(p, ids);
    this.zv.textContent = `★ ${totalStars(p, ids)}/${ids.length * 3}`;
    this.kes.textContent = p.kest.toLocaleString('bs');
    let s = `<svg viewBox="0 0 ${W} ${H}" font-family="inherit" aria-label="Mapa nivoa">${drawBackground()}`;
    for (let i = 0; i < SLOTS; i++) {
      const t = (i + 0.5) / SLOTS, x = px(t).toFixed(1), y = py(t).toFixed(1);
      const best = i < ids.length ? p.levels[ids[i]] : undefined;
      const open = i < ids.length && isOpen(p, ids, ids[i]);
      const label = i >= ids.length ? `Nivo ${i + 1}, stiže uskoro` : !open ? `Nivo ${i + 1}, zaključan`
        : best ? `Nivo ${i + 1}, ${best.stars} od 3 zvjezdice` : `Nivo ${i + 1}, igraj`;
      s += `<g class="ls-nv${open ? ' ls-otv' : ''}" data-i="${i}" role="button" tabindex="${open ? 0 : -1}" aria-label="${label}">`;
      if (i === cur) {
        s += `<circle class="ls-puls" cx="${x}" cy="${y}" r="20" fill="none" stroke="#d3a23a" stroke-width="4"/><circle cx="${x}" cy="${y}" r="20" fill="#7d1f2c" stroke="#efe3c8" stroke-width="3"/><text x="${x}" y="${+y + 6}" text-anchor="middle" font-size="17" font-weight="800" fill="#efe3c8">${i + 1}</text>`;
        s += `<g transform="translate(${+x + 4} ${+y - 22})"><rect x="0" y="-34" width="3" height="34" fill="#1f2f4a"/><rect x="3" y="-33" width="26" height="15" fill="url(#ls-cil)"/></g>`;
      } else {
        const lit = open;
        s += `<circle cx="${x}" cy="${y}" r="15" fill="${lit ? '#1f2f4a' : 'rgba(31,47,74,.28)'}" stroke="${lit ? '#d3a23a' : 'rgba(239,227,200,.7)'}" stroke-width="2.5"/><text x="${x}" y="${+y + 5}" text-anchor="middle" font-size="13" font-weight="800" fill="${lit ? '#efe3c8' : 'rgba(239,227,200,.85)'}">${i + 1}</text>`;
      }
      if (best) {
        for (let k = 0; k < 3; k++) {
          const on = k < best.stars;
          s += `<path transform="translate(${(+x - 13 + k * 13).toFixed(1)} ${(+y + 22 + (i === cur ? 6 : 0)).toFixed(1)}) scale(.42)" d="${STAR}" fill="${on ? '#d3a23a' : 'rgba(31,47,74,.25)'}" stroke="#8f4a1c" stroke-width="${on ? 1.5 : 0}"/>`;
        }
      }
      s += '</g>';
    }
    this.karta.innerHTML = s + '</svg>';
    this.el.hidden = false;
    // pomjeri mapu da trenutni nivo bude malo ispod sredine
    const scale = this.karta.querySelector('svg')!.getBoundingClientRect().width / W;
    this.karta.scrollTop = py((cur + 0.5) / SLOTS) * scale - this.karta.clientHeight * 0.55;
  }

  hide(): void {
    this.el.hidden = true;
  }

  private onClick = (e: Event): void => {
    const g = (e.target as Element).closest<SVGGElement>('[data-i]');
    if (!g || !this.p) return;
    e.preventDefault();
    const i = Number(g.dataset.i);
    if (i < this.ids.length && isOpen(this.p, this.ids, this.ids[i])) {
      this.on.play(i);
      return;
    }
    this.on.locked();
    this.toast(i >= this.ids.length ? 'Ovaj nivo stiže uskoro' : 'Prvo završi prethodni nivo');
  };

  private toast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('ls-vid');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('ls-vid'), 1400);
  }

  destroy(): void {
    clearTimeout(this.toastTimer);
    this.el.remove();
  }
}
