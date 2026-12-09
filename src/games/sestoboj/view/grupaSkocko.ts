/**
 * Skocko (`sifra`) u grupnoj igri: svako pogađa istu tajnu na svojoj tabli (6 pokušaja, 90 s).
 * GrupaApp ga zove kroz tanke kuke (onGrupa / html / tick / onAct / onKey / afterRender), isto
 * kao GrupaKvizPart (grupaKviz.ts).
 *
 * Tabla i animacije su iste kao u dvoboju (skockoView.ts: karte na zelenoj čoji, poklopci „?“
 * padnu na početku, znak doleti iz tastature, polja se okrenu, krugovi kapnu, pogodak skače s
 * konfetama). Moji pokušaji dolaze samo iz RPC-a (`moje`) — u javnom redu su tuđi pokušaji
 * tajni, pa semafor pokazuje samo napredak („3. pokušaj“, „u 3. · +20“, „✗ promašaj“).
 * Na kraju runde se tajna otkrije, a ispod su sve table, poredane po bodovima.
 */
import { iconSvg } from '../../../lib/icons';
import { boardColumns, initial, type Grupa } from '../logic/grupa';
import {
  GRUPA_SKOCKO_ATTEMPTS,
  GRUPA_SKOCKO_PLAY_MS,
  parseSkockoMoje,
  rankSkockoBoards,
  skockoDone,
  skockoProgressText,
  solvedAttempt,
  type GrupaSkockoGuess,
  type GrupaSkockoResult,
} from '../logic/grupaSkocko';
import { COMBO_LENGTH, pointsFor, SYMBOL_COUNT } from '../logic/skocko';
import { duelErrorMessage } from '../net/api';
import type { GrupaBackend, GrupaSnapshot } from '../net/grupaApi';
import { esc, reducedMotion } from './shared/dom';
import {
  buzz,
  card,
  FLIP_STEP,
  playSkockoFx,
  ROW_DONE,
  skConfettiHtml,
  skDelay,
  skDotsHtml,
  skSecretHtml,
  SYMBOL_NAMES,
  type SkockoFx,
} from './skockoView';

/** Šta GrupaSkockoPart treba od GrupaApp-a. */
export interface GrupaSkockoHost {
  /** Element prema kojem je sloj `fx` pozicioniran. */
  readonly host: HTMLElement;
  readonly root: HTMLElement;
  readonly fx: HTMLElement;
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

/** Stanje kartice na semaforu (GrupaApp crta karticu). */
export interface SkockoChip {
  state: string;
  cls: string;
  /** Pečat ✓ (pogodio). */
  done: boolean;
}

const HURRY_MS = 10_000;

export class GrupaSkockoPart {
  /** Kombinacija koju upravo slažem. */
  private input: number[] = [];
  /** Pokušaj poslan, čeka se odgovor (tipke zaključane). */
  private pending = false;
  private fx: SkockoFx | null = null;
  /** Moja tabla u rundi `key` (iz `moje`; tuđe table stižu tek u rezultatu). */
  private board: { key: string; guesses: GrupaSkockoGuess[] } = { key: '', guesses: [] };
  /** Za koju rundu + broj pokušaja je tabla već tražena od servera (bez ponavljanja). */
  private asked = '';
  /** Kad smo neko stanje prvi put vidjeli (ms klijenta); 0 = viđeno pri nastavku → bez animacije. */
  private seen = new Map<string, number>();
  private lockKey = '';

  constructor(private readonly h: GrupaSkockoHost) {}

  /** Nova runda (ili izlaz s ekrana): ništa iz prethodne runde ne smije ostati. */
  reset() {
    this.input = [];
    this.pending = false;
    this.fx = null;
    this.board = { key: '', guesses: [] };
    this.asked = '';
    this.seen.clear();
  }

  destroy() {
    this.seen.clear();
  }

  private key(g: Grupa) {
    return `${g.id}:${g.stage}`;
  }

  /** Vrijeme kad je `what` prvi put viđeno (ako još nije, sada). */
  private at(g: Grupa, what: string): number {
    const k = `${this.key(g)}:${what}`;
    let t = this.seen.get(k);
    if (t === undefined) {
      t = Date.now();
      this.seen.set(k, t);
    }
    return t;
  }

  /** Označi stanje kao već viđeno (bez animacije), ako još nije. */
  private old(g: Grupa, what: string) {
    const k = `${this.key(g)}:${what}`;
    if (!this.seen.has(k)) this.seen.set(k, 0);
  }

  private mine(g: Grupa): GrupaSkockoGuess[] {
    return this.board.key === this.key(g) ? this.board.guesses : [];
  }

  /** Nova moja tabla (duža ili ista kao ona koju imam); `live` = pokušaj upravo stigao (animira se). */
  private setBoard(g: Grupa, list: GrupaSkockoGuess[], live: boolean) {
    const k = this.key(g);
    if (this.board.key === k && list.length < this.board.guesses.length) return;
    if (!live) list.forEach((_, i) => this.old(g, `g${i}`));
    this.board = { key: k, guesses: list };
  }

  private myDone(g: Grupa): boolean {
    const me = this.h.me();
    if (me === null) return true;
    const p = g.igraci[me];
    const list = this.mine(g);
    return p.left || p.submitted || skockoDone(list.length, solvedAttempt(list) !== null);
  }

  private canInput(g: Grupa): boolean {
    const me = this.h.me();
    return (
      g.phase === 'play' &&
      !!g.skocko &&
      me !== null &&
      !this.myDone(g) &&
      !this.pending &&
      !!this.h.backend() &&
      !this.h.isSpinning(g) &&
      g.deadline !== null &&
      this.h.serverNow() < g.deadline &&
      // tabla mora odgovarati javnom broju pokušaja (inače se još učitava)
      this.mine(g).length === (g.skocko.tries[me] ?? 0)
    );
  }

  // -------------------------------------------------------------------------
  // Unos
  // -------------------------------------------------------------------------

  private press(k: number) {
    const g = this.h.grupa();
    if (!g || !this.canInput(g) || this.input.length >= COMBO_LENGTH) return;
    this.input = [...this.input, k];
    this.fx = { kind: 'add', pos: this.input.length - 1, k };
    if (this.h.vibrationOn()) buzz(8);
    this.h.render();
  }

  /** Briše znak na mjestu `at` (bez njega: zadnji); znakovi iza se pomjere ulijevo. */
  private del(at?: number) {
    const g = this.h.grupa();
    if (!g || !this.canInput(g) || !this.input.length) return;
    const pos = at !== undefined && at >= 0 && at < this.input.length ? at : this.input.length - 1;
    const slot = this.h.root.querySelector(`[data-sk-slot="${pos}"]`);
    const k = this.input[pos];
    this.input = this.input.filter((_, i) => i !== pos);
    if (slot) {
      const w = this.h.host.getBoundingClientRect();
      const r = slot.getBoundingClientRect();
      this.fx = { kind: 'del', k, x: r.left - w.left, y: r.top - w.top, w: r.width };
    }
    this.h.render();
  }

  private async send() {
    const g = this.h.grupa();
    const api = this.h.backend();
    if (!g || !api || !this.canInput(g) || this.input.length !== COMBO_LENGTH) return;
    this.pending = true;
    this.h.setError('');
    this.h.render();
    try {
      const s = await api.skockoGuess(g.id, g.stage, this.input);
      this.pending = false;
      const list = parseSkockoMoje(s.moje);
      if (list && s.grupa.id === g.id && s.grupa.stage === g.stage) {
        this.setBoard(g, list, true);
        this.input = [];
        const last = list[list.length - 1];
        if (this.h.vibrationOn() && last?.red === COMBO_LENGTH) setTimeout(() => buzz([40, 60, 40, 60, 120]), ROW_DONE);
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

  /** Tabla sa servera (poslije ponovnog ulaska ili ako mi fali pokušaj). */
  private async load(g: Grupa, tries: number) {
    const api = this.h.backend();
    const ask = `${this.key(g)}:${tries}`;
    if (!api || this.asked === ask) return;
    this.asked = ask;
    try {
      const s = await api.moje(g.id);
      const list = parseSkockoMoje(s.moje);
      if (list && s.grupa.id === g.id && s.grupa.stage === g.stage) this.setBoard(g, list, false);
      this.h.applySnapshot(s);
    } catch (e) {
      console.warn('Moja tabla Skocka nije stigla:', e);
      this.asked = '';
    }
    this.h.render();
  }

  /** Klik na `[data-act]`; true ako je Skocko obradio. */
  onAct(act: string, el: HTMLElement): boolean {
    if (act === 'gsk-key') this.press(Number(el.dataset.k));
    else if (act === 'gsk-del') this.del(el.dataset.pos !== undefined ? Number(el.dataset.pos) : undefined);
    else if (act === 'gsk-ok') void this.send();
    else return false;
    return true;
  }

  /** Tastatura: 1–6 = znak, Backspace briše, Enter potvrđuje. */
  onKey(ev: KeyboardEvent): boolean {
    const g = this.h.grupa();
    if (!g || !g.skocko || g.phase !== 'play') return false;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return false;
    const n = '123456'.indexOf(ev.key);
    if (ev.key.length === 1 && n >= 0) this.press(n);
    else if (ev.key === 'Backspace') this.del();
    else if (ev.key === 'Enter') void this.send();
    else return false;
    ev.preventDefault();
    return true;
  }

  // -------------------------------------------------------------------------
  // Prelazi (zove applyGrupa PRIJE render())
  // -------------------------------------------------------------------------

  onGrupa(cur: Grupa | null, g: Grupa, live: boolean) {
    const res = g.stageResult?.type === 'sifra' ? g.stageResult : null;
    if (!g.skocko && !res) return;
    const k = this.key(g);
    if (this.board.key !== k) {
      this.board = { key: k, guesses: [] };
      this.input = [];
      this.pending = false;
    }
    const same = live && cur !== null && cur.id === g.id && cur.stage === g.stage;
    // Ulaz runde (poklopci padnu) samo ako smo vidjeli početak; rezultat se animira samo uživo.
    if (g.phase === 'play' && this.h.isSpinning(g) && live) this.at(g, 'intro');
    else this.old(g, 'intro');
    if (g.phase === 'reveal' && !(same && cur!.phase === 'play')) this.old(g, 'rev');
    const me = this.h.me();
    if (me === null) return;
    if (res) {
      // Moja tabla iz rezultata (npr. kad je runda završila dok sam čekao odgovor).
      const list = res.igraci[me]?.guesses ?? [];
      if (list.length > this.mine(g).length) this.setBoard(g, list, same);
      return;
    }
    const tries = g.skocko!.tries[me] ?? 0;
    if (g.phase === 'play' && !this.pending && tries > this.mine(g).length) void this.load(g, tries);
  }

  /** Poslije svakog render(): let znaka u polje / brisanje. */
  afterRender() {
    const fx = this.fx;
    this.fx = null;
    playSkockoFx(fx, this.h.root, this.h.host, this.h.fx);
  }

  // -------------------------------------------------------------------------
  // Vrijeme (zove tick() svakih 250 ms)
  // -------------------------------------------------------------------------

  tick(g: Grupa) {
    if (!g.skocko || g.phase !== 'play' || g.deadline === null) return;
    const now = this.h.serverNow();
    const cnt = this.h.root.querySelector('[data-sk-count]');
    if (cnt && g.playFrom !== null) {
      const s = Math.max(1, Math.ceil((g.playFrom - now) / 1000));
      if (String(s) !== cnt.textContent) cnt.textContent = String(s);
    }
    const row = this.h.root.querySelector('.sb-sk-row.cur');
    row?.classList.toggle('hurry', !this.h.isSpinning(g) && g.deadline - now <= HURRY_MS && now < g.deadline);
    // Rok je istekao, a tipke su još aktivne → zaključaj ih.
    const k = `${this.key(g)}:${this.mine(g).length}`;
    if (now >= g.deadline && this.lockKey !== k && this.h.root.querySelector('.sb-sk-key:not([disabled])')) {
      this.lockKey = k;
      this.h.render();
    }
  }

  /** Puni krug prstena u ms. */
  clockTotal(): number {
    return GRUPA_SKOCKO_PLAY_MS;
  }

  // -------------------------------------------------------------------------
  // Prikaz
  // -------------------------------------------------------------------------

  /** Kartica igrača na semaforu dok runda traje (null = obična kartica GrupaApp-a). */
  chip(g: Grupa, i: number): SkockoChip | null {
    const d = g.skocko;
    const p = g.igraci[i];
    if (!d || !p || g.phase !== 'play') return null;
    if (p.left) return { state: 'izašao', cls: 'left', done: false };
    if (this.h.isSpinning(g)) return { state: '&nbsp;', cls: '', done: false };
    const tries = d.tries[i] ?? 0;
    const solved = d.solved[i] === true;
    const text = skockoProgressText(tries, solved);
    if (solved) return { state: text, cls: 'done', done: true };
    if (skockoDone(tries, solved)) return { state: text, cls: 'kv-bad', done: false };
    return { state: text, cls: 'work', done: false };
  }

  /** Jedan red moje table. */
  private rowHtml(g: Grupa, guess: GrupaSkockoGuess | null, r: number, cur: boolean) {
    const t0 = guess ? this.at(g, `g${r}`) : 0;
    const win = !!guess && guess.red === COMBO_LENGTH;
    const slots = Array.from({ length: COMBO_LENGTH }, (_, i) => {
      if (guess) {
        const jump = win ? `;--w:${Math.round(t0 + ROW_DONE + i * 80 - Date.now())}ms` : '';
        return `<span class="sb-sk-slot" style="${skDelay(t0 + i * FLIP_STEP)}${jump}">${card(guess.combo[i])}</span>`;
      }
      if (cur && i < this.input.length) {
        return `<span class="sb-sk-slot sb-sk-filled" data-sk-slot="${i}" data-act="gsk-del" data-pos="${i}"
            role="button" aria-label="Obriši ${SYMBOL_NAMES[this.input[i]]}">${card(this.input[i])}</span>`;
      }
      return `<span class="sb-sk-slot empty" ${cur ? `data-sk-slot="${i}"` : ''}></span>`;
    }).join('');
    const cls = ['sb-sk-row', guess ? 'done' : '', cur ? 'cur' : '', win ? 'win' : ''].join(' ');
    return `<div class="${cls}" ${win ? `style="${skDelay(t0 + ROW_DONE)}"` : ''} data-sk-row="${r}">
        <span class="sb-sk-n">${r + 1}</span>
        <span class="sb-sk-slots">${slots}</span>
        ${skDotsHtml(guess, t0)}
        ${win && !reducedMotion() ? skConfettiHtml(t0 + ROW_DONE) : ''}
      </div>`;
  }

  private boardHtml(g: Grupa, list: GrupaSkockoGuess[], cur: number | null, intro: number | null) {
    const rows = Array.from({ length: GRUPA_SKOCKO_ATTEMPTS }, (_, r) => this.rowHtml(g, list[r] ?? null, r, cur === r)).join('');
    return `<div class="sb-sk-board ${intro !== null ? 'intro' : ''}">${skSecretHtml(null, 0, false, intro)}<div class="sb-sk-rows">${rows}</div></div>`;
  }

  private keysHtml(enabled: boolean, introAt: number | null) {
    const keys = Array.from({ length: SYMBOL_COUNT }, (_, k) => {
      const style = introAt !== null ? `style="${skDelay(introAt + 300 + k * 60)}"` : '';
      return `<button class="sb-sk-key ${introAt !== null ? 'pop' : ''}" data-act="gsk-key" data-k="${k}" data-sk-key="${k}"
          aria-label="${SYMBOL_NAMES[k]}" ${style} ${enabled && this.input.length < COMBO_LENGTH ? '' : 'disabled'}>${card(k)}</button>`;
    }).join('');
    const full = this.input.length === COMBO_LENGTH;
    return `
      <div class="sb-sk-keys">${keys}</div>
      <div class="sb-sk-acts">
        <button class="sb-key sb-key-soft sb-sk-del" data-act="gsk-del" aria-label="Obriši zadnji znak" ${enabled && this.input.length ? '' : 'disabled'}>${iconSvg('obrisi')}</button>
        <button class="sb-btn sb-btn-main sb-sk-ok" data-act="gsk-ok" ${enabled && full ? '' : 'disabled'}>
          ${this.pending ? 'Šaljem…' : 'Potvrdi'}</button>
      </div>`;
  }

  /** Faza „generate“: prazna tabla prije početka. */
  idleHtml(): string {
    const rows = Array.from({ length: GRUPA_SKOCKO_ATTEMPTS }, (_, r) =>
      `<div class="sb-sk-row"><span class="sb-sk-n">${r + 1}</span><span class="sb-sk-slots">${'<span class="sb-sk-slot empty"></span>'.repeat(COMBO_LENGTH)}</span>${skDotsHtml(null, 0)}</div>`,
    ).join('');
    return `<div class="sb-sk-board">${skSecretHtml(null, 0, false, null)}<div class="sb-sk-rows">${rows}</div></div>`;
  }

  html(g: Grupa): string {
    if (g.phase === 'reveal') return this.revealHtml(g);
    const d = g.skocko;
    const me = this.h.me();
    if (!d || me === null) return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const list = this.mine(g);
    const spinning = this.h.isSpinning(g);
    const done = this.myDone(g);
    const loading = !done && list.length < (d.tries[me] ?? 0);
    const att = solvedAttempt(list);
    const over = g.deadline !== null && this.h.serverNow() >= g.deadline;
    const intro = spinning && list.length === 0 ? this.at(g, 'intro') : null;
    const introT = intro !== null && this.seen.get(`${this.key(g)}:intro`) ? intro : null;
    const cur = done || spinning || loading ? null : list.length;
    const waiting = g.igraci.filter((p, i) => i !== me && !p.left && !p.submitted).length;
    let status: string;
    if (spinning) status = '<b>Pogodi tajnu</b> — kreće za <b data-sk-count>…</b>';
    else if (att !== null) {
      const t = this.at(g, `g${att - 1}`) + ROW_DONE;
      status = `<span class="sb-sk-result" style="${skDelay(t)}"><b>Pogodio si iz ${att}. pokušaja!</b> <span class="sb-sk-pts">+${pointsFor(att)}</span></span>`;
    } else if (done) status = '<b>Nisi pogodio</b> <span class="sb-muted">· tajna se otkriva na kraju runde</span>';
    else if (over) status = '<b>Vrijeme je isteklo</b>';
    else if (loading) status = '<span class="sb-muted">Učitavam tvoju tablu…</span>';
    else status = `<b>Pokušaj ${list.length + 1}/${GRUPA_SKOCKO_ATTEMPTS}</b> <span class="sb-muted">· +${pointsFor(list.length + 1)}</span>`;
    const bottom = done
      ? `<p class="sb-center sb-muted sb-gsk-wait">${
          waiting ? `Čekam ostale (još ${waiting} ${waiting === 1 ? 'igra' : 'igraju'})<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span>` : 'Svi su završili.'
        }</p>`
      : this.keysHtml(this.canInput(g), introT);
    return `
      <div class="sb-broj sb-sk sb-gsk">
        <p class="sb-center sb-sk-status">${status}</p>
        ${this.boardHtml(g, list, cur, introT)}
        ${bottom}
      </div>`;
  }

  /** Mala tabla jednog igrača u rezultatu. */
  private miniHtml(g: Grupa, res: GrupaSkockoResult, i: number, place: number, k: number) {
    const me = this.h.me();
    const p = g.igraci[i];
    const b = res.igraci[i] ?? { guesses: [], attempt: null, points: 0 };
    const rows = Array.from({ length: GRUPA_SKOCKO_ATTEMPTS }, (_, r) => {
      const x = b.guesses[r];
      const cards = Array.from({ length: COMBO_LENGTH }, (_, j) =>
        x ? `<span class="sb-gsk-c">${card(x.combo[j])}</span>` : '<span class="sb-gsk-c empty"></span>',
      ).join('');
      const kinds = x ? [...Array(x.red).fill('r'), ...Array(x.yellow).fill('y')] : [];
      const dots = Array.from({ length: COMBO_LENGTH }, (_, j) => `<i class="${kinds[j] ?? ''}"></i>`).join('');
      return `<div class="sb-gsk-row ${x?.red === COMBO_LENGTH ? 'win' : ''}">${cards}<span class="sb-gsk-fb">${dots}</span></div>`;
    }).join('');
    const note = p.left
      ? 'izašao'
      : b.attempt !== null
        ? `u ${b.attempt}. pokušaju`
        : b.guesses.length
          ? 'nije pogodio'
          : 'bez pokušaja';
    return `
      <div class="sb-gsk-mini sb-seat-${i} ${i === me ? 'me' : ''} ${p.left ? 'left' : ''}" data-seat="${i}" style="--d:${k * 90}ms">
        <div class="sb-gsk-head">
          <span class="sb-grk">${place}.</span>
          <i class="sb-av" aria-hidden="true">${esc(initial(p.name))}</i>
          <span class="sb-gname">${esc(i === me ? 'Ti' : p.name)}</span>
          <span class="sb-gpts ${b.points > 0 ? 'good' : ''}">+${b.points}</span>
        </div>
        <div class="sb-gsk-rows">${rows}</div>
        <small class="sb-gsk-note">${note}</small>
      </div>`;
  }

  private revealHtml(g: Grupa): string {
    const res = g.stageResult?.type === 'sifra' ? g.stageResult : null;
    if (!res) return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const t = this.at(g, 'rev');
    const nobody = res.igraci.every((b, i) => b.attempt === null || g.igraci[i]?.left);
    const ranked = rankSkockoBoards(
      res.igraci,
      g.igraci.map((p) => p.left),
    );
    const n = g.igraci.length;
    const cols = boardColumns(n);
    const minis = ranked.map(({ i, place }, k) => this.miniHtml(g, res, i, place, k)).join('');
    const last = g.stage + 1 >= g.stages.length;
    return `
      <div class="sb-broj sb-sk sb-gsk">
        <p class="sb-center sb-sk-status">${nobody ? '<b>Niko nije pogodio</b>' : '<b>Tajna kombinacija</b>'}</p>
        <div class="sb-sk-board sb-gsk-secret">${skSecretHtml(res.secret, t, nobody, null)}</div>
        <div class="sb-gsk-grid c${cols}" style="--cols:${cols}">${minis}</div>
        <p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }
}
