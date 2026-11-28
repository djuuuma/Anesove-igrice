/**
 * Šestoboj — ekran igre (obični DOM, bez Reacta).
 *
 * Ekrani: lobby (napravi sobu / uđi s kodom) → čekanje protivnika → runde → kraj.
 * Stanje partije dolazi iz baze (RPC + Realtime); ovdje se drži samo ono što igrač
 * trenutno slaže (izraz) i lokalni tajmeri.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { GameContext } from '../../types';
import {
  canAppend,
  evaluateTokens,
  formatTokens,
  OP_LABEL,
  rpnToText,
  solve,
  toRpn,
  type ExprToken,
  type Op,
  type Solution,
} from '../logic/broj';
import {
  hostSide,
  isNewerOrSame,
  isValidCode,
  normalizeCode,
  other,
  parseDuel,
  sideOf,
  type BrojPlayerResult,
  type Duel,
  type RijecPlayerResult,
  type Side,
} from '../logic/duel';
import { ALPHABET, MIN_WORD, scoreRijec, tileLabel, VOWELS, wordFromIdx } from '../logic/slagalica';
import { MINI_GAME_ORDER, miniGameIntro, miniGameName, NAMES, READY_MINI_GAMES } from '../names';
import { DuelApi, duelErrorMessage, type DuelSnapshot } from '../net/api';

const POLL_MS = 5000;
const TICK_MS = 250;
/** Mora odgovarati public._duel_grace() u bazi. */
const GRACE_MS = 2000;
const SYNC_THROTTLE_MS = 1500;
/** Trajanja faza za traku vremena (moraju odgovarati SQL-u: _duel_play_seconds itd.). */
const PLAY_MS: Record<string, number> = { broj: 90_000, rijec: 60_000 };
const playMs = (type: string) => PLAY_MS[type] ?? 90_000;
const GENERATE_MS = 30_000;
const REVEAL_MS = 10_000;
/**
 * Slot mašina (slova i brojevi): vrtnja traje od generisanja do play_from
 * (public._duel_spin_seconds() u SQL-u). Prvih SLOT_SPIN_PART vrtnje se sve vrti, onda
 * pločice staju jedna po jedna, a zadnja staje na SLOT_END_PART (prije početka igre).
 */
const SLOT_SPIN_PART = 0.35;
const SLOT_END_PART = 0.9;
/** Ako se početak vrtnje ne može odrediti, pretpostavi ovoliko (mora pratiti SQL). */
const SPIN_FALLBACK_MS = 5000;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

type Screen = 'loading' | 'signin' | 'lobby' | 'duel';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export class SestobojApp {
  /** Omotač: sadržaj (root, skrola se) + sloj za animacije (fx) preko njega. */
  private readonly host: HTMLDivElement;
  private readonly root: HTMLDivElement;
  private readonly fx: HTMLDivElement;
  private readonly api: DuelApi | null;
  /** Prijavljeni igrač (mijenja se samo u razvojnom __sestoboj.debugDuel). */
  private userId: string | null;

  private screen: Screen = 'loading';
  private busy = false;
  private error = '';
  private codeInput = '';

  private duel: Duel | null = null;
  private clockOffset = 0;
  private online = new Set<string>();
  private realtimeOk = false;
  private unwatch: (() => void) | null = null;
  private watchedId: string | null = null;

  // Runda "Tačan broj"
  private tokens: ExprToken[] = [];
  private roundKey = '';
  private submitting = false;
  private autoSubmitted = false;
  private solutions = new Map<string, Solution>();

  // Runda "Slagalica": izabrani indeksi pločica (redom) i redoslijed prikaza pločica.
  private picked: number[] = [];
  private tileOrder: number[] = [];
  /** Provjereno na serveru: riječ → postoji (true/false); u toku = 'pending'. */
  private wordCheck = new Map<string, boolean | 'pending'>();
  private checkTimer: ReturnType<typeof setTimeout> | undefined;

  private playStartedAt: number | null = null;
  /** Ja sam pokrenuo izlazak (da otkazivanje ne prijavimo kao protivnikovo). */
  private leaving = false;
  /** Zadnji prikaz je bio vrtnja brojeva (da znamo kad je vrtnja stala → "sletanje"). */
  private spinShown = false;
  private landKey = '';
  private spinTimer: ReturnType<typeof setInterval> | undefined;
  /** Runda za koju je prikazana slot mašina slova (tad se ne pušta i „sletanje“). */
  private slotKey = '';
  /** Zavjesa / let bodova su već pušteni za ovu rundu (`id:stage`). */
  private introKey = '';
  private pointsKey = '';
  /** Dok bodovi lete, tabla pokazuje stari rezultat (pa ga odbroji do novog). */
  private scoreShow = new Map<Side, number>();
  private lastSyncAt = 0;
  private syncing = false;
  private tickTimer: ReturnType<typeof setInterval>;
  private pollTimer: ReturnType<typeof setInterval>;
  private destroyed = false;

  constructor(
    container: HTMLElement,
    private readonly ctx: GameContext,
    supabase: SupabaseClient | null,
  ) {
    this.host = document.createElement('div');
    this.host.className = 'sb-wrap';
    this.root = document.createElement('div');
    this.root.className = 'sb';
    this.fx = document.createElement('div');
    this.fx.className = 'sb sb-fx';
    this.host.append(this.root, this.fx);
    container.appendChild(this.host);
    this.root.addEventListener('click', this.onClick);
    this.root.addEventListener('input', this.onInput);
    this.root.addEventListener('keydown', this.onKeyDown);

    this.userId = ctx.playerId;
    this.api = supabase && ctx.playerId ? new DuelApi(supabase) : null;

    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
    this.pollTimer = setInterval(() => this.poll(), POLL_MS);
    document.addEventListener('visibilitychange', this.onVisibility);
    document.addEventListener('keydown', this.onDocKey);

    if (import.meta.env.DEV) {
      // Samo za razvoj: prikaži proizvoljno stanje partije bez mreže (u konzoli).
      (window as unknown as Record<string, unknown>).__sestoboj = {
        debugDuel: (raw: unknown, me: Side = 'p1') => {
          const d = parseDuel(raw);
          if (!d) return 'neispravan duel';
          this.userId = me === 'p1' ? d.p1 : d.p2;
          this.screen = 'duel';
          this.clockOffset = 0;
          this.applyDuel(d, true);
          return 'ok';
        },
        /** Lažni odgovori provjere riječi (bez servera), npr. {kuća: true, kuat: false}. */
        debugWords: (words: Record<string, boolean>) => {
          for (const [w, ok] of Object.entries(words)) this.wordCheck.set(w, ok);
          this.render();
        },
      };
    }

    if (!this.api) {
      this.screen = 'signin';
      this.render();
    } else {
      this.render();
      void this.loadActive();
    }
  }

  destroy() {
    this.destroyed = true;
    clearInterval(this.tickTimer);
    clearInterval(this.pollTimer);
    this.stopSpin();
    clearTimeout(this.checkTimer);
    document.removeEventListener('visibilitychange', this.onVisibility);
    document.removeEventListener('keydown', this.onDocKey);
    this.stopWatching();
    this.host.remove();
  }

  // -------------------------------------------------------------------------
  // Mreža
  // -------------------------------------------------------------------------

  private async loadActive() {
    try {
      const s = await this.api!.myActive();
      if (this.destroyed) return;
      if (s) this.enterDuel(s);
      else this.toLobby();
    } catch (e) {
      if (this.destroyed) return;
      this.error = duelErrorMessage(e);
      this.toLobby(false);
    }
  }

  private toLobby(clearError = true) {
    this.stopWatching();
    this.duel = null;
    this.screen = 'lobby';
    this.busy = false;
    if (clearError) this.error = '';
    this.render();
  }

  private enterDuel(s: DuelSnapshot) {
    this.screen = 'duel';
    this.error = '';
    this.applySnapshot(s, true);
    if (this.duel && this.watchedId !== this.duel.id) this.startWatching(this.duel.id);
  }

  private startWatching(id: string) {
    this.stopWatching();
    this.watchedId = id;
    this.unwatch = this.api!.watch(id, this.userId!, {
      onDuel: (d) => this.applyDuel(d),
      onPresence: (ids) => {
        this.online = ids;
        this.render();
      },
      onStatus: (ok) => {
        const was = this.realtimeOk;
        this.realtimeOk = ok;
        // Nakon (ponovnog) spajanja povuci svježe stanje — možda smo nešto propustili.
        if (ok && !was) void this.sync(true);
      },
    });
  }

  private stopWatching() {
    this.unwatch?.();
    this.unwatch = null;
    this.watchedId = null;
    this.online = new Set();
    this.realtimeOk = false;
  }

  private applySnapshot(s: DuelSnapshot, force = false) {
    this.clockOffset = s.clockOffset;
    this.applyDuel(s.duel, force);
  }

  private applyDuel(d: Duel, force = false) {
    if (this.destroyed) return;
    const cur = this.duel;
    if (!force && !isNewerOrSame(d, cur)) return; // zakašnjela poruka
    this.duel = d;

    const key = `${d.id}:${d.stage}`;
    if (key !== this.roundKey) {
      this.roundKey = key;
      this.tokens = [];
      this.picked = [];
      this.tileOrder = [];
      this.autoSubmitted = false;
      this.submitting = false;
    }
    if (d.status === 'playing' && d.phase !== 'ready' && this.playStartedAt === null) {
      this.playStartedAt = Date.now();
    }
    // Animacije prelaza — samo kad prelaz vidimo uživo (ne pri nastavku partije).
    const live = cur !== null && cur.id === d.id && d.status === 'playing';
    const stageKey = `${d.id}:${d.stage}`;
    const intro =
      live && d.phase === 'generate' && (cur.phase === 'ready' || cur.stage !== d.stage) && this.introKey !== stageKey;
    const points =
      live && d.phase === 'reveal' && cur.phase !== 'reveal' && cur.stage === d.stage && this.pointsKey !== stageKey;
    const gained = { p1: points ? d.p1Score - cur!.p1Score : 0, p2: points ? d.p2Score - cur!.p2Score : 0 };
    if (points && (gained.p1 > 0 || gained.p2 > 0)) {
      this.pointsKey = stageKey;
      this.scoreShow.set('p1', cur!.p1Score);
      this.scoreShow.set('p2', cur!.p2Score);
    }
    if (d.status === 'finished') this.reportResult(d);
    if (d.status === 'cancelled') {
      // Protivnik je izašao prije početka (ja sam izlazak već vidio sam).
      const byOpponent = cur?.status === 'playing' && !this.leaving;
      this.leaving = false;
      this.toLobby();
      if (byOpponent) {
        this.error = 'Protivnik je izašao prije početka partije.';
        this.render();
      }
      return;
    }
    this.render();
    if (intro) {
      this.introKey = stageKey;
      // Nova runda iste igre → samo kratko „novi domaćin“; nova igra → puna zavjesa.
      const sameGame = cur.phase !== 'ready' && cur.stages[cur.stage] === d.stages[d.stage];
      void (sameGame ? this.playHostSwap(d) : this.playIntro(d));
    }
    if (this.pointsKey === stageKey && this.scoreShow.size && points) void this.flyPoints(d, gained);
  }

  private async sync(force = false) {
    if (!this.api || !this.duel || this.syncing) return;
    const now = Date.now();
    if (!force && now - this.lastSyncAt < SYNC_THROTTLE_MS) return;
    this.lastSyncAt = now;
    this.syncing = true;
    try {
      const s = await this.api.sync(this.duel.id);
      this.applySnapshot(s);
    } catch (e) {
      console.warn('Sinhronizacija nije uspjela:', e);
    } finally {
      this.syncing = false;
    }
  }

  private poll() {
    if (document.hidden || !this.duel) return;
    if (this.duel.status === 'playing' || this.duel.status === 'waiting') void this.sync();
  }

  private onVisibility = () => {
    if (!document.hidden) void this.sync(true);
  };

  private serverNow() {
    return Date.now() + this.clockOffset;
  }

  private tick() {
    const d = this.duel;
    if (!d || d.status !== 'playing' || d.deadline === null) return;
    const now = this.serverNow();
    if (d.phase === 'play') {
      const spinning = this.isSpinning(d);
      if (spinning !== this.spinShown) this.render(); // početak/kraj vrtnje → novi prikaz
      if (now >= d.deadline && !this.mySubmitted() && !this.autoSubmitted) {
        // Vrijeme je isteklo: predaj ono što je složeno (ako je ispravno).
        this.autoSubmitted = true;
        void this.submit(true);
      }
      if (now > d.deadline + GRACE_MS + 300) void this.sync();
    } else if (now >= d.deadline + 300) {
      void this.sync();
    }
    this.updateTimer();
  }

  /** Da li se brojevi još vrte (između "Generiši" i početka igranja). */
  private isSpinning(d: Duel): boolean {
    return d.phase === 'play' && d.playFrom !== null && this.serverNow() < d.playFrom;
  }

  /** Vrtnja: elementi s data-spin dobijaju nasumične vrijednosti dok traje. */
  private startSpin() {
    if (this.spinTimer) return;
    const pick = (a: number[]) => a[Math.floor(Math.random() * a.length)];
    const pools: Record<string, () => number> = {
      small: () => 1 + Math.floor(Math.random() * 9),
      mid: () => pick([10, 15, 20]),
      big: () => pick([25, 50, 75, 100]),
      target: () => 100 + Math.floor(Math.random() * 900),
    };
    const letter = () => tileLabel(ALPHABET[Math.floor(Math.random() * ALPHABET.length)]);
    this.spinTimer = setInterval(() => {
      const now = this.serverNow();
      for (const el of this.root.querySelectorAll<HTMLElement>('[data-spin]')) {
        const kind = el.dataset.spin!;
        if (el.dataset.stop && now >= Number(el.dataset.stop)) {
          // Slot mašina: ovo slovo je stalo — pokaži pravo slovo uz mali „poskok“.
          el.removeAttribute('data-spin');
          el.classList.remove('spin', 'sb-target-spin');
          el.classList.add('stop');
          if (el.dataset.vowel) el.classList.add('sb-tile-big');
          el.textContent = el.dataset.label ?? '';
          continue;
        }
        el.textContent = kind === 'letter' ? letter() : String(pools[kind]?.() ?? '');
      }
    }, 70);
  }

  private stopSpin() {
    clearInterval(this.spinTimer);
    this.spinTimer = undefined;
  }

  private reportResult(d: Duel) {
    const key = `sestoboj.reported.${d.id}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch {
      // privatni režim — prijavi svejedno (najviše jednom po učitavanju)
      if (this.reportedInMemory.has(d.id)) return;
    }
    this.reportedInMemory.add(d.id);
    const side = this.userId ? sideOf(d, this.userId) : null;
    if (!side) return;
    const score = side === 'p1' ? d.p1Score : d.p2Score;
    const durationMs = this.playStartedAt ? Date.now() - this.playStartedAt : 0;
    this.ctx.onGameOver({ score, durationMs: Math.min(durationMs, 3_600_000) });
  }
  private reportedInMemory = new Set<string>();

  // -------------------------------------------------------------------------
  // Akcije
  // -------------------------------------------------------------------------

  private async run(action: () => Promise<DuelSnapshot | null>) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    this.render();
    try {
      const s = await action();
      if (this.destroyed) return;
      this.busy = false;
      if (s) this.enterDuel(s);
      else this.render();
    } catch (e) {
      if (this.destroyed) return;
      this.busy = false;
      this.error = duelErrorMessage(e);
      this.render();
    }
  }

  private mySide(): Side | null {
    return this.duel && this.userId ? sideOf(this.duel, this.userId) : null;
  }

  private mySubmitted(): boolean {
    const d = this.duel;
    const side = this.mySide();
    if (!d || !side) return false;
    return side === 'p1' ? d.p1Submitted : d.p2Submitted;
  }

  private async submit(auto = false) {
    const d = this.duel;
    if (!d || !this.api || d.phase !== 'play' || this.mySubmitted() || this.submitting) return;
    const data = d.stageData;
    if (data?.type === 'rijec') return this.submitRijec(d, auto);
    if (data?.type !== 'broj') return;
    const rpn = toRpn(this.tokens);
    const valid = rpn !== null && evaluateTokens(data.numbers, this.tokens) !== null;
    if (!valid && !auto) return;
    this.submitting = true;
    this.render();
    try {
      const s = await this.api.submitBroj(d.id, d.stage, valid ? rpn : null);
      this.submitting = false;
      this.applySnapshot(s);
    } catch (e) {
      this.submitting = false;
      if (!auto) this.error = duelErrorMessage(e);
      this.render();
      void this.sync(true);
    }
  }

  private async submitRijec(d: Duel, auto: boolean) {
    const valid = this.picked.length >= MIN_WORD;
    if (!valid && !auto) return;
    this.submitting = true;
    this.render();
    try {
      const s = await this.api!.submitRijec(d.id, d.stage, valid ? this.picked : null);
      this.submitting = false;
      this.applySnapshot(s);
    } catch (e) {
      this.submitting = false;
      if (!auto) this.error = duelErrorMessage(e);
      this.render();
      void this.sync(true);
    }
  }

  /** Slagalica: dodaj pločicu i u riječ (ako je slobodna). */
  private pickTile(i: number) {
    const d = this.duel;
    if (!d || d.stageData?.type !== 'rijec' || this.mySubmitted() || this.isSpinning(d)) return;
    if (i < 0 || i >= d.stageData.letters.length || this.picked.includes(i)) return;
    this.picked = [...this.picked, i];
    this.render();
  }

  /** Trenutno složena riječ (null ako je kraća od 3 slova). */
  private currentWord(): string | null {
    const d = this.duel;
    if (!d || d.stageData?.type !== 'rijec') return null;
    return wordFromIdx(d.stageData.letters, this.picked);
  }

  /** Provjeri složenu riječ na serveru (s malim zakašnjenjem dok igrač tapka). */
  private scheduleCheck() {
    clearTimeout(this.checkTimer);
    const word = this.currentWord();
    if (!word || !this.api || this.wordCheck.has(word)) return;
    this.checkTimer = setTimeout(async () => {
      if (this.wordCheck.has(word)) return;
      this.wordCheck.set(word, 'pending');
      try {
        this.wordCheck.set(word, await this.api!.checkWord(word));
      } catch {
        this.wordCheck.delete(word); // bez mreže — ne prikazuj ništa, server će ionako odlučiti
      }
      if (this.currentWord() === word) this.render();
    }, 200);
  }

  /** Slagalica s tastature: slovo → prva slobodna pločica s tim slovom (ili dvoznak). */
  private pickByKey(key: string): boolean {
    const d = this.duel;
    if (!d || d.stageData?.type !== 'rijec' || d.phase !== 'play' || this.mySubmitted()) return false;
    const letters = d.stageData.letters;
    const c = key.toLocaleLowerCase('bs');
    const free = (pred: (t: string) => boolean) =>
      letters.findIndex((t, i) => !this.picked.includes(i) && pred(t));
    let i = free((t) => t === c);
    if (i < 0) i = free((t) => t.length === 2 && t[0] === c);
    if (i < 0) return false;
    this.pickTile(i);
    return true;
  }

  private onClick = (ev: MouseEvent) => {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el || (el as HTMLButtonElement).disabled) return;
    const act = el.dataset.act!;
    const d = this.duel;
    switch (act) {
      case 'create':
        void this.run(() => this.api!.create());
        break;
      case 'join': {
        const code = normalizeCode(this.codeInput);
        if (!isValidCode(code)) {
          this.error = 'Kod ima 4 znaka (slova i brojevi).';
          this.render();
          return;
        }
        void this.run(() => this.api!.join(code));
        break;
      }
      case 'share':
        if (d) void this.shareCode(d.code);
        break;
      case 'cancel':
        // Odgovor je otkazana soba → applyDuel vraća u lobby.
        if (d) {
          this.leaving = true;
          void this.run(() => this.api!.leave(d.id));
        }
        break;
      case 'ready':
        if (d) void this.run(() => this.api!.ready(d.id));
        break;
      case 'generate':
        if (d) void this.run(() => this.api!.generate(d.id));
        break;
      case 'forfeit':
        if (d && confirm('Sigurno želiš predati partiju? Protivnik dobija pobjedu.')) {
          void this.run(() => this.api!.leave(d.id));
        }
        break;
      case 'lobby':
        this.toLobby();
        break;
      case 'exit':
        this.ctx.onExit();
        break;
      case 'num':
        this.push({ k: 'num', i: Number(el.dataset.i) });
        break;
      case 'op':
        this.push({ k: 'op', op: el.dataset.op as Op });
        break;
      case 'lp':
        this.push({ k: 'lp' });
        break;
      case 'rp':
        this.push({ k: 'rp' });
        break;
      case 'back':
        if (this.mySubmitted()) return;
        this.tokens = this.tokens.slice(0, -1);
        this.picked = this.picked.slice(0, -1);
        this.render();
        break;
      case 'clear':
        if (this.mySubmitted()) return;
        this.tokens = [];
        this.picked = [];
        this.render();
        break;
      case 'letter':
        this.pickTile(Number(el.dataset.i));
        break;
      case 'unpick': {
        // Tap na slovo u riječi vraća ga među pločice.
        if (this.mySubmitted()) return;
        const pos = Number(el.dataset.pos);
        this.picked = this.picked.filter((_, p) => p !== pos);
        this.render();
        break;
      }
      case 'shuffle': {
        const o = [...this.tileOrder];
        for (let i = o.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [o[i], o[j]] = [o[j], o[i]];
        }
        this.tileOrder = o;
        this.render();
        break;
      }
      case 'submit':
        void this.submit();
        break;
    }
  };

  private onInput = (ev: Event) => {
    const el = ev.target as HTMLInputElement;
    if (el.dataset.field === 'code') {
      const v = normalizeCode(el.value);
      if (v !== el.value) el.value = v;
      this.codeInput = v;
    }
  };

  private onKeyDown = (ev: KeyboardEvent) => {
    const el = ev.target as HTMLElement;
    if (el.dataset.field === 'code' && ev.key === 'Enter') {
      ev.preventDefault();
      this.root.querySelector<HTMLButtonElement>('[data-act="join"]')?.click();
    }
  };

  /** Tastatura (računar): Slagalica se može kucati — slova, Backspace, Enter. */
  private onDocKey = (ev: KeyboardEvent) => {
    const d = this.duel;
    if (!d || d.stageData?.type !== 'rijec' || d.phase !== 'play' || this.screen !== 'duel') return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as HTMLElement).closest('input, textarea')) return;
    if (ev.key === 'Backspace') {
      ev.preventDefault();
      this.root.querySelector<HTMLButtonElement>('[data-act="back"]')?.click();
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      this.root.querySelector<HTMLButtonElement>('[data-act="submit"]')?.click();
    } else if (ev.key.length === 1 && this.pickByKey(ev.key)) {
      ev.preventDefault();
    }
  };

  private push(tok: ExprToken) {
    if (this.mySubmitted() || !canAppend(this.tokens, tok)) return;
    this.tokens = [...this.tokens, tok];
    this.render();
  }

  private async shareCode(code: string) {
    const text = `Hajde na dvoboj u igri ${NAMES.game}! Kod sobe: ${code}`;
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(code);
      this.error = 'Kod je kopiran.';
    } catch {
      // korisnik je odustao od dijeljenja
    }
    this.render();
  }

  // -------------------------------------------------------------------------
  // Prikaz
  // -------------------------------------------------------------------------

  private render() {
    if (this.destroyed) return;
    let html = '';
    if (this.screen === 'loading') html = `<p class="sb-center sb-muted">Učitavam… 🍬</p>`;
    else if (this.screen === 'signin') html = this.renderSignin();
    else if (this.screen === 'lobby') html = this.renderLobby();
    else html = this.renderDuel();
    this.root.innerHTML = html;
    const input = this.root.querySelector<HTMLInputElement>('[data-field="code"]');
    if (input) input.value = this.codeInput;
    const spinning = this.screen === 'duel' && !!this.duel && this.isSpinning(this.duel);
    if (spinning) this.startSpin();
    else this.stopSpin();
    this.spinShown = spinning;
    this.updateTimer();
    if (this.screen === 'duel' && this.duel?.phase === 'play' && this.duel.stageData?.type === 'rijec') {
      this.scheduleCheck();
    }
  }

  private renderSignin() {
    return `
      <div class="sb-page">
        ${this.renderTitle()}
        <div class="sb-card sb-center">
          <p>Dvoboj se igra protiv drugog igrača uživo, pa se za njega moraš prijaviti.</p>
          <button class="sb-btn" data-act="exit">Nazad</button>
        </div>
      </div>`;
  }

  private renderTitle() {
    return `
      <header class="sb-title">
        <h1>${esc(NAMES.game)}</h1>
        ${NAMES.tagline ? `<p>${esc(NAMES.tagline)}</p>` : ''}
      </header>`;
  }

  private renderLobby() {
    const list = MINI_GAME_ORDER.map(
      (id, i) => `
        <li class="${READY_MINI_GAMES.has(id) ? '' : 'sb-soon'}">
          <span class="sb-num">${i + 1}</span>
          <span>${esc(miniGameName(id))}</span>
          ${READY_MINI_GAMES.has(id) ? '' : '<span class="sb-badge">uskoro</span>'}
        </li>`,
    ).join('');
    return `
      <div class="sb-page">
        ${this.renderTitle()}
        <div class="sb-card">
          <button class="sb-btn sb-btn-main" data-act="create" ${this.busy ? 'disabled' : ''}>
            ⚔️ Napravi sobu
          </button>
          <div class="sb-or">ili uđi s kodom</div>
          <div class="sb-join">
            <input data-field="code" class="sb-code-input" inputmode="text" autocomplete="off"
              autocapitalize="characters" spellcheck="false" maxlength="4" placeholder="KOD"
              aria-label="Kod sobe" ${this.busy ? 'disabled' : ''}>
            <button class="sb-btn" data-act="join" ${this.busy ? 'disabled' : ''}>Uđi</button>
          </div>
          ${this.error ? `<p class="sb-msg">${esc(this.error)}</p>` : ''}
        </div>
        <div class="sb-card">
          <h2>Igre u partiji</h2>
          <ol class="sb-list">${list}</ol>
          <p class="sb-muted sb-small">Za sada se igra po dvije runde igara ${MINI_GAME_ORDER.filter((id) =>
            READY_MINI_GAMES.has(id),
          )
            .map((id) => `„${esc(miniGameName(id))}“`)
            .join(' i ')}. Ostale igre stižu uskoro.</p>
        </div>
      </div>`;
  }

  private renderDuel() {
    const d = this.duel!;
    if (d.status === 'waiting') return this.renderWaiting(d);
    if (d.status === 'finished') return this.renderFinished(d);
    if (d.phase === 'ready') return this.renderReady(d);
    const rijec = d.stages[d.stage] === 'rijec';
    return `
      <div class="sb-page sb-page-duel">
        ${this.renderScoreboard(d)}
        ${
          d.phase === 'generate'
            ? this.renderGenerate(d)
            : d.phase === 'play'
              ? rijec
                ? this.renderRijecPlay(d)
                : this.renderBrojPlay(d)
              : rijec
                ? this.renderRijecReveal(d)
                : this.renderBrojReveal(d)
        }
        ${this.error ? `<p class="sb-msg">${esc(this.error)}</p>` : ''}
        <button class="sb-link" data-act="forfeit" ${this.busy ? 'disabled' : ''}>🏳️ Predaj partiju</button>
      </div>`;
  }

  private renderWaiting(d: Duel) {
    const letters = [...d.code].map((c) => `<span>${esc(c)}</span>`).join('');
    return `
      <div class="sb-page">
        ${this.renderTitle()}
        <div class="sb-card sb-center">
          <p>Soba je spremna! Pošalji ovaj kod protivniku:</p>
          <div class="sb-code">${letters}</div>
          <button class="sb-btn" data-act="share">📤 Pošalji kod</button>
          <p class="sb-waiting">Čekam protivnika<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>
          ${this.error ? `<p class="sb-msg">${esc(this.error)}</p>` : ''}
          <button class="sb-link" data-act="cancel" ${this.busy ? 'disabled' : ''}>Otkaži sobu</button>
        </div>
      </div>`;
  }

  private renderReady(d: Duel) {
    const me = this.mySide() ?? 'p1';
    const opp = other(me);
    const oppName = (opp === 'p1' ? d.p1Name : d.p2Name) ?? 'Protivnik';
    const oppId = opp === 'p1' ? d.p1 : d.p2;
    const meReady = me === 'p1' ? d.p1Ready : d.p2Ready;
    const oppReady = opp === 'p1' ? d.p1Ready : d.p2Ready;
    const oppOnline = oppId !== null && this.online.has(oppId);
    const row = (name: string, ready: boolean, online: boolean) => `
      <li class="${ready ? 'sb-ready-yes' : ''}">
        <i class="sb-dot ${online ? 'on' : ''}"></i>
        <span>${esc(name)}</span>
        <b>${ready ? '✓ spreman' : 'čeka…'}</b>
      </li>`;
    return `
      <div class="sb-page">
        ${this.renderTitle()}
        <div class="sb-card sb-center">
          <h2>Protivnik je tu! ⚔️</h2>
          <ul class="sb-list sb-ready-list">
            ${row('Ti', meReady, this.realtimeOk)}
            ${row(oppName, oppReady, oppOnline)}
          </ul>
          ${
            meReady
              ? `<p class="sb-waiting">Čekam da ${esc(oppName)} bude spreman<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>`
              : `<button class="sb-btn sb-btn-main" data-act="ready" ${this.busy ? 'disabled' : ''}>✋ Spreman sam!</button>`
          }
          <p class="sb-muted sb-small">Prva runda počinje kad oba igrača budu spremna.</p>
          ${this.error ? `<p class="sb-msg">${esc(this.error)}</p>` : ''}
          <button class="sb-link" data-act="cancel" ${this.busy ? 'disabled' : ''}>Izađi</button>
        </div>
      </div>`;
  }

  private renderScoreboard(d: Duel) {
    const me = this.mySide() ?? 'p1';
    const opp = other(me);
    const player = (side: Side, isMe: boolean) => {
      const name = (side === 'p1' ? d.p1Name : d.p2Name) ?? '?';
      const score = this.scoreShow.get(side) ?? (side === 'p1' ? d.p1Score : d.p2Score);
      const id = side === 'p1' ? d.p1 : d.p2;
      const submitted = d.phase === 'play' && (side === 'p1' ? d.p1Submitted : d.p2Submitted);
      const online = isMe ? this.realtimeOk : id !== null && this.online.has(id);
      const host = hostSide(d.stage) === side;
      return `
        <div class="sb-player ${isMe ? 'sb-me' : 'sb-opp'} sb-side-${side}">
          <span class="sb-pname"><i class="sb-dot ${online ? 'on' : ''}" title="${online ? 'na vezi' : 'nije na vezi'}"></i>${esc(isMe ? 'Ti' : name)}${host ? '<span class="sb-host" title="Domaćin runde">👑</span>' : ''}</span>
          <span class="sb-pscore" data-score="${side}">${score}</span>
          <span class="sb-pstate">${submitted ? '✓ predao' : '&nbsp;'}</span>
        </div>`;
    };
    const type = d.stages[d.stage] ?? '';
    // Dizajn „Dvoboj u bojama“: svaki igrač u svojoj boji (p1/p2), vrijeme je krug u sredini.
    return `
      <div class="sb-scoreboard">
        <div class="sb-round-pill">${esc(miniGameName(type))} · runda ${d.stage + 1}/${d.stages.length}</div>
        <div class="sb-duel">
          ${player(me, true)}
          <div class="sb-clock" data-clock>
            <svg viewBox="0 0 44 44" aria-hidden="true">
              <circle class="sb-clock-track" cx="22" cy="22" r="18" />
              <circle class="sb-clock-arc" cx="22" cy="22" r="18" pathLength="100" data-clock-arc />
            </svg>
            <span class="sb-timer" data-timer>–</span>
          </div>
          ${player(opp, false)}
        </div>
      </div>`;
  }

  private renderGenerate(d: Duel) {
    const me = this.mySide() ?? 'p1';
    const host = hostSide(d.stage);
    const hostName = (host === 'p1' ? d.p1Name : d.p2Name) ?? 'Protivnik';
    const iAmHost = host === me;
    const rijec = d.stages[d.stage] === 'rijec';
    const what = rijec ? 'slova' : 'brojeve'; // akuzativ: „generiše brojeve“
    const whatNom = rijec ? 'slova' : 'brojevi'; // nominativ: „brojevi se izvlače“
    const tieRule = rijec
      ? 'Ako složite riječi iste dužine, dodatne bodove dobija domaćin.'
      : 'Ako imate isti rezultat, bodove dobija domaćin.';
    const top = rijec
      ? `<div class="sb-target-label">Složi najdužu riječ</div>
         <div class="sb-word sb-word-idle"><span class="sb-muted">12 slova čeka…</span></div>
         <div class="sb-tiles sb-letters">${this.renderIdleLetters()}</div>`
      : `<div class="sb-target-label">Ciljni broj</div>
         <div class="sb-target sb-target-idle">???</div>
         <div class="sb-tiles">${this.renderIdleTiles()}</div>`;
    return `
      <div class="sb-broj">
        ${top}
        <div class="sb-card sb-center sb-gen">
          ${
            iAmHost
              ? `<p><b>Ti si domaćin ove runde 👑</b><br>
                   <span class="sb-muted sb-small">Kad pritisneš, ${whatNom} se izvlače i kreće vrijeme.
                   ${tieRule}</span></p>
                 <button class="sb-btn sb-btn-main" data-act="generate" ${this.busy ? 'disabled' : ''}>🎲 Generiši</button>`
              : `<p><b>Domaćin ove runde je ${esc(hostName)} 👑</b></p>
                 <p class="sb-waiting">Čekam da ${esc(hostName)} generiše ${what}<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>`
          }
          <p class="sb-muted sb-small">Automatski za <b data-timer-plain>–</b></p>
        </div>
      </div>`;
  }

  private renderIdleTiles(spin = false) {
    const kinds = ['small', 'small', 'small', 'small', 'mid', 'big'];
    return kinds
      .map(
        (k, i) =>
          `<button class="sb-tile ${i >= 4 ? 'sb-tile-big' : ''} ${spin ? 'spin' : 'idle'}" disabled
             ${spin ? `data-spin="${k}"` : ''}>${spin ? '' : '?'}</button>`,
      )
      .join('');
  }

  private renderIdleLetters(spin = false) {
    return Array.from(
      { length: 12 },
      () =>
        `<button class="sb-tile ${spin ? 'spin' : 'idle'}" disabled ${spin ? 'data-spin="letter"' : ''}>${spin ? '' : '?'}</button>`,
    ).join('');
  }

  /**
   * Slot mašina: sva slova se vrte, pa staju jedno po jedno slijeva nadesno (po serverskom
   * vremenu, da oba igrača vide isto). Već stala slova se pri ponovnom prikazu ne vrte.
   */
  /**
   * Trenuci (serversko vrijeme) kad staje svaka od `n` pločica. Početak vrtnje = updated_at
   * reda u trenutku generisanja (za vrijeme vrtnje se red ne mijenja), pa oba igrača vide isto.
   */
  private slotStops(d: Duel, n: number): number[] {
    const end = d.playFrom!;
    let len = end - d.updatedAt;
    if (!(len >= 1000 && len <= 15_000)) len = SPIN_FALLBACK_MS;
    const first = end - len + len * SLOT_SPIN_PART;
    const last = end - len + len * SLOT_END_PART;
    const step = n > 1 ? (last - first) / (n - 1) : 0;
    return Array.from({ length: n }, (_, i) => Math.round(first + i * step));
  }

  private renderSlotLetters(d: Duel, letters: string[]) {
    const now = this.serverNow();
    const stops = this.slotStops(d, letters.length);
    return letters
      .map((t, i) => {
        const stop = stops[i];
        if (now >= stop) return this.letterTile(t, 'disabled');
        return `<button class="sb-tile spin" disabled data-spin="letter" data-stop="${stop}"
          data-label="${esc(tileLabel(t))}" ${VOWELS.has(t) ? 'data-vowel="1"' : ''}></button>`;
      })
      .join('');
  }

  /** Pločica slova: samoglasnici u drugoj boji (lakše se snalazi). */
  private letterTile(t: string, attrs: string, cls = '') {
    const vowel = VOWELS.has(t) ? 'sb-tile-big' : '';
    return `<button class="sb-tile ${vowel} ${cls}" ${attrs}>${esc(tileLabel(t))}</button>`;
  }

  private renderRijecPlay(d: Duel) {
    const data = d.stageData;
    if (data?.type !== 'rijec') return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const key = `${d.id}:${d.stage}`;
    if (this.isSpinning(d)) {
      this.slotKey = key;
      return `
        <div class="sb-broj">
          <div class="sb-target-label">Složi najdužu riječ</div>
          <div class="sb-word sb-word-idle"><span class="sb-muted">Izvlačim slova…</span></div>
          <div class="sb-tiles sb-letters">${this.renderSlotLetters(d, data.letters)}</div>
        </div>`;
    }
    // Poslije slot mašine slova su već na mjestu — bez ponovnog „sletanja“.
    const land = this.landKey !== key && this.slotKey !== key;
    this.landKey = key;
    if (this.tileOrder.length !== data.letters.length) this.tileOrder = data.letters.map((_, i) => i);
    const submitted = this.mySubmitted();
    const word = this.currentWord();
    const check = word ? this.wordCheck.get(word) : undefined;

    const chips = this.picked
      .map(
        (i, pos) =>
          `<button class="sb-chip" data-act="unpick" data-pos="${pos}" ${submitted ? 'disabled' : ''}
             aria-label="Vrati slovo ${esc(tileLabel(data.letters[i]))}">${esc(tileLabel(data.letters[i]))}</button>`,
      )
      .join('');
    const status =
      this.picked.length === 0
        ? ''
        : this.picked.length < MIN_WORD
          ? `<span class="sb-muted">najmanje ${MIN_WORD} slova</span>`
          : check === true
            ? '<b class="sb-ok">✓ riječ postoji</b>'
            : check === false
              ? '<b class="sb-bad">✗ nema u rječniku</b>'
              : this.api
                ? '<span class="sb-muted">provjeravam…</span>'
                : '';
    const tiles = this.tileOrder
      .map((i, slot) => {
        const used = this.picked.includes(i);
        return this.letterTile(
          data.letters[i],
          `style="--i:${slot}" data-act="letter" data-i="${i}" ${submitted || used ? 'disabled' : ''}`,
          `${used ? 'used' : ''} ${land ? 'land' : ''}`,
        );
      })
      .join('');
    const can = !submitted && this.picked.length > 0;

    return `
      <div class="sb-broj">
        <div class="sb-target-label">Složi najdužu riječ</div>
        <div class="sb-word ${submitted ? 'done' : ''} ${check === false ? 'bad' : check === true ? 'ok' : ''}">
          <div class="sb-chips">${chips || '<span class="sb-muted">Tapni slova…</span>'}</div>
          <div class="sb-word-meta">
            <span><b>${this.picked.length}</b> ${this.picked.length === 1 ? 'slovo' : 'slova'}</span>
            ${status}
          </div>
        </div>
        <div class="sb-tiles sb-letters">${tiles}</div>
        <div class="sb-keys sb-keys-3">
          <button class="sb-key sb-key-soft" data-act="shuffle" ${submitted ? 'disabled' : ''} aria-label="Izmiješaj slova">🔀</button>
          <button class="sb-key sb-key-soft" data-act="back" ${can ? '' : 'disabled'} aria-label="Obriši zadnje">⌫</button>
          <button class="sb-key sb-key-soft" data-act="clear" ${can ? '' : 'disabled'}>C</button>
        </div>
        ${
          submitted
            ? `<p class="sb-center sb-waiting">Predano! Čekam protivnika<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>`
            : `<button class="sb-btn sb-btn-main" data-act="submit" ${this.picked.length < MIN_WORD || this.submitting ? 'disabled' : ''}>
                 ${this.submitting ? 'Šaljem…' : '✔ Predaj'}</button>`
        }
      </div>`;
  }

  private renderRijecReveal(d: Duel) {
    const data = d.stageData;
    const res = d.stageResult;
    if (data?.type !== 'rijec' || res?.type !== 'rijec') return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const me = this.mySide() ?? 'p1';
    const opp = other(me);
    const oppName = (opp === 'p1' ? d.p1Name : d.p2Name) ?? 'Protivnik';
    const len = (r: RijecPlayerResult) => (r.valid ? r.len : null);
    const sc = scoreRijec(len(res.p1), len(res.p2), res.computer.len, res.host === 'p1');
    const upper = (w: string) => esc(w.toLocaleUpperCase('bs'));

    const row = (label: string, side: Side) => {
      const r = res[side];
      const won = sc.winner === side;
      let body: string;
      if (r.valid && r.word) {
        const parts = [`${r.len} slova`];
        if (won) parts.push('+6 duža riječ');
        if (won && sc.computerBonus) parts.push(`+${sc.computerBonus} ${sc.computerBonus === 6 ? 'bolje od računara' : 'kao računar'}`);
        body = `<b class="sb-res-word">${upper(r.word)}</b> <span class="sb-muted sb-small">${esc(parts.join(' '))}</span>`;
      } else if (r.word) {
        body = `<s class="sb-res-word">${upper(r.word)}</s> <span class="sb-bad sb-small">nema u rječniku</span>`;
      } else {
        body = '<span class="sb-muted">bez riječi</span>';
      }
      return `
        <div class="sb-res ${won ? 'win' : ''}" data-side="${side}">
          <div class="sb-res-head"><b>${esc(label)}</b><span class="sb-points">+${r.points}</span></div>
          <div class="sb-res-expr">${body}</div>
        </div>`;
    };
    const tie = res.p1.valid && res.p2.valid && res.p1.len === res.p2.len;
    const hostLabel = res.host === me ? 'tebi' : `igraču ${(res.host === 'p1' ? d.p1Name : d.p2Name) ?? ''}`;
    const last = d.stage + 1 >= d.stages.length;
    const letters = data.letters.map((t) => this.letterTile(t, 'disabled', 'sb-tile-mini')).join('');

    return `
      <div class="sb-broj">
        <div class="sb-tiles sb-letters sb-letters-mini">${letters}</div>
        ${row('Ti', me)}
        ${row(oppName, opp)}
        ${tie ? `<p class="sb-msg sb-small">Iste dužine — +6 ide domaćinu runde (${esc(hostLabel)}) 👑</p>` : ''}
        <div class="sb-res sb-res-cpu">
          <div class="sb-res-head"><b>🤖 Računar</b><span class="sb-muted sb-small">${res.computer.len} slova</span></div>
          <div class="sb-res-expr">${res.computer.word ? `<b class="sb-res-word">${upper(res.computer.word)}</b>` : '<span class="sb-muted">—</span>'}</div>
        </div>
        <p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }

  private renderBrojPlay(d: Duel) {
    const data = d.stageData;
    if (data?.type !== 'broj') return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const key = `${d.id}:${d.stage}`;
    if (this.isSpinning(d)) {
      // Slot mašina: brojevi staju jedan po jedan, ciljni broj zadnji.
      this.slotKey = key;
      const now = this.serverNow();
      // 6 brojeva pa ciljni broj = 7 zaustavljanja.
      const stops = this.slotStops(d, data.numbers.length + 1);
      const kinds = ['small', 'small', 'small', 'small', 'mid', 'big'];
      const tiles = data.numbers
        .map((n, i) => {
          const stop = stops[i];
          const big = i >= 4 ? 'sb-tile-big' : '';
          return now >= stop
            ? `<button class="sb-tile ${big}" disabled>${n}</button>`
            : `<button class="sb-tile ${big} spin" disabled data-spin="${kinds[i]}" data-stop="${stop}" data-label="${n}"></button>`;
        })
        .join('');
      const tStop = stops[data.numbers.length];
      const target =
        now >= tStop
          ? `<div class="sb-target">${data.target}</div>`
          : `<div class="sb-target sb-target-spin" data-spin="target" data-stop="${tStop}" data-label="${data.target}"></div>`;
      return `
        <div class="sb-broj">
          <div class="sb-target-label">Ciljni broj</div>
          ${target}
          <div class="sb-expr"><div class="sb-expr-text sb-muted">Izvlačim brojeve…</div></div>
          <div class="sb-tiles">${tiles}</div>
        </div>`;
    }
    // Prvi prikaz nakon vrtnje → "sletanje" brojeva (samo ako slot mašina nije viđena).
    const land = this.landKey !== key && this.slotKey !== key;
    this.landKey = key;
    const submitted = this.mySubmitted();
    const value = evaluateTokens(data.numbers, this.tokens);
    const expr = this.tokens.length
      ? esc(formatTokens(data.numbers, this.tokens))
      : '<span class="sb-muted">Složi izraz od brojeva…</span>';
    const nums = data.numbers
      .map((n, i) => {
        const used = this.tokens.some((t) => t.k === 'num' && t.i === i);
        const ok = !submitted && canAppend(this.tokens, { k: 'num', i });
        return `<button class="sb-tile ${i >= 4 ? 'sb-tile-big' : ''} ${used ? 'used' : ''} ${land ? 'land' : ''}"
          style="--i:${i}" data-act="num" data-i="${i}" ${ok ? '' : 'disabled'}>${n}</button>`;
      })
      .join('');
    const opBtn = (op: Op) =>
      `<button class="sb-key" data-act="op" data-op="${op}" ${!submitted && canAppend(this.tokens, { k: 'op', op }) ? '' : 'disabled'}>${OP_LABEL[op]}</button>`;
    const can = (t: ExprToken) => !submitted && canAppend(this.tokens, t);
    const diff = value === null ? null : Math.abs(data.target - value);

    return `
      <div class="sb-broj">
        <div class="sb-target-label">Ciljni broj</div>
        <div class="sb-target ${land ? 'land' : ''}">${data.target}</div>
        <div class="sb-expr ${submitted ? 'done' : ''}">
          <div class="sb-expr-text">${expr}</div>
          <div class="sb-expr-value">${
            value === null
              ? '= ?'
              : `= ${value}${diff === 0 ? ' <b class="sb-exact">tačno! 🎯</b>' : ''}`
          }</div>
        </div>
        <div class="sb-tiles">${nums}</div>
        <div class="sb-keys">
          ${opBtn('+')}${opBtn('-')}${opBtn('*')}${opBtn('/')}
          <button class="sb-key" data-act="lp" ${can({ k: 'lp' }) ? '' : 'disabled'}>(</button>
          <button class="sb-key" data-act="rp" ${can({ k: 'rp' }) ? '' : 'disabled'}>)</button>
          <button class="sb-key sb-key-soft" data-act="back" ${!submitted && this.tokens.length ? '' : 'disabled'} aria-label="Obriši zadnje">⌫</button>
          <button class="sb-key sb-key-soft" data-act="clear" ${!submitted && this.tokens.length ? '' : 'disabled'}>C</button>
        </div>
        ${
          submitted
            ? `<p class="sb-center sb-waiting">Predano! Čekam protivnika<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>`
            : `<button class="sb-btn sb-btn-main" data-act="submit" ${value === null || this.submitting ? 'disabled' : ''}>
                 ${this.submitting ? 'Šaljem…' : '✔ Predaj'}</button>`
        }
      </div>`;
  }

  private renderBrojReveal(d: Duel) {
    const data = d.stageData;
    const res = d.stageResult;
    if (data?.type !== 'broj' || res?.type !== 'broj') return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const me = this.mySide() ?? 'p1';
    const opp = other(me);
    const oppName = (opp === 'p1' ? d.p1Name : d.p2Name) ?? 'Protivnik';

    const row = (label: string, side: Side) => {
      const r = res[side];
      const text = r.rpn ? rpnToText(data.numbers, r.rpn) : null;
      const diff = r.value === null ? null : Math.abs(data.target - r.value);
      return `
        <div class="sb-res ${r.points > 0 ? 'win' : ''}" data-side="${side}">
          <div class="sb-res-head"><b>${esc(label)}</b><span class="sb-points">+${r.points}</span></div>
          <div class="sb-res-expr">${
            text && r.value !== null
              ? `${esc(text)} = <b>${r.value}</b> ${diff === 0 ? '🎯' : `<span class="sb-muted">(razlika ${diff})</span>`}`
              : '<span class="sb-muted">bez rješenja</span>'
          }</div>
        </div>`;
    };

    const key = `${d.id}:${d.stage}`;
    let sol = this.solutions.get(key);
    if (!sol) {
      sol = solve(data.numbers, data.target);
      this.solutions.set(key, sol);
    }
    const solText = rpnToText(data.numbers, sol.rpn) ?? '';
    const last = d.stage + 1 >= d.stages.length;
    const distance = (r: BrojPlayerResult) => (r.value === null ? null : Math.abs(data.target - r.value));
    const tie = distance(res.p1) !== null && distance(res.p1) === distance(res.p2);
    const host = hostSide(d.stage);
    const hostLabel = host === me ? 'tebi' : `igraču ${(host === 'p1' ? d.p1Name : d.p2Name) ?? ''}`;

    return `
      <div class="sb-broj">
        <div class="sb-target-label">Ciljni broj</div>
        <div class="sb-target sb-target-small">${data.target}</div>
        ${row('Ti', me)}
        ${row(oppName, opp)}
        ${tie ? `<p class="sb-msg sb-small">Isti rezultat — bodovi idu domaćinu runde (${esc(hostLabel)}) 👑</p>` : ''}
        <div class="sb-res sb-res-cpu">
          <div class="sb-res-head"><b>🤖 Računar</b></div>
          <div class="sb-res-expr">${esc(solText)} = <b>${sol.value}</b>${sol.value === data.target ? ' 🎯' : ''}</div>
        </div>
        <p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }

  private renderFinished(d: Duel) {
    const me = this.mySide() ?? 'p1';
    const opp = other(me);
    const myScore = me === 'p1' ? d.p1Score : d.p2Score;
    const oppScore = opp === 'p1' ? d.p1Score : d.p2Score;
    const oppName = (opp === 'p1' ? d.p1Name : d.p2Name) ?? 'Protivnik';
    const won = d.winner !== null && d.winner === this.userId;
    const draw = d.winner === null;
    const title = draw ? 'Neriješeno! 🤝' : won ? 'Pobjeda! 🎉' : 'Poraz 😅';
    let note = '';
    if (d.forfeitBy) note = d.forfeitBy === this.userId ? 'Predao si partiju.' : `${oppName} je predao partiju.`;
    return `
      <div class="sb-page">
        <div class="sb-card sb-center sb-final ${won ? 'won' : draw ? 'draw' : 'lost'}">
          ${won ? this.confetti() : ''}
          ${won ? '<div class="sb-trophy" aria-hidden="true">🏆</div>' : ''}
          <h1>${title}</h1>
          ${note ? `<p class="sb-muted">${esc(note)}</p>` : ''}
          <div class="sb-final-score">
            <div><span>Ti</span><b>${myScore}</b></div>
            <i>:</i>
            <div><span>${esc(oppName)}</span><b>${oppScore}</b></div>
          </div>
          <button class="sb-btn sb-btn-main" data-act="lobby">⚔️ Novi dvoboj</button>
          <button class="sb-link" data-act="exit">Nazad na igrice</button>
        </div>
      </div>`;
  }

  /** Konfete za pobjednika — markup se pravi jednom, da ponovni prikaz ne mijenja raspored. */
  private confettiHtml = '';
  private confetti(): string {
    if (!this.confettiHtml) {
      const r = (a: number, b: number) => (a + Math.random() * (b - a)).toFixed(2);
      let pieces = '';
      for (let i = 0; i < 42; i++) {
        pieces += `<i style="--x:${r(0, 100)}%;--d:${r(0, 2.5)}s;--t:${r(2.2, 4)}s;--r:${r(-540, 540)}deg;--s:${r(0.7, 1.3)};--c:var(--sb-confetti-${(i % 6) + 1})"></i>`;
      }
      this.confettiHtml = `<div class="sb-confetti" aria-hidden="true">${pieces}</div>`;
    }
    return this.confettiHtml;
  }

  // -------------------------------------------------------------------------
  // Animacije prelaza (sloj fx iznad igre; ne smetaju ponovnim prikazima)
  // -------------------------------------------------------------------------

  /** Zavjesa prije svake igre: „Igra N od M · ime · pravilo“, pa se povuče udesno. */
  private async playIntro(d: Duel) {
    const type = d.stages[d.stage] ?? '';
    const { icon, rule } = miniGameIntro(type);
    // Igre, ne runde: uzastopne runde iste igre (npr. dvije Slagalice) su jedna igra.
    const starts = d.stages.map((t, i) => i === 0 || t !== d.stages[i - 1]);
    const games = starts.filter(Boolean).length;
    const gameNo = starts.slice(0, d.stage + 1).filter(Boolean).length;
    const el = document.createElement('div');
    el.className = 'sb-curtain';
    el.innerHTML = `
      <div class="sb-curtain-icon" aria-hidden="true">${icon}</div>
      <div class="sb-curtain-count">Igra ${gameNo} od ${games}</div>
      <div class="sb-curtain-name">${esc(miniGameName(type))}</div>
      ${rule ? `<div class="sb-curtain-rule">${esc(rule)}</div>` : ''}`;
    this.fx.replaceChildren(el);
    const still = reducedMotion();
    try {
      if (still) {
        await el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' }).finished;
        await wait(1800);
        await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).finished;
        return;
      }
      await el.animate([{ clipPath: 'circle(0% at 0% 50%)' }, { clipPath: 'circle(150% at 0% 50%)' }], {
        duration: 600,
        easing: 'ease-in',
        fill: 'forwards',
      }).finished;
      el.querySelector('.sb-curtain-name')?.animate(
        [
          { letterSpacing: '0.4em', opacity: 0 },
          { letterSpacing: '0', opacity: 1 },
        ],
        { duration: 450, easing: 'ease-out', fill: 'both' },
      );
      el.querySelector('.sb-curtain-rule')?.animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 350, delay: 350, easing: 'ease-out', fill: 'both' },
      );
      await wait(1700);
      await el.animate([{ clipPath: 'circle(150% at 100% 50%)' }, { clipPath: 'circle(0% at 100% 50%)' }], {
        duration: 550,
        easing: 'ease-out',
        fill: 'forwards',
      }).finished;
    } catch {
      // animacija prekinuta (igra zatvorena) — samo ukloni
    } finally {
      el.remove();
    }
  }

  /**
   * Nova runda iste igre: kratka traka „👑 Domaćin: ime · Runda N/M“ spusti se ispod table,
   * a kruna na tabli poskoči kod novog domaćina.
   */
  private async playHostSwap(d: Duel) {
    const host = hostSide(d.stage);
    const name = host === this.mySide() ? 'ti' : ((host === 'p1' ? d.p1Name : d.p2Name) ?? 'protivnik');
    const el = document.createElement('div');
    el.className = 'sb-hostswap';
    el.innerHTML = `<span aria-hidden="true">👑</span> Domaćin: <b>${esc(name)}</b>
      <span class="sb-hostswap-round">Runda ${d.stage + 1}/${d.stages.length}</span>`;
    const board = this.root.querySelector('.sb-scoreboard');
    const top = board ? board.getBoundingClientRect().bottom - this.host.getBoundingClientRect().top + 8 : 12;
    el.style.top = `${top}px`;
    this.fx.replaceChildren(el);
    const still = reducedMotion();
    try {
      this.root
        .querySelector('.sb-host')
        ?.animate(
          [
            { transform: 'translateY(-14px) scale(1.8) rotate(-20deg)' },
            { transform: 'none' },
          ],
          { duration: still ? 0 : 600, easing: 'cubic-bezier(.3,1.6,.5,1)' },
        );
      await el.animate(
        still
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              { opacity: 0, transform: 'translate(-50%, -16px) scale(.9)' },
              { opacity: 1, transform: 'translate(-50%, 0) scale(1)' },
            ],
        { duration: 300, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' },
      ).finished;
      await wait(1300);
      await el.animate(
        [
          { opacity: 1, transform: 'translate(-50%, 0)' },
          { opacity: 0, transform: still ? 'translate(-50%, 0)' : 'translate(-50%, -10px)' },
        ],
        { duration: 250, fill: 'forwards' },
      ).finished;
    } catch {
      // prekinuto
    } finally {
      el.remove();
    }
  }

  /** Centar elementa u koordinatama omotača (fx sloja). */
  private centerOf(el: Element) {
    const h = this.host.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - h.left + r.width / 2, y: r.top - h.top + r.height / 2 };
  }

  /**
   * Bodovi runde: zlatna pločica „+N“ iskoči kod reda igrača, leti (s tragom) do njegovog
   * rezultata na tabli, tamo prsnu konfete i rezultat se odbroji do nove vrijednosti.
   * Slagalica ide u dva koraka: prvo baza (dužina riječi, oba igrača), pa bonus pobjednika.
   */
  private async flyPoints(d: Duel, gained: Record<Side, number>) {
    const key = `${d.id}:${d.stage}`;
    const me = this.mySide() ?? 'p1';
    const sides = [me, other(me)].filter((s) => gained[s] > 0);
    const target = (s: Side) => (s === 'p1' ? d.p1Score : d.p2Score);
    const stale = () => this.destroyed || this.roundKey !== key;
    const done = (s: Side) => {
      this.scoreShow.delete(s);
      const el = this.root.querySelector(`[data-score="${s}"]`);
      if (el) el.textContent = String(target(s));
    };
    for (const s of (['p1', 'p2'] as Side[]).filter((x) => !sides.includes(x))) this.scoreShow.delete(s);
    if (reducedMotion()) {
      sides.forEach(done);
      return;
    }
    // Koraci po igraču: [iznos, natpis]. Moj broj = jedan korak; Slagalica = baza + bonus.
    const res = d.stageResult;
    const steps = new Map<Side, [number, string][]>();
    for (const s of sides) {
      if (res?.type === 'rijec') {
        const base = Math.min(gained[s], res[s].valid ? res[s].len : 0);
        const bonus = gained[s] - base;
        steps.set(s, [
          ...(base > 0 ? [[base, 'baza'] as [number, string]] : []),
          ...(bonus > 0 ? [[bonus, 'bonus'] as [number, string]] : []),
        ]);
      } else {
        steps.set(s, [[gained[s], '']]);
      }
    }
    const shown = new Map<Side, number>(sides.map((s) => [s, target(s) - gained[s]]));
    try {
      await wait(450);
      for (let k = 0; k < 2; k++) {
        const now = sides.filter((s) => steps.get(s)![k]);
        if (!now.length || stale()) continue;
        if (k > 0) await wait(250);
        await Promise.all(
          now.map(async (s, j) => {
            await wait(j * 450);
            const [amount, label] = steps.get(s)![k];
            const from = shown.get(s)!;
            shown.set(s, from + amount);
            if (!stale()) await this.flyOne(s, amount, from, from + amount, stale, label);
          }),
        );
      }
    } finally {
      sides.forEach(done);
    }
  }

  private async flyOne(side: Side, gain: number, from: number, to: number, stale: () => boolean, label = '') {
    const src = this.root.querySelector(`.sb-res[data-side="${side}"] .sb-points`);
    const dst = this.root.querySelector(`[data-score="${side}"]`);
    if (!src || !dst) return;
    src.closest('.sb-res')?.classList.add('sb-res-hit');
    const a = this.centerOf(src);
    const b = this.centerOf(dst);
    const pill = document.createElement('div');
    pill.className = 'sb-fly';
    pill.innerHTML = `<b>+${gain}</b>${label ? `<small>${esc(label)}</small>` : ''}`;
    this.fx.appendChild(pill);
    // Uvećana pločica (×1,4) mora ostati unutar ekrana.
    const half = (pill.offsetWidth * 1.4) / 2 + 8;
    const maxX = this.host.clientWidth - half;
    a.x = Math.max(half, Math.min(maxX, a.x));
    const at = (x: number, y: number, sc: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${sc})`;
    let trail: ReturnType<typeof setInterval> | undefined;
    try {
      await pill.animate([{ transform: at(a.x, a.y, 0) }, { transform: at(a.x, a.y - 10, 1.4) }], {
        duration: 380,
        easing: 'cubic-bezier(.3,1.6,.5,1)',
        fill: 'forwards',
      }).finished;
      await wait(400);
      if (stale()) return;
      trail = setInterval(() => {
        const r = pill.getBoundingClientRect();
        const h = this.host.getBoundingClientRect();
        const dot = document.createElement('i');
        dot.className = 'sb-fly-dot';
        dot.style.transform = `translate(${r.left - h.left + r.width / 2}px, ${r.top - h.top + r.height / 2}px)`;
        this.fx.appendChild(dot);
        dot.animate([{ opacity: 0.9, scale: '1' }, { opacity: 0, scale: '0.2' }], { duration: 400 }).finished.then(
          () => dot.remove(),
          () => dot.remove(),
        );
      }, 30);
      const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 50 };
      await pill.animate(
        [
          { transform: at(a.x, a.y - 10, 1.4) },
          { transform: at(mid.x, mid.y, 1.1), offset: 0.5 },
          { transform: at(b.x, b.y, 0.35) },
        ],
        { duration: 650, easing: 'ease-in', fill: 'forwards' },
      ).finished;
    } catch {
      return;
    } finally {
      clearInterval(trail);
      pill.remove();
    }
    if (stale()) return;
    // Prasak konfeta na rezultatu
    for (let i = 0; i < 14; i++) {
      const c = document.createElement('i');
      c.className = 'sb-burst';
      c.style.background = `var(--sb-confetti-${(i % 6) + 1})`;
      const ang = (i / 14) * Math.PI * 2;
      const dist = 40 + Math.random() * 30;
      this.fx.appendChild(c);
      c.animate(
        [
          { transform: `translate(${b.x}px, ${b.y}px)`, opacity: 1 },
          {
            transform: `translate(${b.x + Math.cos(ang) * dist}px, ${b.y + Math.sin(ang) * dist}px) rotate(200deg)`,
            opacity: 0,
          },
        ],
        { duration: 650, easing: 'ease-out' },
      ).finished.then(
        () => c.remove(),
        () => c.remove(),
      );
    }
    // Rezultat poskoči, nakratko pozeleni i odbroji do nove vrijednosti
    const t0 = performance.now();
    let firstFrame = true;
    await new Promise<void>((resolve) => {
      const step = (t: number) => {
        const p = Math.max(0, Math.min(1, (t - t0) / 500));
        const v = Math.round(from + (to - from) * p);
        this.scoreShow.set(side, v);
        const el = this.root.querySelector<HTMLElement>(`[data-score="${side}"]`);
        if (el) {
          el.textContent = String(v);
          if (firstFrame || !el.classList.contains('hit')) {
            // ponovo pokreni poskok (i za drugi korak bodova)
            el.classList.remove('hit');
            void el.offsetWidth;
            el.classList.add('hit');
          }
          firstFrame = false;
        }
        if (p < 1 && !stale()) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  private updateTimer() {
    const d = this.duel;
    if (!d || d.status !== 'playing' || d.deadline === null) return;
    const leftMs = Math.max(0, d.deadline - this.serverNow());
    const secs = Math.ceil(leftMs / 1000);
    const spinning = this.isSpinning(d);
    const playing = d.phase === 'play' && !spinning;
    const t = this.root.querySelector<HTMLElement>('[data-timer]');
    if (t) {
      t.textContent = playing ? String(secs) : d.phase === 'generate' || spinning ? '🎲' : '⏸';
      t.classList.toggle('hurry', playing && secs <= 10);
    }
    const plain = this.root.querySelector<HTMLElement>('[data-timer-plain]');
    if (plain) plain.textContent = `${secs}s`;
    const clock = this.root.querySelector<HTMLElement>('[data-clock]');
    const arc = this.root.querySelector<SVGElement>('[data-clock-arc]');
    if (clock && arc) {
      const total =
        d.phase === 'play' ? playMs(d.stages[d.stage] ?? '') : d.phase === 'generate' ? GENERATE_MS : REVEAL_MS;
      const pct = spinning ? 100 : Math.min(100, (leftMs / total) * 100);
      arc.style.strokeDashoffset = String(100 - pct);
      clock.classList.toggle('reveal', d.phase === 'reveal');
      clock.classList.toggle('generate', d.phase === 'generate');
      clock.classList.toggle('hurry', playing && secs <= 10);
    }
  }
}
