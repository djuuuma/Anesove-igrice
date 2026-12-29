/**
 * Ekran jednog nivoa: tabla, prevlačenje, sat, poništavanje, savjet, pauza i završna kartica.
 * Stanje partije je uvijek `state`; prikaz se pravi iz njega.
 */
import { applyMove, blockIndex, exitedCount, initialState, isOpen, isSolved, replay } from '../logic/game';
import type { Level, Move, Pos, RawLevel, State } from '../logic/types';
import { parseRun, serializeRun } from '../logic/run';
import type { Savjet } from '../logic/savjet';
import { HINTS_PER_TRY, levelResult, type LevelResult } from '../logic/score';
import type { LevelBest } from '../logic/progress';
import { line, outline } from './art';
import { blockSvg, doorSvg, floorSvg, MARGIN, outward, viewBox, wallsSvg, boardSize } from './board';
import { dragFrame, type DragFrame } from './drag';
import { icon, starRow } from './icons';
import { TrazilacSavjeta } from './savjeti';
import type { BeSound } from './sounds';
import type { World } from './themes';

export interface LevelEntry {
  raw: RawLevel;
  level: Level;
  hash: string;
  index: number;
  world: number;
}

export interface SolvedInfo {
  total: number;
  /** Bodovi i zvjezdice nivoa su bolji nego prije (ili je nivo riješen prvi put). */
  improved: boolean;
  firstTime: boolean;
  best: LevelBest;
}

export interface GameViewOptions {
  entry: LevelEntry;
  design: World;
  /** Dizajn sljedećeg nivoa kad je on u drugom svijetu (najava na kraju). Pita se poslije rješenja. */
  nextWorld(): World | null;
  /** Da li se sljedeći nivo može igrati. Pita se poslije rješenja. */
  hasNext(): boolean;
  savedRun: string | null;
  hint: string | null;
  /** Indeks zadnjeg nivoa igre (za „Kraj putovanja“). */
  lastIndex: number;
  sound: BeSound;
  vibrate(ms: number): void;
  reduced(): boolean;
  onSaveRun(text: string | null): void;
  onSolved(result: LevelResult, activeMs: number): SolvedInfo;
  onMap(): void;
  onNext(): void;
}

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const same = (a: Pos, b: Pos) => a[0] === b[0] && a[1] === b[1];
const ofMoves = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'potez' : 'poteza');

/** Poruka „Tražim savjet“ se pokaže tek ako traženje potraje duže od ovoga (ms); obično traje par ms. */
const HINT_WAIT_MS = 250;

interface Drag { pointerId: number; i: number; start: Pos; grab: [number, number]; frame: DragFrame; moved: boolean }

export class GameView {
  readonly el: HTMLDivElement;
  private level: Level;
  private state: State;
  private moves: Move[] = [];
  private madeMoves = 0;
  private activeMs = 0;
  private runningSince: number | null = null;
  private started = false;
  private finished = false;
  private paused = false;
  private busy = false;
  private drag: Drag | null = null;
  /** Iskorišteni savjeti u ovom pokušaju. */
  private hints = 0;
  /** Potez iz savjeta koji se vidi na tabli; nestaje sa sljedećim potezom. */
  private tip: Move | null = null;
  private hinting = false;
  private readonly finder = new TrazilacSavjeta();
  /** Savjet „vrati tablu“ čeka potvrdu. */
  private back: Extract<Savjet, { t: 'nazad' }> | null = null;
  private svg!: SVGSVGElement;
  private stage!: HTMLElement;
  private timer = 0;
  private resize: ResizeObserver;

  constructor(host: HTMLElement, private readonly o: GameViewOptions) {
    this.level = o.entry.level;
    this.state = initialState(this.level);
    const saved = parseRun(o.savedRun, this.level, o.entry.hash);
    if (saved) {
      this.state = saved.state;
      this.moves = saved.run.moves;
      this.madeMoves = saved.run.madeMoves;
      this.activeMs = saved.run.activeMs;
      this.hints = saved.run.hints ?? 0;
      this.started = this.madeMoves > 0;
    }
    this.el = document.createElement('div');
    this.el.className = 'be-game';
    this.el.innerHTML = `
      <div class="be-hud">
        <button class="be-btn be-sq" data-act="map" aria-label="Mapa nivoa">${icon('nivoi')}</button>
        <div class="be-lvl"><b>Nivo ${o.entry.index + 1}</b><span class="be-num" data-moves></span></div>
        <div class="be-clock be-num" data-clock aria-live="off"></div>
        <button class="be-btn be-sq" data-act="pause" aria-label="Pauza">${icon('pauza')}</button>
      </div>
      <div class="be-stage" role="application" aria-label="Tabla: prevuci blok kroz vrata njegove boje">
        <svg viewBox="${viewBox(this.level)}" preserveAspectRatio="xMidYMid meet"></svg>
        ${o.hint ? `<p class="be-hint">${o.hint}</p>` : ''}
      </div>
      <div class="be-tools">
        <button class="be-btn" data-act="undo">${icon('ponisti')}Poništi</button>
        <button class="be-btn be-tipbtn" data-act="hint">${icon('savjet')}Savjet<span class="be-badge be-num" data-hints aria-hidden="true"></span></button>
        <div class="be-out be-num" data-out></div>
        <button class="be-btn" data-act="restart">${icon('nova')}Ispočetka</button>
      </div>
      <div class="be-layer" data-layer hidden></div>`;
    host.append(this.el);
    this.stage = this.el.querySelector('.be-stage')!;
    this.svg = this.stage.querySelector('svg')!;
    this.el.addEventListener('click', this.onClick);
    this.svg.addEventListener('pointerdown', this.onDown);
    this.svg.addEventListener('pointermove', this.onMove);
    this.svg.addEventListener('pointerup', this.onUp);
    this.svg.addEventListener('pointercancel', this.onCancel);
    this.svg.addEventListener('lostpointercapture', this.onCancel);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resize = new ResizeObserver(() => { this.onCancel(); this.fit(); });
    this.resize.observe(this.stage);
    this.render();
    this.fit();
    this.timer = window.setInterval(() => this.hud(), 250);
    if (this.started) this.resume();
  }

  destroy() {
    this.saveRun();
    window.clearInterval(this.timer);
    this.resize.disconnect();
    this.finder.ugasi();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.el.remove();
  }

  // ---------- vrijeme ----------
  private playedMs() { return this.activeMs + (this.runningSince === null ? 0 : performance.now() - this.runningSince); }
  private resume() { if (this.started && !this.finished && !this.paused && this.runningSince === null && document.visibilityState !== 'hidden') this.runningSince = performance.now(); }
  private halt() { this.activeMs = this.playedMs(); this.runningSince = null; }
  private onVisibility = () => {
    if (document.visibilityState === 'hidden') { this.onCancel(); this.halt(); this.saveRun(); } else this.resume();
  };

  private saveRun() {
    if (this.finished) return;
    if (!this.started && !this.moves.length && !this.hints) return;
    this.o.onSaveRun(serializeRun({ levelId: this.level.id, levelHash: this.o.entry.hash, moves: this.moves, madeMoves: this.madeMoves, activeMs: Math.round(this.playedMs()), hints: this.hints }));
  }

  // ---------- prikaz ----------
  private fit() {
    const [W, H] = boardSize(this.level), w = this.stage.clientWidth, h = this.stage.clientHeight;
    if (!w || !h) return;
    const k = Math.min(w / W, h / H);
    this.svg.setAttribute('width', String(Math.floor(W * k)));
    this.svg.setAttribute('height', String(Math.floor(H * k)));
  }

  private render() {
    const l = this.level, s = this.state, w = this.o.design;
    const clip = `be-blocks-${l.id}`;
    let blocks = '';
    s.pos.forEach((p, i) => { if (p) blocks += `<g class="be-block${this.tip?.block === l.blocks[i].id ? ' be-tip' : ''}" data-i="${i}" transform="translate(${p[1] * 100} ${p[0] * 100})">${blockSvg(l, s, i, w)}</g>`; });
    this.svg.innerHTML = `${floorSvg(l, s, w)}${wallsSvg(l, s, w)}<clipPath id="${clip}"><rect x="-36" y="-36" width="${l.cols * 100 + 72}" height="${l.rows * 100 + 72}"/></clipPath><g clip-path="url(#${clip})">${blocks}</g>${this.ghostSvg()}${l.doors.map((_, i) => doorSvg(l, s, i, w)).join('')}`;
    if (this.tip?.t === 'exit') this.svg.querySelector(`.be-door[data-door="${this.tip.door}"]`)?.classList.add('be-tipdoor');
    this.hud();
  }

  /** Isprekidan obris mjesta na koje savjet vodi blok (za izlazak: polje prije vrata). */
  private ghostSvg(): string {
    const m = this.tip, i = m ? blockIndex(this.level, m.block) : -1, p = i >= 0 ? this.state.pos[i] : null;
    if (!m || !p) return '';
    const to = m.t === 'move' ? m.to : m.from;
    if (same(to, p)) return '';
    const d = outline(this.level.blocks[i].shape, 9, 16);
    return `<g class="be-ghost" transform="translate(${to[1] * 100} ${to[0] * 100})">${line(d, '#241d18', 13)}${line(d, '#fffdf6', 7, 'stroke-dasharray="22 14"')}</g>`;
  }

  /**
   * Kratka poruka na vrhu ili dnu table (`low`); nestaje kad igrač uhvati blok ili poslije
   * nekoliko sekundi, da ne pokriva vrata.
   */
  private say(text: string, low = false) {
    this.el.querySelector('.be-hint')?.remove();
    const p = document.createElement('p');
    p.className = low ? 'be-hint be-low' : 'be-hint';
    p.setAttribute('role', 'status');
    p.textContent = text;
    this.stage.append(p);
    window.setTimeout(() => p.remove(), 5000);
  }

  private hud() {
    const l = this.level, left = l.timeSec - this.playedMs() / 1000;
    const clock = this.el.querySelector<HTMLElement>('[data-clock]')!;
    if (left <= 0 && !this.finished) {
      clock.classList.add('be-over');
      clock.innerHTML = `<span>Bez sata<br>najviše ${icon('zvijezda', 'be-on')}</span>`;
    } else {
      clock.classList.remove('be-over');
      clock.classList.toggle('be-hurry', this.started && left < 10 && !this.finished);
      clock.innerHTML = `${icon('sat')}${mmss(Math.max(0, Math.ceil(left)))}`;
    }
    clock.setAttribute('aria-label', left <= 0 ? 'Vrijeme je isteklo, nivo vrijedi najviše jednu zvjezdicu' : `Preostalo vrijeme ${mmss(Math.max(0, Math.ceil(left)))}`);
    this.el.querySelector('[data-moves]')!.textContent = `Potezi ${this.madeMoves} / cilj ${l.targetMoves}`;
    this.el.querySelector('[data-out]')!.innerHTML = `${exitedCount(this.state)} / ${l.blocks.length}<small>vani</small>`;
    this.el.querySelector<HTMLButtonElement>('[data-act="undo"]')!.disabled = !this.moves.length || this.finished;
    const tips = HINTS_PER_TRY - this.hints, hint = this.el.querySelector<HTMLButtonElement>('[data-act="hint"]')!;
    hint.disabled = !tips || this.finished || this.hinting;
    hint.setAttribute('aria-label', tips ? `Savjet, preostalo ${tips}` : 'Savjet, nema više u ovom pokušaju');
    this.el.querySelector('[data-hints]')!.textContent = String(tips);
  }

  // ---------- unos ----------
  private toCell(e: PointerEvent): [number, number] {
    const r = this.svg.getBoundingClientRect(), [W, H] = boardSize(this.level);
    return [((e.clientY - r.top) / r.height) * H / 100 - MARGIN / 100, ((e.clientX - r.left) / r.width) * W / 100 - MARGIN / 100];
  }

  /** Blok pod prstom, ili najbliži do pola polja. */
  private blockAt(cell: [number, number]): number {
    let best = -1, bestD = 0.75;
    this.state.pos.forEach((p, i) => {
      if (!p) return;
      for (const [dr, dc] of this.level.blocks[i].shape) {
        const d = Math.max(Math.abs(cell[0] - (p[0] + dr + 0.5)), Math.abs(cell[1] - (p[1] + dc + 0.5)));
        if (d < bestD) { bestD = d; best = i; }
      }
    });
    return best;
  }

  private onDown = (e: PointerEvent) => {
    this.o.sound.unlock();
    if (this.drag || this.busy || this.finished || this.paused || !e.isPrimary) return;
    const cell = this.toCell(e), i = this.blockAt(cell);
    if (i < 0) return;
    const p = this.state.pos[i]!;
    try { this.svg.setPointerCapture(e.pointerId); } catch { /* prst je već pušten; prevlačenje i dalje radi bez hvatanja */ }
    this.drag = { pointerId: e.pointerId, i, start: p, grab: [cell[0] - p[0], cell[1] - p[1]], frame: { cur: p, view: [p[0], p[1]], canExit: [], exit: null }, moved: false };
    this.el.querySelector('.be-hint')?.remove();
    this.blockEl(i)?.classList.add('be-held');
    e.preventDefault();
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    const cell = this.toCell(e), want: [number, number] = [cell[0] - d.grab[0], cell[1] - d.grab[1]];
    const before = d.frame.cur, f = dragFrame(this.level, this.state, d.i, before, want);
    d.frame = f;
    if (!same(f.cur, before)) { d.moved = true; this.o.sound.step(); }
    this.blockEl(d.i)?.setAttribute('transform', `translate(${f.view[1] * 100} ${f.view[0] * 100})`);
    this.svg.querySelectorAll('.be-door').forEach((g) => g.classList.toggle('be-lit', f.canExit.includes(Number((g as SVGElement).dataset.door))));
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    this.drag = null;
    const f = d.frame, id = this.level.blocks[d.i].id;
    let move: Move | null = null;
    if (f.exit !== null) move = { t: 'exit', block: id, from: f.cur, door: f.exit };
    else if (!same(f.cur, d.start)) move = { t: 'move', block: id, to: f.cur };
    if (!move) { this.snapBack(d.i); return; }
    void this.play(move, f.view);
  };

  private onCancel = () => {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.snapBack(d.i);
  };

  private snapBack(i: number) {
    const p = this.state.pos[i];
    const g = this.blockEl(i);
    g?.classList.remove('be-held');
    if (p) g?.setAttribute('transform', `translate(${p[1] * 100} ${p[0] * 100})`);
    this.svg.querySelectorAll('.be-lit').forEach((x) => x.classList.remove('be-lit'));
  }

  private blockEl(i: number) { return this.svg.querySelector<SVGGElement>(`.be-block[data-i="${i}"]`); }

  private anim(el: Element | null, frames: Keyframe[], ms: number) {
    if (!el || this.o.reduced()) return Promise.resolve();
    return el.animate(frames, { duration: ms, easing: 'ease-in', fill: 'forwards' }).finished.then(() => undefined, () => undefined);
  }

  private async play(move: Move, view: [number, number]) {
    const before = this.state, next = applyMove(this.level, before, move);
    if (!next) { this.render(); return; }
    if (!this.started) { this.started = true; this.resume(); }
    this.busy = true;
    this.tip = null;
    this.state = next;
    this.moves.push(move);
    this.madeMoves++;
    const i = this.level.blocks.findIndex((b) => b.id === move.block);
    if (move.t === 'exit') {
      const [or, oc] = outward(this.level, move.door);
      this.o.sound.exit();
      this.o.vibrate(15);
      await this.anim(this.blockEl(i), [{ transform: `translate(${view[1] * 100}px, ${view[0] * 100}px)`, opacity: 1 }, { transform: `translate(${(view[1] + oc * 2.2) * 100}px, ${(view[0] + or * 2.2) * 100}px)`, opacity: 0.2 }], 220);
      const opened = this.level.barriers.filter((b) => !isOpen(this.level, before, b) && isOpen(this.level, next, b));
      if (opened.length) {
        this.o.sound.open();
        await Promise.all(opened.map((b) => this.anim(this.svg.querySelector(`.be-wall[data-id="${b.id}"]`), [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.9)' }], 260)));
      }
    }
    this.render();
    if (move.t === 'move' && before.colors[i] !== next.colors[i]) {
      this.o.sound.paint();
      const g = this.blockEl(i)?.firstElementChild;
      if (g) (g as SVGGElement).style.transformBox = 'fill-box';
      void this.anim(g ?? null, [{ opacity: 0.35 }, { opacity: 1 }], 320);
    }
    this.busy = false;
    if (isSolved(this.state)) this.finish();
    else this.saveRun();
  }

  // ---------- dugmad ----------
  private onClick = (e: MouseEvent) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (!act) return;
    this.o.sound.unlock();
    if (act === 'map') { this.onCancel(); this.halt(); this.saveRun(); this.o.onMap(); }
    if (act === 'pause') this.pause();
    if (act === 'resume') this.unpause();
    if (act === 'undo') this.undo();
    if (act === 'hint') void this.askHint();
    if (act === 'hint-back') { this.closeLayer(); this.resume(); this.hintBack(); }
    if (act === 'restart') this.askRestart();
    if (act === 'restart-yes') { this.closeLayer(); this.restart(); }
    if (act === 'close') { this.back = null; this.closeLayer(); this.resume(); }
    if (act === 'again') { this.closeLayer(); this.restart(); }
    if (act === 'next') this.o.onNext();
    if (act === 'map-end') this.o.onMap();
  };

  private undo() {
    if (!this.moves.length || this.busy || this.finished || this.drag) return;
    this.moves.pop();
    this.tip = null;
    this.state = replay(this.level, this.moves) ?? initialState(this.level);
    this.render();
    this.saveRun();
  }

  // ---------- savjet ----------
  /** Traženje ide u Web Workeru (`savjeti.ts`), pa se za to vrijeme može normalno igrati. */
  private async askHint() {
    if (this.hinting || this.busy || this.drag || this.finished || this.paused || this.hints >= HINTS_PER_TRY) return;
    this.hinting = true;
    this.hud();
    const asked = this.state;
    let waiting = false;
    const wait = window.setTimeout(() => { waiting = true; this.say('Tražim savjet…'); }, HINT_WAIT_MS);
    const h = await this.finder.pitaj({ level: this.level, hash: this.o.entry.hash, moves: this.moves, state: asked });
    window.clearTimeout(wait);
    if (waiting) this.el.querySelector('.be-hint')?.remove();
    this.hinting = false;
    if (this.finished || !this.el.isConnected) return;
    this.hud();
    if (!h) { this.say('Savjet se nije učitao. Provjeri internet i pokušaj ponovo.'); return; }
    // Dok se tražilo, igrač je mogao nastaviti: takav savjet se ne pokazuje i ne troši.
    if (this.state !== asked) { this.say('Tabla se promijenila. Pritisni „Savjet“ ponovo.'); return; }
    if (this.drag || this.paused || this.layerOpen()) return;
    if (h.t === 'nema') { this.say('Za ovu tablu savjet nije dostupan.'); return; }
    if (h.t === 'potez') { this.showTip(h.move); return; }
    // Odavde rješenje nije nađeno (npr. blok je izašao kroz pogrešna šarena vrata): nudi se povratak.
    this.back = h;
    this.halt();
    const n = this.moves.length - h.keep, where = h.keep ? `za ${n} ${ofMoves(n)} nazad` : 'na početak';
    this.layer(`<div class="be-card" role="dialog" aria-modal="true" aria-labelledby="be-tip-t"><h3 id="be-tip-t">Savjet</h3><p>Odavde savjet ne vidi put do kraja. Vratiti tablu ${where} i pokazati kako dalje?</p><div class="be-two"><button class="be-sec" data-act="close">Odustani</button><button class="be-main" data-act="hint-back">Vrati</button></div></div>`, '[data-act="close"]');
  }

  private hintBack() {
    const h = this.back;
    this.back = null;
    if (!h || this.finished) return;
    this.moves = this.moves.slice(0, h.keep);
    this.state = replay(this.level, this.moves) ?? initialState(this.level);
    this.showTip(h.move);
  }

  /** Savjet se troši tek kad se potez pokaže. */
  private showTip(move: Move) {
    this.hints++;
    this.tip = move;
    this.render();
    const l = this.level, i = blockIndex(l, move.block), p = this.state.pos[i]!;
    // poruka ide na suprotnu stranu od bloka i cilja (vrata ili isprekidanog mjesta)
    const door = move.t === 'exit' ? l.doors[move.door] : null;
    const target = move.t === 'move' ? move.to[0] : door!.side === 'up' ? -1 : door!.side === 'down' ? l.rows : door!.cells[0][0];
    const low = (p[0] + target) / 2 < (l.rows - 1) / 2;
    this.say(move.t === 'move' ? 'Savjet: povuci označeni blok na isprekidano mjesto.'
      : same(p, move.from) ? 'Savjet: izvedi označeni blok kroz osvijetljena vrata.'
        : 'Savjet: povuci označeni blok do isprekidanog mjesta i kroz osvijetljena vrata.', low);
    this.saveRun();
  }

  private restart() {
    this.state = initialState(this.level);
    this.moves = [];
    this.madeMoves = 0;
    this.hints = 0;
    this.tip = null;
    this.back = null;
    this.activeMs = 0;
    this.runningSince = null;
    this.started = false;
    this.finished = false;
    this.o.onSaveRun(null);
    this.render();
  }

  private layer(html: string, focus = '[data-act]') {
    const layer = this.el.querySelector<HTMLElement>('[data-layer]')!;
    layer.innerHTML = html;
    layer.hidden = false;
    layer.querySelector<HTMLElement>(focus)?.focus();
  }

  private layerOpen() { return !this.el.querySelector<HTMLElement>('[data-layer]')!.hidden; }

  private closeLayer() {
    const layer = this.el.querySelector<HTMLElement>('[data-layer]')!;
    layer.hidden = true;
    layer.innerHTML = '';
    this.el.classList.remove('be-paused');
  }

  private pause() {
    if (this.finished) return;
    this.onCancel();
    this.halt();
    this.paused = true;
    this.saveRun();
    this.el.classList.add('be-paused'); // tabla se sakrije dok sat stoji
    this.layer(`<div class="be-card" role="dialog" aria-modal="true" aria-labelledby="be-pause-t"><h3 id="be-pause-t">Pauza</h3><p>Tabla je sakrivena dok sat stoji.</p><button class="be-main" data-act="resume">${icon('igraj')}Nastavi</button></div>`);
  }

  private unpause() {
    this.paused = false;
    this.closeLayer();
    this.resume();
    this.el.querySelector<HTMLElement>('[data-act="pause"]')?.focus();
  }

  private askRestart() {
    if (!this.madeMoves) { this.restart(); return; }
    this.halt();
    this.layer(`<div class="be-card" role="dialog" aria-modal="true" aria-labelledby="be-rs-t"><h3 id="be-rs-t">Ispočetka?</h3><p>Tabla, vrijeme i potezi se vraćaju na početak.</p><div class="be-two"><button class="be-sec" data-act="close">Odustani</button><button class="be-main" data-act="restart-yes">Ispočetka</button></div></div>`, '[data-act="close"]');
  }

  // ---------- kraj ----------
  private finish() {
    this.halt();
    this.finished = true;
    this.o.onSaveRun(null);
    const ms = Math.round(this.activeMs), result = levelResult(this.level, ms, this.madeMoves, this.hints);
    const info = this.o.onSolved(result, ms);
    this.o.sound.win();
    this.o.vibrate(40);
    this.hud();
    const goal = (ok: boolean, label: string, val: string) => `<li>${icon(ok ? 'da' : 'ne', ok ? 'be-yes' : 'be-no')}<span>${label}</span><span class="be-num">${val}</span></li>`;
    const nw = this.o.nextWorld(), hasNext = this.o.hasNext(), last = this.o.entry.index === this.o.lastIndex;
    const teaser = nw && hasNext ? `<div class="be-teaser"><small>Slijedi novi svijet</small><b>${nw.name}</b></div>` : '';
    window.setTimeout(() => this.layer(`<div class="be-card be-end" role="dialog" aria-modal="true" aria-labelledby="be-end-t">
      <h3 id="be-end-t">${last ? 'Kraj putovanja!' : 'Svi su vani!'}</h3>
      <div class="be-bigstars" role="img" aria-label="${result.stars} od 3 zvjezdice">${starRow(result.stars)}</div>
      <ul class="be-goals">${goal(true, `Nivo ${this.o.entry.index + 1} riješen`, `${this.level.blocks.length} / ${this.level.blocks.length}`)}${goal(result.inTime, 'Vrijeme', `${mmss(ms / 1000)} / ${mmss(this.level.timeSec)}`)}${goal(result.onTarget, 'Potezi', `${this.madeMoves} / ${this.level.targetMoves}`)}${this.hints ? goal(false, 'Bez savjeta', `${this.hints} ${this.hints === 1 ? 'savjet' : 'savjeta'}`) : ''}</ul>
      <div class="be-sum be-num"><div><small>Bodovi nivoa</small><strong>${result.points}</strong>${info.improved && !info.firstTime ? '<em>Bolje nego prije!</em>' : ''}</div><div><small>Ukupno</small><strong>${info.total.toLocaleString('bs')}</strong></div></div>
      ${teaser}
      ${hasNext ? `<button class="be-main" data-act="next">${icon('igraj')}Sljedeći nivo</button>` : ''}
      <div class="be-two"><button class="be-sec" data-act="again">${icon('nova')}Ponovo</button><button class="be-sec" data-act="map-end">${icon('nivoi')}Mapa</button></div>
    </div>`), this.o.reduced() ? 0 : 450);
  }
}
