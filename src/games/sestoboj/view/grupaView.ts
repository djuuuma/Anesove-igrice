/**
 * Grupna igra (2–6 igrača): čekaonica, semafor „Kartice“, runde Slagalice i Mog broja, pregled
 * runde, Skocko (view/grupaSkocko.ts), Parovi (view/grupaParovi.ts), Ko ne zna, ne zna
 * (view/grupaKviz.ts), Asocijacije (view/grupaAsoc.ts) i kraj s podijem. SestobojApp prepušta ovom dijelu ekran (screen 'grupa') i prosljeđuje
 * klikove, tastaturu i tajmere. Stanje partije je jedan red `grupe` (logic/grupa.ts).
 */
import { iconSvg } from '../../../lib/icons';
import { grupaZnacke, rundaKljuc } from '../logic/znacke';
import {
  canAppend,
  evaluateTokens,
  rpnToText,
  solve,
  toRpn,
  type ExprToken,
  type Op,
  type Solution,
} from '../logic/broj';
import { AUTO_START_MS } from '../logic/duel';
import {
  boardColumns,
  canStart,
  grupaPlaces,
  grupaStages,
  GRUPA_MAX_PLAYERS,
  initial,
  isNewerOrSameGrupa,
  seatOf,
  type Grupa,
  type GrupaIgrac,
} from '../logic/grupa';
import { asocRoundLabel } from '../logic/grupaAsocijacije';
import { grupaResultScore } from '../logic/rezultat';
import { MIN_WORD, wordFromIdx } from '../logic/slagalica';
import { revansOffer } from '../logic/revans';
import { miniGameName, NAMES } from '../names';
import { duelErrorMessage } from '../net/api';
import type { GrupaBackend, GrupaSnapshot } from '../net/grupaApi';
import { renderBrojPanel, renderBrojSpin, renderIdleTiles } from './shared/brojPanel';
import { playCurtain } from './shared/curtain';
import { esc, reducedMotion, wait } from './shared/dom';
import { flyGain } from './shared/fly';
import { GrupaAsocPart, type AsocChip } from './grupaAsoc';
import { GrupaKvizPart } from './grupaKviz';
import { GrupaParoviPart } from './grupaParovi';
import { GrupaSkockoPart, type SkockoChip } from './grupaSkocko';
import { letterTile, pickByKeyIndex, renderIdleLetters, renderRijecPanel, renderRijecSpin, shuffleOrder } from './shared/rijecPanel';
import { slotStops, SpinTicker } from './shared/spin';

/** Mora odgovarati public._duel_grace() u bazi. */
const GRACE_MS = 2000;
const SYNC_THROTTLE_MS = 1500;
const PLAY_MS: Record<string, number> = { rijec: 60_000, broj: 90_000, sifra: 90_000, parovi: 60_000 };
const REVEAL_MS = 10_000;

/** Pravilo runde u grupi (zavjesa i ekran prije izvlačenja). */
const GROUP_RULE: Record<string, string> = {
  rijec: 'Svako slaže svoju riječ. Najduža riječ: +6 svima koji je imaju.',
  broj: 'Svako računa sam. 10 bodova svima koji su najbliže cilju.',
  sifra: 'Ista tajna za sve, svako pogađa na svojoj tabli. Ranije pogodiš — više bodova.',
  parovi: 'Isti parovi za sve, svako spaja na svojoj tabli. Jedan pokušaj po pojmu, 2 boda po paru.',
  kviz: 'Svi odgovaraju odjednom. Najbrži tačan +6, netačan −3.',
  asocijacije: 'Igrate redom, svako jednom počinje. Otvori polje pa pogađaj; pogodak — igraš dalje.',
};

export interface GrupaCtx {
  host: HTMLDivElement;
  root: HTMLDivElement;
  fx: HTMLDivElement;
  userId(): string | null;
  backend(): GrupaBackend | null;
  onGameOver(r: { score: number; durationMs: number }): void;
  /** Značka iz otkrivene runde (launcher `ctx.onAchievement`; SestobojApp pušta samo pravog igrača). */
  onAchievement(id: string, value?: number): void;
  /** Nazad u glavni meni Slagalice (s porukom). */
  toLobby(message?: string): void;
  share(code: string): Promise<string>;
  readonly soundOn: boolean;
  readonly vibrationOn: boolean;
}

export class GrupaApp {
  private g: Grupa | null = null;
  private clockOffset = 0;
  private online = new Set<string>();
  private realtimeOk = false;
  private unwatch: (() => void) | null = null;
  private watchedId: string | null = null;
  private busy = false;
  private error = '';
  private leaving = false;
  private lastSyncAt = 0;
  private syncing = false;
  private destroyed = false;

  /** Runde (grupa:runda) za koje su značke već javljene. */
  private znackeJavljene = new Set<string>();

  // Runda
  private roundKey = '';
  private picked: number[] = [];
  private tileOrder: number[] = [];
  private tokens: ExprToken[] = [];
  private chipPop = -1;
  private submitting = false;
  private autoSubmitted = false;
  private wordCheck = new Map<string, boolean | 'pending'>();
  private checkTimer: ReturnType<typeof setTimeout> | undefined;
  private landKey = '';
  private slotKey = '';
  private spinShown = false;
  private readonly spin: SpinTicker;
  private solutions = new Map<string, Solution>();

  // Animacije
  private introKey = '';
  private pointsKey = '';
  /** Rezultat koji se prikazuje dok bodovi lete (po mjestu). */
  private scoreShow = new Map<number, number>();
  private playStartedAt: number | null = null;
  private confirmEl: HTMLDivElement | null = null;
  /** Mjesta koja su upravo predala (pečat i „pop“ samo u tom trenutku, ne na svakom crtanju). */
  private fresh = new Set<number>();
  private freshTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly kviz: GrupaKvizPart;
  private readonly skocko: GrupaSkockoPart;
  private readonly parovi: GrupaParoviPart;
  private readonly asoc: GrupaAsocPart;
  /** Partija čiji je podij već iskočio (novo crtanja kraja, npr. poziv za revanš, ga ne ponavlja). */
  private podiumFor = '';

  constructor(private readonly ctx: GrupaCtx) {
    this.spin = new SpinTicker(ctx.root, () => this.serverNow());
    this.kviz = new GrupaKvizPart({
      host: ctx.host,
      root: ctx.root,
      fx: ctx.fx,
      scoreShow: this.scoreShow,
      soundOn: () => ctx.soundOn,
      vibrationOn: () => ctx.vibrationOn,
      backend: () => ctx.backend(),
      grupa: () => this.g,
      me: () => this.me(),
      serverNow: () => this.serverNow(),
      isSpinning: (g) => this.isSpinning(g),
      render: () => this.render(),
      applySnapshot: (s) => this.applySnapshot(s),
      sync: (force) => void this.sync(force),
      setError: (msg) => {
        this.error = msg;
      },
    });
    this.skocko = new GrupaSkockoPart({
      host: ctx.host,
      root: ctx.root,
      fx: ctx.fx,
      vibrationOn: () => ctx.vibrationOn,
      backend: () => ctx.backend(),
      grupa: () => this.g,
      me: () => this.me(),
      serverNow: () => this.serverNow(),
      isSpinning: (g) => this.isSpinning(g),
      render: () => this.render(),
      applySnapshot: (s) => this.applySnapshot(s),
      sync: (force) => void this.sync(force),
      setError: (msg) => {
        this.error = msg;
      },
    });
    this.asoc = new GrupaAsocPart({
      host: ctx.host,
      root: ctx.root,
      fx: ctx.fx,
      scoreShow: this.scoreShow,
      vibrationOn: () => ctx.vibrationOn,
      backend: () => ctx.backend(),
      grupa: () => this.g,
      me: () => this.me(),
      serverNow: () => this.serverNow(),
      isSpinning: (g) => this.isSpinning(g),
      render: () => this.render(),
      applySnapshot: (s) => this.applySnapshot(s),
      sync: (force) => void this.sync(force),
      setError: (msg) => {
        this.error = msg;
      },
    });
    this.parovi = new GrupaParoviPart({
      root: ctx.root,
      vibrationOn: () => ctx.vibrationOn,
      backend: () => ctx.backend(),
      grupa: () => this.g,
      me: () => this.me(),
      serverNow: () => this.serverNow(),
      isSpinning: (g) => this.isSpinning(g),
      render: () => this.render(),
      applySnapshot: (s) => this.applySnapshot(s),
      sync: (force) => void this.sync(force),
      setError: (msg) => {
        this.error = msg;
      },
    });
  }

  get grupa() {
    return this.g;
  }

  // -------------------------------------------------------------------------
  // Ulaz, izlaz, mreža
  // -------------------------------------------------------------------------

  /** Uđi u sobu / partiju (iz glavnog menija ili nastavak nakon osvježavanja). */
  enter(s: GrupaSnapshot) {
    // Druga partija (revanš, nova soba): vrijeme igranja se mjeri ispočetka.
    if (this.g?.id !== s.grupa.id) this.playStartedAt = null;
    this.error = '';
    this.busy = false;
    this.applySnapshot(s, true);
    const g = this.g;
    if (g && this.watchedId !== g.id) this.startWatching(g.id);
  }

  /** Poruka ispod igre (npr. poziv linkom dok je partija u toku). */
  notice(message: string) {
    this.error = message;
    this.render();
  }

  /** Napusti ekran (bez poziva serveru). */
  close() {
    this.stopWatching();
    this.closeConfirm();
    this.spin.stop();
    clearTimeout(this.checkTimer);
    this.kviz.reset();
    this.skocko.reset();
    this.parovi.reset();
    this.asoc.reset();
    this.g = null;
    this.scoreShow.clear();
    this.ctx.fx.replaceChildren();
  }

  destroy() {
    this.destroyed = true;
    this.close();
    this.kviz.destroy();
    this.skocko.destroy();
    this.parovi.destroy();
    this.asoc.destroy();
  }

  private startWatching(id: string) {
    this.stopWatching();
    const api = this.ctx.backend();
    const uid = this.ctx.userId();
    if (!api || !uid) return;
    this.watchedId = id;
    this.unwatch = api.watch(id, uid, {
      onGrupa: (g) => this.applyGrupa(g),
      onPresence: (ids) => {
        const same = ids.size === this.online.size && [...ids].every((x) => this.online.has(x));
        this.online = ids;
        if (!same) this.render();
      },
      onStatus: (ok) => {
        const was = this.realtimeOk;
        this.realtimeOk = ok;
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

  private applySnapshot(s: GrupaSnapshot, force = false) {
    this.clockOffset = s.clockOffset;
    this.applyGrupa(s.grupa, force);
  }

  applyGrupa(g: Grupa, force = false) {
    if (this.destroyed) return;
    const cur = this.g;
    if (!force && !isNewerOrSameGrupa(g, cur)) return;
    if (!force && cur && cur.id === g.id && cur.updatedAt === g.updatedAt && JSON.stringify(cur) === JSON.stringify(g)) {
      this.g = g;
      return;
    }
    const me = seatOf(g, this.ctx.userId());
    if (g.status === 'cancelled' || me === null) {
      // Otkazana soba (osnivač izašao / istekla) ili sam izašao iz čekaonice.
      const byOther = !this.leaving && cur !== null;
      this.leaving = false;
      this.close();
      this.ctx.toLobby(byOther ? (me === null ? '' : 'Soba je otkazana.') : '');
      return;
    }
    this.g = g;
    if (g.phase === 'reveal' && g.stageResult && !this.znackeJavljene.has(rundaKljuc(g.id, g.stage))) {
      this.znackeJavljene.add(rundaKljuc(g.id, g.stage));
      for (const [id, v] of grupaZnacke(g, me)) this.ctx.onAchievement(id, v);
    }

    const key = `${g.id}:${g.stage}:${g.phase === 'lobby' ? 'l' : ''}`;
    if (key !== this.roundKey) {
      this.roundKey = key;
      this.picked = [];
      this.tileOrder = [];
      this.tokens = [];
      this.submitting = false;
      this.autoSubmitted = false;
      this.scoreShow.clear();
      this.kviz.reset();
      this.skocko.reset();
      this.parovi.reset();
      this.asoc.reset();
    }
    if (g.status === 'playing' && this.playStartedAt === null) this.playStartedAt = Date.now();
    if (cur && cur.id === g.id && cur.stage === g.stage && g.phase === 'play') {
      const now = g.igraci.map((_, i) => i).filter((i) => g.igraci[i].submitted && !cur.igraci[i]?.submitted);
      if (now.length) {
        now.forEach((i) => this.fresh.add(i));
        clearTimeout(this.freshTimer);
        this.freshTimer = setTimeout(() => this.fresh.clear(), 700);
      }
    } else this.fresh.clear();

    const live = cur !== null && cur.id === g.id && (g.status === 'playing' || g.status === 'finished');
    const stageKey = `${g.id}:${g.stage}`;
    const intro =
      live && g.status === 'playing' && g.phase === 'generate' && (cur.phase === 'lobby' || cur.stage !== g.stage) && this.introKey !== stageKey;
    // Asocijacije: bodovi su već doletjeli poslije svakog pogotka (grupaAsoc.ts).
    const points =
      live &&
      g.phase === 'reveal' &&
      cur.phase !== 'reveal' &&
      cur.stage === g.stage &&
      this.pointsKey !== stageKey &&
      g.stages[g.stage] !== 'asocijacije';
    const gained = points ? g.igraci.map((p, i) => p.score - (cur.igraci[i]?.score ?? p.score)) : [];
    if (points && gained.some((x) => x > 0)) {
      this.pointsKey = stageKey;
      g.igraci.forEach((p, i) => this.scoreShow.set(i, p.score - gained[i]));
    }
    if (g.status === 'finished') this.reportResult(g, me);
    const kvizAfter = this.kviz.onGrupa(cur, g, live);
    this.skocko.onGrupa(cur, g, live);
    this.parovi.onGrupa(cur, g, live);
    const asocAfter = this.asoc.onGrupa(cur, g, live);

    this.render();
    kvizAfter?.();
    asocAfter?.();
    if (intro) {
      this.introKey = stageKey;
      // Druga runda iste igre: bez zavjese (pravilo je isto), samo nova slova/brojevi.
      const sameGame = cur.phase !== 'lobby' && cur.stages[cur.stage] === g.stages[g.stage];
      if (!sameGame) void playCurtain(this.ctx.fx, g.stages, g.stage, GROUP_RULE[g.stages[g.stage] ?? '']);
    }
    if (this.pointsKey === stageKey && points) void this.flyPoints(g, gained);
  }

  async sync(force = false) {
    const api = this.ctx.backend();
    if (!api || !this.g || this.syncing) return;
    const now = Date.now();
    if (!force && now - this.lastSyncAt < SYNC_THROTTLE_MS) return;
    this.lastSyncAt = now;
    this.syncing = true;
    try {
      this.applySnapshot(await api.sync(this.g.id));
    } catch (e) {
      console.warn('Sinhronizacija grupe nije uspjela:', e);
    } finally {
      this.syncing = false;
    }
  }

  poll() {
    if (document.hidden || !this.g) return;
    if (this.g.status === 'playing' || this.g.status === 'waiting') void this.sync();
  }

  private serverNow() {
    return Date.now() + this.clockOffset;
  }

  private isSpinning(g: Grupa) {
    return g.phase === 'play' && g.playFrom !== null && this.serverNow() < g.playFrom;
  }

  tick() {
    const g = this.g;
    if (!g) return;
    if (g.status === 'waiting') {
      // Soba koja čeka predugo: server je otkaže pri sljedećem pozivu.
      return;
    }
    if (g.status !== 'playing' || g.deadline === null) return;
    const now = this.serverNow();
    if (g.phase === 'play' && g.kviz) {
      // Kviz nema predaje na roku: korake pomjera server, klijent samo zove sync.
      if (this.isSpinning(g) !== this.spinShown) this.render();
      this.kviz.tick(g);
    } else if (g.phase === 'play') {
      if (this.isSpinning(g) !== this.spinShown) this.render();
      if (now >= g.deadline && !this.mySubmitted() && !this.autoSubmitted) {
        this.autoSubmitted = true;
        void this.submit(true);
      }
      if (now > g.deadline + GRACE_MS + 300) void this.sync();
      if (g.skocko) this.skocko.tick(g);
      if (g.parovi) this.parovi.tick(g);
      if (g.asoc) this.asoc.tick(g);
    } else if (now >= g.deadline + 300) {
      void this.sync();
    }
    this.updateTimer();
  }

  private reported = new Set<string>();
  private reportResult(g: Grupa, me: number | null) {
    // Ko je izašao iz partije, ne dobija sačuvane bodove, kao predaja u dvoboju (logic/rezultat.ts).
    const score = grupaResultScore(g, me);
    if (score === null || this.reported.has(g.id)) return;
    this.reported.add(g.id);
    const key = `sestoboj.grupa.reported.${g.id}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch {
      // privatni režim — prijavi svejedno (najviše jednom po učitavanju)
    }
    const durationMs = this.playStartedAt ? Date.now() - this.playStartedAt : 0;
    this.ctx.onGameOver({ score, durationMs: Math.min(durationMs, 3_600_000) });
  }

  // -------------------------------------------------------------------------
  // Akcije
  // -------------------------------------------------------------------------

  private async run(action: (api: GrupaBackend, g: Grupa) => Promise<GrupaSnapshot>) {
    const api = this.ctx.backend();
    const g = this.g;
    if (this.busy || !api || !g) return;
    this.busy = true;
    this.error = '';
    this.render();
    try {
      const s = await action(api, g);
      if (this.destroyed) return;
      this.busy = false;
      this.applySnapshot(s);
      this.render();
    } catch (e) {
      if (this.destroyed) return;
      this.busy = false;
      this.leaving = false;
      this.error = duelErrorMessage(e);
      this.render();
    }
  }

  private me(): number | null {
    return this.g ? seatOf(this.g, this.ctx.userId()) : null;
  }

  private mySubmitted(): boolean {
    const i = this.me();
    return i !== null && !!this.g && (this.g.igraci[i].submitted || this.g.igraci[i].left);
  }

  private async submit(auto = false) {
    const g = this.g;
    const api = this.ctx.backend();
    if (!g || !api || g.phase !== 'play' || this.mySubmitted() || this.submitting) return;
    const data = g.stageData;
    let call: Promise<GrupaSnapshot>;
    if (data?.type === 'rijec') {
      const valid = this.picked.length >= MIN_WORD;
      if (!valid && !auto) return;
      call = api.submitRijec(g.id, g.stage, valid ? this.picked : null);
    } else if (data?.type === 'broj') {
      const rpn = toRpn(this.tokens);
      const valid = rpn !== null && evaluateTokens(data.numbers, this.tokens) !== null;
      if (!valid && !auto) return;
      call = api.submitBroj(g.id, g.stage, valid ? rpn : null);
    } else return;
    this.submitting = true;
    this.render();
    try {
      const s = await call;
      this.submitting = false;
      this.applySnapshot(s);
      this.render();
    } catch (e) {
      this.submitting = false;
      if (!auto) this.error = duelErrorMessage(e);
      this.render();
      void this.sync(true);
    }
  }

  private pickTile(i: number) {
    const g = this.g;
    if (!g || g.stageData?.type !== 'rijec' || this.mySubmitted() || this.isSpinning(g)) return;
    if (i < 0 || i >= g.stageData.letters.length || this.picked.includes(i)) return;
    this.picked = [...this.picked, i];
    this.chipPop = this.picked.length - 1;
    this.render();
    this.chipPop = -1;
  }

  private currentWord(): string | null {
    const g = this.g;
    if (!g || g.stageData?.type !== 'rijec') return null;
    return wordFromIdx(g.stageData.letters, this.picked);
  }

  private scheduleCheck() {
    clearTimeout(this.checkTimer);
    const word = this.currentWord();
    const api = this.ctx.backend();
    if (!word || !api || this.wordCheck.has(word)) return;
    this.checkTimer = setTimeout(async () => {
      if (this.wordCheck.has(word)) return;
      this.wordCheck.set(word, 'pending');
      try {
        this.wordCheck.set(word, await api.checkWord(word));
      } catch {
        this.wordCheck.delete(word);
      }
      if (this.currentWord() === word) this.render();
    }, 200);
  }

  private push(tok: ExprToken) {
    if (this.mySubmitted() || !canAppend(this.tokens, tok)) return;
    this.tokens = [...this.tokens, tok];
    this.render();
  }

  private openConfirm() {
    if (this.confirmEl || !this.g) return;
    const playing = this.g.status === 'playing';
    const el = document.createElement('div');
    el.className = 'sb sb-dialog-layer';
    el.innerHTML = `
      <div class="sb-card sb-center sb-dialog" role="alertdialog" aria-modal="true"
        aria-labelledby="sb-gleave-title" aria-describedby="sb-gleave-text">
        <h2 id="sb-gleave-title">Izaći iz partije?</h2>
        <p id="sb-gleave-text">${playing ? 'Tvoji bodovi ostaju zamrznuti, a ostali igraju dalje.' : ''}</p>
        <button class="sb-btn sb-btn-main" data-gconfirm="no">Nastavi</button>
        <button class="sb-btn" data-gconfirm="yes">Izađi</button>
      </div>`;
    el.addEventListener('click', (ev) => {
      const choice = (ev.target as HTMLElement).closest<HTMLElement>('[data-gconfirm]')?.dataset.gconfirm;
      if (choice === 'no') this.closeConfirm();
      else if (choice === 'yes' && !this.busy) {
        this.closeConfirm();
        this.leave();
      }
    });
    this.confirmEl = el;
    this.ctx.root.inert = true;
    this.ctx.host.append(el);
    el.querySelector<HTMLButtonElement>('[data-gconfirm="no"]')?.focus({ preventScroll: true });
  }

  private closeConfirm() {
    if (!this.confirmEl) return;
    this.confirmEl.remove();
    this.confirmEl = null;
    this.ctx.root.inert = false;
  }

  /**
   * Revanš (0044): uđi u sobu za revanš (odmah spreman) ili napravi novu; ostali igrači je vide
   * na svom kraju partije i uđu jednim dodirom.
   */
  private async revans() {
    const api = this.ctx.backend();
    const g = this.g;
    if (this.busy || !api || !g) return;
    this.busy = true;
    this.error = '';
    this.render();
    try {
      const s = await api.revans(g.id);
      if (this.destroyed) return;
      this.close();
      this.enter(s);
    } catch (e) {
      if (this.destroyed) return;
      this.busy = false;
      this.error = duelErrorMessage(e);
      this.render();
    }
  }

  private leave() {
    const g = this.g;
    if (!g) return;
    this.leaving = true;
    if (g.status === 'playing') {
      // Partija ide dalje bez mene — odmah nazad u meni.
      void this.run((api, x) => api.leave(x.id)).then(() => {
        if (this.g?.id === g.id) {
          this.close();
          this.ctx.toLobby();
        }
      });
    } else {
      void this.run((api, x) => api.leave(x.id));
    }
  }

  onClick(ev: MouseEvent) {
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el || (el as HTMLButtonElement).disabled) return;
    const g = this.g;
    if (!g) return;
    const me = this.me();
    if (this.kviz.onAct(el.dataset.act ?? '', el)) return;
    if (this.skocko.onAct(el.dataset.act ?? '', el)) return;
    if (this.parovi.onAct(el.dataset.act ?? '', el)) return;
    if (this.asoc.onAct(el.dataset.act ?? '', el)) return;
    switch (el.dataset.act) {
      case 'g-share':
        void this.ctx.share(g.code).then((msg) => {
          this.error = msg;
          this.render();
        });
        break;
      case 'g-ready':
        void this.run((api, x) => api.ready(x.id, !(me !== null && x.igraci[me].ready)));
        break;
      case 'g-start':
        void this.run((api, x) => api.start(x.id));
        break;
      case 'g-leave':
        if (g.status === 'waiting') this.leave();
        else this.openConfirm();
        break;
      case 'g-lobby':
        this.close();
        this.ctx.toLobby();
        break;
      case 'g-revans':
        void this.revans();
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
        if (this.mySubmitted()) return;
        const pos = Number(el.dataset.pos);
        this.picked = this.picked.filter((_, p) => p !== pos);
        this.render();
        break;
      }
      case 'shuffle':
        this.tileOrder = shuffleOrder(this.tileOrder);
        this.render();
        break;
      case 'submit':
        void this.submit();
        break;
    }
  }

  /** Kucanje u polje (odgovor u Asocijacijama). */
  onInput(ev: Event) {
    this.asoc.onInput(ev.target as HTMLInputElement);
  }

  /** Tastatura: Slagalica se može kucati (slova, Backspace, Enter); Escape zatvara prozor. */
  onDocKey(ev: KeyboardEvent) {
    if (this.confirmEl) {
      if (ev.key === 'Escape') this.closeConfirm();
      return;
    }
    if (this.kviz.onKey(ev)) return;
    if (this.skocko.onKey(ev)) return;
    const g = this.g;
    if (!g || g.stageData?.type !== 'rijec' || g.phase !== 'play' || this.mySubmitted()) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as HTMLElement).closest('input, textarea')) return;
    if (ev.key === 'Backspace') {
      ev.preventDefault();
      this.ctx.root.querySelector<HTMLButtonElement>('[data-act="back"]')?.click();
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      this.ctx.root.querySelector<HTMLButtonElement>('[data-act="submit"]')?.click();
    } else if (ev.key.length === 1) {
      const i = pickByKeyIndex(g.stageData.letters, this.picked, ev.key);
      if (i >= 0) {
        ev.preventDefault();
        this.pickTile(i);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Prikaz
  // -------------------------------------------------------------------------

  render() {
    const g = this.g;
    if (this.destroyed || !g) return;
    if (this.confirmEl && g.status !== 'playing' && g.status !== 'waiting') this.closeConfirm();
    const html =
      g.status === 'waiting' ? this.renderLobby(g) : g.status === 'finished' ? this.renderKraj(g) : this.renderPlaying(g);
    const asocKeep = this.asoc.captureInput();
    this.ctx.root.innerHTML = html;
    this.asoc.afterRender(asocKeep);
    const spinning = g.status === 'playing' && this.isSpinning(g);
    if (spinning) this.spin.start();
    else this.spin.stop();
    this.spinShown = spinning;
    this.skocko.afterRender();
    this.parovi.afterRender();
    this.updateTimer();
    if (g.status === 'playing' && g.phase === 'play' && g.stageData?.type === 'rijec') this.scheduleCheck();
  }

  private avatar(p: GrupaIgrac) {
    return `<i class="sb-av" aria-hidden="true">${esc(initial(p.name))}</i>`;
  }

  private isOnline(p: GrupaIgrac) {
    return p.id === this.ctx.userId() ? this.realtimeOk : this.online.has(p.id);
  }

  private renderLobby(g: Grupa) {
    const me = this.me();
    const iAmOwner = g.owner === this.ctx.userId();
    const letters = [...g.code].map((c) => `<span>${esc(c)}</span>`).join('');
    const slots = Array.from({ length: GRUPA_MAX_PLAYERS }, (_, i) => {
      const p = g.igraci[i];
      if (!p) return `<li class="sb-gslot empty">${i === g.igraci.length ? 'Čeka igrača…' : 'Slobodno mjesto'}</li>`;
      const owner = p.id === g.owner;
      const state = owner ? 'pokreće' : p.ready ? '✓ spreman' : 'čeka…';
      return `
        <li class="sb-gslot sb-seat-${i} ${i === me ? 'me' : ''}">
          ${this.avatar(p)}
          <span class="sb-gname">${esc(p.name)}${i === me ? ' <small>(ti)</small>' : ''}</span>
          ${owner ? `<span class="sb-host" role="img" aria-label="Napravio sobu" title="Napravio sobu">${iconSvg('kruna')}</span>` : ''}
          <b class="sb-grdy ${p.ready || owner ? 'ok' : ''}">${state}</b>
          <i class="sb-dot ${this.isOnline(p) ? 'on' : ''}" title="${this.isOnline(p) ? 'na vezi' : 'nije na vezi'}"></i>
        </li>`;
    }).join('');
    const ready = me !== null && g.igraci[me].ready;
    const can = canStart(g);
    const hint = g.igraci.length < 2 ? 'Treba bar 2 igrača.' : can ? 'Svi su spremni.' : 'Čeka se da svi budu spremni.';
    const action = iAmOwner
      ? `<button class="sb-btn sb-btn-main" data-act="g-start" ${can && !this.busy ? '' : 'disabled'}>Počni</button>
         <p class="sb-center sb-muted sb-small">${hint}</p>`
      : ready
        ? `<button class="sb-btn" data-act="g-ready" ${this.busy ? 'disabled' : ''}>Nisam spreman</button>
           <p class="sb-center sb-muted sb-small">Partiju pokreće ${esc(g.igraci.find((p) => p.id === g.owner)?.name ?? 'osnivač')}.</p>`
        : `<button class="sb-btn sb-btn-main" data-act="g-ready" ${this.busy ? 'disabled' : ''}>Spreman sam</button>`;
    const games = g.stages.length ? g.stages : grupaStages(g.igraci.length);
    const list = [...new Set(games)]
      .map((t) => `<li><span>${esc(miniGameName(t))}</span><b>×${games.filter((x) => x === t).length}</b></li>`)
      .join('');
    return `
      <div class="sb-page">
        <div class="sb-card sb-center">
          <h2>Grupna igra</h2>
          <p class="sb-muted sb-small">Kod sobe — pošalji ga ostalima (2–6 igrača)</p>
          <div class="sb-code">${letters}</div>
          <button class="sb-btn" data-act="g-share">Pošalji kod</button>
        </div>
        <div class="sb-card">
          <div class="sb-gcount"><b>Igrači</b><span>${g.igraci.length}/${GRUPA_MAX_PLAYERS}</span></div>
          <ul class="sb-gslots">${slots}</ul>
          ${action}
          ${this.error ? `<p class="sb-msg">${esc(this.error)}</p>` : ''}
          <button class="sb-link" data-act="g-leave" ${this.busy ? 'disabled' : ''}>${iAmOwner ? 'Otkaži sobu' : 'Izađi'}</button>
        </div>
        <div class="sb-card">
          <h2>Igre u partiji</h2>
          <ol class="sb-list sb-glist">${list}</ol>
        </div>
      </div>`;
  }

  private renderBoard(g: Grupa) {
    const me = this.me();
    const type = g.stages[g.stage] ?? '';
    const spinning = this.isSpinning(g);
    const res = g.phase === 'reveal' ? g.stageResult : null;
    const chip = (p: GrupaIgrac, i: number) => {
      const score = this.scoreShow.get(i) ?? p.score;
      if (type === 'kviz' && g.phase !== 'generate') return this.partChip(p, i, score, me, this.kviz.chip(g, i));
      const sk =
        type === 'sifra'
          ? this.skocko.chip(g, i)
          : type === 'parovi'
            ? this.parovi.chip(g, i)
            : type === 'asocijacije'
              ? this.asoc.chip(g, i)
              : null;
      if (sk) return this.partChip(p, i, score, me, sk);
      const state = p.left
        ? 'izašao'
        : g.phase === 'play' && p.submitted
          ? 'predao'
          : g.phase === 'play' && !spinning
            ? type === 'rijec'
              ? 'slaže…'
              : 'računa…'
            : res
              ? `+${res.igraci[i]?.points ?? 0}`
              : '&nbsp;';
      const done = !p.left && g.phase === 'play' && p.submitted;
      const cls = p.left ? 'left' : done ? `done${this.fresh.has(i) && !reducedMotion() ? ' fresh' : ''}` : g.phase === 'play' ? 'work' : '';
      return `
        <div class="sb-gchip sb-seat-${i} ${i === me ? 'me' : ''} ${cls}">
          ${done ? `<span class="sb-gstamp" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>` : ''}
          ${this.avatar(p)}
          <span class="sb-gname">${esc(i === me ? 'Ti' : p.name)}</span>
          <i class="sb-dot ${this.isOnline(p) ? 'on' : ''}"></i>
          <div class="sb-gln">
            <span class="sb-gscore" data-score="s${i}">${score}</span>
            <span class="sb-gstate">${state}</span>
          </div>
        </div>`;
    };
    return `
      <div class="sb-scoreboard sb-gboard">
        <div class="sb-gtop">
          <div class="sb-round-pill">${esc(miniGameName(type))}${type === 'asocijacije' ? ` ${asocRoundLabel(g.stages, g.stage)}` : ''} · runda ${g.stage + 1}/${g.stages.length}</div>
          <div class="sb-clock" data-clock>
            <svg viewBox="0 0 44 44" aria-hidden="true">
              <circle class="sb-clock-track" cx="22" cy="22" r="18" />
              <circle class="sb-clock-arc" cx="22" cy="22" r="18" pathLength="100" data-clock-arc />
            </svg>
            <span class="sb-timer" data-timer>–</span>
          </div>
        </div>
        <div class="sb-gchips" style="--cols:${boardColumns(g.igraci.length)}">${g.igraci.map(chip).join('')}</div>
      </div>`;
  }

  /**
   * Kartica igrača sa stanjem koje daje dio igre: kviz („odgovorio“ s pečatom / „razmišlja…“,
   * poslije pitanja bodovi) ili Skocko („3. pokušaj“, „u 3. · +20“ s pečatom, „✗ promašaj“).
   */
  private partChip(p: GrupaIgrac, i: number, score: number, me: number | null, c: SkockoChip | AsocChip) {
    const fresh = c.done && this.fresh.has(i) && !reducedMotion() ? ' fresh' : '';
    const crown =
      'host' in c && c.host
        ? `<span class="sb-host" role="img" aria-label="Domaćin runde" title="Domaćin runde">${iconSvg('kruna')}</span>`
        : '';
    return `
        <div class="sb-gchip sb-seat-${i} ${i === me ? 'me' : ''} ${c.cls}${fresh}">
          ${c.done ? `<span class="sb-gstamp" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>` : ''}
          ${this.avatar(p)}
          <span class="sb-gname">${esc(i === me ? 'Ti' : p.name)}${crown}</span>
          <i class="sb-dot ${this.isOnline(p) ? 'on' : ''}"></i>
          <div class="sb-gln">
            <span class="sb-gscore" data-score="s${i}">${score}</span>
            <span class="sb-gstate">${c.state}</span>
          </div>
        </div>`;
  }

  private renderPlaying(g: Grupa) {
    const type = g.stages[g.stage];
    const body =
      g.phase === 'generate' || g.phase === 'lobby'
        ? this.renderGenerate(g)
        : type === 'kviz'
          ? this.kviz.html(g)
          : type === 'sifra'
          ? this.skocko.html(g)
          : type === 'parovi'
          ? this.parovi.html(g)
          : type === 'asocijacije'
          ? this.asoc.html(g)
          : type === 'rijec'
          ? g.phase === 'play'
            ? this.renderRijecPlay(g)
            : this.renderRijecReveal(g)
          : g.phase === 'play'
            ? this.renderBrojPlay(g)
            : this.renderBrojReveal(g);
    return `
      <div class="sb-page sb-page-duel">
        ${this.renderBoard(g)}
        ${body}
        ${this.error ? `<p class="sb-msg">${esc(this.error)}</p>` : ''}
        <button class="sb-link" data-act="g-leave" ${this.busy ? 'disabled' : ''}>Izađi iz partije</button>
      </div>`;
  }

  private renderGenerate(g: Grupa) {
    const type = g.stages[g.stage] ?? '';
    const top =
      type === 'kviz'
        ? this.kviz.idleHtml(g)
        : type === 'sifra'
        ? this.skocko.idleHtml()
        : type === 'parovi'
        ? this.parovi.idleHtml()
        : type === 'asocijacije'
        ? this.asoc.idleHtml()
        : type === 'rijec'
        ? `<div class="sb-word sb-word-idle"></div>
           <div class="sb-tiles sb-letters">${renderIdleLetters()}</div>`
        : `<div class="sb-target-label">Ciljni broj</div>
           <div class="sb-target sb-target-idle">???</div>
           <div class="sb-tiles">${renderIdleTiles()}</div>`;
    return `
      <div class="sb-broj">
        ${top}
        <div class="sb-card sb-center sb-gen">
          <p class="sb-muted sb-small">${esc(GROUP_RULE[type] ?? '')}</p>
          <p class="sb-waiting">Igra počinje za <b data-timer-plain>–</b></p>
        </div>
      </div>`;
  }

  private renderRijecPlay(g: Grupa) {
    const data = g.stageData;
    if (data?.type !== 'rijec') return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const key = `${g.id}:${g.stage}`;
    if (this.isSpinning(g)) {
      this.slotKey = key;
      return renderRijecSpin(data.letters, slotStops(g.updatedAt, g.playFrom!, data.letters.length), this.serverNow());
    }
    const land = this.landKey !== key && this.slotKey !== key;
    this.landKey = key;
    if (this.tileOrder.length !== data.letters.length) this.tileOrder = data.letters.map((_, i) => i);
    const word = this.currentWord();
    return renderRijecPanel({
      letters: data.letters,
      tileOrder: this.tileOrder,
      picked: this.picked,
      chipPop: this.chipPop,
      submitted: this.mySubmitted(),
      submitting: this.submitting,
      check: word ? this.wordCheck.get(word) : undefined,
      canCheck: !!this.ctx.backend(),
      land,
      waitText: 'Čekam ostale',
    });
  }

  private renderBrojPlay(g: Grupa) {
    const data = g.stageData;
    if (data?.type !== 'broj') return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const key = `${g.id}:${g.stage}`;
    if (this.isSpinning(g)) {
      this.slotKey = key;
      const stops = slotStops(g.updatedAt, g.playFrom!, data.numbers.length + 1);
      return renderBrojSpin(data.numbers, data.target, stops, this.serverNow());
    }
    const land = this.landKey !== key && this.slotKey !== key;
    this.landKey = key;
    return renderBrojPanel({
      numbers: data.numbers,
      target: data.target,
      tokens: this.tokens,
      submitted: this.mySubmitted(),
      submitting: this.submitting,
      land,
      waitText: 'Čekam ostale',
    });
  }

  /** Redovi pregleda: najviše bodova prvo, isti bodovi = isto mjesto. */
  private ranked(points: number[]) {
    const order = points.map((p, i) => ({ i, p })).sort((a, b) => b.p - a.p || a.i - b.i);
    return order.map(({ i, p }) => ({ i, place: 1 + points.filter((q) => q > p).length }));
  }

  private nextLine(g: Grupa) {
    const last = g.stage + 1 >= g.stages.length;
    return `<p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>`;
  }

  private resRow(g: Grupa, i: number, place: number, mid: string, pts: number) {
    const p = g.igraci[i];
    const me = this.me();
    return `
      <li class="sb-gres sb-seat-${i} ${i === me ? 'me' : ''} ${p.left ? 'left' : ''}" data-seat="${i}" style="--d:${place * 90}ms">
        <span class="sb-grk">${place}.</span>
        ${this.avatar(p)}
        <div class="sb-gmid">${mid}</div>
        <span class="sb-gpts">+${pts}</span>
      </li>`;
  }

  private renderRijecReveal(g: Grupa) {
    const data = g.stageData;
    const res = g.stageResult;
    if (data?.type !== 'rijec' || res?.type !== 'rijec') return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const upper = (w: string) => esc(w.toLocaleUpperCase('bs'));
    const best = Math.max(0, ...res.igraci.map((r) => (r.valid ? r.len : 0)));
    const cl = res.computer.len;
    const bonus = best === 0 ? 0 : best > cl ? 6 : best === cl ? 3 : 0;
    const me = this.me();
    const rows = this.ranked(res.igraci.map((r) => r.points))
      .map(({ i, place }) => {
        const r = res.igraci[i];
        const name = esc(i === me ? 'Ti' : g.igraci[i].name);
        let mid: string;
        if (g.igraci[i].left) mid = `<b>${name}</b><small>izašao</small>`;
        else if (r.valid && r.word) {
          const parts = [`${r.len} slova`, ...(r.len === best ? ['+6 najduža', ...(bonus ? [`+${bonus} računar`] : [])] : [])];
          mid = `<b>${upper(r.word)}</b><small>${name} · ${esc(parts.join(' · '))}</small>`;
        } else if (r.word) mid = `<b><s>${upper(r.word)}</s></b><small>${name} · <span class="sb-bad">nema u rječniku</span></small>`;
        else mid = `<b class="sb-muted">—</b><small>${name} · bez riječi</small>`;
        return this.resRow(g, i, place, mid, r.points);
      })
      .join('');
    const letters = data.letters.map((t) => letterTile(t, 'disabled')).join('');
    return `
      <div class="sb-broj">
        <div class="sb-tiles sb-letters sb-letters-mini">${letters}</div>
        <div class="sb-gcomp">Računar: ${res.computer.word ? `<b>${upper(res.computer.word)}</b> · ${cl} slova` : '—'}</div>
        <ol class="sb-gres-list">${rows}</ol>
        ${this.nextLine(g)}
      </div>`;
  }

  private renderBrojReveal(g: Grupa) {
    const data = g.stageData;
    const res = g.stageResult;
    if (data?.type !== 'broj' || res?.type !== 'broj') return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const key = `${g.id}:${g.stage}`;
    let sol = this.solutions.get(key);
    if (!sol) {
      sol = solve(data.numbers, data.target);
      this.solutions.set(key, sol);
    }
    const solDiff = Math.abs(data.target - sol.value);
    const me = this.me();
    const rows = this.ranked(res.igraci.map((r) => r.points))
      .map(({ i, place }) => {
        const r = res.igraci[i];
        const name = esc(i === me ? 'Ti' : g.igraci[i].name);
        const text = r.rpn ? rpnToText(data.numbers, r.rpn) : null;
        let mid: string;
        if (g.igraci[i].left) mid = `<b>${name}</b><small>izašao</small>`;
        else if (text !== null && r.value !== null) {
          const dist = Math.abs(data.target - r.value);
          mid = `<b>${r.value} <span class="sb-gdist">${dist === 0 ? 'tačno' : `±${dist}`}</span></b><small>${name} · ${esc(text)}</small>`;
        } else mid = `<b class="sb-muted">—</b><small>${name} · bez rješenja</small>`;
        return this.resRow(g, i, place, mid, r.points);
      })
      .join('');
    return `
      <div class="sb-broj">
        <div class="sb-target-label">Ciljni broj</div>
        <div class="sb-target sb-target-small">${data.target}</div>
        <div class="sb-gcomp">Računar: <b>${sol.value}</b> ${solDiff === 0 ? '' : `(±${solDiff})`} · ${esc(rpnToText(data.numbers, sol.rpn) ?? '')}</div>
        <ol class="sb-gres-list">${rows}</ol>
        ${this.nextLine(g)}
      </div>`;
  }

  private renderKraj(g: Grupa) {
    const me = this.me();
    const places = grupaPlaces(g.igraci.map((p) => ({ id: p.id, score: p.score, left: p.left })));
    const placeOf = new Map(places.map((x) => [x.id, x.place]));
    const seatById = new Map(g.igraci.map((p, i) => [p.id, i]));
    const winner = g.winner ? g.igraci.find((p) => p.id === g.winner) : null;
    const iWon = winner !== null && winner !== undefined && seatById.get(winner.id) === me;
    const title = g.endedEarly
      ? 'Partija je prekinuta'
      : iWon
        ? 'Pobjeda!'
        : winner
          ? `${esc(winner.name)} pobjeđuje!`
          : 'Izjednačeno!';
    const myPlace = me !== null ? placeOf.get(g.igraci[me].id) : undefined;
    const sub = g.endedEarly
      ? 'Ostali igrači su izašli — partija se ne broji.'
      : !winner
        ? 'Više igrača je izjednačeno za prvo mjesto — pobjeda se ne broji.'
        : myPlace !== undefined
          ? `Ti si ${myPlace}. od ${g.igraci.length}`
          : '';
    // Podij: do tri najbolja aktivna igrača, poredani 2 · 1 · 3.
    const active = places.filter((x) => !g.igraci[seatById.get(x.id)!].left);
    const top = g.endedEarly || active.length < 2 ? [] : active.slice(0, 3);
    const podOrder = top.length === 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[1], top[0]] : top;
    const pods = podOrder
      .map((x, k) => {
        const i = seatById.get(x.id)!;
        const p = g.igraci[i];
        const rank = Math.min(3, x.place);
        return `
          <div class="sb-pod sb-seat-${i} r${rank}" style="--dl:${(top.length - 1 - k) * 0.15}s">
            ${this.avatar(p)}
            <span class="sb-gname">${esc(i === me ? 'Ti' : p.name)}</span>
            <div class="sb-pod-blk"><b>${p.score}</b><small>${x.place}.</small></div>
          </div>`;
      })
      .join('');
    const rows = places
      .map(({ id, place }) => {
        const i = seatById.get(id)!;
        const p = g.igraci[i];
        return `
          <li class="sb-gres sb-seat-${i} ${i === me ? 'me' : ''} ${p.left ? 'left' : ''}">
            <span class="sb-grk">${place}.</span>
            ${this.avatar(p)}
            <div class="sb-gmid"><b>${esc(i === me ? 'Ti' : p.name)}</b>${p.left ? '<small>izašao</small>' : ''}</div>
            <span class="sb-gpts sb-gtotal">${p.score}</span>
          </li>`;
      })
      .join('');
    // Podij iskoči samo pri prvom crtanju kraja ove partije.
    const anim = !reducedMotion() && this.podiumFor !== g.id;
    this.podiumFor = g.id;
    return `
      <div class="sb-page">
        <div class="sb-card sb-center sb-gkraj">
          <h2 class="sb-gttl">${title}</h2>
          ${sub ? `<p class="sb-gsub">${esc(sub)}</p>` : ''}
          ${pods ? `<div class="sb-podium ${anim ? 'anim' : ''}" style="--pods:${podOrder.length}">${pods}</div>` : ''}
          <ol class="sb-gres-list">${rows}</ol>
          ${this.krajFoot(g)}
        </div>
      </div>`;
  }

  /** Dugmad na kraju: s revanšom (0044) „Revanš“ / „Uđi u revanš“ i „Nazad“, bez njega samo „Nazad“. */
  private krajFoot(g: Grupa) {
    const msg = this.error ? `<p class="sb-msg">${esc(this.error)}</p>` : '';
    const offer = revansOffer(g.revans, this.ctx.userId());
    if (offer === 'off') return `${msg}<button class="sb-btn sb-btn-main" data-act="g-lobby">Nazad</button>`;
    const dis = this.busy ? ' disabled' : '';
    const by = offer === 'invite' ? g.igraci.find((p) => p.id === g.revans?.by) : undefined;
    const invite = offer === 'invite';
    return `
      ${invite ? `<p class="sb-kraj-revans" role="status"><b>${esc(by?.name ?? 'Neko')}</b> traži revanš!</p>` : ''}
      ${msg}
      <div class="sb-kraj-acts">
        <button class="sb-btn sb-btn-main${invite ? ' sb-kraj-pulse' : ''}" data-act="g-revans"${dis}>${invite ? 'Uđi u revanš' : 'Revanš'}</button>
        <button class="sb-btn" data-act="g-lobby"${dis}>Nazad</button>
      </div>`;
  }

  // -------------------------------------------------------------------------
  // Animacije i vrijeme
  // -------------------------------------------------------------------------

  /** Bodovi runde lete svakom igraču iz njegovog reda do kartice na semaforu (ja prvi). */
  private async flyPoints(g: Grupa, gained: number[]) {
    const key = this.roundKey;
    const me = this.me();
    const seats = gained
      .map((x, i) => ({ x, i }))
      .filter((s) => s.x > 0)
      .sort((a, b) => Number(b.i === me) - Number(a.i === me) || a.i - b.i)
      .map((s) => s.i);
    const stale = () => this.destroyed || this.roundKey !== key || this.g?.id !== g.id;
    const done = (i: number) => {
      this.scoreShow.delete(i);
      const el = this.ctx.root.querySelector(`[data-score="s${i}"]`);
      if (el) el.textContent = String(g.igraci[i].score);
    };
    g.igraci.forEach((_, i) => {
      if (!seats.includes(i)) this.scoreShow.delete(i);
    });
    if (reducedMotion()) {
      seats.forEach(done);
      return;
    }
    const fast = seats.length > 2;
    try {
      await wait(500);
      await Promise.all(
        seats.map(async (i, k) => {
          await wait(k * (fast ? 260 : 500));
          if (stale()) return;
          const src = this.ctx.root.querySelector(`[data-seat="${i}"] .sb-gpts`);
          const dst = this.ctx.root.querySelector(`[data-score="s${i}"]`);
          if (!src || !dst) return;
          const from = g.igraci[i].score - gained[i];
          await flyGain({
            host: this.ctx.host,
            fx: this.ctx.fx,
            src,
            dst,
            gain: gained[i],
            from,
            to: g.igraci[i].score,
            fast,
            stale,
            scoreEl: () => this.ctx.root.querySelector<HTMLElement>(`[data-score="s${i}"]`),
            onValue: (v) => this.scoreShow.set(i, v),
          });
        }),
      );
    } finally {
      if (!stale()) seats.forEach(done);
    }
  }

  private updateTimer() {
    const g = this.g;
    if (!g || g.status !== 'playing' || g.deadline === null) return;
    const root = this.ctx.root;
    const leftMs = Math.max(0, g.deadline - this.serverNow());
    const secs = Math.ceil(leftMs / 1000);
    const spinning = this.isSpinning(g);
    const playing = g.phase === 'play' && !spinning;
    const kvizShow = g.kviz !== null && g.kviz.step !== 'ask';
    const hurry = playing && !kvizShow && secs <= (g.kviz ? 3 : 10);
    const t = root.querySelector<HTMLElement>('[data-timer]');
    if (t) {
      t.textContent = playing ? String(secs) : '';
      t.classList.toggle('hurry', hurry);
    }
    const plain = root.querySelector<HTMLElement>('[data-timer-plain]');
    if (plain) plain.textContent = `${secs}s`;
    const clock = root.querySelector<HTMLElement>('[data-clock]');
    const arc = root.querySelector<SVGElement>('[data-clock-arc]');
    if (clock && arc) {
      const revealMs = g.deadline - g.updatedAt > 0 ? g.deadline - g.updatedAt : REVEAL_MS;
      const total =
        g.phase === 'play'
          ? g.kviz
            ? this.kviz.clockTotal(g)
            : g.skocko
              ? this.skocko.clockTotal()
              : g.parovi
                ? this.parovi.clockTotal()
                : g.asoc
                  ? this.asoc.clockTotal(g)
                  : (PLAY_MS[g.stages[g.stage] ?? ''] ?? 90_000)
          : g.phase === 'generate'
            ? AUTO_START_MS
            : revealMs;
      const pct = spinning ? 100 : Math.min(100, (leftMs / total) * 100);
      arc.style.strokeDashoffset = String(100 - pct);
      clock.classList.toggle('reveal', g.phase === 'reveal');
      clock.classList.toggle('generate', g.phase === 'generate');
      clock.classList.toggle('hurry', hurry);
    }
  }
}

/** Tekst za dijeljenje koda grupne sobe. */
export function grupaShareText(code: string) {
  return `${NAMES.game} – grupna igra, kod sobe: ${code}`;
}
