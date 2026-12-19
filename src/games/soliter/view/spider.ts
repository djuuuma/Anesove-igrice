import { iconSvg } from '../../../lib/icons';
import type { GameContext } from '../../types';
import { CARD_COUNT, rankOf, spiderSuit, type Suits } from '../logic/spider/cards';
import {
  COLUMNS,
  applyMove,
  bestMove,
  canDeal,
  deal,
  hasAnyMove,
  hint,
  isWon,
  linkCount,
  moveTo,
  replay,
  type SpiderMove,
  type SpiderSource,
  type SpiderState,
} from '../logic/spider/game';
import {
  MAX_LINKS,
  movesMultiplier,
  seriesTotal,
  stagePoints,
  timeMultiplier,
  winBonus,
  type WonStage,
} from '../logic/spider/score';
import {
  MAX_STAGE_HINTS,
  MAX_UNDOS,
  SPIDER_RUN_VERSION,
  START_HINTS,
  moveCount,
  nextStage,
  parseSpider,
  seriesMs,
  serializeSpider,
  stageHints,
  stageStarted,
  type SpiderRun,
} from '../logic/spider/series';
import { GameTable, formatTime, newSeed, reducedMotion, type DropTarget } from './GameTable';
import type { Rect } from './layout';
import { SPIDER, suitsFor, type SpiderMode } from './modes';
import { computeSpiderLayout, spiderHitTest, type SpiderLayout } from './spiderLayout';

const HINT_MS = 1500;
const DEAL_CARD_DELAY_MS = 35;
const RUN_CARD_DELAY_MS = 25;
/** Put etapa na kartici etape: medalja zasja, bodovi se izbroje, žeton skoči, stignu savjeti. */
const MEDAL_AT_MS = 250;
const COUNT_MS = 800;
const HOP_AT_MS = 700;
const HOP_MS = 420;
const GAIN_AT_MS = 1250;
/** Medalje na putu etapa. */
const PATH_LEN = 5;

const faceDown = (s: SpiderState) => s.columns.reduce((n, c) => n + c.down.length, 0);

/** Medalje etapa od `first`: dobijene su zlatne, `lit` je istaknuta. */
function pathMedals(first: number, won: number, lit: number, extra: (stage: number) => string = () => '') {
  return Array.from({ length: PATH_LEN }, (_, i) => {
    const s = first + i;
    const cls = s <= won ? ' sol-medal-won' : s === lit ? ' sol-medal-lit' : '';
    return `<i class="sol-medal${cls}${extra(s)}">${s}</i>`;
  }).join('');
}

/** Spider s jednom ili dvije boje: niz etapa u kojem se bodovi prenose. */
export class SpiderTable extends GameTable<SpiderState, SpiderMove, SpiderSource, SpiderLayout> {
  private readonly suits: Suits;
  /** Dobijene etape. Kad je etapa upravo dobijena (`ended`), već je u spisku. */
  private won: WonStage[] = [];
  /** Savjeti na početku etape i iskorišteni u njoj; ostatak se prenosi u sljedeću etapu. */
  private hintBank = START_HINTS;
  private hints = 0;
  private recordShown = false;
  private info: HTMLElement | null = null;
  private hintTimer = 0;
  private hinted: HTMLElement[] = [];
  /** Tajmeri animacije na kartici etape. */
  private fxTimers: number[] = [];

  constructor(
    container: HTMLElement,
    ctx: GameContext,
    openMenu: () => void,
    mode: SpiderMode = SPIDER,
  ) {
    super(container, ctx, mode, openMenu);
    this.suits = suitsFor(mode);
  }

  destroy() {
    clearTimeout(this.hintTimer);
    this.clearFx();
    super.destroy();
  }

  private clearFx() {
    this.fxTimers.forEach((t) => clearTimeout(t));
    this.fxTimers = [];
  }

  protected markup() {
    return {
      hud: `
        ${this.hudFirst()}
        <div class="sol-score"><span>Bodovi</span><b data-el="score"></b></div>
        <div><span>Vrijeme</span><b><i data-el="time"></i> <i class="sol-mult" data-el="time-mult"></i></b></div>`,
      tools: `
        <button type="button" data-act="undo" data-el="undo" class="sol-limited">${iconSvg('ponisti')} <span>Poništi</span> <b data-el="undos-left"></b></button>
        <button type="button" data-act="hint" data-el="hint" class="sol-limited">${iconSvg('savjet')} <span>Savjet</span> <b data-el="hints-left"></b></button>
        ${this.roundTools()}
        <button type="button" data-act="help" aria-label="Pravila i bodovanje">?</button>`,
    };
  }

  protected faces() {
    return Array.from({ length: CARD_COUNT }, (_, c) => ({
      rank: rankOf(c),
      suit: spiderSuit(c, this.suits),
    }));
  }

  protected slots(): [string, string][] {
    return [
      ['done', ''],
      ['stock', ''],
      ...Array.from({ length: COLUMNS }, (_, i): [string, string] => [`c${i}`, '']),
    ];
  }

  protected computeLayout(s: SpiderState, width: number, height: number) {
    return computeSpiderLayout(s, width, height);
  }

  protected slotRects(l: SpiderLayout) {
    const last = l.columns[COLUMNS - 1];
    const rects: Record<string, Rect> = { done: l.completed, stock: { ...last, y: l.stock.y } };
    l.columns.forEach((r, i) => (rects[`c${i}`] = r));
    return rects;
  }

  protected hitTest(s: SpiderState, l: SpiderLayout, x: number, y: number) {
    return spiderHitTest(s, l, x, y);
  }

  protected dealOrder(s: SpiderState) {
    const order: number[] = [];
    for (let row = 0; row < 6; row++) {
      for (const { down, up } of s.columns) {
        const card = [...down, ...up][row];
        if (card !== undefined) order.push(card);
      }
    }
    return order;
  }

  protected render(animate: boolean, delays?: Map<number, number>) {
    this.clearHint();
    if (!this.info) {
      this.info = document.createElement('div');
      this.info.className = 'sol-info';
      this.info.innerHTML = `
        <span>Etapa <b data-el="stage"></b></span>
        <span>Potezi <b data-el="moves"></b> <i class="sol-mult" data-el="moves-mult"></i></span>`;
      this.stage.appendChild(this.info);
    }
    super.render(animate, delays);
    if (!this.layout) return;
    const { x, y, w, h } = this.layout.info;
    this.info.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  }

  protected deal(seed: number) {
    return deal(seed, this.suits);
  }
  protected applyMove(s: SpiderState, m: SpiderMove) {
    return applyMove(s, m);
  }
  protected replay(seed: number, moves: readonly SpiderMove[]) {
    return replay(seed, moves, this.suits);
  }
  protected isWon(s: SpiderState) {
    return isWon(s);
  }
  protected hasAnyMove(s: SpiderState) {
    return hasAnyMove(s);
  }
  protected tapMove(source: SpiderSource) {
    return bestMove(this.state, source);
  }

  /** Prazan špil se ne može dodirnuti (`spiderHitTest`), pa se ovdje uvijek dijeli. */
  protected stockMove(): SpiderMove | null {
    return canDeal(this.state) ? { t: 'deal' } : null;
  }

  protected dropTargets(l: SpiderLayout): DropTarget<SpiderMove, SpiderSource>[] {
    return l.zones.map((rect, i) => ({
      rect,
      move: (source) => moveTo(this.state, source, i),
    }));
  }

  // ---------- Niz etapa ----------

  /** Poslije „Kraj“ u izazovu nema dobijene etape, a etapa je i dalje prva. */
  private get stageNo() {
    return Math.max(1, this.ended ? this.won.length : this.won.length + 1);
  }

  private get run(): SpiderRun {
    const { won, seed, moves, undos, hintBank, hints, bestAtStart, recordShown } = this;
    const activeMs = this.playedMs();
    return {
      v: SPIDER_RUN_VERSION,
      won,
      seed,
      moves,
      undos,
      hintBank,
      hints,
      activeMs,
      bestAtStart,
      recordShown,
      ...(this.suits === 2 ? { suits: 2 as const } : {}),
    };
  }

  protected points(s: SpiderState) {
    if (this.ended) return seriesTotal(this.won);
    return seriesTotal(this.won, stagePoints(this.stageNo, linkCount(s)));
  }

  protected canUndo() {
    return super.canUndo() && this.undos < MAX_UNDOS;
  }

  protected saveRun() {
    if (this.ended || this.debug) return;
    if (this.won.length === 0 && !stageStarted(this.run)) return;
    this.writeRun(serializeSpider(this.run));
  }

  protected restore() {
    const saved = parseSpider(this.readRun(), this.suits);
    // Izazov je jedna etapa podjele dana.
    if (!saved || !this.fitsChallenge(saved.run.seed) || (this.izazov && saved.run.won.length > 0)) return false;
    const { run, state } = saved;
    this.won = run.won;
    this.hintBank = run.hintBank;
    this.hints = run.hints;
    this.recordShown = run.recordShown;
    this.begin({ ...run, state, bestAtStart: Math.min(run.bestAtStart, this.best) });
    if (this.clockStarted) this.startClock();
    return true;
  }

  /** Nova igra uvijek počinje novi niz, od prve etape. */
  protected startRound() {
    this.won = [];
    this.hintBank = START_HINTS;
    this.hints = 0;
    this.recordShown = false;
    super.startRound();
  }

  protected beforeSave() {
    if (this.recordShown || this.bestAtStart === 0 || this.debug || this.izazov) return;
    if (this.points(this.state) <= this.bestAtStart) return;
    this.recordShown = true;
    this.note('Novi rekord!');
    this.sound.win();
  }

  /**
   * Prvo se jednim zapisom sačuvaju dobijena i sljedeća etapa, pa se javi rezultat, pa animacija.
   * Tako se pobjeda ne može ni izgubiti ni upisati dvaput ako se aplikacija zatvori.
   */
  protected onWin(frames: SpiderState[]) {
    if (this.izazov) {
      this.winChallenge(frames);
      return;
    }
    this.stopClock();
    const stage = this.stageNo;
    const before = this.points(this.state);
    const next = nextStage(this.run, newSeed());
    this.ended = true;
    this.won = next.won;
    this.hintBank = next.hintBank;
    this.hints = 0;
    const total = seriesTotal(next.won);
    const isRecord = !this.recordShown && total > this.bestAtStart;
    next.recordShown = this.recordShown = this.recordShown || isRecord;
    this.writeRun(serializeSpider(next));
    this.report(total, seriesMs(next.won));
    // značka „Pauk“: dobijene etape u ovoj seriji (baza prima najviše 8)
    if (!this.debug) this.ctx.onAchievement('soliter-spider.etape', Math.min(next.won.length, 8));
    this.playWin(frames, () => this.showStageCard(stage, before, total, isRecord, next.seed));
  }

  /** Izazov je jedna etapa: pobjeda ga zaključuje bodovima te etape, bez nastavka u niz. */
  private winChallenge(frames: SpiderState[]) {
    this.stopClock();
    const won = nextStage(this.run, this.seed).won;
    this.ended = true;
    this.won = won;
    const total = seriesTotal(won);
    this.writeRun(null);
    this.report(total, won[0].activeMs);
    if (!this.debug) this.ctx.onAchievement('soliter-spider.etape', 1);
    this.playWin(frames, () => this.showChallengeCard(total, won[0].activeMs, true, this.stageRows(1, won[0]), false));
  }

  /** „Kraj“ u izazovu: bodovi etape do sada, bez bonusa za pobjedu. */
  protected endChallenge() {
    if (this.ended) return;
    this.stopClock();
    const total = this.points(this.state);
    this.ended = true;
    this.writeRun(null);
    this.report(total, this.activeMs);
    this.updateHud();
    this.showChallengeCard(total, this.activeMs, false);
  }

  /** Sto se promiješa i podijeli, a iznad njega je put etapa s novom etapom. */
  private startNextStage(seed: number) {
    const { debug } = this;
    this.clearFx();
    this.hints = 0;
    const stage = this.won.length + 1;
    const banner = document.createElement('div');
    banner.className = 'sol-path sol-path-table';
    banner.innerHTML = `${pathMedals(Math.max(1, stage - 3), stage - 1, stage)}<span>Etapa ${stage}</span>`;
    this.beginShuffledDeal(seed, this.bestAtStart, banner);
    this.debug = debug;
  }

  protected moveDelays(move: SpiderMove, prev: SpiderState, next: SpiderState) {
    const delays = new Map<number, number>();
    if (move.t === 'deal') {
      next.columns.forEach((_, i) =>
        delays.set(prev.stock[prev.stock.length - 1 - i], i * DEAL_CARD_DELAY_MS),
      );
    }
    for (const run of next.completed.slice(prev.completed.length)) {
      // Niz se skuplja od asa do kralja.
      run.forEach((card, k) => delays.set(card, (run.length - 1 - k) * RUN_CARD_DELAY_MS));
    }
    return delays;
  }

  protected onMove(move: SpiderMove, prev: SpiderState, next: SpiderState) {
    if (next.completed.length > prev.completed.length) {
      this.sound.run();
      this.vibrate([20, 30, 20]);
    } else if (move.t === 'deal') this.sound.shuffle();
    else this.sound.place();
    if (move.t !== 'deal' && faceDown(next) < faceDown(prev)) this.sound.flip(0.12);
  }

  // ---------- Savjet ----------

  protected onAction(act: string) {
    if (act === 'hint') this.showHint();
  }

  private showHint() {
    if (this.ended || this.hintBank - this.hints === 0 || this.hinted.length > 0) return;
    const m = hint(this.state);
    if (!m) {
      this.note(canDeal(this.state) ? 'Podijeli nove karte.' : 'Nema korisnog poteza.');
      return;
    }
    this.cancelDrag();
    this.hints++;
    this.saveRun();
    this.updateHud();
    const target = this.state.columns[m.to].up;
    this.hinted = this.state.columns[m.from].up.slice(-m.count).map((card) => this.cardEls[card]);
    this.hinted.push(
      target.length ? this.cardEls[target[target.length - 1]] : this.slotEls.get(`c${m.to}`)!,
    );
    this.hinted.forEach((el) => el.classList.add('sol-hint'));
    this.sound.hint();
    this.hintTimer = window.setTimeout(() => this.clearHint(), HINT_MS);
  }

  private clearHint() {
    clearTimeout(this.hintTimer);
    this.hinted.forEach((el) => el.classList.remove('sol-hint'));
    this.hinted = [];
  }

  // ---------- Bodovi i prozori ----------

  protected updateHud() {
    super.updateHud();
    const undosLeft = MAX_UNDOS - this.undos;
    const hintsAvail = this.hintBank - this.hints;
    this.el('[data-el="undos-left"]').textContent = String(undosLeft);
    this.el('[data-el="hints-left"]').textContent = String(hintsAvail);
    this.el('[data-el="undo"]').setAttribute('aria-label', `Poništi potez, preostalo ${undosLeft}`);
    const hintBtn = this.el<HTMLButtonElement>('[data-el="hint"]');
    hintBtn.setAttribute('aria-label', `Savjet, preostalo ${hintsAvail}`);
    hintBtn.disabled = this.ended || hintsAvail === 0;
    const moves = moveCount(this.run);
    this.el('[data-el="stage"]').textContent = String(this.stageNo);
    this.el('[data-el="moves"]').textContent = String(moves);
    this.el('[data-el="moves-mult"]').textContent = movesMultiplier(moves);
  }

  protected updateTime() {
    super.updateTime();
    this.el('[data-el="time-mult"]').textContent = timeMultiplier(this.playedMs());
  }

  protected confirmNew() {
    const started = stageStarted(this.run);
    if (this.debug || (!started && this.won.length === 0)) {
      this.startRound();
      return;
    }
    const note = started && this.ctx.playerId ? ' Rezultat se upisuje na rang-listu.' : '';
    this.openDialog(
      `<h2>Nova igra?</h2>
       <div class="sol-total">${this.points(this.state)}</div>
       <p>Niz se završava. Nova igra počinje od etape 1.${note}</p>
       <button type="button" class="sol-btn" data-act="keep">Nastavi ovaj niz</button>
       <button type="button" class="sol-btn sol-btn-main" data-act="new">Nova igra</button>`,
      'Nova igra',
      { keep: () => this.closeDialog(), new: () => this.endSeries() },
      'keep',
    );
  }

  /** Nezapočeta etapa ne donosi ništa novo: ukupni bodovi su već poslani poslije pobjede. */
  private endSeries() {
    if (stageStarted(this.run)) {
      this.stopClock();
      const total = this.points(this.state);
      this.writeRun(null);
      this.report(total, seriesMs(this.won, this.activeMs));
    }
    this.startRound();
  }

  protected showHelp() {
    this.openHelp(
      `<h2>Kako se igra</h2>
       <ul>
         ${
           this.suits === 2
             ? `<li>Karte su pik i srce. Slaži naniže, od kralja do asa: svaka karta smije na kartu za jedan veću, bilo koje boje.</li>
         <li>Zajedno se prenosi samo niz iste boje (ili njegov donji dio). Potamnjene karte se ne mogu uzeti. U praznu kolonu ide svaka karta ili niz.</li>
         <li>Niz od kralja do asa iste boje se sam sklanja. Složi svih 8 nizova.</li>`
             : `<li>Slaži karte naniže, od kralja do asa. Završen niz se sam sklanja. Složi svih 8 nizova.</li>
         <li>Možeš prenijeti niz ili njegov donji dio. Potamnjene karte se ne mogu uzeti. U praznu kolonu ide svaka karta ili niz.</li>`
         }
         <li>Dodirni kartu da sama ode na najbolje mjesto ili je prevuci. Dodirni špil za po jednu kartu na svaku kolonu, i na prazne.</li>
         <li>Kad složiš sve, počinje nova etapa, a bodovi se prenose. Niz se završava tek kad izabereš „Nova igra“.</li>
         <li>U svakoj etapi imaš ${MAX_UNDOS} poništavanja. Poništen potez se i dalje broji.</li>
         <li>Na početku imaš ${START_HINTS} savjeta. Dobijena etapa donosi još: prva ${stageHints(1)}, druga ${stageHints(2)}, treća ${stageHints(3)}, a svaka sljedeća ${MAX_STAGE_HINTS}. Neiskorišteni savjeti se prenose u sljedeću etapu.</li>
         <li>Podjela je slučajna, pa se neke partije ne mogu riješiti.</li>
       </ul>
       <h2>Bodovi</h2>
       <dl>
         <dt>Karta na kartu za jedan veću${this.suits === 2 ? ', iste boje' : ''}</dt><dd>60 × etapa</dd>
         <dt>Razdvojene karte</dt><dd>−60 × etapa</dd>
         <dt>Završen niz</dt><dd>ostaje u bodovima</dd>
         <dt>Dobijena etapa</dt><dd>1000 × etapa × vrijeme × potezi</dd>
       </dl>
       <p>Množioci važe <b>samo za bonus na kraju etape</b> i u svakoj etapi kreću od ×3. Vrijeme pada na ×1 od 4. do 16. minute, a potezi od 120. do 240. poteza. Vrijeme teče i dok čitaš pravila.</p>`,
    );
  }

  private showStageCard(
    stage: number,
    before: number,
    total: number,
    isRecord: boolean,
    seed: number,
  ) {
    const won = this.won[stage - 1];
    const gained = stageHints(stage);
    const first = Math.max(1, stage - 2);
    // Upravo dobijena etapa tek treba zasjati, a žeton čeka na njoj.
    const medals = pathMedals(first, stage - 1, stage + 1, (s) => (s === stage ? ' sol-medal-new' : ''));
    this.openDialog(
      `<div class="sol-path" aria-hidden="true">${medals}<b class="sol-token"></b></div>
       <h2>Etapa ${stage} završena!</h2>
       ${isRecord ? '<p class="sol-record">Novi rekord!</p>' : ''}
       <div class="sol-total" data-el="stage-total">${total}</div>
       ${this.stageRows(stage, won)}
       <p>Ukupno ${total} · Rekord ${this.best}</p>
       <p class="sol-gain"><b class="sol-pill" data-el="gain">+${gained} savjeta</b> Sada imaš ${this.hintBank}.</p>
       <button type="button" class="sol-btn sol-btn-main" data-act="next">Sljedeća etapa</button>
       <button type="button" class="sol-btn" data-act="exit">Izlaz</button>`,
      `Etapa ${stage} završena`,
      { next: () => this.startNextStage(seed), exit: () => this.ctx.onExit() },
    );
    this.playStagePath(before, total);
  }

  /** Bodovi dobijene etape. */
  private stageRows(stage: number, won: WonStage) {
    return `<dl>
         <dt>Karte u etapi</dt><dd>+${stagePoints(stage, MAX_LINKS)}</dd>
         <dt>Vrijeme ${formatTime(won.activeMs)}</dt><dd>${timeMultiplier(won.activeMs)}</dd>
         <dt>Potezi ${won.moves}</dt><dd>${movesMultiplier(won.moves)}</dd>
         <dt>Bonus za pobjedu</dt><dd>+${winBonus(stage, won)}</dd>
       </dl>`;
  }

  protected challengeRules() {
    return `${super.challengeRules()}
         <li>Igra se samo jedna etapa: bodovi te etape su rezultat.</li>`;
  }

  /** Animacija puta etapa na kartici. Dodir na dugme je ne čeka. */
  private playStagePath(before: number, total: number) {
    const box = this.el('.sol-dialog');
    const path = box.querySelector<HTMLElement>('.sol-path');
    const medal = box.querySelector<HTMLElement>('.sol-medal-new');
    const next = box.querySelector<HTMLElement>('.sol-medal-lit');
    const token = box.querySelector<HTMLElement>('.sol-token');
    const totalEl = box.querySelector<HTMLElement>('[data-el="stage-total"]');
    const gain = box.querySelector<HTMLElement>('[data-el="gain"]');
    if (!path || !medal || !next || !token || !totalEl || !gain) return;
    const over = (m: HTMLElement) =>
      `translate(${m.offsetLeft + (m.offsetWidth - token.offsetWidth) / 2}px, ${
        m.offsetTop + (m.offsetHeight - token.offsetHeight) / 2
      }px)`;
    const shine = () => {
      medal.classList.remove('sol-medal-new');
      medal.classList.add('sol-medal-won');
    };
    if (reducedMotion()) {
      shine();
      token.style.transform = over(next);
      return;
    }
    token.style.transform = over(medal);
    totalEl.textContent = String(before);
    this.fxTimers.push(
      window.setTimeout(() => {
        shine();
        this.sound.medal();
        medal.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], {
          duration: 500,
          easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)',
        });
        this.countUp(totalEl, before, total);
      }, MEDAL_AT_MS),
      window.setTimeout(() => {
        const from = over(medal);
        const to = over(next);
        token.style.transform = to;
        token.animate(
          [
            { transform: from, easing: 'ease-out' },
            { transform: `${from} translate(${(next.offsetLeft - medal.offsetLeft) / 2}px, -12px)`, easing: 'ease-in' },
            { transform: to },
          ],
          { duration: HOP_MS },
        );
      }, HOP_AT_MS),
      window.setTimeout(() => {
        this.sound.place();
        next.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], {
          duration: 260,
        });
      }, HOP_AT_MS + HOP_MS),
      window.setTimeout(() => this.sound.hintsGained(), GAIN_AT_MS),
    );
    gain.animate(
      [
        { opacity: 0, transform: 'scale(0.3)' },
        { opacity: 1, transform: 'scale(1.2)', offset: 0.6 },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 420, delay: GAIN_AT_MS, easing: 'ease-out', fill: 'backwards' },
    );
  }

  /** Bodovi rastu do ukupnih; stane ako se kartica zatvori. */
  private countUp(el: HTMLElement, from: number, to: number) {
    const start = performance.now();
    const step = (now: number) => {
      if (!el.isConnected) return;
      const p = Math.min(1, (now - start) / COUNT_MS);
      el.textContent = String(Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
