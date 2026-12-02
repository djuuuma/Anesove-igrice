/**
 * Mapa putovanja: izbor nivoa (odobren mockup `mockups/block-escape-mapa.html`). Jedna duga mapa
 * od vrta na dnu do svemira na vrhu; balon stoji kod prvog neriješenog nivoa.
 */
import { initialState } from '../logic/game';
import { firstUnsolved, isPlayable, toOpen, totalPoints, totalStars, type Progress } from '../logic/progress';
import { circ, line, path, rect, times } from './art';
import { boardSize, blockSvg, doorSvg, floorSvg, viewBox, wallsSvg } from './board';
import type { LevelEntry } from './GameView';
import { icon, starRow } from './icons';
import { ART, BALLOON, CLOUD, EMBLEMS, put } from './mapArt';
import { bottomOf, MAP_W, mapHeight, PER_WORLD, segment, stopPoints, TOP, trail, WORLD_H } from './mapLayout';
import type { World } from './themes';

export interface MapOptions {
  levels: LevelEntry[];
  designs: World[];
  reduced(): boolean;
  /** Tema stranice prati svijet koji se vidi. */
  onWorld(world: number): void;
  onPlay(index: number): void;
}

/** Mjesta za crteže: naizmjenično lijevo i desno, uvijek nasuprot krivine staze. */
const SLOTS: [number, number][] = [[94, 178], [282, 340], [94, 502], [282, 664], [94, 826], [282, 988]];
const GROUND = [['#86bd5a'], ['#49b2c6', '#e6fbfb', '#f1d49a'], ['#dcb987', '#b89465', '#f0d9ae'], ['#e2f1f8', '#b6d7e9', '#ffffff'], ['url(#be-sky)']];
const ROAD = [['#a8835a', '#ead3a4', ''], ['#5c3c21', '#b98a59', '#6d4428'], ['#80674b', '#c9bfb0', '#978a7b'], ['#8dbbd4', '#ffffff', ''], ['#3a4777', '#26305c', '#6f88c9']];
const rnd = (k: number) => { const v = Math.sin(k * 127.1) * 43758.5453; return v - Math.floor(v); };

export class MapView {
  readonly el: HTMLDivElement;
  private worlds: number;
  private pts: [number, number][];
  private total: number;
  private progress!: Progress;
  private ids: string[];
  private chosen = 0;
  private resumeId: string | null = null;
  private camera = 0;
  private run = 0;
  private here = -1;
  private toastTimer = 0;
  private scroll!: HTMLElement;
  private resize: ResizeObserver;

  constructor(host: HTMLElement, private readonly o: MapOptions) {
    this.worlds = Math.ceil(o.levels.length / PER_WORLD);
    this.pts = stopPoints(o.levels.length, this.worlds);
    this.total = mapHeight(this.worlds);
    this.ids = o.levels.map((l) => l.raw.id);
    this.el = document.createElement('div');
    this.el.className = 'be-map';
    this.el.innerHTML = `<div class="be-view">
        <div class="be-score be-num" data-score></div>
        <div class="be-scroll" tabindex="0" aria-label="Mapa nivoa"><div class="be-mapbox">${this.build()}</div></div>
        <div class="be-toast" role="status"></div>
        <div class="be-splash"></div>
      </div>
      <div class="be-panel"><div class="be-pick be-num" data-pick></div><nav class="be-dock" aria-label="Svjetovi">${Array.from({ length: this.worlds }, (_, w) => `<button data-world="${w}"></button>`).join('')}</nav></div>`;
    host.append(this.el);
    this.scroll = this.el.querySelector('.be-scroll')!;
    this.el.addEventListener('click', this.onClick);
    this.scroll.addEventListener('scroll', this.onScroll, { passive: true });
    for (const ev of ['pointerdown', 'wheel', 'touchstart']) this.scroll.addEventListener(ev, this.takeOver, { passive: true });
    this.resize = new ResizeObserver(() => this.layout());
    this.resize.observe(this.el);
  }

  destroy() {
    this.run++; this.camera++;
    this.resize.disconnect();
    window.clearTimeout(this.toastTimer);
    this.el.remove();
  }

  private unit() { return this.el.clientWidth / MAP_W || 1; }
  private layout() {
    const u = this.unit();
    this.el.style.setProperty('--u', `${u}px`);
    this.el.querySelector<HTMLElement>('.be-mapbox')!.style.height = `${this.total * u}px`;
    this.placeBalloon();
    this.onScroll();
  }

  // ---------- crtanje ----------
  private worldSvg(w: number) {
    const b = bottomOf(w, this.worlds), t = w === this.worlds - 1 ? 0 : b - WORLD_H;
    const edge = (d: number) => `M0 ${b + 30}V${t - d}Q70 ${t - 26 - d} 150 ${t - 4 - d}T290 ${t - 8 - d}T375 ${t - 12 - d}V${b + 30}Z`;
    const [ground] = GROUND[w], next = GROUND[w + 1];
    const ridge = w === 3 ? path(`M0 ${t}L48 ${t - 62}L92 ${t - 20}L150 ${t - 92}L214 ${t - 18}L270 ${t - 58}L330 ${t - 22}L375 ${t - 56}V${t + 40}H0Z`, '#8fb9d4') + path(`M48 ${t - 62}l-14 18 11 5 8-5 11 4ZM150 ${t - 92}l-20 31 15 6 9-8 13 8 10-7ZM270 ${t - 58}l-17 13 14 4 9-4 12 3Z`, '#fff') : '';
    let body = ridge + (next && w < 3 ? path(edge(26), next[1]) + path(edge(16), next[2]) : '') + (w === 4 ? rect(0, 0, MAP_W, b + 30, 0, ground) : path(edge(0), ground));
    // posip po tlu
    if (w === 0) for (let i = 0; i < 7; i++) body += path(`M0 ${b - i * 150}Q190 ${b - 60 - i * 150} 375 ${b - i * 150}v-70Q190 ${b - 130 - i * 150} 0 ${b - 70 - i * 150}Z`, '#92c866', 'opacity=".7"');
    const h = w === 4 ? WORLD_H + TOP : WORLD_H;
    for (let i = 0; i < [64, 44, 70, 46, 110][w]; i++) {
      const x = rnd(i + w * 300) * MAP_W, y = b - 12 - rnd(i * 3 + w * 700 + 9) * (h - 40), k = rnd(i * 7 + w);
      if (w === 0) body += k < 0.35 ? circ(x, y, 3.4, ['#fff6cf', '#f7c83f', '#f29bc0'][i % 3]) : line(`M${x} ${y}l-3-8m3 8l3-9`, '#5f983f', 2, 'stroke-linecap="round"');
      if (w === 1) body += `<g class="be-wave" style="animation-delay:-${(k * 5).toFixed(1)}s">${line(`M${x} ${y}q8-7 16 0t16 0`, '#a5e3ea', 3, 'stroke-linecap="round"')}</g>`;
      if (w === 2) body += rect(x, y, 14 + k * 12, 9 + k * 5, 5, i % 2 ? '#cfaa77' : '#e8cb9d');
      if (w === 3) body += k < 0.5 ? `<ellipse cx="${x}" cy="${y}" rx="${22 + k * 30}" ry="5" fill="#fff"/>` : circ(x, y, 2, '#a9cfe4');
      if (w === 4 && y < b - 260) body += circ(x, y, 0.8 + k * 1.5, k > 0.7 ? '#ffe2a8' : '#eaf1ff', i % 5 ? '' : `class="be-tw" style="animation-delay:-${(k * 3).toFixed(1)}s"`);
    }
    let glow = '', live = '';
    ART[w].forEach((art, i) => {
      const [x, up] = SLOTS[i], [a, g] = put(x, b - up, 1, art);
      body += a; glow += g;
    });
    if (w === 0) {
      glow += times(16, (i) => circ(rnd(i + 90) * MAP_W, b - 120 - rnd(i * 4) * 1000, 2.4, '#e9ff8a', `class="be-tw" style="animation-delay:-${(rnd(i) * 3).toFixed(1)}s"`));
      live = times(5, (i) => { const c = ['#f58bb0', '#ffd54a', '#8fb8ff'][i % 3]; return `<g class="be-flit" style="animation-delay:-${i * 1.4}s">${put(50 + rnd(i + 3) * 240, b - 260 - i * 200, 1, `<ellipse cx="-5" cy="0" rx="6" ry="8" fill="${c}" transform="rotate(-25)"/><ellipse cx="5" cy="0" rx="6" ry="8" fill="${c}" transform="rotate(25)"/>${line('M0-6V7', '#3c2b24', 2.5)}`)[0]}</g>`; });
    }
    if (w === 3) {
      glow += path(`M-10 ${t + 260}Q90 ${t + 130} 190 ${t + 220}T385 ${t + 120}V${t + 30}Q280 ${t + 120} 190 ${t + 90}T-10 ${t + 130}Z`, 'url(#be-aurora)', 'class="be-tw" style="animation-duration:7s"');
      live = times(44, (i) => circ(rnd(i + 40) * MAP_W, b - 40 - rnd(i * 5 + 2) * (WORLD_H - 60), 1.6 + rnd(i) * 2, '#fff', `class="be-snow" stroke="#8dbbd4" stroke-width=".6" style="animation-delay:-${(rnd(i + 8) * 9).toFixed(1)}s"`));
    }
    return { body: `<g class="be-w" data-w="${w}">${body}</g>`, glow, live: `<g class="be-w" data-w="${w}">${live}</g>` };
  }

  private build() {
    const all = Array.from({ length: this.worlds }, (_, w) => this.worldSvg(this.worlds - 1 - w)); // niži svijet prekriva rub višeg
    let roads = '';
    for (let w = this.worlds - 1; w >= 0; w--) {
      const d = trail(this.pts, w * PER_WORLD, Math.min(this.pts.length - 1, w * PER_WORLD + PER_WORLD)), [edge, fill, dash] = ROAD[w];
      roads += line(d, edge, 25, 'stroke-linecap="round"') + line(d, fill, 18, 'stroke-linecap="round"') + (dash ? line(d, dash, 18, `stroke-dasharray="${w === 2 ? '2 9' : w === 4 ? '3 13' : '2 7'}"`) : '');
    }
    const top = bottomOf(this.worlds - 1, this.worlds);
    let html = `<svg viewBox="0 0 ${MAP_W} ${this.total}" preserveAspectRatio="none" aria-hidden="true"><defs>
      <linearGradient id="be-sky" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${top}" y2="${top - 560}"><stop offset="0" stop-color="#b9dcf1"/><stop offset=".3" stop-color="#6f78c4"/><stop offset=".62" stop-color="#2d2a6b"/><stop offset="1" stop-color="#0c1026"/></linearGradient>
      <linearGradient id="be-dusk" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${top - 480}" y2="${top}"><stop offset="0" stop-color="#0c1538" stop-opacity="0"/><stop offset="1" stop-color="#0c1538" stop-opacity=".66"/></linearGradient>
      <linearGradient id="be-aurora" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#5dffc0" stop-opacity=".1"/><stop offset=".4" stop-color="#5dffc0" stop-opacity=".6"/><stop offset=".75" stop-color="#9c8bff" stop-opacity=".6"/><stop offset="1" stop-color="#ff8bd8" stop-opacity=".2"/></linearGradient></defs>
      ${all.map((x) => x.body).join('')}${roads}
      <rect class="be-night" x="0" y="${top - 480}" width="${MAP_W}" height="${this.total}" fill="url(#be-dusk)"/>
      <g class="be-glow">${all.map((x) => x.glow).join('')}</g>${all.map((x) => x.live).join('')}
      <path data-done-back fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".75"/><path data-done fill="none" stroke="#f0a500" stroke-width="5" stroke-linecap="round"/>
      <g transform="translate(187 ${TOP - 62})"><circle r="46" fill="#ffd54a" opacity=".2"/><circle r="34" fill="#ffd54a"/><path d="m0-25 7 15 17 2-12 12 3 17-15-8-15 8 3-17-12-12 17-2Z" fill="#7a4b00"/></g>
      <path data-probe fill="none"/></svg>`;
    this.pts.forEach(([x, y], n) => { html += `<button class="be-stop be-num" data-n="${n}" style="left:calc(${x.toFixed(1)} * var(--u));top:calc(${y} * var(--u))"></button>`; });
    const puffs = (left: boolean) => `<svg viewBox="0 0 375 250" preserveAspectRatio="none" aria-hidden="true">${times(6, (i) => `<path d="${CLOUD}" transform="translate(${(left ? -50 : 150) + (i % 2) * 85} ${18 + i * 24}) scale(${1.7 + (i % 3) * 0.2})" opacity="${0.86 + (i % 2) * 0.12}"/>`)}</svg>`;
    for (let w = 0; w < this.worlds; w++) {
      const last = w === this.worlds - 1;
      html += `<div class="be-sign" data-w="${w}" style="top:calc(${bottomOf(w, this.worlds) - 118} * var(--u))">${EMBLEMS[w]}<div></div></div>`;
      if (w) html += `<div class="be-fog" data-w="${w}" style="top:calc(${last ? 0 : bottomOf(w + 1, this.worlds) - 30} * var(--u));height:calc(${(last ? WORLD_H + TOP : WORLD_H + 30) - 22} * var(--u))"><i></i>${puffs(true)}${puffs(false)}</div>`;
    }
    html += `<div class="be-balloon">${BALLOON}</div><div class="be-drift">${times(10, (i) => `<svg viewBox="0 0 110 60" style="top:calc(${i * 560 + 1900} * var(--u));${i % 2 ? 'right' : 'left'}:calc(-62 * var(--u))"><path d="${CLOUD}"/></svg>`)}</div>`;
    return html;
  }

  // ---------- stanje ----------
  /** Prikaži napredak. `from` = prvi neriješen nivo prije igre (za let balona). */
  show(progress: Progress, opts: { from?: number; resumeId?: string | null; select?: number } = {}) {
    const prevOpen = this.progress ? this.openWorlds(this.progress) : null;
    this.progress = progress;
    this.resumeId = opts.resumeId ?? null;
    const first = Math.min(firstUnsolved(progress, this.ids), this.ids.length - 1);
    const resumeIndex = this.resumeId ? this.ids.indexOf(this.resumeId) : -1;
    this.chosen = opts.select ?? (resumeIndex >= 0 ? resumeIndex : first);
    const opened = prevOpen ? this.openWorlds(progress).filter((w) => !prevOpen.includes(w)) : [];
    this.run++;
    this.render(opened);
    requestAnimationFrame(() => {
      this.layout();
      const from = opts.from;
      if (from !== undefined && from < first && !this.o.reduced()) void this.celebrate(from, first, opened);
      else { this.placeBalloon(); this.jump(this.pts[this.chosen][1]); }
    });
  }

  private openWorlds(p: Progress) {
    return Array.from({ length: this.worlds }, (_, w) => w).filter((w) => toOpen(p, this.ids, w * PER_WORLD) === 0);
  }

  private render(holdClosed: number[] = []) {
    const p = this.progress, first = firstUnsolved(p, this.ids);
    this.el.querySelectorAll<HTMLButtonElement>('.be-stop').forEach((el) => {
      const n = Number(el.dataset.n), e = this.o.levels[n], best = p.levels[e.raw.id], open = !best && isPlayable(p, this.ids, n);
      const w = this.o.designs[e.world], cell: [number, number][] = [[0, 0]];
      el.className = `be-stop be-num ${best ? 'be-done' : open ? 'be-open' : 'be-locked'} ${n === first ? 'be-now' : ''} ${n === this.chosen ? 'be-sel' : ''}`;
      el.tabIndex = best || open ? 0 : -1;
      el.setAttribute('aria-disabled', String(!best && !open));
      el.setAttribute('aria-label', `Nivo ${n + 1}, ${best ? `${best.stars} od 3 zvjezdice` : open ? 'otvoren' : 'zaključan'}`);
      const K = best || open ? w.K[(['crvena', 'narandzasta', 'zuta', 'zelena', 'tirkizna', 'plava', 'ljubicasta'] as const)[n % 7]] : w.wallK;
      const html = `<svg viewBox="0 0 100 100" aria-hidden="true">${w.block(cell, K, cell)}</svg><span>${!best && !open ? icon('kvaka') : ''}${n + 1}${best ? `<i class="be-stars">${starRow(best.stars)}</i>` : ''}</span>`;
      if ((el as HTMLElement & { _h?: string })._h !== html) { (el as HTMLElement & { _h?: string })._h = html; el.innerHTML = html; }
    });
    const d = trail(this.pts, 0, Math.min(first, this.pts.length - 1));
    this.el.querySelectorAll('[data-done],[data-done-back]').forEach((x) => x.setAttribute('d', d));
    this.el.querySelectorAll<HTMLElement>('.be-fog').forEach((f) => { const w = Number(f.dataset.w); f.classList.toggle('be-clear', toOpen(p, this.ids, w * PER_WORLD) === 0 && !holdClosed.includes(w)); });
    this.el.querySelectorAll<HTMLElement>('.be-sign').forEach((s) => {
      const w = Number(s.dataset.w), left = toOpen(p, this.ids, w * PER_WORLD), done = this.ids.slice(w * PER_WORLD, w * PER_WORLD + PER_WORLD).filter((id) => p.levels[id]).length;
      s.lastElementChild!.innerHTML = `<b>${this.o.designs[w].name}</b><small class="be-num">${left || holdClosed.includes(w) ? `Još ${Math.max(1, left)} do otvaranja` : `${w * PER_WORLD + 1}–${w * PER_WORLD + PER_WORLD}, riješeno ${done}`}</small>`;
    });
    this.el.querySelector('[data-score]')!.innerHTML = `<span>Ukupno ${totalPoints(p, this.ids).toLocaleString('bs')}</span><span>${icon('zvijezda')}${totalStars(p, this.ids)} / ${this.ids.length * 3}</span>`;
    this.el.querySelectorAll<HTMLButtonElement>('.be-dock button').forEach((btn) => {
      const w = Number(btn.dataset.world), shut = toOpen(p, this.ids, w * PER_WORLD) > 0 || holdClosed.includes(w);
      const done = this.ids.slice(w * PER_WORLD, w * PER_WORLD + PER_WORLD).filter((id) => p.levels[id]).length / PER_WORLD, len = 2 * Math.PI * 22;
      btn.className = shut ? 'be-shut' : '';
      btn.setAttribute('aria-label', this.o.designs[w].name + (shut ? ', zaključano' : ''));
      const ring = `<circle r="22" fill="none" stroke="#ffc933" stroke-width="3.5" stroke-dasharray="${done * len} ${len}" transform="rotate(-90)"/></svg>`;
      btn.innerHTML = EMBLEMS[w].replace('</svg>', done ? ring : '</svg>') + (shut ? `<span class="be-lock">${icon('kvaka')}</span>` : '');
    });
    this.renderPick();
  }

  private renderPick() {
    const n = this.chosen, e = this.o.levels[n], best = this.progress.levels[e.raw.id], w = this.o.designs[e.world];
    const s = initialState(e.level), [W, H] = boardSize(e.level);
    const preview = `<svg viewBox="${viewBox(e.level)}" width="${(60 * W) / Math.max(W, H)}" height="${(64 * H) / Math.max(W, H)}" aria-hidden="true">${floorSvg(e.level, s, w)}${wallsSvg(e.level, s, w)}${s.pos.map((p, i) => (p ? `<g transform="translate(${p[1] * 100} ${p[0] * 100})">${blockSvg(e.level, s, i, w)}</g>` : '')).join('')}${e.level.doors.map((_, i) => doorSvg(e.level, s, i, w)).join('')}</svg>`;
    const label = this.resumeId === e.raw.id ? 'Nastavi' : best ? 'Ponovi' : 'Igraj';
    this.el.querySelector('[data-pick]')!.innerHTML = `<div class="be-prev">${preview}</div><div class="be-pinfo"><b>Nivo ${n + 1}</b>${best ? `<span class="be-stars" role="img" aria-label="${best.stars} od 3 zvjezdice">${starRow(best.stars)}</span><small>Najbolje ${best.points}</small>` : `<small>${w.name}</small>`}</div><button class="be-play" data-play>${label}</button>`;
  }

  // ---------- kamera i balon ----------
  private takeOver = () => { this.camera++; };
  private targetFor(y: number) { const s = this.scroll; return Math.max(0, Math.min(s.scrollHeight - s.clientHeight, y * this.unit() - s.clientHeight * 0.56)); }
  private jump(y: number) { this.camera++; this.scroll.scrollTop = this.targetFor(y); this.onScroll(); }
  private pan(y: number, ms: number): Promise<void> {
    const me = ++this.camera, s = this.scroll, from = s.scrollTop, to = this.targetFor(y), t0 = performance.now();
    if (this.o.reduced() || Math.abs(to - from) < 2) { this.jump(y); return Promise.resolve(); }
    return new Promise((done) => {
      const step = () => {
        if (me !== this.camera) return done();
        const t = Math.min(1, (performance.now() - t0) / ms), e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        s.scrollTop = from + (to - from) * e;
        if (t < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  }
  private balloonTo(x: number, y: number) {
    const u = this.unit();
    this.el.querySelector<HTMLElement>('.be-balloon')!.style.transform = `translate(${(x - 23) * u}px, ${(y - 80) * u}px)`;
  }
  private placeBalloon() {
    if (!this.progress) return;
    const first = firstUnsolved(this.progress, this.ids);
    this.balloonTo(...this.pts[Math.min(first, this.pts.length - 1)]);
  }
  private fly(from: number, me: number): Promise<void> {
    const p = this.el.querySelector<SVGPathElement>('[data-probe]')!;
    p.setAttribute('d', `M${this.pts[from].join(' ')}${segment(this.pts, from)}`);
    const len = p.getTotalLength(), ms = Math.max(800, len * 6), t0 = performance.now();
    return new Promise((done) => {
      const step = () => {
        if (me !== this.run) return done();
        const t = Math.min(1, (performance.now() - t0) / ms), e = t * t * (3 - 2 * t), q = p.getPointAtLength(len * e);
        this.balloonTo(q.x, q.y - Math.sin(Math.PI * t) * 26);
        if (t < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  }
  private wait(ms: number) { return new Promise((r) => window.setTimeout(r, ms)); }

  private burst(n: number) {
    const [x, y] = this.pts[n], u = this.unit(), box = this.el.querySelector('.be-mapbox')!;
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('div'), a = (i / 14) * Math.PI * 2, r = 46 + rnd(i) * 34;
      s.className = 'be-spark';
      s.style.cssText = `left:${x * u}px;top:${y * u}px`;
      s.innerHTML = icon('zvijezda');
      box.append(s);
      s.animate([{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotate(200deg) scale(1.2)`, opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(a) * r * 1.2}px,${Math.sin(a) * r * 1.2 + 24}px) scale(.3)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.1,.7,.3,1)' }).finished.then(() => s.remove(), () => s.remove());
    }
  }

  private async splash(svg: string, title: string, text: string, me: number) {
    const el = this.el.querySelector<HTMLElement>('.be-splash')!;
    el.innerHTML = `${svg}<b>${title}</b><span>${text}</span>`;
    el.style.display = 'flex';
    el.animate([{ opacity: 0 }, { opacity: 1 }], 300);
    el.firstElementChild?.animate([{ transform: 'scale(.2) rotate(-40deg)' }, { transform: 'scale(1.15) rotate(5deg)', offset: 0.7 }, { transform: 'none' }], { duration: 750, easing: 'ease-out' });
    await this.wait(1900);
    if (me === this.run) await el.animate([{ opacity: 1 }, { opacity: 0 }], 350).finished.catch(() => undefined);
    el.style.display = 'none';
  }

  /** Poslije riješenog nivoa: zvjezdice, let balona, otvaranje svijeta i dolazak u novi. */
  private async celebrate(from: number, to: number, opened: number[]) {
    const me = this.run, last = this.pts.length - 1;
    this.balloonTo(...this.pts[Math.min(from, last)]);
    this.jump(this.pts[Math.min(from, last)][1]);
    this.burst(Math.min(from, last));
    await this.wait(400);
    for (let n = from; n < Math.min(to, last) && me === this.run; n++) {
      await Promise.all([this.fly(n, me), this.pan(this.pts[n + 1][1], 900)]);
    }
    if (me !== this.run) return;
    if (to > last) {
      this.render();
      await this.splash(BALLOON, 'Kraj puta!', 'Svih 100 nivoa je riješeno.', me);
      return;
    }
    for (const w of opened) {
      await this.pan(bottomOf(w, this.worlds) - 130, 1400);
      if (me !== this.run) return;
      this.render(); // oblaci se raziđu
      await this.wait(2200);
      if (me !== this.run) return;
      await this.pan(this.pts[this.chosen][1], 1200);
    }
    this.render();
    const wFrom = Math.floor(from / PER_WORLD), wTo = Math.floor(to / PER_WORLD);
    if (wTo !== wFrom) await this.splash(EMBLEMS[wTo], this.o.designs[wTo].name, `Nivoi ${wTo * PER_WORLD + 1}–${wTo * PER_WORLD + PER_WORLD}`, me);
  }

  private onScroll = () => {
    const u = this.unit(), mid = (this.scroll.scrollTop + this.scroll.clientHeight / 2) / u;
    const w = Math.min(this.worlds - 1, Math.max(0, Math.floor((this.total - mid) / WORLD_H)));
    this.el.querySelector<HTMLElement>('.be-drift')!.style.transform = `translateY(${-this.scroll.scrollTop * 0.22}px)`;
    this.el.querySelectorAll<SVGGElement>('.be-w').forEach((g) => g.classList.toggle('be-live', Math.abs(Number(g.dataset.w) - (this.total - mid) / WORLD_H + 0.5) < 1.05));
    if (w !== this.here) {
      this.here = w;
      this.o.onWorld(w);
      this.el.querySelectorAll<HTMLButtonElement>('.be-dock button').forEach((b) => b.setAttribute('aria-current', String(Number(b.dataset.world) === w)));
    }
  };

  private toast(text: string) {
    window.clearTimeout(this.toastTimer);
    const t = this.el.querySelector<HTMLElement>('.be-toast')!;
    t.textContent = text;
    t.classList.add('be-on');
    this.toastTimer = window.setTimeout(() => t.classList.remove('be-on'), 2400);
  }

  private onClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const stop = target.closest<HTMLElement>('.be-stop');
    if (stop) {
      const n = Number(stop.dataset.n);
      if (!isPlayable(this.progress, this.ids, n)) {
        if (!this.o.reduced()) stop.animate([0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 320);
        this.toast('Prvo riješi jedan od otvorenih nivoa.');
        return;
      }
      if (n === this.chosen) { this.o.onPlay(n); return; } // drugi dodir iste stanice otvara nivo
      this.chosen = n;
      this.render();
      return;
    }
    if (target.closest('[data-play]')) { this.o.onPlay(this.chosen); return; }
    const dock = target.closest<HTMLElement>('[data-world]');
    if (dock) {
      const w = Number(dock.dataset.world), first = firstUnsolved(this.progress, this.ids);
      this.run++;
      this.placeBalloon();
      void this.pan(Math.floor(first / PER_WORLD) === w ? this.pts[Math.min(first, this.pts.length - 1)][1] : bottomOf(w, this.worlds) - 170, 1100);
    }
  };

  /** Mjesto stanice na ekranu (za otvaranje nivoa iz nje). */
  stopCenter(n: number): [number, number] | null {
    const el = this.el.querySelector(`.be-stop[data-n="${n}"]`), view = this.el.querySelector('.be-view');
    if (!el || !view) return null;
    const r = el.getBoundingClientRect(), v = view.getBoundingClientRect();
    return [r.left + r.width / 2, Math.min(v.bottom, Math.max(v.top, r.top + r.height / 2))];
  }
}
