/**
 * Ko ne zna, ne zna (`kviz`) — ekran runde. SestobojApp ga zove kroz `KvizPart` (tanke kuke u
 * applyDuel / render / tick / onClick), da ostatak aplikacije ne zna detalje kviza.
 *
 * Animacije (odabrane u docs/plan-kviz.md §4, ⭐): kašnjenja se računaju od serverskog vremena
 * (`updatedAt` početka koraka, `qFrom`), pa ponovno crtanje ne pokreće animaciju ispočetka.
 *  - ulaz: ❓ se okreće kao novčić, 10 tačkica napretka uskače, odbrojavanje do prvog pitanja
 *  - pitanje se brzo „otkuca“ (~0,6 s), odgovori padnu kaskadno (klikabilni su odmah)
 *  - zadnje 3 s: prsten pulsira crveno, kratka vibracija / „tik“
 *  - odabir: dugme se utisne, obrub u mojoj boji + kvačica; protivnikova polovina table zasvijetli
 *  - otkrivanje: sve potamni, tačan zasija zeleno, pogrešan se trese, značke igrača s vremenom
 *  - bodovi: „+6“ (⚡ brži) leti na tablu, „−3“ padne crveno s dugmeta
 *  - sljedeće pitanje: stara kartica izleti lijevo, nova uleti, tačkica se oboji
 *  - kraj runde: 10 redova padne jedan za drugim, zbir runde iskoči, konfete za pobjednika runde
 */
import { other, type Duel, type Side } from '../logic/duel';
import {
  formatMs,
  KVIZ_ANSWER_SECONDS,
  KVIZ_FAST,
  KVIZ_GRACE_MS,
  KVIZ_QUESTIONS,
  KVIZ_SHOW_SECONDS,
  KVIZ_SKIP,
  KVIZ_WRONG,
  kvizCanAnswer,
  kvizDot,
  type KvizStageData,
  type KvizStageResult,
} from '../logic/kviz';
import { duelErrorMessage, type DuelApi, type DuelSnapshot } from '../net/api';

const LETTERS = ['A', 'B', 'C', 'D'];
/** Brzina „kucanja“ pitanja: najviše ovoliko ms po znaku i ~600 ms ukupno. */
const TYPE_MS = 18;
const TYPE_TOTAL_MS = 600;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/**
 * Ukloni element kad animacija završi — ali najkasnije njeno trajanje + 400 ms. U skrivenoj
 * kartici animacije stoje, pa bi kopija kartice / „−3“ / konfete ostali zauvijek na ekranu.
 */
const removeAfter = (el: Element, anim: Animation) => {
  const ms = (Number(anim.effect?.getTiming().duration) || 0) + (Number(anim.effect?.getTiming().delay) || 0);
  void Promise.race([anim.finished, wait(ms + 400)])
    .catch(() => {})
    .finally(() => el.remove());
};
const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** Razlika u brzini: ispod 0,1 s u milisekundama (inače bi pisalo „0,0 s“). */
const gap = (ms: number) => (ms < 100 ? `${ms} ms` : formatMs(ms));
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
/** Vibracija tek kad je igrač već dodirnuo stranicu (inače je preglednik blokira uz grešku). */
const buzz = (ms: number) => {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return;
  navigator.vibrate?.(ms);
};

/** Šta KvizPart treba od SestobojApp-a. */
export interface KvizHost {
  readonly root: HTMLElement;
  readonly fx: HTMLElement;
  readonly wrap: HTMLElement;
  readonly scoreShow: Map<Side, number>;
  readonly soundOn: boolean;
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

const kvizData = (d: Duel | null): KvizStageData | null => (d?.stageData?.type === 'kviz' ? d.stageData : null);

export class KvizPart {
  /** Odgovor koji upravo šaljem (0..3 / −1); dok traje, dugmad su zaključana. */
  private pending: number | null = null;
  /** Korak za koji je već poslan sync čim je istekao rok (sljedeći idu kroz throttle). */
  private syncKey = '';
  private beepKey = '';
  private oppPing = false;
  private tallyKey = '';
  private audio: AudioContext | null = null;

  constructor(private readonly host: KvizHost) {}

  /** Nova runda. */
  reset() {
    this.pending = null;
    this.oppPing = false;
  }

  // -------------------------------------------------------------------------
  // Odgovor
  // -------------------------------------------------------------------------

  private pickKey(d: Duel, q: number) {
    return `sestoboj.kviz.${d.id}.${d.stage}.${q}`;
  }

  /** Moj izbor na trenutnom pitanju (za prikaz), ili null. */
  private myPick(d: Duel, data: KvizStageData, me: Side): number | null {
    if (data.step === 'show') return data.last?.[me].c ?? null;
    if (this.pending !== null) return this.pending;
    if (!data.answered[me]) return null;
    try {
      const v = localStorage.getItem(this.pickKey(d, data.q));
      return v === null ? null : Number(v);
    } catch {
      return null;
    }
  }

  private canAnswer(d: Duel, data: KvizStageData, me: Side): boolean {
    return (
      d.phase === 'play' &&
      this.pending === null &&
      !!this.host.api() &&
      !this.host.isSpinning(d) &&
      kvizCanAnswer(data, me, this.host.serverNow(), d.deadline)
    );
  }

  async answer(choice: number) {
    const d = this.host.duel();
    const data = kvizData(d);
    const me = this.host.me();
    const api = this.host.api();
    if (!d || !data || !me || !api || !this.canAnswer(d, data, me)) return;
    this.pending = choice;
    try {
      localStorage.setItem(this.pickKey(d, data.q), String(choice));
    } catch {
      // privatni režim — nakon ponovnog učitavanja samo „Odgovor poslan“
    }
    if (this.host.vibrationOn) buzz(15);
    this.host.setError('');
    this.host.render();
    try {
      const s = await api.kvizAnswer(d.id, d.stage, data.q, choice);
      this.pending = null;
      this.host.applySnapshot(s);
      this.host.render();
    } catch (e) {
      this.pending = null;
      this.host.setError(duelErrorMessage(e));
      this.host.render();
      this.host.sync(true);
    }
  }

  /** Klik na `[data-act]`; true ako je kviz obradio. */
  onAct(act: string, el: HTMLElement): boolean {
    if (act !== 'kviz') return false;
    void this.answer(Number(el.dataset.c));
    return true;
  }

  /** Tastatura: 1–4 / A–D = odgovor, 0 / N = „Ne znam“. */
  onKey(ev: KeyboardEvent): boolean {
    const d = this.host.duel();
    const data = kvizData(d);
    if (!d || !data || d.phase !== 'play' || data.step !== 'ask') return false;
    const k = ev.key.toLowerCase();
    const i = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    const choice = k.length === 1 && i >= 0 ? i : k === '0' || k === 'n' ? KVIZ_SKIP : null;
    if (choice === null) return false;
    ev.preventDefault();
    void this.answer(choice);
    return true;
  }

  // -------------------------------------------------------------------------
  // Prelazi (zove applyDuel PRIJE render(); vraća šta pustiti POSLIJE render())
  // -------------------------------------------------------------------------

  onDuel(cur: Duel | null, d: Duel, live: boolean): (() => void) | null {
    const b = kvizData(d);
    const a = cur && cur.id === d.id && cur.stage === d.stage ? kvizData(cur) : null;
    if (!b) return null;
    // Stiglo je novo stanje → moj poslani odgovor je obrađen (ili zastario).
    if (a && (a.q !== b.q || a.step !== b.step || b.answered[this.host.me() ?? 'p1'])) this.pending = null;
    if (!live || !a || !cur) return null;
    const me = this.host.me() ?? 'p1';
    const opp = other(me);
    const actions: (() => void)[] = [];

    if (d.phase === 'play' && b.step === 'ask' && a.step === 'ask' && a.q === b.q && !a.answered[opp] && b.answered[opp]) {
      this.oppPing = true;
    }

    // Pitanje zatvoreno → bodovi lete / padaju.
    if (b.step === 'show' && b.last && !(a.step === 'show' && a.q === b.q)) {
      const last = b.last;
      for (const side of ['p1', 'p2'] as Side[]) {
        const pts = last[side].pts;
        const from = side === 'p1' ? cur.p1Score : cur.p2Score;
        const to = side === 'p1' ? d.p1Score : d.p2Score;
        if (pts > 0 && to > from) {
          const both = last.p1.c === last.correct && last.p2.c === last.correct;
          if (!reducedMotion()) this.host.scoreShow.set(side, this.host.scoreShow.get(side) ?? from);
          const start = this.host.scoreShow.get(side) ?? from;
          actions.push(() => void this.flyPlus(d, side, last.correct, both ? '⚡ brži' : '', start, to));
        } else if (pts < 0 && last[side].c !== null) {
          actions.push(() => void this.dropMinus(d, side, last[side].c!, pts));
        }
      }
    }

    // Novo pitanje → stara kartica izleti ulijevo (kopija u fx sloju).
    if (b.step === 'ask' && (a.q !== b.q || a.step !== 'ask') && !reducedMotion() && !document.hidden) {
      const old = this.host.root.querySelector<HTMLElement>('.sb-kviz-card');
      if (old) {
        const w = this.host.wrap.getBoundingClientRect();
        const r = old.getBoundingClientRect();
        const clone = old.cloneNode(true) as HTMLElement;
        actions.push(() => {
          clone.classList.add('sb-kviz-out');
          Object.assign(clone.style, {
            position: 'absolute',
            left: `${r.left - w.left}px`,
            top: `${r.top - w.top}px`,
            width: `${r.width}px`,
            margin: '0',
          });
          this.host.fx.appendChild(clone);
          removeAfter(
            clone,
            clone.animate(
              [
                { transform: 'none', opacity: 1 },
                { transform: 'translateX(-110%) rotate(-6deg)', opacity: 0 },
              ],
              { duration: 380, easing: 'ease-in', fill: 'forwards' },
            ),
          );
        });
      }
    }
    return actions.length ? () => actions.forEach((f) => f()) : null;
  }

  /** Poslije svakog render(): protivnik je upravo odgovorio → njegova polovina table zasvijetli. */
  afterRender() {
    const d = this.host.duel();
    if (this.oppPing) {
      this.oppPing = false;
      const el = this.host.root.querySelector('.sb-opp');
      if (el && !reducedMotion()) {
        el.animate(
          [
            { filter: 'brightness(1)', transform: 'none' },
            { filter: 'brightness(1.35)', transform: 'scale(1.04)', offset: 0.3 },
            { filter: 'brightness(1)', transform: 'none' },
          ],
          { duration: 700, easing: 'ease-out' },
        );
      }
    }
    // Kraj runde uživo: konfete na zbiru pobjednika runde (jednom).
    const res = d?.stageResult?.type === 'kviz' ? d.stageResult : null;
    if (d && res && d.phase === 'reveal' && this.tallyKey !== `${d.id}:${d.stage}`) {
      this.tallyKey = `${d.id}:${d.stage}`;
      const win: Side | null = res.p1.points > res.p2.points ? 'p1' : res.p2.points > res.p1.points ? 'p2' : null;
      const fresh = this.host.serverNow() - d.updatedAt < 1500;
      if (win && fresh && !reducedMotion()) {
        const delay = KVIZ_QUESTIONS * 60 + 450;
        setTimeout(() => {
          const el = this.host.root.querySelector(`.sb-kviz-sum[data-side="${win}"]`);
          if (el) this.burst(el);
        }, delay);
      }
    }
  }

  private center(el: Element) {
    const w = this.host.wrap.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - w.left + r.width / 2, y: r.top - w.top + r.height / 2 };
  }

  private burst(el: Element) {
    const { x, y } = this.center(el);
    for (let i = 0; i < 16; i++) {
      const c = document.createElement('i');
      c.className = 'sb-burst';
      c.style.background = `var(--sb-confetti-${(i % 6) + 1})`;
      const ang = (i / 16) * Math.PI * 2;
      const dist = 36 + Math.random() * 34;
      this.host.fx.appendChild(c);
      removeAfter(c, c.animate(
        [
          { transform: `translate(${x}px, ${y}px)`, opacity: 1 },
          { transform: `translate(${x + Math.cos(ang) * dist}px, ${y + Math.sin(ang) * dist}px) rotate(220deg)`, opacity: 0 },
        ],
        { duration: 700, easing: 'ease-out' },
      ));
    }
  }

  /** „+6“ leti od tačnog odgovora do rezultata na tabli (nakon što tačan zasija). */
  private async flyPlus(d: Duel, side: Side, correct: number, label: string, from: number, to: number) {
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
      await wait(550);
      const src = this.host.root.querySelector(`[data-kopt="${correct}"]`);
      if (!stale()) await this.host.flyOne(side, to - from, from, to, stale, label, src, true);
    } finally {
      if ((this.host.scoreShow.get(side) ?? to) >= to) done();
    }
  }

  /** „−3“ padne crveno s pogrešnog odgovora, a rezultat na tabli se strese. */
  private async dropMinus(d: Duel, side: Side, choice: number, pts: number) {
    if (reducedMotion()) return;
    await wait(450);
    const now = this.host.duel();
    if (!now || now.id !== d.id || now.stage !== d.stage) return;
    const src = this.host.root.querySelector(choice >= 0 ? `[data-kopt="${choice}"]` : '.sb-kviz-skip');
    const score = this.host.root.querySelector<HTMLElement>(`[data-score="${side}"]`);
    if (src) {
      const { x, y } = this.center(src);
      const el = document.createElement('div');
      el.className = 'sb-kviz-minus';
      el.textContent = signed(pts);
      this.host.fx.appendChild(el);
      const at = (dy: number, sc: number) => `translate(${x}px, ${y + dy}px) translate(-50%, -50%) scale(${sc})`;
      removeAfter(el, el.animate(
        [
          { transform: at(0, 0.4), opacity: 0 },
          { transform: at(-14, 1.2), opacity: 1, offset: 0.25 },
          { transform: at(60, 0.9), opacity: 0 },
        ],
        { duration: 1000, easing: 'ease-in', fill: 'forwards' },
      ));
    }
    score?.animate(
      [
        { transform: 'none', color: 'var(--sb-hurry)' },
        { transform: 'translateX(-5px)', offset: 0.2 },
        { transform: 'translateX(5px)', offset: 0.4 },
        { transform: 'translateX(-3px)', offset: 0.6 },
        { transform: 'none' },
      ],
      { duration: 600, easing: 'ease-out' },
    );
  }

  // -------------------------------------------------------------------------
  // Vrijeme (zove tick() svakih 250 ms)
  // -------------------------------------------------------------------------

  tick(d: Duel) {
    const data = kvizData(d);
    if (!data || d.phase !== 'play' || d.deadline === null) return;
    const now = this.host.serverNow();
    const cnt = this.host.root.querySelector('[data-kviz-count]');
    if (cnt && d.playFrom !== null) {
      const s = Math.ceil((d.playFrom - now) / 1000);
      cnt.textContent = s > 0 ? String(s) : '…';
    }
    // Prelaz pokreće klijent: čim prođe rok koraka, pozovi sync (prvi put odmah).
    const due = data.step === 'ask' ? d.deadline + KVIZ_GRACE_MS + 300 : d.deadline + 300;
    if (now >= due) {
      const key = `${d.id}:${d.stage}:${data.q}:${data.step}`;
      if (key !== this.syncKey) {
        this.syncKey = key;
        this.host.sync(true);
      } else this.host.sync(false);
    }
    if (data.step !== 'ask') return;
    // Rok je istekao, a dugmad su još aktivna → zaključaj ih.
    if (now >= d.deadline && this.host.root.querySelector('.sb-kviz-opt:not([disabled])')) this.host.render();
    const me = this.host.me();
    if (me && !data.answered[me] && this.pending === null && now < d.deadline) {
      const left = Math.ceil((d.deadline - now) / 1000);
      const key = `${d.id}:${d.stage}:${data.q}:${left}`;
      if (left <= 3 && this.beepKey !== key) {
        this.beepKey = key;
        this.beep(left === 1 ? 990 : 660);
        if (this.host.vibrationOn) buzz(25);
      }
    }
  }

  private beep(freq: number) {
    if (!this.host.soundOn) return;
    try {
      this.audio ??= new AudioContext();
      const ctx = this.audio;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.1);
    } catch {
      // bez zvuka
    }
  }

  destroy() {
    void this.audio?.close();
    this.audio = null;
  }

  /** Puni krug prstena u ms za trenutni korak (null = nije kviz). */
  clockTotal(d: Duel): number | null {
    const data = kvizData(d);
    if (!data || d.phase !== 'play') return null;
    return data.step === 'show' ? KVIZ_SHOW_SECONDS * 1000 : KVIZ_ANSWER_SECONDS * 1000;
  }

  /** Oznaka ispod imena na tabli (null = podrazumijevano). */
  playerState(d: Duel, side: Side): string | null {
    const data = kvizData(d);
    if (!data || d.phase !== 'play') return null;
    if (data.step === 'ask') return data.answered[side] ? '✓ odgovorio' : '&nbsp;';
    if (data.step === 'show' && data.last) {
      const p = data.last[side].pts;
      return p > 0 ? signed(p) : p < 0 ? `<span class="sb-kviz-neg">${signed(p)}</span>` : '&nbsp;';
    }
    return '&nbsp;';
  }

  // -------------------------------------------------------------------------
  // Prikaz
  // -------------------------------------------------------------------------

  /** Tačkice napretka (10 pitanja). */
  private dots(d: Duel, data: KvizStageData | null, intro: boolean) {
    const elapsed = intro ? Math.max(0, this.host.serverNow() - d.updatedAt) : 0;
    let html = '';
    for (let k = 0; k < (data?.n ?? KVIZ_QUESTIONS); k++) {
      const h = data?.hist[k];
      const kind = h ? kvizDot(h) : null;
      const cls = [
        'sb-kviz-dot',
        kind === 'p1' || kind === 'p2' ? `won sb-side-${kind}` : kind ?? '',
        !h && data && data.step !== 'intro' && k === data.q ? 'cur' : '',
        intro ? 'pop' : '',
      ].join(' ');
      const style = intro ? `style="--d:${Math.round(700 + k * 90 - elapsed)}ms"` : '';
      html += `<i class="${cls}" ${style}></i>`;
    }
    return `<div class="sb-kviz-dots" aria-label="Pitanja">${html}</div>`;
  }

  /** Faza „generate“: tabla prije izvlačenja pitanja. */
  idleHtml(d: Duel): string {
    return `
      <div class="sb-target-label">Odgovori prije protivnika</div>
      ${this.dots(d, null, false)}
      <div class="sb-kviz-idle sb-muted">${KVIZ_QUESTIONS} pitanja čeka…</div>`;
  }

  html(d: Duel): string {
    const data = kvizData(d);
    if (d.phase === 'reveal') return this.revealHtml(d);
    if (!data) return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const me = this.host.me() ?? 'p1';
    const spinning = this.host.isSpinning(d);
    if (data.step === 'intro') {
      const inner = spinning
        ? `<div class="sb-kviz-coin" aria-hidden="true">❓</div>
           <div class="sb-kviz-count" data-kviz-count>${Math.max(1, Math.ceil(((d.playFrom ?? 0) - this.host.serverNow()) / 1000))}</div>
           <p class="sb-small">${KVIZ_QUESTIONS} pitanja · prvi tačan <b>+${KVIZ_FAST}</b> · netačan <b>${signed(KVIZ_WRONG)}</b></p>`
        : `<div class="sb-kviz-coin still" aria-hidden="true">❓</div>
           <p class="sb-waiting">Prvo pitanje stiže<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>`;
      return `
        <div class="sb-broj sb-kviz">
          ${this.dots(d, data, spinning)}
          <div class="sb-kviz-card sb-kviz-intro">${inner}</div>
        </div>`;
    }
    return `
      <div class="sb-broj sb-kviz">
        ${this.dots(d, data, false)}
        ${this.cardHtml(d, data, me)}
      </div>`;
  }

  private questionHtml(text: string, typingFrom: number | null) {
    const now = this.host.serverNow();
    if (typingFrom === null || now - typingFrom > TYPE_TOTAL_MS + 200 || reducedMotion()) {
      return `<div class="sb-kviz-q">${esc(text)}</div>`;
    }
    const step = Math.min(TYPE_MS, TYPE_TOTAL_MS / Math.max(1, text.length));
    const elapsed = now - typingFrom;
    let i = 0;
    // Svaka riječ ostaje cijela (nowrap), slova se pojavljuju jedno po jedno.
    const words = text.split(' ').map((w) => {
      const chars = [...w].map((c) => `<span style="--d:${Math.round(i++ * step - elapsed)}ms">${esc(c)}</span>`).join('');
      i++; // razmak
      return `<span class="sb-kviz-w">${chars}</span>`;
    });
    return `<div class="sb-kviz-q typing" aria-label="${esc(text)}">${words.join(' ')}</div>`;
  }

  private cardHtml(d: Duel, data: KvizStageData, me: Side) {
    const opp = other(me);
    const now = this.host.serverNow();
    const show = data.step === 'show' && data.last ? data.last : null;
    const can = this.canAnswer(d, data, me);
    const pick = this.myPick(d, data, me);
    const answered = data.answered[me] || this.pending !== null;
    const qFrom = data.qFrom ?? now;
    const askElapsed = now - qFrom;
    // Otkrivanje: kašnjenja od trenutka zatvaranja pitanja (updated_at reda u koraku show).
    const showElapsed = show ? now - d.updatedAt : 0;
    const enter = !show && askElapsed < 700;

    const opts = (data.odgovori ?? []).map((text, i) => {
      const cls = ['sb-kviz-opt'];
      let badges = '';
      if (show) {
        if (i === show.correct) cls.push('right');
        else if (show.p1.c === i || show.p2.c === i) cls.push('wrong');
        else cls.push('dim');
        let j = 0;
        for (const side of [me, opp]) {
          if (show[side].c !== i) continue;
          const who = esc(this.host.name(d, side, me));
          const ms = show[side].ms;
          badges += `<i class="sb-kviz-badge sb-side-${side}" style="--d:${Math.round(650 + j++ * 140 - showElapsed)}ms">${who}${ms !== null ? ` · ${formatMs(ms)}` : ''}</i>`;
        }
      } else {
        if (pick === i) cls.push('picked', `sb-side-${me}`);
        else if (answered) cls.push('dim');
        if (enter) cls.push('drop');
      }
      const style = show
        ? `--d:${Math.round(320 - showElapsed)}ms`
        : enter
          ? `--d:${Math.round(i * 60 - askElapsed)}ms`
          : '';
      return `
        <button class="${cls.join(' ')}" style="${style}" data-act="kviz" data-c="${i}" data-kopt="${i}" ${can ? '' : 'disabled'}>
          <b class="sb-kviz-l">${LETTERS[i]}</b><span class="sb-kviz-t">${esc(text)}</span>
          ${pick === i && !show ? '<i class="sb-kviz-check" aria-hidden="true">✓</i>' : ''}
          ${badges ? `<span class="sb-kviz-badges">${badges}</span>` : ''}
        </button>`;
    });

    const skipMine = pick === KVIZ_SKIP;
    const skip = show
      ? ''
      : `<button class="sb-link sb-kviz-skip ${skipMine ? 'picked' : ''}" data-act="kviz" data-c="${KVIZ_SKIP}" ${can ? '' : 'disabled'}>
           ${skipMine ? '✓ Ne znam' : '🤷 Ne znam'}</button>`;

    let status: string;
    if (show) status = this.showLine(d, show, me);
    else if (this.pending !== null) status = `<span class="sb-muted">Šaljem…</span>`;
    else if (data.answered[me]) {
      status = data.answered[opp]
        ? `<span class="sb-muted">Oba ste odgovorila…</span>`
        : `<span class="sb-muted">Odgovor poslan${pick !== null && pick >= 0 ? ` (${LETTERS[pick]})` : ''} · čeka se protivnik<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></span>`;
    } else if (d.deadline !== null && now >= d.deadline) status = `<span class="sb-muted">Vrijeme je isteklo ⏱</span>`;
    else status = `<span class="sb-muted sb-small">Prvi tačan odgovor <b>+${KVIZ_FAST}</b>, netačan <b>${signed(KVIZ_WRONG)}</b></span>`;

    return `
      <div class="sb-kviz-card ${enter && data.q > 0 ? 'enter' : ''} ${show ? 'show' : ''}" style="--d:0ms">
        <div class="sb-kviz-head">
          <span class="sb-kviz-cat">${esc(data.kategorija ?? '')}</span>
          <span class="sb-kviz-no">${data.q + 1}/${data.n}</span>
        </div>
        ${this.questionHtml(data.pitanje ?? '', show ? null : qFrom)}
        <div class="sb-kviz-opts ${show ? 'show' : ''}">${opts.join('')}</div>
        ${skip}
        <p class="sb-kviz-status">${status}</p>
      </div>`;
  }

  /** Ispod otkrivenog pitanja: ko je šta dobio i ko je bio brži. */
  private showLine(d: Duel, last: NonNullable<KvizStageData['last']>, me: Side) {
    const opp = other(me);
    const part = (side: Side) => {
      const p = last[side].pts;
      const what = last[side].c === null ? 'bez odgovora' : last[side].c === KVIZ_SKIP ? 'ne zna' : '';
      return `<span class="sb-kviz-res ${p > 0 ? 'good' : p < 0 ? 'bad' : ''}">${esc(this.host.name(d, side, me))} <b>${signed(p)}</b>${what ? ` <small>(${what})</small>` : ''}</span>`;
    };
    const both = last.p1.c === last.correct && last.p2.c === last.correct;
    const fast = both && last.p1.ms !== null && last.p2.ms !== null
      ? `<span class="sb-small sb-muted">⚡ brži za ${gap(Math.abs(last.p1.ms - last.p2.ms))}</span>`
      : '';
    return `${part(me)}${part(opp)}${fast}`;
  }

  private revealHtml(d: Duel): string {
    const res: KvizStageResult | null = d.stageResult?.type === 'kviz' ? d.stageResult : null;
    if (!res) return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const me = this.host.me() ?? 'p1';
    const opp = other(me);
    const elapsed = Math.max(0, this.host.serverNow() - d.updatedAt);
    const still = elapsed > 2500 || reducedMotion();
    const rows = res.pitanja
      .map((q, k) => {
        const pts = (side: Side) => {
          const p = q[side].pts;
          return `<i class="sb-kviz-pts ${p > 0 ? `won sb-side-${side}` : p < 0 ? 'minus' : ''}">${signed(p)}</i>`;
        };
        return `
          <li class="sb-kviz-row ${still ? '' : 'drop'}" style="--d:${Math.round(k * 60 - elapsed)}ms">
            <span class="sb-kviz-rn">${k + 1}</span>
            <span class="sb-kviz-rq"><span>${esc(q.pitanje)}</span><b>${esc(q.odgovori[q.correct] ?? '')}</b></span>
            ${pts(me)}${pts(opp)}
          </li>`;
      })
      .join('');
    const sum = (side: Side) => {
      const p = res[side].points;
      const won = p > res[other(side)].points;
      return `
        <div class="sb-res sb-kviz-sum ${won ? 'win' : ''} ${still ? '' : 'pop'}" data-side="${side}" style="--d:${Math.round(KVIZ_QUESTIONS * 60 + 300 - elapsed)}ms">
          <div class="sb-res-head"><b>${esc(this.host.name(d, side, me))}</b><span class="sb-points">${signed(p)}</span></div>
          <div class="sb-res-expr sb-small">${res.pitanja.filter((q) => q[side].pts > 0).length} prvih tačnih · ${res.pitanja.filter((q) => q[side].pts < 0).length} netačnih</div>
        </div>`;
    };
    const lastRound = d.stage + 1 >= d.stages.length;
    return `
      <div class="sb-broj sb-kviz">
        <div class="sb-par-banner"><span class="sb-muted">Tačni odgovori</span></div>
        <div class="sb-kviz-heads"><span></span><span></span><b>${esc(this.host.name(d, me, me))}</b><b>${esc(this.host.name(d, opp, me))}</b></div>
        <ol class="sb-kviz-list">${rows}</ol>
        <div class="sb-par-res">${sum(me)}${sum(opp)}</div>
        <p class="sb-center sb-muted">${lastRound ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }
}
