/**
 * Ko ne zna, ne zna (`kviz`) u grupnoj igri — ekran runde. GrupaApp ga zove kroz tanke kuke
 * (onGrupa prije crtanja, html, tick, onAct/onKey, chip), kao KvizPart u dvoboju.
 *
 * Pitanje: isti izgled kao u dvoboju (kartica, 4 odgovora jedan ispod drugog, „Ne znam“).
 * Poslije pitanja (izgled iz mockups/sestoboj-grupa.html, „Kviz: poslije pitanja“): odgovori
 * 2×2 s kružićima igrača koji su ih izabrali, pravilo bodovanja i lista igrača s odgovorom i
 * vremenom na dvije decimale (najbrži tačan istaknut), „+6“ leti na karticu igrača.
 * Kašnjenja animacija se računaju od serverskog vremena, pa ponovno crtanje ne kreće ispočetka.
 */
import { initial, type Grupa, type GrupaIgrac } from '../logic/grupa';
import {
  formatMs2,
  grupaKvizCanAnswer,
  GRUPA_KVIZ_QUESTIONS,
  GRUPA_KVIZ_SHOW_SECONDS,
  kvizDotGrupa,
  type GrupaKvizData,
  type GrupaKvizLast,
} from '../logic/grupaKviz';
import { KVIZ_ANSWER_SECONDS, KVIZ_GRACE_MS, KVIZ_SKIP } from '../logic/kviz';
import { duelErrorMessage } from '../net/api';
import type { GrupaBackend, GrupaSnapshot } from '../net/grupaApi';
import { esc, reducedMotion, wait } from './shared/dom';
import { flyGain } from './shared/fly';

const LETTERS = ['A', 'B', 'C', 'D'];
const TYPE_MS = 18;
const TYPE_TOTAL_MS = 600;

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
/** Vibracija tek kad je igrač već dodirnuo stranicu (inače je preglednik blokira uz grešku). */
const buzz = (ms: number) => {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return;
  navigator.vibrate?.(ms);
};
/** Ukloni element kad animacija završi (najkasnije trajanje + 400 ms — u skrivenoj kartici animacije stoje). */
const removeAfter = (el: Element, anim: Animation) => {
  const t = anim.effect?.getTiming();
  const ms = (Number(t?.duration) || 0) + (Number(t?.delay) || 0);
  void Promise.race([anim.finished, wait(ms + 400)])
    .catch(() => {})
    .finally(() => el.remove());
};

/** Šta dio za kviz treba od GrupaApp-a. */
export interface GrupaKvizHost {
  readonly host: HTMLElement;
  readonly root: HTMLElement;
  readonly fx: HTMLElement;
  /** Rezultat koji kartica prikazuje dok bodovi lete (po mjestu). */
  readonly scoreShow: Map<number, number>;
  soundOn(): boolean;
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

export class GrupaKvizPart {
  /** Odgovor koji upravo šaljem (0..3 / −1); dok traje, dugmad su zaključana. */
  private pending: number | null = null;
  private syncKey = '';
  private beepKey = '';
  private audio: AudioContext | null = null;

  constructor(private readonly h: GrupaKvizHost) {}

  reset() {
    this.pending = null;
  }

  destroy() {
    void this.audio?.close();
    this.audio = null;
  }

  // -------------------------------------------------------------------------
  // Odgovor
  // -------------------------------------------------------------------------

  private pickKey(g: Grupa, q: number) {
    return `sestoboj.grupa.kviz.${g.id}.${g.stage}.${q}`;
  }

  private answered(g: Grupa, me: number | null) {
    return me !== null && (g.igraci[me]?.submitted || g.igraci[me]?.left) === true;
  }

  /** Moj izbor na trenutnom pitanju (za prikaz), ili null. */
  private myPick(g: Grupa, d: GrupaKvizData, me: number | null): number | null {
    if (me === null) return null;
    if (d.step === 'show') return d.last?.igraci[me]?.c ?? null;
    if (this.pending !== null) return this.pending;
    if (!g.igraci[me]?.submitted) return null;
    try {
      const v = localStorage.getItem(this.pickKey(g, d.q));
      return v === null ? null : Number(v);
    } catch {
      return null;
    }
  }

  private canAnswer(g: Grupa, d: GrupaKvizData, me: number | null): boolean {
    return (
      me !== null &&
      g.phase === 'play' &&
      this.pending === null &&
      !!this.h.backend() &&
      !this.h.isSpinning(g) &&
      grupaKvizCanAnswer(d, this.answered(g, me), this.h.serverNow(), g.deadline)
    );
  }

  async answer(choice: number) {
    const g = this.h.grupa();
    const d = g?.kviz ?? null;
    const me = this.h.me();
    const api = this.h.backend();
    if (!g || !d || !api || !this.canAnswer(g, d, me)) return;
    this.pending = choice;
    try {
      localStorage.setItem(this.pickKey(g, d.q), String(choice));
    } catch {
      // privatni režim — nakon ponovnog učitavanja samo „Odgovor poslan“
    }
    if (this.h.vibrationOn()) buzz(15);
    this.h.setError('');
    this.h.render();
    try {
      const s = await api.kvizAnswer(g.id, g.stage, d.q, choice);
      this.pending = null;
      this.h.applySnapshot(s);
      this.h.render();
    } catch (e) {
      this.pending = null;
      this.h.setError(duelErrorMessage(e));
      this.h.render();
      this.h.sync(true);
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
    const g = this.h.grupa();
    if (!g?.kviz || g.phase !== 'play' || g.kviz.step !== 'ask') return false;
    if (ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as HTMLElement).closest('input, textarea')) return false;
    const k = ev.key.toLowerCase();
    const i = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    const choice = k.length === 1 && i >= 0 ? i : k === '0' || k === 'n' ? KVIZ_SKIP : null;
    if (choice === null) return false;
    ev.preventDefault();
    void this.answer(choice);
    return true;
  }

  // -------------------------------------------------------------------------
  // Prelazi (GrupaApp zove PRIJE render(); vraća šta pustiti POSLIJE render())
  // -------------------------------------------------------------------------

  onGrupa(cur: Grupa | null, g: Grupa, live: boolean): (() => void) | null {
    const b = g.kviz;
    const a = cur && cur.id === g.id && cur.stage === g.stage ? cur.kviz : null;
    if (!b) return null;
    const me = this.h.me();
    // Stiglo je novo stanje → moj poslani odgovor je obrađen (ili zastario).
    if (a && (a.q !== b.q || a.step !== b.step || (me !== null && g.igraci[me]?.submitted))) this.pending = null;
    if (!live || !a || !cur) return null;
    const actions: (() => void)[] = [];

    // Pitanje zatvoreno → +6 leti na kartice, −3 trese karticu.
    if (b.step === 'show' && b.last && !(a.step === 'show' && a.q === b.q)) {
      const last = b.last;
      const gains: { seat: number; from: number; to: number }[] = [];
      last.igraci.forEach((r, i) => {
        const from = cur.igraci[i]?.score ?? 0;
        const to = g.igraci[i]?.score ?? from;
        if (r.pts > 0 && to > from) {
          if (!reducedMotion()) this.h.scoreShow.set(i, from);
          gains.push({ seat: i, from, to });
        } else if (r.pts < 0) actions.push(() => void this.shake(g, i));
      });
      if (gains.length) actions.push(() => void this.flyPlus(g, last.correct, gains));
      if (me !== null && last.igraci[me]?.pts && this.h.vibrationOn()) buzz(last.igraci[me].pts > 0 ? 30 : 60);
    }

    // Novo pitanje → stara kartica izleti ulijevo (kopija u fx sloju).
    if (b.step === 'ask' && (a.q !== b.q || a.step !== 'ask') && !reducedMotion() && !document.hidden) {
      const old = this.h.root.querySelector<HTMLElement>('.sb-kviz-card');
      if (old) {
        const w = this.h.host.getBoundingClientRect();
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
          this.h.fx.appendChild(clone);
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

  /** „+6“ leti od tačnog odgovora do kartice svakog najbržeg igrača (nakon što tačan zasija). */
  private async flyPlus(g: Grupa, correct: number, gains: { seat: number; from: number; to: number }[]) {
    const key = `${g.id}:${g.stage}:${g.kviz?.q}`;
    const stale = () => {
      const now = this.h.grupa();
      return !now || `${now.id}:${now.stage}:${now.kviz?.q}` !== key;
    };
    const done = (i: number) => {
      this.h.scoreShow.delete(i);
      const now = this.h.grupa();
      const el = this.h.root.querySelector(`[data-score="s${i}"]`);
      if (el && now) el.textContent = String(now.igraci[i]?.score ?? '');
    };
    if (reducedMotion()) return gains.forEach((x) => done(x.seat));
    try {
      await wait(550);
      await Promise.all(
        gains.map(async (x, k) => {
          await wait(k * 160);
          if (stale()) return;
          const src = this.h.root.querySelector(`[data-kopt="${correct}"]`);
          const dst = this.h.root.querySelector(`[data-score="s${x.seat}"]`);
          if (!src || !dst) return;
          await flyGain({
            host: this.h.host,
            fx: this.h.fx,
            src,
            dst,
            gain: x.to - x.from,
            from: x.from,
            to: x.to,
            fast: true,
            stale,
            scoreEl: () => this.h.root.querySelector<HTMLElement>(`[data-score="s${x.seat}"]`),
            onValue: (v) => this.h.scoreShow.set(x.seat, v),
          });
        }),
      );
    } finally {
      gains.forEach((x) => done(x.seat));
    }
  }

  /** −3: kartica igrača se strese, rezultat crveno trepne. */
  private async shake(g: Grupa, seat: number) {
    if (reducedMotion()) return;
    await wait(450);
    const now = this.h.grupa();
    if (!now || now.id !== g.id || now.stage !== g.stage) return;
    this.h.root.querySelector<HTMLElement>(`[data-score="s${seat}"]`)?.animate(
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
  // Vrijeme (GrupaApp.tick svakih 250 ms)
  // -------------------------------------------------------------------------

  tick(g: Grupa) {
    const d = g.kviz;
    if (!d || g.phase !== 'play' || g.deadline === null) return;
    const now = this.h.serverNow();
    const cnt = this.h.root.querySelector('[data-kviz-count]');
    if (cnt && g.playFrom !== null) {
      const s = Math.ceil((g.playFrom - now) / 1000);
      cnt.textContent = s > 0 ? String(s) : '…';
    }
    // Prelaz pokreće klijent: čim prođe rok koraka, pozovi sync (prvi put odmah).
    const due = d.step === 'ask' ? g.deadline + KVIZ_GRACE_MS + 300 : g.deadline + 300;
    if (now >= due) {
      const key = `${g.id}:${g.stage}:${d.q}:${d.step}`;
      if (key !== this.syncKey) {
        this.syncKey = key;
        this.h.sync(true);
      } else this.h.sync(false);
    }
    if (d.step !== 'ask') return;
    // Rok je istekao, a dugmad su još aktivna → zaključaj ih.
    if (now >= g.deadline && this.h.root.querySelector('.sb-kviz-opt:not([disabled])')) this.h.render();
    const me = this.h.me();
    if (me !== null && !this.answered(g, me) && this.pending === null && now < g.deadline && now >= (d.qFrom ?? now)) {
      const left = Math.ceil((g.deadline - now) / 1000);
      const key = `${g.id}:${g.stage}:${d.q}:${left}`;
      if (left <= 3 && this.beepKey !== key) {
        this.beepKey = key;
        this.beep(left === 1 ? 990 : 660);
        if (this.h.vibrationOn()) buzz(25);
      }
    }
  }

  private beep(freq: number) {
    if (!this.h.soundOn()) return;
    try {
      this.audio ??= new AudioContext();
      const ctx = this.audio;
      const o = ctx.createOscillator();
      const gain = ctx.createGain();
      o.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
      o.connect(gain).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.1);
    } catch {
      // bez zvuka
    }
  }

  /** Puni krug prstena u ms za trenutni korak. */
  clockTotal(g: Grupa): number {
    return g.kviz?.step === 'show' ? GRUPA_KVIZ_SHOW_SECONDS * 1000 : KVIZ_ANSWER_SECONDS * 1000;
  }

  /** Stanje na kartici igrača (semafor). */
  chip(g: Grupa, i: number): { state: string; cls: string; done: boolean } {
    const d = g.kviz;
    const p = g.igraci[i];
    if (!d || !p) return { state: '&nbsp;', cls: '', done: false };
    if (p.left) return { state: 'izašao', cls: 'left', done: false };
    if (g.phase !== 'play' || d.step === 'intro' || this.h.isSpinning(g)) return { state: '&nbsp;', cls: '', done: false };
    if (d.step === 'ask') {
      return p.submitted
        ? { state: 'odgovorio', cls: 'done', done: true }
        : { state: 'razmišlja…', cls: 'work', done: false };
    }
    const r = d.last?.igraci[i];
    if (!r) return { state: '&nbsp;', cls: '', done: false };
    const state = r.c === null ? '—' : r.c === KVIZ_SKIP ? 'ne zna' : r.pts !== 0 ? signed(r.pts) : 'tačno';
    return { state, cls: r.pts > 0 ? 'kv-good' : r.pts < 0 ? 'kv-bad' : '', done: false };
  }

  // -------------------------------------------------------------------------
  // Prikaz
  // -------------------------------------------------------------------------

  /** Tačkice napretka: obojena bojom igrača koji je uzeo +6 (više njih = zlatna). */
  private dots(g: Grupa, d: GrupaKvizData | null, intro: boolean) {
    const elapsed = intro ? Math.max(0, this.h.serverNow() - g.updatedAt) : 0;
    let html = '';
    for (let k = 0; k < (d?.n ?? GRUPA_KVIZ_QUESTIONS); k++) {
      const hist = d?.hist[k];
      const dot = hist ? kvizDotGrupa(hist) : null;
      const cls = ['sb-kviz-dot'];
      if (dot?.kind === 'won') cls.push(dot.seats.length === 1 ? `won sb-seat-${dot.seats[0]}` : 'won multi');
      else if (dot) cls.push(dot.kind);
      if (!hist && d && d.step !== 'intro' && k === d.q) cls.push('cur');
      if (intro) cls.push('pop');
      const style = intro ? `style="--d:${Math.round(700 + k * 60 - elapsed)}ms"` : '';
      html += `<i class="${cls.join(' ')}" ${style}></i>`;
    }
    return `<div class="sb-kviz-dots sb-gkv-dots" aria-label="Pitanja">${html}</div>`;
  }

  /** Faza „generate“: tabla prije izvlačenja pitanja. */
  idleHtml(g: Grupa): string {
    return `
      ${this.dots(g, null, false)}
      <div class="sb-kviz-idle">&nbsp;</div>`;
  }

  html(g: Grupa): string {
    const d = g.kviz;
    if (!d) return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const spinning = this.h.isSpinning(g);
    if (d.step === 'intro') {
      const inner = spinning
        ? `<div class="sb-kviz-coin" aria-hidden="true">?</div>
           <div class="sb-kviz-count" data-kviz-count>${Math.max(1, Math.ceil(((g.playFrom ?? 0) - this.h.serverNow()) / 1000))}</div>`
        : `<div class="sb-kviz-coin still" aria-hidden="true">?</div>
           <p class="sb-waiting">Prvo pitanje stiže<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>`;
      return `
        <div class="sb-broj sb-kviz">
          ${this.dots(g, d, spinning)}
          <div class="sb-kviz-card sb-kviz-intro">${inner}</div>
        </div>`;
    }
    return `
      <div class="sb-broj sb-kviz">
        ${this.dots(g, d, false)}
        ${d.step === 'show' && d.last ? this.showHtml(g, d, d.last) : this.askHtml(g, d)}
      </div>`;
  }

  private questionHtml(text: string, typingFrom: number | null) {
    const now = this.h.serverNow();
    if (typingFrom === null || now - typingFrom > TYPE_TOTAL_MS + 200 || reducedMotion()) {
      return `<div class="sb-kviz-q">${esc(text)}</div>`;
    }
    const step = Math.min(TYPE_MS, TYPE_TOTAL_MS / Math.max(1, text.length));
    const elapsed = now - typingFrom;
    let i = 0;
    const words = text.split(' ').map((w) => {
      const chars = [...w].map((c) => `<span style="--d:${Math.round(i++ * step - elapsed)}ms">${esc(c)}</span>`).join('');
      i++; // razmak
      return `<span class="sb-kviz-w">${chars}</span>`;
    });
    return `<div class="sb-kviz-q typing" aria-label="${esc(text)}">${words.join(' ')}</div>`;
  }

  private head(d: GrupaKvizData) {
    return `
      <div class="sb-kviz-head">
        <span class="sb-kviz-cat">${esc(d.kategorija ?? '')}</span>
        <span class="sb-kviz-no">${d.q + 1}/${d.n}</span>
      </div>`;
  }

  private askHtml(g: Grupa, d: GrupaKvizData) {
    const me = this.h.me();
    const now = this.h.serverNow();
    const can = this.canAnswer(g, d, me);
    const pick = this.myPick(g, d, me);
    const answered = this.answered(g, me) || this.pending !== null;
    const qFrom = d.qFrom ?? now;
    const askElapsed = now - qFrom;
    const enter = askElapsed < 700;
    const seat = me ?? 0;

    const opts = (d.odgovori ?? []).map((text, i) => {
      const cls = ['sb-kviz-opt'];
      if (pick === i) cls.push('picked', `sb-seat-${seat}`);
      else if (answered) cls.push('dim');
      if (enter) cls.push('drop');
      const style = enter ? `--d:${Math.round(i * 60 - askElapsed)}ms` : '';
      return `
        <button class="${cls.join(' ')}" style="${style}" data-act="kviz" data-c="${i}" data-kopt="${i}" ${can ? '' : 'disabled'}>
          <b class="sb-kviz-l">${LETTERS[i]}</b><span class="sb-kviz-t">${esc(text)}</span>
          ${pick === i ? '<i class="sb-kviz-check" aria-hidden="true">✓</i>' : ''}
        </button>`;
    });
    const skipMine = pick === KVIZ_SKIP;
    const skip = `<button class="sb-link sb-kviz-skip ${skipMine ? 'picked' : ''}" data-act="kviz" data-c="${KVIZ_SKIP}" ${can ? '' : 'disabled'}>
        ${skipMine ? '✓ Ne znam' : 'Ne znam'}</button>`;

    const active = g.igraci.filter((p) => !p.left);
    const waiting = active.filter((p) => !p.submitted).length;
    let status: string;
    if (this.pending !== null) status = `<span class="sb-muted">Šaljem…</span>`;
    else if (answered) {
      status =
        waiting > 0
          ? `<span class="sb-muted">Čekam ostale (${active.length - waiting}/${active.length})<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></span>`
          : `<span class="sb-muted">Svi su odgovorili</span>`;
    } else if (g.deadline !== null && now >= g.deadline) status = `<span class="sb-muted">Vrijeme je isteklo</span>`;
    else status = '&nbsp;';

    return `
      <div class="sb-kviz-card ${enter && d.q > 0 ? 'enter' : ''}" style="--d:0ms">
        ${this.head(d)}
        ${this.questionHtml(d.pitanje ?? '', qFrom)}
        <div class="sb-kviz-opts">${opts.join('')}</div>
        ${skip}
        <p class="sb-kviz-status">${status}</p>
      </div>`;
  }

  private av(p: GrupaIgrac, i: number, d = '') {
    return `<i class="sb-av sb-seat-${i}" ${d ? `style="--d:${d}"` : ''} aria-hidden="true">${esc(initial(p.name))}</i>`;
  }

  /** Poslije pitanja: odgovori 2×2 s kružićima igrača, pravilo i lista (najbrži tačan prvi). */
  private showHtml(g: Grupa, d: GrupaKvizData, last: GrupaKvizLast) {
    const me = this.h.me();
    const elapsed = this.h.serverNow() - g.updatedAt;
    const name = (i: number) => esc(i === me ? 'Ti' : (g.igraci[i]?.name ?? '?'));

    const opts = (d.odgovori ?? []).map((text, i) => {
      const who = last.igraci.map((r, s) => (r.c === i ? s : -1)).filter((s) => s >= 0);
      const cls = ['sb-kviz-opt', i === last.correct ? 'right' : who.length ? 'wrong' : 'dim'];
      const avs = who
        .map((s, k) => this.av(g.igraci[s], s, `${Math.round(650 + k * 90 - elapsed)}ms`))
        .join('');
      return `
        <div class="${cls.join(' ')}" style="--d:${Math.round(320 - elapsed)}ms" data-kopt="${i}">
          <span class="sb-gkv-ans"><b class="sb-kviz-l">${LETTERS[i]}</b><span class="sb-kviz-t">${esc(text)}</span></span>
          ${avs ? `<span class="sb-gkv-who">${avs}</span>` : ''}
        </div>`;
    });

    // Redoslijed liste: tačni po vremenu, pa netačni po vremenu, pa „Ne znam“, pa bez odgovora; izašli na kraju.
    const rank = (i: number) => {
      const r = last.igraci[i];
      const p = g.igraci[i];
      if (p?.left) return 4e9;
      if (r.c === last.correct) return r.ms ?? 0;
      if (r.c !== null && r.c >= 0) return 1e9 + (r.ms ?? 0);
      if (r.c === KVIZ_SKIP) return 2e9 + (r.ms ?? 0);
      return 3e9;
    };
    const order = last.igraci.map((_, i) => i).sort((a, b) => rank(a) - rank(b) || a - b);
    const rows = order
      .map((i, k) => {
        const r = last.igraci[i];
        const p = g.igraci[i];
        if (!p) return '';
        const main =
          r.c !== null && r.c >= 0
            ? `${LETTERS[r.c]} · ${esc(d.odgovori?.[r.c] ?? '')}`
            : r.c === KVIZ_SKIP
              ? 'Ne znam'
              : '—';
        const note = p.left
          ? 'izašao'
          : r.pts > 0
            ? 'najbrži tačan'
            : r.c === last.correct
              ? 'tačno, ali sporije'
              : r.c !== null && r.c >= 0
                ? 'netačno'
                : r.c === KVIZ_SKIP
                  ? ''
                  : 'nije odgovorio';
        const cls = ['sb-gres', 'sb-gkv-row', `sb-seat-${i}`];
        if (i === me) cls.push('me');
        if (p.left) cls.push('left');
        if (r.pts > 0) cls.push('best');
        if (r.c === null) cls.push('none');
        return `
          <li class="${cls.join(' ')}" style="--d:${Math.round(500 + k * 70 - elapsed)}ms">
            <span class="sb-grk">${k + 1}.</span>
            ${this.av(p, i)}
            <div class="sb-gmid"><b>${main}</b><small>${name(i)}${note ? ` · ${note}` : ''}</small></div>
            <span class="sb-gkv-ms">${r.ms !== null && r.c !== null ? formatMs2(r.ms) : ''}</span>
            <span class="sb-gpts ${r.pts > 0 ? 'good' : r.pts < 0 ? 'bad' : ''}">${signed(r.pts)}</span>
          </li>`;
      })
      .join('');

    return `
      <div class="sb-kviz-card show sb-gkv-show" style="--d:0ms">
        ${this.head(d)}
        <div class="sb-kviz-q sb-gkv-q">${esc(d.pitanje ?? '')}</div>
        <div class="sb-kviz-opts show sb-gkv-opts">${opts.join('')}</div>
        <div class="sb-gkv-rule"><span class="good">najbrži tačan +6</span><span>sporiji tačan 0</span><span class="bad">netačan −3</span></div>
      </div>
      <ol class="sb-gres-list sb-gkv-list">${rows}</ol>`;
  }
}
