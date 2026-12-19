import { doNovogIzazova, kratkiDatum, tekstDoNovog } from '../../../lib/dnevni';
import { iconSvg } from '../../../lib/icons';
import type { DnevniIzazov, GameContext } from '../../types';
import { jeZavrsen, parseDnevni, serializeDnevni, type DnevniRezultat } from '../logic/dnevni';
import { createCard } from './cardView';
import { overlap, type CardPos, type Rect } from './layout';
import type { ModeId } from './modes';
import { SoliterSound } from './sounds';
import { bestKey, dnevniKey, readBest, readItem, runKey, writeItem } from './storage';

const DRAG_THRESHOLD = 6;
const MOVE_MS = 220;
const DEAL_MS = 260;
const DEAL_TOTAL_MS = 900;
const DEAL_STEP_MS = 24;
const FINISH_STEP_MS = 75;
const WIN_CARD_DELAY_MS = 900;
const DIALOG_GUARD_MS = 350;
// Miješanje između etapa: skupljanje, dvije polovine, preplitanje, pa dijeljenje.
const GATHER_MS = 380;
const SPLIT_MS = 260;
const RIFFLE_MS = 520;
const STOCK_MS = 140;
const SHUFFLE_DEAL_MS = 300;
const SHUFFLE_DEAL_TOTAL_MS = 800;
const NOTE_MS = 2200;
const CONFETTI = ['#ff4f7b', '#ffd23f', '#1fdc8a', '#2f7bff', '#b06bff'];

export const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export const newSeed = () => Math.floor(Math.random() * 0x1_0000_0000) | 0;

export const formatTime = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

export interface TableLayout {
  cardW: number;
  cardH: number;
  /** Položaj svake karte (indeks = karta). */
  cards: CardPos[];
  stock: Rect;
}

export type TableHit<Src> =
  | { p: 'stock' }
  /** `fixed`: karta se vidi, ali se ne može uzeti. */
  | { p: 'cards'; source: Src; cards: number[]; fixed?: boolean };

export interface DropTarget<M, Src> {
  rect: Rect;
  /** Potez na ovo mjesto (null ako nije dozvoljen). */
  move(source: Src): M | null;
}

export interface Round<S, M> {
  seed: number;
  state: S;
  moves: readonly M[];
  undos: number;
  activeMs: number;
  bestAtStart: number;
}

interface Drag<Src> {
  pointerId: number;
  hit: TableHit<Src>;
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  moving: boolean;
}

/**
 * Sto zajednički za sve modove: karte, dodir, prevlačenje, vrijeme, poništavanje, prozori i efekti.
 * Pravila, raspored, bodove i tok partije određuje mod. Poslije `new` treba pozvati `start()`
 * (tek tada su postavljena polja moda).
 */
export abstract class GameTable<S, M, Src, L extends TableLayout> {
  protected root!: HTMLDivElement;
  protected stage!: HTMLElement;
  protected cardEls: HTMLDivElement[] = [];
  protected slotEls = new Map<string, HTMLElement>();
  protected sound: SoliterSound;
  protected readonly bestKey: string;
  /** Ključ nedovršene partije; u izazovu ključ pokušaja tog moda (`readRun` / `writeRun`). */
  protected readonly runKey: string;
  /**
   * Dnevni izazov ovog moda (null = obična partija): podjela iz seeda dana, jedan pokušaj, „Kraj“
   * umjesto „Nova“ i „Mod“. Rezultat ide na dnevnu listu, ne u rekorde (docs/plan-dnevni-izazov.md).
   */
  protected readonly izazov: DnevniIzazov | null;
  /** Završen pokušaj izazova: njegovi bodovi u HUD-u (stol ih poslije „Kraj“ više ne daje). */
  private dnevniRezultat: DnevniRezultat | null = null;

  // Partija. `state` je uvijek tačno; `shown` je ono što je nacrtano (kasni samo na kraju).
  protected seed = 0;
  protected moves: M[] = [];
  protected undos = 0;
  protected state!: S;
  protected shown!: S;
  protected layout: L | null = null;
  protected activeMs = 0;
  protected best: number;
  protected bestAtStart = 0;
  /** Partija (etapa) je zaključena: nema više poteza ni snimanja. */
  protected ended = false;
  /** Probno stanje iz konzole: ne čuva se i nikad se ne šalje launcheru. */
  protected debug = false;

  private main!: HTMLElement;
  private fx!: HTMLElement;
  private overlay!: HTMLElement;
  private noteEl!: HTMLElement;
  private stuckEl!: HTMLElement;
  private undoBtn!: HTMLButtonElement;
  private ro!: ResizeObserver;
  private clock = 0;
  private activeSince: number | null = null;
  private drag: Drag<Src> | null = null;
  private zTimer = 0;
  private noteTimer = 0;
  private endTimers: number[] = [];
  private showResult: (() => void) | null = null;
  /** Traka iznad stola dok se karte miješaju; null kad se ne miješa. */
  private shuffleBanner: HTMLElement | null = null;
  private shuffling = false;
  private returnFocus: HTMLElement | null = null;

  constructor(
    private container: HTMLElement,
    protected ctx: GameContext,
    protected readonly mode: ModeId,
    private openMenu: () => void,
  ) {
    this.bestKey = bestKey(mode, ctx.playerId);
    this.izazov = ctx.dnevni?.igra === mode ? ctx.dnevni : null;
    this.runKey = this.izazov ? dnevniKey(mode, ctx.playerId) : runKey(mode, ctx.playerId);
    this.best = readBest(mode, ctx);
    this.sound = new SoliterSound(ctx.soundOn);
  }

  // ---------- Određuje mod ----------

  /** HTML za bodove i dugmad. Obavezni `data-el`: best, score, time, undo. */
  protected abstract markup(): { hud: string; tools: string };
  protected abstract faces(): { rank: number; suit: number }[];
  /** Prazna mjesta na stolu: ključ i sadržaj. */
  protected abstract slots(): [key: string, html: string][];
  protected abstract computeLayout(s: S, width: number, height: number): L;
  protected abstract slotRects(l: L): Record<string, Rect>;
  protected abstract hitTest(s: S, l: L, x: number, y: number): TableHit<Src> | null;
  /** Redoslijed kojim karte izlete iz špila na početku. */
  protected abstract dealOrder(s: S): number[];

  protected abstract deal(seed: number): S;
  protected abstract applyMove(s: S, m: M): S | null;
  protected abstract replay(seed: number, moves: readonly M[]): S | null;
  protected abstract isWon(s: S): boolean;
  protected abstract hasAnyMove(s: S): boolean;
  protected abstract tapMove(source: Src): M | null;
  protected abstract stockMove(): M | null;
  protected abstract dropTargets(l: L): DropTarget<M, Src>[];

  /** Bodovi bez bonusa koji zavise od vremena. */
  protected abstract points(s: S): number;
  protected abstract saveRun(): void;
  /** Nastavi sačuvanu partiju; false ako je nema. */
  protected abstract restore(): boolean;
  /** Pobjeda: zaključi rezultat prije bilo kakve animacije (`playWin`). */
  protected abstract onWin(frames: S[]): void;
  protected abstract onMove(move: M, prev: S, next: S): void;
  protected abstract confirmNew(): void;
  /** „Kraj“ u izazovu (potvrđen): zaključi pokušaj s trenutnim bodovima i pokaži karticu izazova. */
  protected abstract endChallenge(): void;
  protected abstract showHelp(): void;

  /** Prvo polje HUD-a: rekord, a u izazovu dan izazova. */
  protected hudFirst() {
    return `<div><span>${this.izazov ? 'Izazov' : 'Rekord'}</span><b data-el="best"></b></div>`;
  }

  /** „Nova“ i „Mod“; u izazovu samo „Kraj“ (isti `data-act`, pa ga i traka „Nema poteza“ zove). */
  protected roundTools() {
    if (this.izazov) return '<button type="button" data-act="new" aria-label="Završi izazov"><span>Kraj</span></button>';
    return `
        <button type="button" data-act="new" class="sol-small" aria-label="Nova igra">${iconSvg('nova')} <span>Nova</span></button>
        <button type="button" data-act="mode" class="sol-small" aria-label="Promijeni mod">${iconSvg('modovi')} <span>Mod</span></button>`;
  }

  /** Pravila izazova na vrhu prozora s pravilima. */
  protected challengeRules() {
    return `<li>Danas svi igraju istu podjelu. Imaš jedan pokušaj.</li>
         <li>„Kraj“ zaključuje pokušaj s trenutnim bodovima. Izlaz ga ne prekida: nastavljaš kad se vratiš.</li>
         <li>Rezultat ide na dnevnu listu, a ne u rekorde.</li>`;
  }

  protected canUndo(): boolean {
    return !this.ended && !this.debug && this.moves.length > 0;
  }
  /** Poslije poteza, prije snimanja. */
  protected beforeSave(): void {}
  /** Kašnjenje animacije po karti (ms). */
  protected moveDelays(_move: M, _prev: S, _next: S): Map<number, number> | undefined {
    return undefined;
  }
  /** Dodir na koji se ne javlja greška. */
  protected ignoresTap(_source: Src): boolean {
    return false;
  }
  protected onAction(_act: string): void {}

  // ---------- Životni ciklus ----------

  start() {
    const { hud, tools } = this.markup();
    this.root = document.createElement('div');
    this.root.className = `sol sol-${this.mode}`;
    this.root.innerHTML = `
      <div class="sol-main">
        <div class="sol-hud">${hud}</div>
        <div class="sol-stage"></div>
        <div class="sol-stuck" role="status" hidden>
          <span>Nema više poteza.</span>
          <button type="button" data-act="undo">Poništi</button>
          <button type="button" data-act="new" aria-label="${this.izazov ? 'Završi izazov' : 'Nova igra'}">${this.izazov ? 'Kraj' : 'Nova'}</button>
        </div>
        <div class="sol-tools">${tools}</div>
      </div>
      <div class="sol-note" role="status"></div>
      <div class="sol-fx" aria-hidden="true"></div>
      <div class="sol-over" hidden></div>`;
    this.container.appendChild(this.root);

    this.main = this.el('.sol-main');
    this.stage = this.el('.sol-stage');
    this.fx = this.el('.sol-fx');
    this.overlay = this.el('.sol-over');
    this.noteEl = this.el('.sol-note');
    this.stuckEl = this.el('.sol-stuck');
    this.undoBtn = this.el('[data-el="undo"]');

    this.buildTable();
    this.main.addEventListener('click', this.onButton);
    this.stage.addEventListener('pointerdown', this.onDown);
    this.stage.addEventListener('pointermove', this.onPointerMove);
    this.stage.addEventListener('pointerup', this.onUp);
    this.stage.addEventListener('pointercancel', this.onCancel);
    this.stage.addEventListener('lostpointercapture', this.onCancel);
    this.stage.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.addEventListener('pointerdown', this.onSkip, true);
    document.addEventListener('visibilitychange', this.onVisibility);

    if (!this.openPlayedChallenge() && !this.restore()) this.startRound();

    this.ro = new ResizeObserver(() => {
      this.cancelDrag();
      this.render(false);
    });
    this.ro.observe(this.stage);
    this.clock = window.setInterval(() => this.updateTime(), 500);

    if (import.meta.env.DEV) (window as unknown as { __soliter?: unknown }).__soliter = this;
  }

  destroy() {
    this.saveRun();
    document.removeEventListener('visibilitychange', this.onVisibility);
    clearInterval(this.clock);
    clearTimeout(this.zTimer);
    clearTimeout(this.noteTimer);
    this.clearEnd();
    this.ro.disconnect();
    this.root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    this.sound.destroy();
    this.root.remove();
    const w = window as unknown as { __soliter?: unknown };
    if (w.__soliter === this) delete w.__soliter;
  }

  /** Samo za razvoj: otvori proizvoljno stanje. Rezultat se nikad ne upisuje. */
  debugLoad(state: S) {
    if (!import.meta.env.DEV) return;
    this.begin({ seed: 0, state, moves: [], undos: 0, activeMs: 0, bestAtStart: this.best });
    this.debug = true;
    this.updateHud();
  }

  protected el<T extends HTMLElement>(selector: string): T {
    return this.root.querySelector<T>(selector)!;
  }

  // ---------- Partija ----------

  protected startRound() {
    // Iz probnog stanja se vraća na sačuvanu partiju, da je proba ne obriše.
    if (this.debug && this.restore()) return;
    this.writeRun(null);
    if (!this.izazov) this.beginDeal(newSeed(), this.best);
    else if (!this.openPlayedChallenge()) this.beginDeal(this.izazov.seed, 0);
  }

  /** Zapis nedovršene partije; u izazovu samo današnji pokušaj koji još traje. */
  protected readRun(): string | null {
    const raw = readItem(this.runKey);
    if (!this.izazov) return raw;
    const z = parseDnevni(raw, this.izazov.dan);
    return z && !jeZavrsen(z) ? z.run : null;
  }

  /** Sačuvaj nedovršenu partiju (null = obriši). Završen pokušaj izazova se ne briše. */
  protected writeRun(value: string | null) {
    if (this.debug) return;
    if (!this.izazov) writeItem(this.runKey, value);
    else if (value !== null) writeItem(this.runKey, serializeDnevni({ dan: this.izazov.dan, run: value }));
    else if (!jeZavrsen(parseDnevni(readItem(this.runKey), this.izazov.dan))) writeItem(this.runKey, null);
  }

  /** Sačuvana partija smije u ovaj sto: u izazovu samo ona s podjelom dana. */
  protected fitsChallenge(seed: number) {
    return !this.izazov || seed === this.izazov.seed;
  }

  /**
   * Izazov je danas već odigran: podjela bez poteza (stol je zaključan), rezultat u HUD-u i
   * kartica izazova. Drugi pokušaj istog dana ne postoji ni na uređaju.
   */
  private openPlayedChallenge(): boolean {
    if (!this.izazov) return false;
    const z = parseDnevni(readItem(this.runKey), this.izazov.dan);
    if (!jeZavrsen(z)) return false;
    const { seed } = this.izazov;
    this.begin({ seed, state: this.deal(seed), moves: [], undos: 0, activeMs: z.durationMs, bestAtStart: 0 });
    this.ended = true;
    this.dnevniRezultat = z;
    this.updateHud();
    this.showChallengeCard(z.score, z.durationMs, null);
    return true;
  }

  /** Nova podjela, s animacijom. */
  protected beginDeal(seed: number, bestAtStart: number) {
    this.begin({ seed, state: this.deal(seed), moves: [], undos: 0, activeMs: 0, bestAtStart });
    this.animateDeal();
  }

  /**
   * Nova podjela poslije dobijene etape: karte se skupe na sredinu stola, okrenu, promiješaju
   * (dvije polovine se isprepletu) i podijele. `banner` se za to vrijeme vidi iznad stola.
   * Dodir preskače animaciju.
   */
  protected beginShuffledDeal(seed: number, bestAtStart: number, banner?: HTMLElement) {
    const from = this.layout?.cards;
    this.begin({ seed, state: this.deal(seed), moves: [], undos: 0, activeMs: 0, bestAtStart });
    if (!from || reducedMotion()) {
      this.animateDeal();
      return;
    }
    this.animateShuffle(from, banner);
  }

  protected begin(round: Round<S, M>) {
    this.endDeal(true);
    this.cancelDrag();
    this.clearEnd();
    this.closeDialog();
    this.noteEl.classList.remove('sol-note-on');
    this.seed = round.seed;
    this.state = this.shown = round.state;
    this.moves = [...round.moves];
    this.undos = round.undos;
    this.activeMs = round.activeMs;
    this.activeSince = null;
    this.bestAtStart = round.bestAtStart;
    this.ended = false;
    this.debug = false;
    this.render(false);
    this.updateHud();
  }

  /** Vrijeme teče od prvog poteza. */
  protected get clockStarted() {
    return this.moves.length > 0 || this.undos > 0;
  }

  protected playedMs(): number {
    const running = this.activeSince === null ? 0 : performance.now() - this.activeSince;
    return Math.round(this.activeMs + running);
  }

  protected startClock() {
    if (this.activeSince === null && !document.hidden) this.activeSince = performance.now();
  }

  protected stopClock() {
    this.activeMs = this.playedMs();
    this.activeSince = null;
  }

  /** Dok je aplikacija u pozadini vrijeme stoji, a partija je sačuvana. */
  private onVisibility = () => {
    if (this.ended || !this.clockStarted) return;
    if (document.hidden) {
      this.cancelDrag();
      this.stopClock();
      this.saveRun(); // iOS može ugasiti aplikaciju bez upozorenja
    } else {
      this.startClock();
    }
  };

  protected play(move: M) {
    if (this.ended) return;
    const prev = this.state;
    const next = this.applyMove(prev, move);
    if (!next) return;
    const before = this.points(prev);
    this.startClock();
    this.moves.push(move);
    this.state = next;

    if (this.isWon(next)) {
      this.onWin([next]);
      return;
    }
    this.shown = next;
    this.beforeSave();
    this.saveRun();
    this.render(true, this.moveDelays(move, prev, next));
    this.updateHud();
    this.onMove(move, prev, next);
    const gained = this.points(next) - before;
    if (gained > 0) this.floatPoints(gained);
  }

  private undo() {
    if (!this.canUndo()) return;
    const prev = this.replay(this.seed, this.moves.slice(0, -1));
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

  /** Zapamti rekord i javi rezultat launcheru. Zapis partije prije toga sređuje mod. */
  protected report(score: number, durationMs: number) {
    if (this.debug) return;
    if (this.izazov) {
      // Pokušaj izazova ne ulazi u obične rekorde. Zapis ostaje do kraja dana: izazov je odigran.
      const { dan } = this.izazov;
      this.dnevniRezultat = { dan, score, durationMs };
      writeItem(this.runKey, serializeDnevni(this.dnevniRezultat));
      this.gameOver({ score, durationMs, mode: this.mode, dnevni: dan });
      return;
    }
    if (score > this.best) {
      this.best = score;
      writeItem(this.bestKey, String(score));
    }
    this.gameOver({ score, durationMs, mode: this.mode });
  }

  private gameOver(result: Parameters<GameContext['onGameOver']>[0]) {
    try {
      this.ctx.onGameOver(result);
    } catch (e) {
      console.error(e);
    }
  }

  /**
   * Kartica izazova: poslije pokušaja (`win`: pobjeda ili „Kraj“) ili kad se otvori izazov koji je
   * danas već odigran (null). Sljedeći pokušaj je tek sutra, pa nema „Igraj ponovo“. `details` s
   * vremenom (raspodjela bodova Spidera) zamjenjuje red „Vrijeme“.
   */
  protected showChallengeCard(score: number, durationMs: number, win: boolean | null, details = '', withTime = true) {
    if (!this.izazov) return;
    const title = win === null ? 'Izazov je odigran' : win ? 'Pobjeda!' : 'Izazov završen';
    const lista = this.ctx.playerId ? 'Rezultat je na dnevnoj listi.' : 'Prijavi se da uđeš na dnevnu listu.';
    this.openDialog(
      `<p class="sol-kicker">Dnevni izazov · ${kratkiDatum(this.izazov.dan)}</p>
       <h2>${title}</h2>
       <div class="sol-total">${score}</div>
       ${details}
       ${withTime ? `<p>Vrijeme ${formatTime(durationMs)}</p>` : ''}
       <p>${lista} <span class="sol-nowrap">${tekstDoNovog(doNovogIzazova())}.</span></p>
       <button type="button" class="sol-btn sol-btn-main" data-act="exit">Izlaz</button>
       <button type="button" class="sol-btn" data-act="close">Pogledaj sto</button>`,
      'Dnevni izazov',
      { exit: () => this.ctx.onExit(), close: () => this.closeDialog() },
      'close',
    );
  }

  /** „Kraj“ u izazovu: potvrda, pa `endChallenge`. */
  private confirmEnd() {
    if (this.ended || this.debug) return;
    this.openDialog(
      `<h2>Završiti izazov?</h2>
       <div class="sol-total">${this.points(this.state)}</div>
       <p>Pokušaj se zaključuje s ovim bodovima. Izazov se igra jednom dnevno.</p>
       <button type="button" class="sol-btn" data-act="keep">Igraj dalje</button>
       <button type="button" class="sol-btn sol-btn-main" data-act="end">Završi izazov</button>`,
      'Završiti izazov',
      {
        keep: () => this.closeDialog(),
        end: () => {
          this.closeDialog();
          this.endChallenge();
        },
      },
      'keep',
    );
  }

  /** Završna animacija pa kartica. Rezultat je već zaključen. */
  protected playWin(frames: S[], showCard: () => void) {
    this.cancelDrag();
    this.updateHud();
    this.vibrate([30, 40, 30, 40, 80]);
    const show = () => {
      this.clearEnd();
      this.shown = this.state;
      this.render(false);
      showCard();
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
    for (const [key, html] of this.slots()) {
      const el = document.createElement('div');
      el.className = `sol-slot sol-slot-${key.replace(/\d/, '')}`;
      el.innerHTML = html;
      this.stage.appendChild(el);
      this.slotEls.set(key, el);
    }
    for (const { rank, suit } of this.faces()) {
      const el = createCard(rank, suit);
      this.cardEls.push(el);
      this.stage.appendChild(el);
    }
  }

  protected render(animate: boolean, delays?: Map<number, number>) {
    const w = this.stage.clientWidth;
    const h = this.stage.clientHeight;
    if (!w || !h) return;
    const prev = this.layout;
    const l = this.computeLayout(this.shown, w, h);
    this.layout = l;
    this.stage.style.setProperty('--cw', `${l.cardW}px`);
    this.stage.style.setProperty('--ch', `${l.cardH}px`);
    this.stage.classList.toggle('sol-still', !animate);

    const rects = this.slotRects(l);
    for (const [key, el] of this.slotEls) {
      el.style.transform = `translate(${rects[key].x}px, ${rects[key].y}px)`;
    }

    // Karte koje se pomjeraju idu iznad ostalih dok ne stignu.
    clearTimeout(this.zTimer);
    let longest = 0;
    this.cardEls.forEach((el, card) => {
      const pos = l.cards[card];
      const old = prev?.cards[card];
      const moved = animate && (!old || old.x !== pos.x || old.y !== pos.y || el.style.zIndex > '999');
      const delay = (animate && delays?.get(card)) || 0;
      longest = Math.max(longest, delay);
      el.style.transitionDelay = delay ? `${delay}ms` : '';
      el.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
      el.style.zIndex = String(moved ? 1000 + pos.z : pos.z);
      el.classList.toggle('sol-up', pos.up);
      el.classList.toggle('sol-flat', pos.flat === true);
      el.classList.toggle('sol-dim', pos.dim === true);
    });
    if (animate) this.zTimer = window.setTimeout(() => this.settleZ(), MOVE_MS + longest + 30);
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
    const order = this.dealOrder(this.state);
    const step = Math.min(DEAL_STEP_MS, DEAL_TOTAL_MS / order.length);
    order.forEach((card, k) => {
      const pos = l.cards[card];
      this.cardEls[card].animate(
        [
          { transform: `translate(${l.stock.x}px, ${l.stock.y}px)`, opacity: 0 },
          { opacity: 1, offset: 0.2 },
          { transform: `translate(${pos.x}px, ${pos.y}px)` },
        ],
        { duration: DEAL_MS, delay: k * step, easing: 'ease-out', fill: 'backwards', id: 'deal' },
      );
    });
    // I kad preglednik uspori animacije, karte moraju stići na mjesto.
    this.endTimers.push(
      window.setTimeout(() => this.endDeal(), DEAL_MS + order.length * step + 100),
    );
  }

  /**
   * Karte idu od starih mjesta (`from`) na sredinu, gdje se promiješaju, pa na nova mjesta, koja je
   * `begin` već postavio. Svaka karta ima jednu animaciju; vrijeme dijeljenja zavisi od njenog reda.
   */
  private animateShuffle(from: CardPos[], banner?: HTMLElement) {
    const l = this.layout;
    const w = this.stage.clientWidth;
    const h = this.stage.clientHeight;
    if (!l || !w || !h) return;
    // Nova mjesta su već postavljena bez prelaza; tek sad se smije okretati karta.
    void this.stage.offsetWidth;
    this.stage.classList.remove('sol-still');
    this.stage.classList.add('sol-deck');
    this.shuffling = true;

    const cx = (w - l.cardW) / 2;
    const cy = (h - l.cardH) * 0.42;
    const half = l.cardW * 0.72;
    const n = this.cardEls.length;
    const order = this.dealOrder(this.state);
    const dealIdx = new Map(order.map((card, k) => [card, k]));
    const step = Math.min(DEAL_STEP_MS, SHUFFLE_DEAL_TOTAL_MS / order.length);
    const riffleAt = GATHER_MS + SPLIT_MS;
    const dealAt = riffleAt + RIFFLE_MS;
    const at = (x: number, y: number, deg = 0) => `translate(${x}px, ${y}px) rotate(${deg}deg)`;

    let total = 0;
    this.cardEls.forEach((el, card) => {
      const old = from[card];
      const to = l.cards[card];
      // Lijeva i desna polovina se smjenjuju, pa se u špilu isprepletu.
      const left = card % 2 === 0;
      const side = left ? -1 : 1;
      const inHalf = Math.floor(card / 2);
      const pileY = cy - card * 0.1;
      const gathered = GATHER_MS * (0.65 + (0.35 * card) / n);
      const split = GATHER_MS + SPLIT_MS * 0.9;
      // Svaka karta čeka u svojoj polovini, pa padne na špil.
      const back = riffleAt + 100 + ((RIFFLE_MS - 140) * card) / n;
      const leave = back - 80;
      const k = dealIdx.get(card);
      // Karte koje ostaju u špilu odlete zajedno, prije onih na stolu.
      const start = k === undefined ? dealAt : dealAt + STOCK_MS + k * step;
      const end = start + SHUFFLE_DEAL_MS;
      total = Math.max(total, end);
      el.animate(
        [
          { offset: 0, transform: at(old.x, old.y), easing: 'ease-in-out' },
          { offset: gathered / end, transform: at(cx, pileY), easing: 'ease-out' },
          { offset: split / end, transform: at(cx + side * half, cy - inHalf * 0.2, side * 7) },
          { offset: leave / end, transform: at(cx + side * half, cy - inHalf * 0.2, side * 7), easing: 'ease-in' },
          { offset: back / end, transform: at(cx, pileY) },
          { offset: start / end, transform: at(cx, pileY), easing: 'cubic-bezier(0.25, 0.8, 0.35, 1)' },
          { offset: 1, transform: at(to.x, to.y) },
        ],
        { duration: end, id: 'deal' },
      );
    });

    if (banner) {
      this.shuffleBanner = banner;
      // Između kolona i špila na sredini, da ne pokrije bodove ni karte.
      banner.style.left = `${this.stage.offsetLeft + w / 2}px`;
      banner.style.top = `${this.stage.offsetTop + Math.max(8, cy - 56)}px`;
      this.fx.appendChild(banner);
      banner.animate(
        [
          { opacity: 0, transform: 'translate(-50%, -12px) scale(0.9)' },
          { opacity: 1, transform: 'translate(-50%, 0) scale(1)' },
        ],
        { duration: 260, easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)', fill: 'both' },
      );
      banner.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 220,
        delay: dealAt - 120,
        fill: 'forwards',
      });
    }
    this.endTimers.push(
      window.setTimeout(() => this.sound.shuffle(), riffleAt),
      window.setTimeout(() => this.endDeal(), total + 60),
    );
  }

  /** Završi (ili preskoči) dijeljenje: karte odmah na svoja mjesta. */
  private endDeal(quiet = false) {
    this.stage.getAnimations({ subtree: true }).forEach((a) => a.id === 'deal' && a.cancel());
    if (!this.shuffling) return;
    this.shuffling = false;
    this.shuffleBanner?.remove();
    this.shuffleBanner = null;
    // Gornje karte se okrenu tek kad stignu.
    this.stage.classList.remove('sol-deck');
    if (!quiet) this.sound.flip();
  }

  protected updateHud() {
    this.el('[data-el="best"]').textContent = this.izazov ? kratkiDatum(this.izazov.dan) : String(this.best);
    this.el('[data-el="score"]').textContent = String(this.dnevniRezultat?.score ?? this.points(this.state));
    this.undoBtn.disabled = !this.canUndo();
    if (this.izazov) {
      this.root.querySelectorAll<HTMLButtonElement>('[data-act="new"]').forEach((b) => (b.disabled = this.ended));
    }
    const stuck = !this.ended && !this.isWon(this.state) && !this.hasAnyMove(this.state);
    this.stuckEl.hidden = !stuck;
    this.stuckEl.querySelector<HTMLButtonElement>('[data-act="undo"]')!.disabled =
      this.undoBtn.disabled;
    this.updateTime();
  }

  protected updateTime() {
    this.el('[data-el="time"]').textContent = formatTime(this.playedMs());
  }

  /** Kratka poruka preko stola. */
  protected note(text: string) {
    clearTimeout(this.noteTimer);
    this.noteEl.textContent = text;
    this.noteEl.classList.add('sol-note-on');
    this.noteTimer = window.setTimeout(() => this.noteEl.classList.remove('sol-note-on'), NOTE_MS);
  }

  private floatPoints(points: number) {
    if (reducedMotion()) return;
    const root = this.root.getBoundingClientRect();
    const at = this.el('[data-el="score"]').getBoundingClientRect();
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

  protected vibrate(pattern: number | number[]) {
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
    const hit = this.hitTest(this.state, this.layout, x, y);
    if (!hit) return;
    e.preventDefault();
    this.drag = { pointerId: e.pointerId, hit, x0: x, y0: y, dx: 0, dy: 0, moving: false };
    this.stage.setPointerCapture(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId || d.hit.p === 'stock' || d.hit.fixed || !this.layout) return;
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
    if (d.hit.p === 'cards' && (d.moving || !this.ignoresTap(d.hit.source))) {
      this.sound.invalid();
      if (!d.moving) this.shake(d.hit.cards);
    }
  };

  private onCancel = (e: PointerEvent) => {
    if (this.drag?.pointerId === e.pointerId) this.cancelDrag();
  };

  /** Potez na koji se odnosi dodir ili spuštanje karata. */
  private resolve(d: Drag<Src>): M | null {
    if (d.hit.p === 'stock') return this.stockMove();
    if (d.hit.fixed) return null;
    if (!d.moving) return this.tapMove(d.hit.source);
    return this.dropMove(d.hit.source, d.hit.cards[0], d.dx, d.dy);
  }

  /** Dozvoljeno mjesto s najvećim preklapanjem. */
  private dropMove(source: Src, card: number, dx: number, dy: number): M | null {
    const l = this.layout;
    if (!l) return null;
    const dropped = { x: l.cards[card].x + dx, y: l.cards[card].y + dy, w: l.cardW, h: l.cardH };
    let best: M | null = null;
    let bestArea = 0;
    for (const target of this.dropTargets(l)) {
      const area = overlap(dropped, target.rect);
      if (area <= bestArea) continue;
      const move = target.move(source);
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

  protected cancelDrag() {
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
    const act = btn.dataset.act!;
    if (act === 'undo') this.undo();
    else if (act === 'new') {
      if (this.izazov) this.confirmEnd();
      else this.confirmNew();
    }
    else if (act === 'help') this.showHelp();
    else if (act === 'mode') this.openMenu();
    else this.onAction(act);
  };

  protected openDialog(
    html: string,
    label: string,
    actions: Record<string, () => void>,
    escape?: string,
  ) {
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

  /** Pravila: dugme je na dnu, pa se prozor vrati na početak teksta. */
  protected openHelp(html: string) {
    const izazov = this.izazov ? `<h2>Dnevni izazov</h2><ul>${this.challengeRules()}</ul>` : '';
    this.openDialog(
      `${izazov}${html}<button type="button" class="sol-btn sol-btn-main" data-act="close">Nazad u igru</button>`,
      'Pravila i bodovanje',
      { close: () => this.closeDialog() },
      'close',
    );
    this.overlay.firstElementChild!.scrollTop = 0;
  }

  protected closeDialog() {
    if (this.overlay.hidden) return;
    this.overlay.hidden = true;
    this.overlay.innerHTML = '';
    this.overlay.onclick = this.overlay.onkeydown = null;
    this.main.inert = false;
    this.returnFocus?.focus({ preventScroll: true });
    this.returnFocus = null;
  }
}
