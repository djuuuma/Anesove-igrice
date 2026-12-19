import { iconSvg } from '../../../lib/icons';
import type { GameContext } from '../../types';
import { CARD_COUNT, rankOf, suitOf } from '../logic/cards';
import {
  applyMove,
  autoFinishMoves,
  bestMove,
  canAutoFinish,
  deal,
  hasAnyMove,
  isWon,
  moveTo,
  type Draw,
  type Move,
  type Source,
  type State,
} from '../logic/game';
import { parseRun, replay, serializeRun } from '../logic/run';
import { scoreOf, type Score } from '../logic/score';
import { suitSvg } from './cardView';
import { GameTable, formatTime, type DropTarget } from './GameTable';
import { computeLayout, hitTest, type Layout, type Rect } from './layout';
import { KLASICNI, drawFor, type KlasicniMode } from './modes';

/** Broj karata licem dolje u kolonama (kad padne, karta se upravo okrenula). */
const faceDown = (s: State) => s.columns.reduce((n, c) => n + c.down.length, 0);

/** Klasični soliter (Klondike): mod Klasični otvara po jednu kartu, a mod Tri karte po tri. */
export class KlasicniTable extends GameTable<State, Move, Source, Layout> {
  private readonly draw: Draw;

  constructor(
    container: HTMLElement,
    ctx: GameContext,
    openMenu: () => void,
    mode: KlasicniMode = KLASICNI,
  ) {
    super(container, ctx, mode, openMenu);
    this.draw = drawFor(mode);
  }

  protected markup() {
    return {
      hud: `
        ${this.hudFirst()}
        <div class="sol-score"><span>Bodovi</span><b data-el="score"></b></div>
        <div><span>Vrijeme</span><b data-el="time"></b></div>`,
      tools: `
        <button type="button" data-act="undo" data-el="undo" aria-label="Poništi potez">${iconSvg('ponisti')} <span>Poništi</span></button>
        <button type="button" data-act="finish" data-el="finish" class="sol-finish" hidden><span>Završi</span></button>
        ${this.roundTools()}
        <button type="button" data-act="help" aria-label="Pravila i bodovanje">?</button>`,
    };
  }

  protected faces() {
    return Array.from({ length: CARD_COUNT }, (_, c) => ({ rank: rankOf(c), suit: suitOf(c) }));
  }

  protected slots(): [string, string][] {
    return [
      ...[0, 1, 2, 3].map((i): [string, string] => [`f${i}`, suitSvg(i)]),
      ['waste', ''],
      ['stock', iconSvg('nova')],
      ...Array.from({ length: 7 }, (_, i): [string, string] => [`c${i}`, '']),
    ];
  }

  protected computeLayout(s: State, width: number, height: number) {
    return computeLayout(s, width, height);
  }

  protected slotRects(l: Layout) {
    const rects: Record<string, Rect> = { waste: l.waste, stock: l.stock };
    l.foundations.forEach((r, i) => (rects[`f${i}`] = r));
    l.columns.forEach((r, i) => (rects[`c${i}`] = r));
    return rects;
  }

  protected hitTest(s: State, l: Layout, x: number, y: number) {
    return hitTest(s, l, x, y);
  }

  protected dealOrder(s: State) {
    const order: number[] = [];
    for (let row = 0; row < 7; row++) {
      for (let i = row; i < 7; i++) {
        const col = s.columns[i];
        order.push([...col.down, ...col.up][row]);
      }
    }
    return order;
  }

  protected deal(seed: number) {
    return deal(seed, this.draw);
  }
  protected applyMove(s: State, m: Move) {
    return applyMove(s, m);
  }
  protected replay(seed: number, moves: readonly Move[]) {
    return replay(seed, moves, this.draw);
  }
  protected isWon(s: State) {
    return isWon(s);
  }
  protected hasAnyMove(s: State) {
    return hasAnyMove(s);
  }
  protected tapMove(source: Source) {
    return bestMove(this.state, source);
  }
  /** Karta s baze se vraća samo prevlačenjem, pa dodir na nju nije greška. */
  protected ignoresTap(source: Source) {
    return source.p === 'foundation';
  }

  protected stockMove(): Move | null {
    if (this.state.stock.length) return { t: 'draw' };
    return this.state.waste.length ? { t: 'recycle' } : null;
  }

  protected dropTargets(l: Layout): DropTarget<Move, Source>[] {
    const { cardW: w, cardH: h } = l;
    return [
      ...l.foundations.map((rect) => ({
        rect,
        move: (source: Source) => moveTo(this.state, source, { p: 'foundation' }),
      })),
      ...l.columns.map((slot, i) => {
        const col = this.state.columns[i];
        const last = col.up[col.up.length - 1];
        const bottom = last === undefined ? slot.y + h : l.cards[last].y + h;
        return {
          // Cijela kolona prima karte, i malo ispod zadnje karte.
          rect: { x: slot.x, y: slot.y, w, h: bottom - slot.y + h * 0.5 },
          move: (source: Source) => moveTo(this.state, source, { p: 'column', i }),
        };
      }),
    ];
  }

  protected points(s: State) {
    return scoreOf(s, this.undos, this.ended ? this.activeMs : 0).total;
  }

  protected saveRun() {
    if (this.ended || this.debug || !this.clockStarted) return;
    const { seed, moves, undos, bestAtStart } = this;
    this.writeRun(serializeRun({ seed, moves, undos, activeMs: this.playedMs(), bestAtStart }, this.draw));
  }

  protected restore() {
    const saved = parseRun(this.readRun(), this.draw);
    if (!saved || !this.fitsChallenge(saved.run.seed)) return false;
    const { run, state } = saved;
    this.begin({ ...run, state, bestAtStart: Math.min(run.bestAtStart, this.best) });
    this.startClock();
    return true;
  }

  protected onMove(move: Move, prev: State, next: State) {
    if (move.t === 'draw') this.sound.draw();
    else if (move.t === 'recycle') this.sound.shuffle();
    else if (move.t === 'wf' || move.t === 'cf') {
      const pile = move.t === 'wf' ? prev.waste : prev.columns[move.from].up;
      this.sound.foundation(rankOf(pile[pile.length - 1]));
      this.vibrate(15);
    } else this.sound.place();
    if (faceDown(next) < faceDown(prev)) this.sound.flip(0.12);
  }

  protected onAction(act: string) {
    if (act === 'finish') this.autoFinish();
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
    this.onWin(frames);
  }

  /** Zaključi partiju tačno jednom: obriši zapis, pa javi rezultat launcheru. */
  private finishRound(): { score: Score; durationMs: number; isRecord: boolean } {
    this.stopClock();
    this.ended = true;
    const durationMs = this.activeMs;
    const score = scoreOf(this.state, this.undos, durationMs);
    const isRecord = score.total > this.bestAtStart;
    this.writeRun(null);
    this.report(score.total, durationMs);
    return { score, durationMs, isRecord };
  }

  protected onWin(frames: State[]) {
    const { score, durationMs, isRecord } = this.finishRound();
    // značka „Bez kajanja“: pobjeda bez ijednog poništavanja (Klasični ili Tri karte)
    if (this.undos === 0 && !this.debug) this.ctx.onAchievement('soliter.bez-ponistavanja');
    this.playWin(frames, () =>
      this.izazov
        ? this.showChallengeCard(score.total, durationMs, true, this.scoreRows(score, durationMs))
        : this.showWinCard(score, durationMs, isRecord),
    );
  }

  protected endChallenge() {
    if (this.ended) return;
    const { score, durationMs } = this.finishRound();
    this.updateHud();
    this.showChallengeCard(score.total, durationMs, false, this.scoreRows(score, durationMs));
  }

  protected updateHud() {
    super.updateHud();
    this.el('[data-el="finish"]').hidden = this.ended || !canAutoFinish(this.state);
  }

  protected confirmNew() {
    if (!this.clockStarted || this.debug) {
      this.startRound();
      return;
    }
    const note = this.ctx.playerId
      ? 'Ova partija se završava i rezultat se upisuje na rang-listu.'
      : 'Ova partija se završava.';
    this.openDialog(
      `<h2>Nova igra?</h2>
       <div class="sol-total">${this.points(this.state)}</div>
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

  protected showHelp() {
    this.openHelp(
      `<h2>Kako se igra</h2>
       <ul>
         <li>Složi sve karte na 4 baze, po boji, od asa do kralja.</li>
         <li>U kolonama slaži naniže, naizmjenično crvene i crne. U praznu kolonu ide samo kralj.</li>
         ${
           this.draw === 3
             ? '<li>Dodirni špil za tri nove karte. Igrati se može samo gornja (desna) otvorena karta.</li><li>Dodirni kartu da sama ode na najbolje mjesto ili je prevuci.</li>'
             : '<li>Dodirni kartu da sama ode na najbolje mjesto ili je prevuci. Dodirni špil za novu kartu.</li>'
         }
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
       ${this.draw === 3 ? '<p>„Završi“ se pojavi kad su sve karte u kolonama otvorene i kad igra sama može složiti ostatak.</p>' : ''}`,
    );
  }

  /** Raspodjela bodova (redovi koji nisu nula). */
  private scoreRows(score: Score, durationMs: number) {
    const row = (label: string, value: number, sign = '+') =>
      value ? `<dt>${label}</dt><dd>${sign}${value}</dd>` : '';
    return `<dl>
         ${row('Karte na bazama', score.foundation)}
         ${row('Otkrivene karte', score.revealed)}
         ${row('Poništavanja', score.undoPenalty, '−')}
         ${row('Vraćanja u špil', score.recyclePenalty, '−')}
         ${row('Pobjeda', score.win)}
         ${row(`Brzina (${formatTime(durationMs)})`, score.time)}
       </dl>`;
  }

  private showWinCard(score: Score, durationMs: number, isRecord: boolean) {
    this.openDialog(
      `<h2>${isRecord ? 'Novi rekord!' : 'Pobjeda!'}</h2>
       <div class="sol-total">${score.total}</div>
       ${this.scoreRows(score, durationMs)}
       <p>Vrijeme ${formatTime(durationMs)} · Rekord ${this.best}</p>
       <button type="button" class="sol-btn sol-btn-main" data-act="again">Igraj ponovo</button>
       <button type="button" class="sol-btn" data-act="exit">Izlaz</button>`,
      isRecord ? 'Novi rekord' : 'Pobjeda',
      { again: () => this.startRound(), exit: () => this.ctx.onExit() },
    );
  }
}
