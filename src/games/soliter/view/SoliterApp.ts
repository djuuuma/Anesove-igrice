import { iconSvg } from '../../../lib/icons';
import type { GameContext } from '../../types';
import { CARD_COUNT, rankOf } from '../logic/cards';
import {
  applyMove,
  autoFinishMoves,
  bestMove,
  canAutoFinish,
  deal,
  hasAnyMove,
  isWon,
  moveTo,
  type Move,
  type Source,
  type State,
  type Target,
} from '../logic/game';
import { parseRun, replay, serializeRun } from '../logic/run';
import { scoreOf, type Score } from '../logic/score';
import { createCard, suitSvg } from './cardView';
import { computeLayout, hitTest, overlap, type Hit, type Layout, type Rect } from './layout';
import { SoliterSound } from './sounds';

const DRAG_THRESHOLD = 6;
const MOVE_MS = 220;
const DEAL_MS = 260;
const DEAL_STEP_MS = 24;
const FINISH_STEP_MS = 75;
const WIN_CARD_DELAY_MS = 900;
const DIALOG_GUARD_MS = 350;
const CONFETTI = ['#ff4f7b', '#ffd23f', '#1fdc8a', '#2f7bff', '#b06bff'];

/** Rekord i nedovršena partija se pamte posebno za svakog igrača (i za gosta). */
const bestKey = (playerId: string | null) => `soliter.best.${playerId ?? 'gost'}`;
const runKey = (playerId: string | null) => `soliter.run.${playerId ?? 'gost'}`;

function readItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeItem(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* privatni prozor, puna memorija i sl. — tada se samo ne pamti */
  }
}

function readBest(key: string): number {
  const v = Number(readItem(key));
  return Number.isSafeInteger(v) && v > 0 ? v : 0;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const formatTime = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

interface Drag {
  pointerId: number;
  hit: Hit;
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  moving: boolean;
}

export class SoliterApp {
  private root: HTMLDivElement;
  private main: HTMLElement;
  private stage: HTMLElement;
  private fx: HTMLElement;
  private overlay: HTMLElement;
  private stuckEl: HTMLElement;
  private bestEl: HTMLElement;
  private scoreEl: HTMLElement;
  private timeEl: HTMLElement;
  private undoBtn: HTMLButtonElement;
  private finishBtn: HTMLButtonElement;
  private cardEls: HTMLDivElement[] = [];
  private slotEls: { key: string; el: HTMLElement }[] = [];
  private ro: ResizeObserver;
  private clock: number;
  private sound: SoliterSound;
  private bestKey: string;
  private runKey: string;

  // Partija. `state` je uvijek tačno; `shown` je ono što je nacrtano (kasni samo na kraju).
  private seed = 0;
  private moves: Move[] = [];
  private undos = 0;
  private state: State = deal(0);
  private shown: State = this.state;
  private layout: Layout | null = null;
  private activeMs = 0;
  private activeSince: number | null = null;
  private best: number;
  private bestAtStart = 0;
  private ended = false;
  /** Probno stanje iz konzole: ne čuva se i nikad se ne šalje launcheru. */
  private debug = false;

  private drag: Drag | null = null;
  private zTimer = 0;
  private endTimers: number[] = [];
  private showResult: (() => void) | null = null;
  private returnFocus: HTMLElement | null = null;

  constructor(
    container: HTMLElement,
    private ctx: GameContext,
  ) {
    this.bestKey = bestKey(ctx.playerId);
    this.runKey = runKey(ctx.playerId);
    this.best = Math.max(ctx.bestScore ?? 0, readBest(this.bestKey));
    this.sound = new SoliterSound(ctx.soundOn);

    this.root = document.createElement('div');
    this.root.className = 'sol';
    this.root.innerHTML = `
      <div class="sol-main">
        <div class="sol-hud">
          <div><span>Rekord</span><b data-el="best"></b></div>
          <div class="sol-score"><span>Bodovi</span><b data-el="score"></b></div>
          <div><span>Vrijeme</span><b data-el="time"></b></div>
        </div>
        <div class="sol-stage"></div>
        <div class="sol-stuck" role="status" hidden>
          <span>Nema više poteza.</span>
          <button type="button" data-act="undo">Poništi</button>
          <button type="button" data-act="new" aria-label="Nova igra">Nova</button>
        </div>
        <div class="sol-tools">
          <button type="button" data-act="undo" data-el="undo" aria-label="Poništi potez">${iconSvg('ponisti')} <span>Poništi</span></button>
          <button type="button" data-act="finish" data-el="finish" class="sol-finish" hidden><span>Završi</span></button>
          <button type="button" data-act="new" aria-label="Nova igra">${iconSvg('nova')} <span>Nova</span></button>
          <button type="button" data-act="help" aria-label="Pravila i bodovanje">?</button>
        </div>
      </div>
      <div class="sol-fx" aria-hidden="true"></div>
      <div class="sol-over" hidden></div>`;
    container.appendChild(this.root);

    const el = <T extends HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;
    this.main = el('.sol-main');
    this.stage = el('.sol-stage');
    this.fx = el('.sol-fx');
    this.overlay = el('.sol-over');
    this.stuckEl = el('.sol-stuck');
    this.bestEl = el('[data-el="best"]');
    this.scoreEl = el('[data-el="score"]');
    this.timeEl = el('[data-el="time"]');
    this.undoBtn = el('[data-el="undo"]');
    this.finishBtn = el('[data-el="finish"]');

    this.buildTable();
    this.main.addEventListener('click', this.onButton);
    this.stage.addEventListener('pointerdown', this.onDown);
    this.stage.addEventListener('pointermove', this.onMove);
    this.stage.addEventListener('pointerup', this.onUp);
    this.stage.addEventListener('pointercancel', this.onCancel);
    this.stage.addEventListener('lostpointercapture', this.onCancel);
    this.stage.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.addEventListener('pointerdown', this.onSkip, true);
    document.addEventListener('visibilitychange', this.onVisibility);

    const saved = parseRun(readItem(this.runKey));
    if (saved) {
      const { seed, moves, undos, activeMs, bestAtStart } = saved.run;
      this.begin(seed, saved.state, moves, undos, activeMs, Math.min(bestAtStart, this.best));
      this.startClock();
    } else {
      this.startRound();
    }

    this.ro = new ResizeObserver(() => {
      this.cancelDrag();
      this.render(false);
    });
    this.ro.observe(this.stage);
    this.clock = window.setInterval(() => this.updateTime(), 500);

    if (import.meta.env.DEV) (window as unknown as { __soliter?: SoliterApp }).__soliter = this;
  }

  destroy() {
    this.saveRun();
    document.removeEventListener('visibilitychange', this.onVisibility);
    clearInterval(this.clock);
    clearTimeout(this.zTimer);
    this.clearEnd();
    this.ro.disconnect();
    this.root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    this.sound.destroy();
    this.root.remove();
    const w = window as unknown as { __soliter?: SoliterApp };
    if (w.__soliter === this) delete w.__soliter;
  }

  /** Samo za razvoj: otvori proizvoljno stanje. Rezultat se nikad ne upisuje. */
  debugLoad(state: State) {
    if (!import.meta.env.DEV) return;
    this.begin(0, state, [], 0, 0, this.best);
    this.debug = true;
    this.updateHud();
  }

  // ---------- Partija ----------

  private startRound() {
    writeItem(this.runKey, null);
    const seed = Math.floor(Math.random() * 0x1_0000_0000) | 0;
    this.begin(seed, deal(seed), [], 0, 0, this.best);
    this.animateDeal();
  }

  private begin(
    seed: number,
    state: State,
    moves: Move[],
    undos: number,
    activeMs: number,
    bestAtStart: number,
  ) {
    this.cancelDrag();
    this.clearEnd();
    this.closeDialog();
    this.seed = seed;
    this.state = this.shown = state;
    this.moves = [...moves];
    this.undos = undos;
    this.activeMs = activeMs;
    this.activeSince = null;
    this.bestAtStart = bestAtStart;
    this.ended = false;
    this.debug = false;
    this.render(false);
    this.updateHud();
  }

  private get started() {
    return this.moves.length > 0 || this.undos > 0;
  }

  private playedMs(): number {
    const running = this.activeSince === null ? 0 : performance.now() - this.activeSince;
    return Math.round(this.activeMs + running);
  }

  private startClock() {
    if (this.activeSince === null && !document.hidden) this.activeSince = performance.now();
  }

  private stopClock() {
    this.activeMs = this.playedMs();
    this.activeSince = null;
  }

  private saveRun() {
    if (this.ended || this.debug || !this.started) return;
    const { seed, moves, undos, bestAtStart } = this;
    writeItem(this.runKey, serializeRun({ seed, moves, undos, activeMs: this.playedMs(), bestAtStart }));
  }

  /** Dok je aplikacija u pozadini vrijeme stoji, a partija je sačuvana. */
  private onVisibility = () => {
    if (this.ended || !this.started) return;
    if (document.hidden) {
      this.cancelDrag();
      this.stopClock();
      this.saveRun(); // iOS može ugasiti aplikaciju bez upozorenja
    } else {
      this.startClock();
    }
  };

  private play(move: Move) {
    if (this.ended) return;
    const next = applyMove(this.state, move);
    if (!next) return;
    const prev = this.state;
    const before = scoreOf(prev, this.undos, 0).total;
    this.startClock();
    this.moves.push(move);
    this.state = next;

    if (isWon(next)) {
      this.win([next]);
      return;
    }
    this.shown = next;
    this.saveRun();
    this.render(true);
    this.updateHud();
    this.feedback(move, prev);
    const gained = scoreOf(next, this.undos, 0).total - before;
    if (gained > 0) this.floatPoints(gained);
  }

  private feedback(move: Move, prev: State) {
    if (move.t === 'draw') this.sound.draw();
    else if (move.t === 'recycle') this.sound.shuffle();
    else if (move.t === 'wf' || move.t === 'cf') {
      const pile = move.t === 'wf' ? prev.waste : prev.columns[move.from].up;
      this.sound.foundation(rankOf(pile[pile.length - 1]));
      this.vibrate(15);
    } else this.sound.place();
  }

  private undo() {
    if (this.ended || this.debug || this.moves.length === 0) return;
    const prev = replay(this.seed, this.moves.slice(0, -1));
    if (!prev) return;
    this.cancelDrag();
    this.moves.pop();
    this.undos++;
    this.state = this.shown = prev;
    this.saveRun();
    this.render(true);
    this.updateHud();
    this.sound.undo();
  }

  /** Svi potezi se odmah primijene i rezultat upiše; animacija ide poslije. */
  private autoFinish() {
    if (this.ended || !canAutoFinish(this.state)) return;
    const moves = autoFinishMoves(this.state);
    if (!moves.length) return;
    this.cancelDrag();
    this.startClock();
    const frames: State[] = [];
    let s = this.state;
    for (const m of moves) {
      s = applyMove(s, m)!;
      if (m.t === 'wf' || m.t === 'cf') frames.push(s);
    }
    this.moves.push(...moves);
    this.state = s;
    this.win(frames);
  }

  /** Zaključi partiju tačno jednom: obriši zapis, pa javi rezultat launcheru. */
  private finishRound(): { score: Score; durationMs: number; isRecord: boolean } {
    this.stopClock();
    this.ended = true;
    const durationMs = this.activeMs;
    const score = scoreOf(this.state, this.undos, durationMs);
    const isRecord = score.total > this.bestAtStart;
    if (!this.debug) {
      writeItem(this.runKey, null);
      if (score.total > this.best) {
        this.best = score.total;
        writeItem(this.bestKey, String(this.best));
      }
      try {
        this.ctx.onGameOver({ score: score.total, durationMs });
      } catch (e) {
        console.error(e);
      }
    }
    return { score, durationMs, isRecord };
  }

  private win(frames: State[]) {
    const result = this.finishRound(); // prije bilo kakve animacije
    this.updateHud();
    this.vibrate([30, 40, 30, 40, 80]);
    const show = () => {
      this.clearEnd();
      this.shown = this.state;
      this.render(false);
      this.showWinCard(result.score, result.durationMs, result.isRecord);
    };
    if (reducedMotion()) {
      show();
      this.sound.win();
      return;
    }
    this.showResult = show;
    frames.forEach((frame, i) => {
      this.endTimers.push(
        window.setTimeout(() => {
          this.shown = frame;
          this.render(true);
        }, i * FINISH_STEP_MS),
      );
    });
    const landed = (frames.length - 1) * FINISH_STEP_MS + MOVE_MS;
    this.endTimers.push(
      window.setTimeout(() => {
        this.sound.win();
        this.confetti();
      }, landed),
      window.setTimeout(show, landed + WIN_CARD_DELAY_MS),
    );
  }

  private clearEnd() {
    this.endTimers.forEach((t) => clearTimeout(t));
    this.endTimers = [];
    this.showResult = null;
  }

  /** Dodir preskače završnu animaciju. */
  private onSkip = (e: PointerEvent) => {
    this.sound.unlock();
    if (!this.showResult) return;
    e.preventDefault();
    e.stopPropagation();
    this.showResult();
  };

  // ---------- Crtanje ----------

  private buildTable() {
    const addSlot = (key: string, html = '') => {
      const el = document.createElement('div');
      el.className = `sol-slot sol-slot-${key.replace(/\d/, '')}`;
      el.innerHTML = html;
      this.stage.appendChild(el);
      this.slotEls.push({ key, el });
    };
    for (let i = 0; i < 4; i++) addSlot(`f${i}`, suitSvg(i));
    addSlot('waste');
    addSlot('stock', iconSvg('nova'));
    for (let i = 0; i < 7; i++) addSlot(`c${i}`);
    for (let card = 0; card < CARD_COUNT; card++) {
      const el = createCard(card);
      this.cardEls.push(el);
      this.stage.appendChild(el);
    }
  }

  private render(animate: boolean) {
    const w = this.stage.clientWidth;
    const h = this.stage.clientHeight;
    if (!w || !h) return;
    const prev = this.layout;
    const l = computeLayout(this.shown, w, h);
    this.layout = l;
    this.stage.style.setProperty('--cw', `${l.cardW}px`);
    this.stage.style.setProperty('--ch', `${l.cardH}px`);
    this.stage.classList.toggle('sol-still', !animate);

    const rects: Record<string, Rect> = { waste: l.waste, stock: l.stock };
    l.foundations.forEach((r, i) => (rects[`f${i}`] = r));
    l.columns.forEach((r, i) => (rects[`c${i}`] = r));
    for (const { key, el } of this.slotEls) {
      el.style.transform = `translate(${rects[key].x}px, ${rects[key].y}px)`;
    }

    // Karte koje se pomjeraju idu iznad ostalih dok ne stignu.
    clearTimeout(this.zTimer);
    this.cardEls.forEach((el, card) => {
      const pos = l.cards[card];
      const old = prev?.cards[card];
      const moved = animate && (!old || old.x !== pos.x || old.y !== pos.y || el.style.zIndex > '999');
      el.style.transitionDelay = '';
      el.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
      el.style.zIndex = String(moved ? 1000 + pos.z : pos.z);
      el.classList.toggle('sol-up', pos.up);
      el.classList.toggle('sol-flat', pos.flat === true);
    });
    if (animate) this.zTimer = window.setTimeout(() => this.settleZ(), MOVE_MS + 30);
  }

  private settleZ() {
    if (!this.layout) return;
    this.cardEls.forEach((el, card) => {
      el.style.zIndex = String(this.layout!.cards[card].z);
    });
  }

  /** Karte izlete iz špila jedna po jedna (dodir odmah nastavlja igru). */
  private animateDeal() {
    const l = this.layout;
    if (!l || reducedMotion()) return;
    const order: number[] = [];
    for (let row = 0; row < 7; row++) {
      for (let i = row; i < 7; i++) {
        const col = this.state.columns[i];
        order.push([...col.down, ...col.up][row]);
      }
    }
    order.forEach((card, k) => {
      const pos = l.cards[card];
      this.cardEls[card].animate(
        [
          { transform: `translate(${l.stock.x}px, ${l.stock.y}px)`, opacity: 0 },
          { opacity: 1, offset: 0.2 },
          { transform: `translate(${pos.x}px, ${pos.y}px)` },
        ],
        { duration: DEAL_MS, delay: k * DEAL_STEP_MS, easing: 'ease-out', fill: 'backwards', id: 'deal' },
      );
    });
    // I kad preglednik uspori animacije, karte moraju stići na mjesto.
    this.endTimers.push(
      window.setTimeout(() => this.endDeal(), DEAL_MS + order.length * DEAL_STEP_MS + 100),
    );
  }

  private endDeal() {
    this.stage.getAnimations({ subtree: true }).forEach((a) => a.id === 'deal' && a.cancel());
  }

  private updateHud() {
    const score = scoreOf(this.state, this.undos, this.playedMs());
    this.bestEl.textContent = String(this.best);
    this.scoreEl.textContent = String(score.total);
    this.undoBtn.disabled = this.ended || this.debug || this.moves.length === 0;
    this.finishBtn.hidden = this.ended || !canAutoFinish(this.state);
    const stuck = !this.ended && !isWon(this.state) && !hasAnyMove(this.state);
    this.stuckEl.hidden = !stuck;
    this.stuckEl.querySelector<HTMLButtonElement>('[data-act="undo"]')!.disabled =
      this.undoBtn.disabled;
    this.updateTime();
  }

  private updateTime() {
    this.timeEl.textContent = formatTime(this.playedMs());
  }

  private floatPoints(points: number) {
    if (reducedMotion()) return;
    const root = this.root.getBoundingClientRect();
    const at = this.scoreEl.getBoundingClientRect();
    const el = document.createElement('span');
    el.className = 'sol-float';
    el.textContent = `+${points}`;
    el.style.left = `${at.left + at.width / 2 - root.left}px`;
    el.style.top = `${at.bottom - root.top}px`;
    this.fx.appendChild(el);
    el.animate(
      [
        { transform: 'translate(-50%, 26px)', opacity: 0 },
        { transform: 'translate(-50%, 12px)', opacity: 1, offset: 0.3 },
        { transform: 'translate(-50%, -8px)', opacity: 0 },
      ],
      { duration: 800, easing: 'ease-out' },
    ).finished.then(
      () => el.remove(),
      () => el.remove(),
    );
  }

  private confetti() {
    const { width, height } = this.root.getBoundingClientRect();
    for (let i = 0; i < 60; i++) {
      const el = document.createElement('i');
      el.className = 'sol-confetti';
      el.style.background = CONFETTI[i % CONFETTI.length];
      el.style.left = `${Math.random() * width}px`;
      this.fx.appendChild(el);
      const drift = (Math.random() - 0.5) * 120;
      el.animate(
        [
          { transform: 'translate(0, -20px) rotate(0)' },
          { transform: `translate(${drift}px, ${height + 20}px) rotate(${Math.random() * 900}deg)` },
        ],
        { duration: 1400 + Math.random() * 1200, delay: Math.random() * 300, easing: 'ease-in', fill: 'backwards' },
      ).finished.then(
        () => el.remove(),
        () => el.remove(),
      );
    }
  }

  private vibrate(pattern: number | number[]) {
    if (!this.ctx.vibrationOn) return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      /* nije podržano */
    }
  }

  // ---------- Dodir i prevlačenje ----------

  private point(e: PointerEvent) {
    const r = this.stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private onDown = (e: PointerEvent) => {
    if (this.drag || this.ended || !this.layout || e.button !== 0) return;
    this.endDeal();
    const { x, y } = this.point(e);
    const hit = hitTest(this.state, this.layout, x, y);
    if (!hit) return;
    e.preventDefault();
    this.drag = { pointerId: e.pointerId, hit, x0: x, y0: y, dx: 0, dy: 0, moving: false };
    this.stage.setPointerCapture(e.pointerId);
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId || d.hit.p === 'stock' || !this.layout) return;
    const { x, y } = this.point(e);
    d.dx = x - d.x0;
    d.dy = y - d.y0;
    if (!d.moving) {
      if (Math.hypot(d.dx, d.dy) < DRAG_THRESHOLD) return;
      d.moving = true;
    }
    for (const [k, card] of d.hit.cards.entries()) {
      const pos = this.layout.cards[card];
      const el = this.cardEls[card];
      el.classList.add('sol-drag');
      el.style.zIndex = String(2000 + k);
      el.style.transform = `translate(${pos.x + d.dx}px, ${pos.y + d.dy}px)`;
    }
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    const move = this.resolve(d);
    this.releaseDrag();
    if (move) {
      this.play(move);
      return;
    }
    if (d.moving) this.render(true);
    if (d.hit.p === 'cards' && (d.moving || d.hit.source.p !== 'foundation')) {
      this.sound.invalid();
      if (!d.moving) this.shake(d.hit.cards);
    }
  };

  private onCancel = (e: PointerEvent) => {
    if (this.drag?.pointerId === e.pointerId) this.cancelDrag();
  };

  /** Potez na koji se odnosi dodir ili spuštanje karata. */
  private resolve(d: Drag): Move | null {
    if (d.hit.p === 'stock') {
      if (this.state.stock.length) return { t: 'draw' };
      return this.state.waste.length ? { t: 'recycle' } : null;
    }
    if (!d.moving) return bestMove(this.state, d.hit.source);
    return this.dropMove(d.hit.source, d.hit.cards[0], d.dx, d.dy);
  }

  /** Dozvoljeno mjesto s najvećim preklapanjem. */
  private dropMove(source: Source, card: number, dx: number, dy: number): Move | null {
    const l = this.layout;
    if (!l) return null;
    const { cardW: w, cardH: h } = l;
    const dropped = { x: l.cards[card].x + dx, y: l.cards[card].y + dy, w, h };
    const targets: { target: Target; rect: Rect }[] = l.foundations.map((rect) => ({
      target: { p: 'foundation' },
      rect,
    }));
    l.columns.forEach((slot, i) => {
      const col = this.state.columns[i];
      const last = col.up[col.up.length - 1];
      const bottom = last === undefined ? slot.y + h : l.cards[last].y + h;
      // Cijela kolona prima karte, i malo ispod zadnje karte.
      targets.push({
        target: { p: 'column', i },
        rect: { x: slot.x, y: slot.y, w, h: bottom - slot.y + h * 0.5 },
      });
    });
    let best: Move | null = null;
    let bestArea = 0;
    for (const { target, rect } of targets) {
      const area = overlap(dropped, rect);
      if (area <= bestArea) continue;
      const move = moveTo(this.state, source, target);
      if (move) {
        best = move;
        bestArea = area;
      }
    }
    return best;
  }

  /** Pusti karte bez crtanja (položaj mijenja sljedeći render). */
  private releaseDrag() {
    const d = this.drag;
    if (!d) return;
    this.drag = null; // prije otpuštanja, jer ono javlja lostpointercapture
    if (this.stage.hasPointerCapture(d.pointerId)) this.stage.releasePointerCapture(d.pointerId);
    if (d.hit.p === 'cards') {
      for (const card of d.hit.cards) this.cardEls[card].classList.remove('sol-drag');
    }
  }

  private cancelDrag() {
    if (!this.drag) return;
    const { moving } = this.drag;
    this.releaseDrag();
    if (moving) this.render(true);
  }

  private shake(cards: number[]) {
    if (reducedMotion()) return;
    for (const card of cards) {
      this.cardEls[card].firstElementChild?.animate(
        [0, -4, 4, -3, 0].map((x) => ({ translate: `${x}px 0` })),
        { duration: 220 },
      );
    }
  }

  // ---------- Dugmad i prozori ----------

  private onButton = (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
    if (!btn || this.showResult) return;
    if (btn.dataset.act === 'undo') this.undo();
    else if (btn.dataset.act === 'finish') this.autoFinish();
    else if (btn.dataset.act === 'new') this.confirmNew();
    else if (btn.dataset.act === 'help') this.showHelp();
  };

  private openDialog(html: string, label: string, actions: Record<string, () => void>, escape?: string) {
    this.cancelDrag();
    this.returnFocus = document.activeElement as HTMLElement | null;
    this.main.inert = true;
    this.overlay.innerHTML = `<div class="sol-dialog" role="dialog" aria-modal="true" aria-label="${label}">${html}</div>`;
    this.overlay.hidden = false;
    // Dodir koji je otvorio prozor (npr. preskakanje animacije) ne smije pritisnuti dugme u njemu.
    const openedAt = performance.now();
    this.overlay.onclick = (e) => {
      if (performance.now() - openedAt < DIALOG_GUARD_MS) return;
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act) actions[act]?.();
    };
    this.overlay.onkeydown = (e) => {
      if (e.key === 'Escape' && escape) actions[escape]?.();
    };
    this.overlay.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }

  private closeDialog() {
    if (this.overlay.hidden) return;
    this.overlay.hidden = true;
    this.overlay.innerHTML = '';
    this.overlay.onclick = this.overlay.onkeydown = null;
    this.main.inert = false;
    this.returnFocus?.focus({ preventScroll: true });
    this.returnFocus = null;
  }

  private confirmNew() {
    if (!this.started || this.debug) {
      this.startRound();
      return;
    }
    const note = this.ctx.playerId
      ? 'Ova partija se završava i rezultat se upisuje na rang-listu.'
      : 'Ova partija se završava.';
    this.openDialog(
      `<h2>Nova igra?</h2>
       <div class="sol-total">${scoreOf(this.state, this.undos, 0).total}</div>
       <p>${note}</p>
       <button type="button" class="sol-btn" data-act="keep">Nastavi ovu</button>
       <button type="button" class="sol-btn sol-btn-main" data-act="new">Nova igra</button>`,
      'Nova igra',
      {
        keep: () => this.closeDialog(),
        new: () => {
          if (!this.ended) this.finishRound();
          this.startRound();
        },
      },
      'keep',
    );
  }

  private showHelp() {
    this.openDialog(
      `<h2>Kako se igra</h2>
       <ul>
         <li>Složi sve karte na 4 baze, po boji, od asa do kralja.</li>
         <li>U kolonama slaži naniže, naizmjenično crvene i crne. U praznu kolonu ide samo kralj.</li>
         <li>Dodirni kartu da sama ode na najbolje mjesto ili je prevuci. Dodirni špil za novu kartu.</li>
         <li>Podjela je slučajna, pa se neke partije ne mogu riješiti.</li>
       </ul>
       <h2>Bodovi</h2>
       <dl>
         <dt>Karta na bazi</dt><dd>+10</dd>
         <dt>Otkrivena karta</dt><dd>+5</dd>
         <dt>Poništi</dt><dd>−5</dd>
         <dt>Vraćanje karata u špil*</dt><dd>−10</dd>
         <dt>Pobjeda</dt><dd>+1000</dd>
         <dt>Brzina, uz pobjedu</dt><dd>do +1200</dd>
       </dl>
       <p>* Besplatno kad su sve karte u kolonama otvorene. Bonus za brzinu traje 20 minuta. Vrijeme teče i dok čitaš pravila.</p>
       <button type="button" class="sol-btn sol-btn-main" data-act="close">Nazad u igru</button>`,
      'Pravila i bodovanje',
      { close: () => this.closeDialog() },
      'close',
    );
    this.overlay.firstElementChild!.scrollTop = 0;
  }

  private showWinCard(score: Score, durationMs: number, isRecord: boolean) {
    const row = (label: string, value: number, sign = '+') =>
      value ? `<dt>${label}</dt><dd>${sign}${value}</dd>` : '';
    this.openDialog(
      `<h2>${isRecord ? 'Novi rekord!' : 'Pobjeda!'}</h2>
       <div class="sol-total">${score.total}</div>
       <dl>
         ${row('Karte na bazama', score.foundation)}
         ${row('Otkrivene karte', score.revealed)}
         ${row('Poništavanja', score.undoPenalty, '−')}
         ${row('Vraćanja u špil', score.recyclePenalty, '−')}
         ${row('Pobjeda', score.win)}
         ${row(`Brzina (${formatTime(durationMs)})`, score.time)}
       </dl>
       <p>Vrijeme ${formatTime(durationMs)} · Rekord ${this.best}</p>
       <button type="button" class="sol-btn sol-btn-main" data-act="again">Igraj ponovo</button>
       <button type="button" class="sol-btn" data-act="exit">Izlaz</button>`,
      isRecord ? 'Novi rekord' : 'Pobjeda',
      { again: () => this.startRound(), exit: () => this.ctx.onExit() },
    );
  }
}
