/**
 * Asocijacije (`asocijacije`) u grupnoj igri: N rundi, igrači idu redom po mjestima od domaćina
 * runde. GrupaApp ga zove kroz tanke kuke (onGrupa / html / tick / onAct / onInput /
 * afterRender), isto kao ostale dijelove (grupaParovi.ts, grupaSkocko.ts).
 *
 * Tabla je ista kao u dvoboju (view/shared/asocBoard.ts); boja kolone = boja igrača koji ju je
 * riješio (`sb-seat-N`). Iznad table traka „Red:“ pokazuje ko je na potezu i ko slijedi; na
 * semaforu igrač na potezu pulsira, a domaćin runde ima krunu. Bodovi se dodaju odmah poslije
 * pogotka („+N“ odleti od rješenja do kartice igrača); na kraju runde se otkrije cijela tabla i
 * lista bodova runde.
 */
import { allOpen, HIT_SECONDS, TURN_SECONDS } from '../logic/asocijacije';
import { initial, type Grupa } from '../logic/grupa';
import {
  asocHostOf,
  canGuessTargetGrupa,
  mayGuessGrupa,
  mayOpenGrupa,
  rankAsocRound,
  roundPointsGrupa,
  solvedText,
  turnOrder,
  type GrupaAsocData,
  type GrupaAsocLast,
} from '../logic/grupaAsocijacije';
import { duelErrorMessage } from '../net/api';
import type { GrupaBackend, GrupaSnapshot } from '../net/grupaApi';
import type { SkockoChip } from './grupaSkocko';
import { renderAsocBoard, type AsocFx } from './shared/asocBoard';
import { esc, reducedMotion, wait } from './shared/dom';
import { flyGain } from './shared/fly';
import { SPIN_FALLBACK_MS } from './shared/spin';
import { buzz } from './skockoView';

/** Šta GrupaAsocPart treba od GrupaApp-a. */
export interface GrupaAsocHost {
  readonly host: HTMLElement;
  readonly root: HTMLElement;
  readonly fx: HTMLElement;
  /** Rezultat koji se prikazuje dok bodovi lete (po mjestu). */
  readonly scoreShow: Map<number, number>;
  vibrationOn(): boolean;
  backend(): GrupaBackend | null;
  grupa(): Grupa | null;
  me(): number | null;
  serverNow(): number;
  isSpinning(g: Grupa): boolean;
  render(): void;
  applySnapshot(s: GrupaSnapshot): void;
  sync(force: boolean): void;
  setError(msg: string): void;
}

/** Kartica na semaforu: stanje dijela igre + kruna domaćina runde. */
export interface AsocChip extends SkockoChip {
  host: boolean;
}

export class GrupaAsocPart {
  /** Potez se šalje (dugmad zaključana dok ne stigne odgovor). */
  private pending = false;
  /** Šta pogađam (0..3 kolona, 4 konačno); null = unos zatvoren. */
  private target: number | null = null;
  private text = '';
  /** Animacija zadnjeg poteza (samo dok je `move` isti). */
  private fx: AsocFx | null = null;
  private fxTimer: ReturnType<typeof setTimeout> | undefined;
  private lockKey = '';

  constructor(private readonly h: GrupaAsocHost) {}

  /** Nova runda (ili izlaz s ekrana): ništa iz prethodne runde ne smije ostati. */
  reset() {
    this.pending = false;
    this.target = null;
    this.text = '';
    this.fx = null;
    clearTimeout(this.fxTimer);
  }

  destroy() {
    this.reset();
  }

  private gone(g: Grupa) {
    return g.igraci.map((p) => p.left);
  }

  private name(g: Grupa, seat: number) {
    return seat === this.h.me() ? 'Ti' : (g.igraci[seat]?.name ?? '?');
  }

  /** Moj potez u igri (može se pokazati unos, i dok se šalje). */
  private myMove(g: Grupa): boolean {
    const d = g.asoc;
    const me = this.h.me();
    return (
      g.phase === 'play' &&
      !!d &&
      me !== null &&
      !g.igraci[me]?.left &&
      d.turn === me &&
      !this.h.isSpinning(g) &&
      g.deadline !== null &&
      this.h.serverNow() < g.deadline
    );
  }

  /** Moj potez i mogu odmah igrati (ništa se ne šalje, ima veze sa serverom). */
  private canAct(g: Grupa): boolean {
    return this.myMove(g) && !this.pending && !!this.h.backend();
  }

  // -------------------------------------------------------------------------
  // Unos
  // -------------------------------------------------------------------------

  private async act(kind: 'open' | 'guess' | 'pass', arg = 0) {
    const g = this.h.grupa();
    const api = this.h.backend();
    const d = g?.asoc;
    if (!g || !api || !d || !this.canAct(g)) return;
    const gone = this.gone(g);
    if (kind === 'open' && (!mayOpenGrupa(d, gone) || d.fields[arg] !== null)) return;
    if (kind === 'pass' && !mayGuessGrupa(d, gone)) return;
    const text = this.text.trim();
    if (kind === 'guess' && (!canGuessTargetGrupa(d, gone, arg) || !text)) return;
    this.pending = true;
    this.h.setError('');
    this.h.render();
    try {
      const s =
        kind === 'open'
          ? await api.asocOpen(g.id, g.stage, d.move, arg)
          : kind === 'guess'
            ? await api.asocGuess(g.id, g.stage, d.move, arg, text)
            : await api.asocPass(g.id, g.stage, d.move);
      this.pending = false;
      if (kind === 'guess') {
        this.target = null;
        this.text = '';
      }
      this.h.applySnapshot(s);
      this.h.render();
    } catch (e) {
      this.pending = false;
      this.h.setError(duelErrorMessage(e));
      this.h.render();
      this.h.sync(true);
    }
  }

  /** Otvori unos odgovora za cilj (kolona 0..3 ili konačno). */
  private pick(target: number) {
    const g = this.h.grupa();
    const d = g?.asoc;
    if (!g || !d || !this.canAct(g) || !canGuessTargetGrupa(d, this.gone(g), target)) return;
    if (this.target !== target) this.text = '';
    this.target = target;
    this.h.render();
    const input = this.h.root.querySelector<HTMLInputElement>('[data-field="asoc"]');
    input?.focus();
    input?.scrollIntoView({ block: 'nearest' });
  }

  /** Klik na `[data-act]`; true ako su ga Asocijacije obradile. */
  onAct(act: string, el: HTMLElement): boolean {
    switch (act) {
      case 'asoc-open':
        void this.act('open', Number(el.dataset.f));
        return true;
      case 'asoc-pick':
        this.pick(Number(el.dataset.t));
        return true;
      case 'asoc-guess':
        if (this.target !== null) void this.act('guess', this.target);
        return true;
      case 'asoc-cancel':
        this.target = null;
        this.text = '';
        this.h.render();
        return true;
      case 'asoc-pass':
        void this.act('pass');
        return true;
    }
    return false;
  }

  /** Kucanje odgovora (polje `data-field="asoc"`). */
  onInput(el: HTMLInputElement): boolean {
    if (el.dataset.field !== 'asoc') return false;
    this.text = el.value;
    const btn = this.h.root.querySelector<HTMLButtonElement>('[data-act="asoc-guess"]');
    if (btn) btn.disabled = this.pending || !el.value.trim();
    return true;
  }

  /** Prije crtanja: gdje je kursor u polju za odgovor (da ga crtanje ne izgubi). */
  captureInput(): { start: number | null; end: number | null } | null {
    const el = document.activeElement as HTMLInputElement | null;
    return el?.dataset?.field === 'asoc' && this.h.root.contains(el) ? { start: el.selectionStart, end: el.selectionEnd } : null;
  }

  /** Poslije crtanja: vrati ukucan tekst i kursor. */
  afterRender(keep: { start: number | null; end: number | null } | null) {
    const input = this.h.root.querySelector<HTMLInputElement>('[data-field="asoc"]');
    if (!input) return;
    input.value = this.text;
    if (keep) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(keep.start, keep.end);
    }
  }

  // -------------------------------------------------------------------------
  // Prelazi (zove applySnapshot PRIJE render(); vraćena funkcija ide POSLIJE render())
  // -------------------------------------------------------------------------

  onGrupa(cur: Grupa | null, g: Grupa, live: boolean): (() => void) | null {
    const b = g.asoc;
    const me = this.h.me();
    // Nije više moj potez (ili je runda gotova) → unos se zatvara.
    if (!b || g.phase !== 'play' || b.turn !== me) {
      this.target = null;
      this.text = '';
    }
    const a = cur && cur.id === g.id && cur.stage === g.stage ? cur.asoc : null;
    if (!live || !a || !b || b.move <= a.move) return null;

    // Konačno rješenje otvara sva preostala polja (njihov tekst stiže u stage_result).
    const finalNow = b.final !== null && a.final === null;
    const opened = b.fields.flatMap((f, i) => ((f !== null || finalNow) && a.fields[i] === null ? [i] : []));
    const cols = finalNow ? [0, 1, 2, 3].filter((c) => a.cols[c] === null) : [];
    const guess = b.last?.kind === 'guess' ? b.last : null;
    this.fx = {
      move: b.move,
      opened,
      cols,
      hit: guess?.ok ? guess.target : null,
      miss: guess && !guess.ok ? guess.target : null,
    };
    clearTimeout(this.fxTimer);
    // Animacija se pusti jednom; kasniji prikazi je ne ponavljaju.
    this.fxTimer = setTimeout(() => (this.fx = null), 1600);
    if (guess && guess.by === me && this.h.vibrationOn()) buzz(guess.ok ? 30 : [50, 40, 50]);

    // Pogodak: „+N“ leti od rješenja do kartice igrača.
    if (!guess?.ok) return null;
    const seat = guess.by;
    const from = cur!.igraci[seat]?.score ?? 0;
    const to = g.igraci[seat]?.score ?? from;
    if (to <= from) return null;
    if (!reducedMotion()) this.h.scoreShow.set(seat, this.h.scoreShow.get(seat) ?? from);
    const shown = this.h.scoreShow.get(seat) ?? from;
    return () => void this.fly(g, seat, guess.target, shown, to);
  }

  private async fly(g: Grupa, seat: number, target: number, from: number, to: number) {
    const key = `${g.id}:${g.stage}`;
    const stale = () => {
      const now = this.h.grupa();
      return !now || `${now.id}:${now.stage}` !== key;
    };
    const done = () => {
      this.h.scoreShow.delete(seat);
      const el = this.h.root.querySelector(`[data-score="s${seat}"]`);
      const now = this.h.grupa();
      if (el && now) el.textContent = String(now.igraci[seat]?.score ?? '');
    };
    if (reducedMotion()) return done();
    try {
      await wait(350);
      const src = this.h.root.querySelector(`[data-asoc-t="${target}"]`);
      const dst = this.h.root.querySelector(`[data-score="s${seat}"]`);
      if (stale() || !src || !dst) return;
      await flyGain({
        host: this.h.host,
        fx: this.h.fx,
        src,
        dst,
        gain: to - from,
        from,
        to,
        fast: true,
        stale,
        scoreEl: () => this.h.root.querySelector<HTMLElement>(`[data-score="s${seat}"]`),
        onValue: (v) => this.h.scoreShow.set(seat, v),
      });
    } finally {
      done();
    }
  }

  // -------------------------------------------------------------------------
  // Vrijeme (zove tick() svakih 250 ms)
  // -------------------------------------------------------------------------

  tick(g: Grupa) {
    const d = g.asoc;
    if (!d || g.phase !== 'play' || g.deadline === null) return;
    // Rok je istekao, a tabla se još može dirati → zaključaj je.
    const k = `${g.id}:${g.stage}:${d.move}`;
    if (this.h.serverNow() >= g.deadline && this.lockKey !== k && this.h.root.querySelector('.sb-asoc .pickable, .sb-asoc-pass')) {
      this.lockKey = k;
      this.target = null;
      this.h.render();
    }
  }

  /** Puni krug prstena u ms: poslije pogotka 20 s, inače 30 s. */
  clockTotal(g: Grupa): number {
    const last = g.asoc?.last;
    return (last?.kind === 'guess' && last.ok ? HIT_SECONDS : TURN_SECONDS) * 1000;
  }

  // -------------------------------------------------------------------------
  // Prikaz
  // -------------------------------------------------------------------------

  /** Kartica igrača na semaforu (null = obična kartica GrupaApp-a). */
  chip(g: Grupa, i: number): AsocChip | null {
    const p = g.igraci[i];
    if (!p) return null;
    const d = g.asoc;
    const hostSeat = d?.host ?? asocHostOf(g.stages, g.stage);
    const host = hostSeat === i && !(g.phase === 'generate' && p.left);
    if (p.left) return { state: 'izašao', cls: 'left', done: false, host };
    if (g.phase === 'reveal') {
      const res = g.stageResult?.type === 'asocijacije' ? g.stageResult : null;
      return { state: `+${res?.igraci[i]?.points ?? 0}`, cls: '', done: false, host };
    }
    if (g.phase !== 'play' || !d) return { state: host ? 'prvi na potezu' : '&nbsp;', cls: '', done: false, host };
    const pts = roundPointsGrupa(d, i);
    if (d.turn === i) {
      return { state: this.h.isSpinning(g) ? 'prvi na potezu' : 'na potezu', cls: 'turn', done: false, host };
    }
    return { state: pts ? `+${pts}` : '&nbsp;', cls: '', done: false, host };
  }

  /** Faza „generate“: prazna tabla. */
  idleHtml(): string {
    return `<div class="sb-broj sb-asoc">${renderAsocBoard<number>({
      data: null,
      res: null,
      reveal: false,
      spinning: false,
      elapsed: 0,
      fx: null,
      myMove: false,
      myTurn: false,
      target: null,
      text: '',
      pending: false,
      mayOpen: false,
      canGuess: () => false,
      ownerCls: (s) => `sb-seat-${s}`,
    })}</div>`;
  }

  private board(g: Grupa, d: GrupaAsocData) {
    const gone = this.gone(g);
    const spinning = this.h.isSpinning(g);
    const myMove = this.myMove(g);
    const res = g.stageResult?.type === 'asocijacije' ? g.stageResult : null;
    return renderAsocBoard<number>({
      data: d,
      res,
      reveal: g.phase === 'reveal' && !!res,
      spinning,
      // Ulaz tokom vrtnje: polja padnu kvadrant po kvadrant (kašnjenje od početka vrtnje).
      elapsed: spinning ? Math.max(0, this.h.serverNow() - ((g.playFrom ?? 0) - SPIN_FALLBACK_MS)) : 0,
      fx: this.fx && this.fx.move === d.move ? this.fx : null,
      myMove,
      myTurn: myMove && this.canAct(g),
      target: this.target,
      text: this.text,
      pending: this.pending,
      mayOpen: mayOpenGrupa(d, gone),
      canGuess: (t) => canGuessTargetGrupa(d, gone, t),
      ownerCls: (s) => `sb-seat-${s}`,
    });
  }

  /** Tekst zadnjeg poteza („dalje“, isteklo vrijeme, izašao); pokušaji se vide u tabli. */
  private lastLine(g: Grupa, last: GrupaAsocLast | null): string {
    if (!last || last.kind === 'open' || last.kind === 'guess') return '';
    const who = esc(this.name(g, last.by));
    if (last.kind === 'pass') return `${who}: dalje`;
    if (last.kind === 'leave') return `${who}: izašao`;
    return `${who}: isteklo vrijeme`;
  }

  /** Traka „Red:“ — ko je na potezu (s imenom) i ko slijedi. */
  private orderHtml(g: Grupa, d: GrupaAsocData) {
    const order = turnOrder(d, this.gone(g));
    const me = this.h.me();
    const items = order
      .map((seat, k) => {
        const p = g.igraci[seat];
        const av = `<i class="sb-av" aria-hidden="true">${esc(initial(p?.name ?? '?'))}</i>`;
        return k === 0
          ? `<span class="sb-gasoc-op first sb-seat-${seat}">${av}<b>${esc(this.name(g, seat))}</b></span>`
          : `<span class="sb-gasoc-op sb-seat-${seat} ${seat === me ? 'me' : ''}" title="${esc(this.name(g, seat))}">${av}</span>`;
      })
      .join('<i class="sb-gasoc-sep" aria-hidden="true">›</i>');
    const label = order.map((s) => this.name(g, s)).join(', ');
    return `<div class="sb-gasoc-order" aria-label="Red poteza: ${esc(label)}"><span class="sb-gasoc-lbl">Red:</span>${items}</div>`;
  }

  html(g: Grupa): string {
    if (g.phase === 'reveal') return this.revealHtml(g);
    const d = g.asoc;
    if (!d) return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const gone = this.gone(g);
    const spinning = this.h.isSpinning(g);
    const myMove = this.myMove(g);
    const over = g.deadline !== null && this.h.serverNow() >= g.deadline;
    const who = `<b>${esc(this.name(g, d.turn))}</b>`;
    const lastTry = allOpen(d) ? ' · zadnji potez' : '';

    let banner: string;
    if (spinning) banner = d.turn === this.h.me() ? `Spremi se — <b>ti igraš prvi</b>` : `Spremi se — prvi igra ${who}`;
    else if (myMove && mayOpenGrupa(d, gone)) banner = `<b>Tvoj red</b> — otvori jedno polje`;
    else if (myMove) banner = `<b>Tvoj red</b> — tapni rješenje ili idi dalje${lastTry}`;
    else if (over) banner = `<span class="sb-muted">Vrijeme je isteklo…</span>`;
    else if (mayOpenGrupa(d, gone)) banner = `${who} otvara polje…`;
    else banner = `${who} pogađa…${lastTry}`;

    const showInput = myMove && this.target !== null && canGuessTargetGrupa(d, gone, this.target);
    const canPass = myMove && mayGuessGrupa(d, gone) && !showInput;
    const pass = canPass
      ? `<button class="sb-btn sb-asoc-pass" data-act="asoc-pass" ${this.pending ? 'disabled' : ''}>Dalje</button>`
      : '';
    const last = this.lastLine(g, d.last);
    return `
      <div class="sb-broj sb-asoc sb-gasoc">
        ${this.orderHtml(g, d)}
        <div class="sb-par-banner ${myMove ? 'mine' : ''} sb-seat-${d.turn}">${banner}</div>
        ${this.board(g, d)}
        <p class="sb-asoc-last">${last || '&nbsp;'}</p>
        ${pass}
        ${this.pending ? `<p class="sb-center sb-muted sb-small">Šaljem…</p>` : ''}
      </div>`;
  }

  private revealHtml(g: Grupa): string {
    const d = g.asoc;
    const res = g.stageResult?.type === 'asocijacije' ? g.stageResult : null;
    if (!d || !res) return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const me = this.h.me();
    const banner = d.final
      ? `<b>${esc(this.name(g, d.final.by))}</b>&nbsp;— konačno rješenje pogođeno!`
      : `<span class="sb-muted">Konačno rješenje niko nije pogodio</span>`;
    const points = g.igraci.map((_, i) => res.igraci[i]?.points ?? 0);
    const rows = rankAsocRound(
      points,
      g.igraci.map((p) => p.left),
    )
      .map(({ i, place }, k) => {
        const p = g.igraci[i];
        const what = solvedText(d, i);
        const note = p.left ? 'izašao' : what ? `riješio: ${what}` : 'ništa riješeno';
        const host = i === res.host ? ' · domaćin' : '';
        return `
          <li class="sb-gres sb-seat-${i} ${i === me ? 'me' : ''} ${p.left ? 'left' : ''}" data-seat="${i}" style="--d:${k * 90}ms">
            <span class="sb-grk">${place}.</span>
            <i class="sb-av" aria-hidden="true">${esc(initial(p.name))}</i>
            <div class="sb-gmid"><b>${esc(this.name(g, i))}</b><small>${note}${host}</small></div>
            <span class="sb-gpts">+${points[i]}</span>
          </li>`;
      })
      .join('');
    const lastStage = g.stage + 1 >= g.stages.length;
    return `
      <div class="sb-broj sb-asoc sb-gasoc">
        <div class="sb-par-banner">${banner}</div>
        ${this.board(g, d)}
        <ol class="sb-gres-list sb-gasoc-list">${rows}</ol>
        <p class="sb-center sb-muted">${lastStage ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }
}
