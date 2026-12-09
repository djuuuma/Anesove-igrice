/**
 * Skocko (`sifra`) — ekran runde. SestobojApp ga zove kroz `SkockoPart` (tanke kuke u
 * applyDuel / render / tick / onClick), isto kao Ko ne zna, ne zna (kvizView.ts).
 *
 * Izgled „Karte na stolu“ (docs/plan-skocko.md §2): bijele karte na zelenoj čoji; srce,
 * pik, baklava, tref, zvijezda, kruna. Boje su u colorway.css (--sb-felt-*, --sb-suit-*).
 *
 * Animacije (plan §3). Početak svake je zapisan kao vrijeme (ms) kad smo stanje prvi put
 * vidjeli, a CSS dobija `--d` = početak − sada (negativno kad se ekran ponovo nacrta), pa
 * ponovno crtanje ne pokreće animaciju ispočetka. Stanje viđeno pri nastavku partije se ne
 * animira.
 *  1 ulaz runde: poklopci „?“ padnu i promiješaju se, tipke iskoče
 *  2 unos: znak doleti lukom iz tastature u polje (WAAPI, sloj .sb-fx), polje se spljošti
 *  3 brisanje: znak se zavrti i nestane
 *  4 potvrda: polja reda se okrenu kao karte
 *  5 krugovi: crveni pa žuti kapnu jedan po jedan
 *  6 pogodak: zlatni okvir, znakovi skoče talasom, konfete, „+N“ leti na tablu
 *  7 prelaz: traka „7. pokušaj“ preleti tablu, 7. red pulsira
 *  8 rješenje: poklopci se okrenu jedan po jedan (bez pogotka se strese)
 *  9 malo vremena: aktivni red pulsira (uz prsten sata)
 * 10 gledanje protivnika: njegovi redovi stižu s istim animacijama 4–5
 */
import { iconSvg } from '../../../lib/icons';
import { hostSide, other, type Duel, type Side } from '../logic/duel';
import {
  activeRow,
  boardRows,
  COMBO_LENGTH,
  HOST_ATTEMPTS,
  HOST_PLAY_MS,
  OPPONENT_ATTEMPT,
  OPPONENT_PLAY_MS,
  pointsFor,
  SYMBOL_COUNT,
  type Feedback,
  type SkockoGuess,
  type SkockoStageData,
} from '../logic/skocko';
import { duelErrorMessage, type DuelApi, type DuelSnapshot } from '../net/api';
import { esc, reducedMotion, wait } from './shared/dom';

// ---------------------------------------------------------------------------
// Znakovi (SVG, viewBox 0 0 100 100, boja = currentColor)
// ---------------------------------------------------------------------------

/** Redom indeksi 0..5 (isto kao u bazi). */
export const SYMBOL_NAMES = ['srce', 'pik', 'baklava', 'tref', 'zvijezda', 'kruna'] as const;
/** Boja znaka: crvena / crna / zlatna (CSS klasa). */
const SUIT = ['red', 'black', 'red', 'black', 'gold', 'gold'] as const;
const SHAPES = [
  '<path d="M50 88C22 67 7 51 7 33 7 19 18 9 31 9c9 0 15 5 19 13 4-8 10-13 19-13 13 0 24 10 24 24 0 18-15 34-43 55Z"/>',
  '<path d="M50 6c28 24 43 39 43 54 0 13-10 21-22 21-8 0-14-4-17-10 1 11 5 18 13 23H33c8-5 12-12 13-23-3 6-9 10-17 10C17 81 7 73 7 60 7 45 22 30 50 6Z"/>',
  '<path d="M50 5Q64 30 85 50 64 70 50 95 36 70 15 50 36 30 50 5Z"/>',
  '<circle cx="50" cy="28" r="19"/><circle cx="27" cy="57" r="19"/><circle cx="73" cy="57" r="19"/><circle cx="50" cy="50" r="12"/><path d="M45 58q0 24-14 36h38Q55 82 55 58Z"/>',
  '<polygon points="50,7 61.2,37 93,38 68,58 77,89 50,71 23,89 32,58 7,38 38.8,37"/>',
  '<path d="M12 76 8 32l23 20 19-32 19 32 23-20-4 44Z"/><rect x="12" y="81" width="76" height="10" rx="3"/><circle cx="8" cy="28" r="6"/><circle cx="50" cy="16" r="6"/><circle cx="92" cy="28" r="6"/>',
];

/** Znak kao SVG (za karte, tipke i letove). */
export function symbolSvg(k: number): string {
  return `<svg class="sb-sk-sym" viewBox="0 0 100 100" aria-hidden="true">${SHAPES[k] ?? ''}</svg>`;
}
/** Karta sa znakom (tabla, tastatura, letovi; i grupni Skocko). */
export const card = (k: number, extra = '', attrs = '') =>
  `<span class="sb-sk-card sb-sk-${SUIT[k]} ${extra}" ${attrs}>${symbolSvg(k)}</span>`;

// ---------------------------------------------------------------------------
// Pomoćno
// ---------------------------------------------------------------------------

export const buzz = (ms: number | number[]) => {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return;
  navigator.vibrate?.(ms);
};
/** Ukloni element kad animacija završi — najkasnije trajanje + 400 ms (skrivena kartica). */
export const removeAfter = (el: Element, anim: Animation) => {
  const t = anim.effect?.getTiming();
  const ms = (Number(t?.duration) || 0) + (Number(t?.delay) || 0);
  void Promise.race([anim.finished, wait(ms + 400)])
    .catch(() => {})
    .finally(() => el.remove());
};

/** Trajanja animacije reda (ms od trenutka kad je pokušaj stigao). */
export const FLIP_STEP = 90;
export const DOTS_AT = 450;
export const DOT_STEP = 150;
export const ROW_DONE = DOTS_AT + COMBO_LENGTH * DOT_STEP + 100; // 1150
export const COVER_STEP = 170;

/** CSS kašnjenje za animaciju koja počinje u `start` (ms klijenta). */
export const skDelay = (start: number) => `--d:${Math.round(start - Date.now())}ms`;

/** Poklopci tajne (rješenje se otkriva okretanjem; `intro` = poklopci padnu na početku runde). */
export function skSecretHtml(open: number[] | null, start: number, shake: boolean, intro: number | null) {
  const covers = Array.from({ length: COMBO_LENGTH }, (_, i) => {
    const back = open ? card(open[i], 'sb-sk-back') : '';
    const style = open ? skDelay(start + i * COVER_STEP) : intro !== null ? skDelay(intro + i * 90) : '';
    const sw = intro !== null ? `style="${skDelay(intro + 800)};--sx:${[3, 1, -1, -3][i]}"` : '';
    return `<span class="sb-sk-cv ${open ? 'open' : ''} ${intro !== null ? 'drop' : ''}" style="${style}">
        <span class="sb-sk-cv-in" ${sw}><span class="sb-sk-front">?</span>${back}</span>
      </span>`;
  }).join('');
  const sh = shake ? `style="${skDelay(start + COMBO_LENGTH * COVER_STEP + 450)}"` : '';
  return `<div class="sb-sk-secret ${shake ? 'shake' : ''}" ${sh} aria-label="Tajna kombinacija">
      <span class="sb-sk-n"></span><span class="sb-sk-slots">${covers}</span><span class="sb-sk-fb"></span>
    </div>`;
}

/** Crveni pa žuti krugovi pokušaja; kapnu jedan po jedan od `t0`. */
export function skDotsHtml(g: Feedback | null, t0: number) {
  const kinds = g ? [...Array(g.red).fill('r'), ...Array(g.yellow).fill('y')] : [];
  let html = '';
  for (let j = 0; j < COMBO_LENGTH; j++) {
    const k = kinds[j];
    html += k ? `<i class="sb-sk-dot ${k}" style="${skDelay(t0 + DOTS_AT + j * DOT_STEP)}"></i>` : '<i class="sb-sk-dot"></i>';
  }
  const none = g && !kinds.length ? `style="${skDelay(t0 + DOTS_AT)}"` : '';
  return `<span class="sb-sk-fb ${g && !kinds.length ? 'none' : ''}" ${none}>${html}</span>`;
}

/** Konfete iz pogođenog reda. */
export function skConfettiHtml(t0: number) {
  let html = '';
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + (i % 3) * 0.3;
    const dist = 60 + ((i * 37) % 70);
    html += `<i style="--x:${Math.round(Math.cos(ang) * dist)}px;--y:${Math.round(Math.sin(ang) * dist * 0.7 + 30)}px;--r:${(i * 97) % 540}deg;--c:var(--sb-confetti-${(i % 6) + 1});${skDelay(t0 + i * 12)}"></i>`;
  }
  return `<span class="sb-sk-confetti" aria-hidden="true">${html}</span>`;
}

/** Unos / brisanje znaka: `add` = znak doleti iz tastature, `del` = znak se zavrti i nestane. */
export type SkockoFx = { kind: 'add'; pos: number; k: number } | { kind: 'del'; k: number; x: number; y: number; w: number };

/**
 * Poslije crtanja: let znaka iz tipke `[data-sk-key]` u polje `[data-sk-slot]` ili brisanje.
 * `wrap` = element prema kojem je sloj `layer` (.sb-fx) pozicioniran.
 */
export function playSkockoFx(fx: SkockoFx | null, root: HTMLElement, wrap: HTMLElement, layer: HTMLElement) {
  if (!fx || reducedMotion() || document.hidden) return;
  const w = wrap.getBoundingClientRect();
  const fly = (k: number) => {
    const el = document.createElement('div');
    el.className = 'sb-sk-fly';
    el.innerHTML = card(k);
    layer.appendChild(el);
    return el;
  };
  if (fx.kind === 'add') {
    const slot = root.querySelector<HTMLElement>(`[data-sk-slot="${fx.pos}"]`);
    const key = root.querySelector<HTMLElement>(`[data-sk-key="${fx.k}"]`);
    const inner = slot?.querySelector('.sb-sk-card');
    if (!slot || !key || !inner) return;
    const s = slot.getBoundingClientRect();
    const kr = key.getBoundingClientRect();
    const el = fly(fx.k);
    Object.assign(el.style, { left: `${s.left - w.left}px`, top: `${s.top - w.top}px`, width: `${s.width}px`, height: `${s.height}px` });
    const dx = kr.left + kr.width / 2 - (s.left + s.width / 2);
    const dy = kr.top + kr.height / 2 - (s.top + s.height / 2);
    const DUR = 260;
    removeAfter(el, el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1.05)` },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 40}px) scale(1.25) rotate(-8deg)`, offset: 0.5 },
        { transform: 'none' },
      ],
      { duration: DUR, easing: 'cubic-bezier(.4,0,.6,1)' },
    ));
    inner.animate([{ opacity: 0 }, { opacity: 0, offset: 0.99 }, { opacity: 1 }], { duration: DUR });
    inner.animate(
      [{ transform: 'scale(1.25, .75)' }, { transform: 'scale(.92, 1.08)' }, { transform: 'none' }],
      { duration: 220, delay: DUR, easing: 'ease-out' },
    );
  } else {
    const el = fly(fx.k);
    el.classList.add('sb-sk-gone');
    Object.assign(el.style, { left: `${fx.x}px`, top: `${fx.y}px`, width: `${fx.w}px`, height: `${fx.w}px` });
    removeAfter(el, el.animate(
      [{ transform: 'none', opacity: 1 }, { transform: 'scale(0) rotate(-120deg)', opacity: 0 }],
      { duration: 200, easing: 'ease-in', fill: 'forwards' },
    ));
  }
}

/** Šta SkockoPart treba od SestobojApp-a. */
export interface SkockoHost {
  readonly root: HTMLElement;
  readonly fx: HTMLElement;
  readonly wrap: HTMLElement;
  readonly scoreShow: Map<Side, number>;
  readonly vibrationOn: boolean;
  api(): DuelApi | null;
  duel(): Duel | null;
  me(): Side | null;
  serverNow(): number;
  isSpinning(d: Duel): boolean;
  render(): void;
  applySnapshot(s: DuelSnapshot): void;
  sync(force: boolean): void;
  setError(msg: string): void;
  name(d: Duel, side: Side, me: Side): string;
  flyOne(
    side: Side,
    gain: number,
    from: number,
    to: number,
    stale: () => boolean,
    label: string,
    src: Element | null,
    fast: boolean,
  ): Promise<void>;
}

const skData = (d: Duel | null): SkockoStageData | null => (d?.stageData?.type === 'sifra' ? d.stageData : null);

export class SkockoPart {
  /** Kombinacija koju upravo slažem. */
  private input: number[] = [];
  /** Pokušaj poslan, čeka se odgovor (tipke zaključane). */
  private pending = false;
  /** Runda + broj pokušaja za koje važi `input` (novi pokušaj / prelaz → prazan unos). */
  private inputKey = '';
  /** Kad smo neko stanje prvi put vidjeli (ms klijenta); 0 = viđeno pri nastavku → bez animacije. */
  private seen = new Map<string, number>();
  private fx: SkockoFx | null = null;
  private countKey = '';

  constructor(private readonly host: SkockoHost) {}

  /** Nova runda. */
  reset() {
    this.input = [];
    this.pending = false;
    this.fx = null;
  }

  destroy() {
    this.seen.clear();
  }

  private key(d: Duel, what: string) {
    return `${d.id}:${d.stage}:${what}`;
  }

  /** Vrijeme kad je `what` prvi put viđeno (ako još nije, sada). */
  private at(d: Duel, what: string): number {
    const k = this.key(d, what);
    let t = this.seen.get(k);
    if (t === undefined) {
      t = Date.now();
      this.seen.set(k, t);
    }
    return t;
  }

  /** CSS kašnjenje za animaciju koja počinje u `start` (ms klijenta). */
  private delay(start: number) {
    return skDelay(start);
  }

  private turnSide(d: Duel, data: SkockoStageData): Side {
    const h = hostSide(d.stage);
    return data.turn === 'host' ? h : other(h);
  }

  private myTurn(d: Duel, data: SkockoStageData): boolean {
    const me = this.host.me();
    return d.phase === 'play' && me !== null && this.turnSide(d, data) === me && activeRow(data, hostSide(d.stage)) !== null;
  }

  private canInput(d: Duel, data: SkockoStageData): boolean {
    return this.myTurn(d, data) && !this.pending && !!this.host.api() && !this.host.isSpinning(d) &&
      d.deadline !== null && this.host.serverNow() < d.deadline;
  }

  // -------------------------------------------------------------------------
  // Unos
  // -------------------------------------------------------------------------

  private press(k: number) {
    const d = this.host.duel();
    const data = skData(d);
    if (!d || !data || !this.canInput(d, data) || this.input.length >= COMBO_LENGTH) return;
    this.input = [...this.input, k];
    this.fx = { kind: 'add', pos: this.input.length - 1, k };
    if (this.host.vibrationOn) buzz(8);
    this.host.render();
  }

  /** Briše znak na mjestu `at` (bez njega: zadnji); znakovi iza se pomjere ulijevo. */
  private del(at?: number) {
    const d = this.host.duel();
    const data = skData(d);
    if (!d || !data || !this.canInput(d, data) || !this.input.length) return;
    const pos = at !== undefined && at >= 0 && at < this.input.length ? at : this.input.length - 1;
    const slot = this.host.root.querySelector(`[data-sk-slot="${pos}"]`);
    const k = this.input[pos];
    this.input = this.input.filter((_, i) => i !== pos);
    if (slot) {
      const w = this.host.wrap.getBoundingClientRect();
      const r = slot.getBoundingClientRect();
      this.fx = { kind: 'del', k, x: r.left - w.left, y: r.top - w.top, w: r.width };
    }
    this.host.render();
  }

  private async send() {
    const d = this.host.duel();
    const data = skData(d);
    const api = this.host.api();
    if (!d || !data || !api || !this.canInput(d, data) || this.input.length !== COMBO_LENGTH) return;
    this.pending = true;
    this.host.setError('');
    this.host.render();
    try {
      const s = await api.skockoGuess(d.id, d.stage, this.input);
      this.pending = false;
      this.host.applySnapshot(s);
      this.host.render();
    } catch (e) {
      this.pending = false;
      this.host.setError(duelErrorMessage(e));
      this.host.render();
      this.host.sync(true);
    }
  }

  /** Klik na `[data-act]`; true ako je Skocko obradio. */
  onAct(act: string, el: HTMLElement): boolean {
    if (act === 'sk-key') this.press(Number(el.dataset.k));
    else if (act === 'sk-del') this.del(el.dataset.pos !== undefined ? Number(el.dataset.pos) : undefined);
    else if (act === 'sk-ok') void this.send();
    else return false;
    return true;
  }

  /** Tastatura: 1–6 = znak, Backspace briše, Enter potvrđuje. */
  onKey(ev: KeyboardEvent): boolean {
    const d = this.host.duel();
    if (!d || !skData(d) || d.phase !== 'play') return false;
    const n = '123456'.indexOf(ev.key);
    if (ev.key.length === 1 && n >= 0) this.press(n);
    else if (ev.key === 'Backspace') this.del();
    else if (ev.key === 'Enter') void this.send();
    else return false;
    ev.preventDefault();
    return true;
  }

  // -------------------------------------------------------------------------
  // Prelazi (zove applyDuel PRIJE render(); vraća šta pustiti POSLIJE render())
  // -------------------------------------------------------------------------

  onDuel(cur: Duel | null, d: Duel, live: boolean): (() => void) | null {
    const b = skData(d);
    if (!b) return null;
    const host = hostSide(d.stage);
    // Novi pokušaj ili prelaz na protivnika → unos ispočetka.
    const ik = `${this.key(d, 'in')}:${b.guesses.length}:${b.turn}`;
    if (ik !== this.inputKey) {
      this.inputKey = ik;
      this.input = [];
      this.pending = false;
    }
    const a = cur && cur.id === d.id && cur.stage === d.stage ? skData(cur) : null;
    // Stanje koje nismo vidjeli uživo (nastavak partije) → odmah konačan izgled.
    if (!live || !a) {
      const old = (w: string) => {
        const k = this.key(d, w);
        if (!this.seen.has(k)) this.seen.set(k, 0);
      };
      b.guesses.forEach((_, i) => old(`g${i}`));
      // Ulaz runde vidimo uživo kad prvo stanje runde stigne tokom vrtnje (generate → play).
      if (live && d.phase === 'play' && b.guesses.length === 0 && this.host.isSpinning(d)) {
        if (!this.seen.get(this.key(d, 'intro'))) this.seen.set(this.key(d, 'intro'), Date.now());
      } else if (!live) {
        ['intro', 'ho', 'rev'].forEach(old);
      } else old('intro');
      return null;
    }
    const actions: (() => void)[] = [];
    // Pogodak uživo → „+N“ leti na tablu nakon animacije pobjede.
    const res = d.stageResult;
    if (d.phase === 'reveal' && cur!.phase !== 'reveal' && res?.type === 'sifra' && res.solvedBy) {
      const side = res.solvedBy;
      const from = side === 'p1' ? cur!.p1Score : cur!.p2Score;
      const to = side === 'p1' ? d.p1Score : d.p2Score;
      if (to > from) {
        if (!reducedMotion()) this.host.scoreShow.set(side, this.host.scoreShow.get(side) ?? from);
        const start = this.host.scoreShow.get(side) ?? from;
        const row = boardRows(b, host).findIndex((g) => g?.red === COMBO_LENGTH);
        actions.push(() => void this.flyWin(d, side, row, start, to));
      }
    }
    if (this.host.vibrationOn && b.guesses.length > a.guesses.length) {
      const g = b.guesses[b.guesses.length - 1];
      if (g.red === COMBO_LENGTH) setTimeout(() => buzz([40, 60, 40, 60, 120]), ROW_DONE);
    }
    return actions.length ? () => actions.forEach((f) => f()) : null;
  }

  /** Poslije svakog render(): let znaka u polje / brisanje. */
  afterRender() {
    const fx = this.fx;
    this.fx = null;
    playSkockoFx(fx, this.host.root, this.host.wrap, this.host.fx);
  }

  /** „+N“ leti iz pogođenog reda na rezultat, kad talas pobjede završi. */
  private async flyWin(d: Duel, side: Side, row: number, from: number, to: number) {
    const key = `${d.id}:${d.stage}`;
    const stale = () => {
      const now = this.host.duel();
      return !now || `${now.id}:${now.stage}` !== key;
    };
    const done = () => {
      this.host.scoreShow.delete(side);
      const now = this.host.duel();
      const el = this.host.root.querySelector(`[data-score="${side}"]`);
      if (el && now) el.textContent = String(side === 'p1' ? now.p1Score : now.p2Score);
    };
    if (reducedMotion()) return done();
    try {
      const t0 = this.seen.get(this.key(d, `g${(skData(d)?.guesses.length ?? 1) - 1}`)) ?? Date.now();
      await wait(Math.max(0, t0 + ROW_DONE + 500 - Date.now()));
      const src = this.host.root.querySelector(`[data-sk-row="${row}"] .sb-sk-slots`);
      if (!stale()) await this.host.flyOne(side, to - from, from, to, stale, '', src, false);
    } finally {
      if ((this.host.scoreShow.get(side) ?? to) >= to) done();
    }
  }

  // -------------------------------------------------------------------------
  // Vrijeme (zove tick() svakih 250 ms)
  // -------------------------------------------------------------------------

  tick(d: Duel) {
    const data = skData(d);
    if (!data || d.phase !== 'play' || d.deadline === null) return;
    const now = this.host.serverNow();
    const cnt = this.host.root.querySelector('[data-sk-count]');
    if (cnt && d.playFrom !== null) {
      const s = Math.max(1, Math.ceil((d.playFrom - now) / 1000));
      if (String(s) !== cnt.textContent) cnt.textContent = String(s);
    }
    const row = this.host.root.querySelector('.sb-sk-row.cur');
    row?.classList.toggle('hurry', !this.host.isSpinning(d) && d.deadline - now <= this.hurryMs(d) && now < d.deadline);
    // Rok je istekao, a tipke su još aktivne → zaključaj ih.
    const k = `${d.id}:${d.stage}:${data.guesses.length}:${data.turn}`;
    if (now >= d.deadline && this.countKey !== k && this.host.root.querySelector('.sb-sk-key:not([disabled])')) {
      this.countKey = k;
      this.host.render();
    }
  }

  private hurryMs(d: Duel) {
    return skData(d)?.turn === 'opponent' ? 5000 : 10000;
  }

  /** Puni krug prstena u ms (null = nije Skocko u igri). */
  clockTotal(d: Duel): number | null {
    const data = skData(d);
    if (!data || d.phase !== 'play') return null;
    return data.turn === 'opponent' ? OPPONENT_PLAY_MS : HOST_PLAY_MS;
  }

  /** Granica za crveni sat (sekunde). */
  hurrySecs(d: Duel): number | null {
    return skData(d) ? this.hurryMs(d) / 1000 : null;
  }

  // -------------------------------------------------------------------------
  // Prikaz
  // -------------------------------------------------------------------------

  /** Poklopci tajne (rješenje se otkriva okretanjem). */
  private secretHtml(open: number[] | null, start: number, shake: boolean, intro: number | null) {
    return skSecretHtml(open, start, shake, intro);
  }

  private dotsHtml(g: SkockoGuess | null, t0: number) {
    return skDotsHtml(g, t0);
  }

  private confetti(t0: number) {
    return skConfettiHtml(t0);
  }

  private boardHtml(d: Duel, data: SkockoStageData | null, opts: { cur: number | null; mine: boolean; reveal: number[] | null }) {
    const host = hostSide(d.stage);
    const rows = data ? boardRows(data, host) : new Array<SkockoGuess | null>(OPPONENT_ATTEMPT).fill(null);
    const spinning = this.host.isSpinning(d);
    const intro = data && data.guesses.length === 0 && data.turn === 'host' && d.phase === 'play' ? this.at(d, 'intro') : null;
    let lastT = 0;
    let winT: number | null = null;
    const html = rows
      .map((g, r) => {
        const gi = g ? data!.guesses.indexOf(g) : -1;
        const t0 = g ? this.at(d, `g${gi}`) : 0;
        if (g) lastT = Math.max(lastT, t0);
        const win = !!g && g.red === COMBO_LENGTH;
        if (win) winT = t0 + ROW_DONE;
        const cur = opts.cur === r && !spinning;
        const slots = Array.from({ length: COMBO_LENGTH }, (_, i) => {
          if (g) {
            const jump = win ? `;--w:${Math.round(t0 + ROW_DONE + i * 80 - Date.now())}ms` : '';
            return `<span class="sb-sk-slot" style="${this.delay(t0 + i * FLIP_STEP)}${jump}">${card(g.combo[i])}</span>`;
          }
          if (cur && opts.mine && i < this.input.length) {
            return `<span class="sb-sk-slot sb-sk-filled" data-sk-slot="${i}" data-act="sk-del" data-pos="${i}"
                role="button" aria-label="Obriši ${SYMBOL_NAMES[this.input[i]]}">${card(this.input[i])}</span>`;
          }
          return `<span class="sb-sk-slot empty" ${cur && opts.mine ? `data-sk-slot="${i}"` : ''}></span>`;
        }).join('');
        const cls = [
          'sb-sk-row',
          g ? 'done' : '',
          r === HOST_ATTEMPTS ? 'extra' : '',
          cur ? 'cur' : '',
          cur && !opts.mine ? 'theirs' : '',
          g ? `by-${g.by}` : '',
          win ? 'win' : '',
        ].join(' ');
        const style = win ? `style="${this.delay(t0 + ROW_DONE)}"` : '';
        return `<div class="${cls}" ${style} data-sk-row="${r}">
            <span class="sb-sk-n">${r + 1}</span>
            <span class="sb-sk-slots">${slots}</span>
            ${this.dotsHtml(g, t0)}
            ${win && !reducedMotion() ? this.confetti(t0 + ROW_DONE) : ''}
          </div>`;
      })
      .join('');
    // 7. pokušaj: traka preleti tablu dok traje najava.
    let banner = '';
    if (data?.turn === 'opponent' && d.phase === 'play' && spinning) {
      const me = this.host.me() ?? 'p1';
      const who = other(host);
      const t = Math.max(this.at(d, 'ho'), lastT + ROW_DONE);
      banner = `<div class="sb-sk-banner sb-side-${who}" style="${this.delay(t)}">${
        who === me ? 'Nije pogođeno — <b>ti imaš 7. pokušaj!</b>' : `Nije pogođeno — <b>${esc(this.host.name(d, who, me))}</b> ima 7. pokušaj`
      }</div>`;
    }
    let secret: string;
    if (opts.reveal) {
      const t = Math.max(this.at(d, 'rev'), winT !== null ? winT + 900 : lastT + ROW_DONE);
      secret = this.secretHtml(opts.reveal, t, winT === null, null);
    } else secret = this.secretHtml(null, 0, false, intro);
    return `<div class="sb-sk-board ${spinning && intro !== null ? 'intro' : ''}">${secret}<div class="sb-sk-rows">${html}</div>${banner}</div>`;
  }

  private keysHtml(data: SkockoStageData | null, enabled: boolean, introAt: number | null) {
    const keys = Array.from({ length: SYMBOL_COUNT }, (_, k) => {
      const style = introAt !== null ? `style="${this.delay(introAt + 300 + k * 60)}"` : '';
      return `<button class="sb-sk-key ${introAt !== null ? 'pop' : ''}" data-act="sk-key" data-k="${k}" data-sk-key="${k}"
          aria-label="${SYMBOL_NAMES[k]}" ${style} ${enabled && this.input.length < COMBO_LENGTH ? '' : 'disabled'}>${card(k)}</button>`;
    }).join('');
    const full = this.input.length === COMBO_LENGTH;
    const opp = data?.turn === 'opponent';
    return `
      <div class="sb-sk-keys">${keys}</div>
      <div class="sb-sk-acts">
        <button class="sb-key sb-key-soft sb-sk-del" data-act="sk-del" aria-label="Obriši zadnji znak" ${enabled && this.input.length ? '' : 'disabled'}>${iconSvg('obrisi')}</button>
        <button class="sb-btn sb-btn-main sb-sk-ok ${opp ? 'opp' : ''}" data-act="sk-ok" ${enabled && full ? '' : 'disabled'}>
          ${this.pending ? 'Šaljem…' : 'Potvrdi'}</button>
      </div>`;
  }

  /** Faza „generate“: prazna tabla prije početka. */
  idleHtml(d: Duel): string {
    return `
      ${this.boardHtml(d, null, { cur: null, mine: false, reveal: null })}`;
  }

  html(d: Duel): string {
    const data = skData(d);
    if (!data) return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const me = this.host.me() ?? 'p1';
    const host = hostSide(d.stage);
    const turn = this.turnSide(d, data);
    const spinning = this.host.isSpinning(d);

    if (d.phase === 'reveal') {
      const res = d.stageResult?.type === 'sifra' ? d.stageResult : null;
      let line = '<span class="sb-muted">Računam bodove…</span>';
      if (res) {
        line = res.solvedBy
          ? `<b>${res.solvedBy === me ? 'Pogodio si' : `${esc(this.host.name(d, res.solvedBy, me))} je pogodio`}</b>
             ${res.attempt === OPPONENT_ATTEMPT ? 'u dodatnom, 7. pokušaju' : `iz ${res.attempt}. pokušaja`}
             <span class="sb-sk-pts">+${pointsFor(res.attempt ?? 0)}</span>`
          : '<b>Niko nije pogodio</b>';
      }
      const last = d.stage + 1 >= d.stages.length;
      // Rezultat stoji na mjestu statusa (tabla ne poskoči) i pojavi se tek kad krugovi padnu.
      const t = data.guesses.length ? this.at(d, `g${data.guesses.length - 1}`) + ROW_DONE : 0;
      return `
        <div class="sb-broj sb-sk">
          <p class="sb-center sb-sk-status sb-sk-result" style="${this.delay(t)}">${line}</p>
          ${this.boardHtml(d, data, { cur: null, mine: false, reveal: res?.secret ?? null })}
          <p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
        </div>`;
    }

    const cur = activeRow(data, host);
    const mine = this.myTurn(d, data);
    const intro = data.guesses.length === 0 && data.turn === 'host' && spinning ? this.at(d, 'intro') : null;
    const name = esc(this.host.name(d, turn, me));
    let status: string;
    if (spinning) {
      status = mine
        ? `<b>${data.turn === 'opponent' ? 'Tvoj 7. pokušaj' : 'Ti pogađaš'}</b> — kreće za <b data-sk-count>…</b>`
        : `<b>${name}</b> ${data.turn === 'opponent' ? 'ima 7. pokušaj' : 'pogađa'} — kreće za <b data-sk-count>…</b>`;
    } else if (mine) {
      status =
        data.turn === 'opponent'
          ? `<b>Tvoj 7. pokušaj</b> <span class="sb-muted">· +${pointsFor(OPPONENT_ATTEMPT)}</span>`
          : `<b>Pokušaj ${(cur ?? 0) + 1}/${HOST_ATTEMPTS}</b> <span class="sb-muted">· +${pointsFor((cur ?? 0) + 1)}</span>`;
    } else {
      status =
        data.turn === 'opponent'
          ? `<b>${name}</b> pokušava 7. put<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span>`
          : `<b>${name}</b> pogađa<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span>`;
    }
    const keys = mine ? this.keysHtml(data, this.canInput(d, data), intro) : '';
    return `
      <div class="sb-broj sb-sk">
        <p class="sb-center sb-sk-status">${status}</p>
        ${this.boardHtml(d, data, { cur, mine, reveal: null })}
        ${keys}
      </div>`;
  }
}
