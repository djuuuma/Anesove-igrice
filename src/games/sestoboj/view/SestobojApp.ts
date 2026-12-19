/**
 * Šestoboj — ekran igre (obični DOM, bez Reacta).
 *
 * Ekrani: lobby (napravi sobu / uđi s kodom) → čekanje protivnika → runde → kraj.
 * Stanje partije dolazi iz baze (RPC + Realtime); ovdje se drži samo ono što igrač
 * trenutno slaže (izraz) i lokalni tajmeri.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { iconSvg } from '../../../lib/icons';
import type { GameContext } from '../../types';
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
  generateMs,
  isAutoStart,
} from '../logic/duel';
import { MOVE_SECONDS, type ParoviLink } from '../logic/parovi';
import { duelResultScore } from '../logic/rezultat';
import {
  allOpen,
  canGuessTarget,
  COLUMN_LETTERS,
  FINAL,
  HIT_SECONDS,
  mayGuess,
  mayOpen,
  TURN_SECONDS,
  type AsocLast,
} from '../logic/asocijacije';
import { MIN_WORD, rijecBonuses, scoreRijec, wordFromIdx } from '../logic/slagalica';
import { inviteCode, inviteUrl, withoutInvite } from '../logic/poziv';
import { MINI_GAME_ORDER, miniGameName, NAMES, READY_MINI_GAMES } from '../names';
import { DuelApi, duelErrorMessage, type DuelSnapshot } from '../net/api';
import { GrupaApi, type GrupaBackend, type GrupaSnapshot } from '../net/grupaApi';
import { GrupaApp, grupaShareText } from './grupaView';
import { duelZnacke, rundaKljuc } from '../logic/znacke';
import { KVIZ_FAST, KVIZ_WRONG } from '../logic/kviz';
import { HOST_PLAY_MS, OPPONENT_PLAY_MS } from '../logic/skocko';
import { GRUPA_MODE } from '../logic/modovi';
import { playIntro } from './intro';
import { KrajPart } from './krajView';
import { KvizPart } from './kvizView';
import { SkockoPart } from './skockoView';
import { renderAsocBoard as asocBoardHtml, type AsocFx } from './shared/asocBoard';
import { renderBrojPanel, renderBrojSpin, renderIdleTiles } from './shared/brojPanel';
import { esc, reducedMotion, wait } from './shared/dom';
import { playCurtain } from './shared/curtain';
import { flyGain } from './shared/fly';
import { drawParoviLines as drawLines } from './shared/paroviLines';
import {
  letterTile,
  pickByKeyIndex,
  renderIdleLetters,
  renderRijecPanel,
  renderRijecSpin,
  shuffleOrder,
} from './shared/rijecPanel';
import { slotStops, SpinTicker } from './shared/spin';

const POLL_MS = 5000;
const TICK_MS = 250;
/** Mora odgovarati public._duel_grace() u bazi. */
const GRACE_MS = 2000;
const SYNC_THROTTLE_MS = 1500;
/** Trajanje bljeska na tabli kad igrač preda (mora pokriti animacije u sestoboj.css). */
const DONE_FLASH_MS = 900;
/** Trajanja faza za traku vremena (moraju odgovarati SQL-u: _duel_play_seconds itd.). */
/** Parovi: `deadline` u fazi play je rok tekućeg poteza (12 s), ne cijele runde. */
/** Asocijacije: isto — rok poteza (30 s, nakon tačnog odgovora 20 s). */
const PLAY_MS: Record<string, number> = {
  broj: 90_000,
  rijec: 60_000,
  parovi: MOVE_SECONDS * 1000,
  asocijacije: TURN_SECONDS * 1000,
};
const playMs = (type: string) => PLAY_MS[type] ?? 90_000;
/** Pregled rundi: inače 10 s, a Slagalica s bonusom prema računaru 14 s (0022) — vidi revealMs. */
const REVEAL_MS = 10_000;
/** Stvarno trajanje pregleda (updated_at → deadline), pa radi s bilo kojom vrijednošću iz SQL-a. */
const revealMs = (d: Duel) => {
  const ms = d.deadline !== null && d.updatedAt > 0 ? d.deadline - d.updatedAt : 0;
  return ms > 0 ? ms : REVEAL_MS;
};
/** Parovi: brzina „kucanja“ pitanja na početku runde (ms po znaku, najviše ~1,2 s ukupno). */
const PAR_TYPE_MS = 28;

type Screen = 'loading' | 'signin' | 'lobby' | 'duel' | 'grupa';

/** Boja igrača u dvoboju (sb-side-p1 / sb-side-p2 u sestoboj.css). */
const sideCls = (by: string) => `sb-side-${by}`;

export class SestobojApp {
  /** Omotač: sadržaj (root, skrola se) + sloj za animacije (fx) preko njega. */
  private readonly host: HTMLDivElement;
  private readonly root: HTMLDivElement;
  private readonly fx: HTMLDivElement;
  /** Mijenja se samo u razvojnom __sestoboj.debugAsocSim (lažni server). */
  private api: DuelApi | null;
  /** Prijavljeni igrač (mijenja se samo u razvojnom __sestoboj.debugDuel). */
  private userId: string | null;
  /** Runde (duel:runda) za koje su značke već javljene. */
  private znackeJavljene = new Set<string>();

  private screen: Screen = 'loading';
  private busy = false;
  private error = '';
  private codeInput = '';
  /** Moja soba za revanš koja čeka protivnika (ekran čekanja kaže koga čekamo). */
  private revansFor: { id: string; name: string } | null = null;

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
  /** Indeks upravo dodanog slova u riječi — samo ono „iskoči“ pri crtanju. */
  private chipPop = -1;

  // Runda "Parovi": desni pojam čiji potez upravo šaljem i kratka animacija zadnjeg poteza.
  private paroviPending: number | null = null;
  private paroviFx: { move: number; hit: boolean; l: number; r: number } | null = null;
  /** Parovi, pregled: runda čiji se tačni parovi upravo slažu (linije se crtaju poslije). */
  private parSortKey = '';
  /** Parovi, pregled: bodovi runde koji se upravo odbrojavaju u redovima ispod table. */
  private paroviFxTimer: ReturnType<typeof setTimeout> | undefined;

  // Runda "Asocijacije": potez koji upravo šaljem, otvoreni unos odgovora i animacija poteza.
  private asocPending = false;
  /** Šta igrač pogađa (0..3 kolona, 4 konačno) — otvoren unos; null = zatvoren. */
  private asocTarget: number | null = null;
  private asocText = '';
  /** Zadnji potez za animaciju: nova polja (okreću se), pogođen / promašen cilj. */
  private asocFx: AsocFx | null = null;
  private asocFxTimer: ReturnType<typeof setTimeout> | undefined;

  private playStartedAt: number | null = null;
  /** Ja sam pokrenuo izlazak (da otkazivanje ne prijavimo kao protivnikovo). */
  private leaving = false;
  /** Zadnji prikaz je bio vrtnja brojeva (da znamo kad je vrtnja stala → "sletanje"). */
  private spinShown = false;
  private landKey = '';
  /** Vrtnja slot mašine (view/shared/spin.ts). */
  private readonly spin: SpinTicker;
  /** Runda za koju je prikazana slot mašina slova (tad se ne pušta i „sletanje“). */
  private slotKey = '';
  /** Zavjesa / let bodova su već pušteni za ovu rundu (`id:stage`). */
  private introKey = '';
  private pointsKey = '';
  /** Dok bodovi lete, tabla pokazuje stari rezultat (pa ga odbroji do novog). */
  private scoreShow = new Map<Side, number>();
  /** Tabla: kad je igrač prvi put viđen kao „predao“ (ključ duel:runda:pitanje:strana). */
  private doneSeen = new Map<string, number>();
  /** Je li tabla već iscrtana (pri prvom crtanju nema bljeska predaje). */
  private boardDrawn = false;
  /** Broj zadnjeg leta „+N“ po igraču — samo zadnji let smije vratiti pravi rezultat na tablu. */
  private flyTok = new Map<Side, number>();
  private lastSyncAt = 0;
  private syncing = false;
  private tickTimer: ReturnType<typeof setInterval>;
  private pollTimer: ReturnType<typeof setInterval>;
  private destroyed = false;
  /** Otvoren prozor za predaju: sloj van root-a (render() ga ne briše) i partija za koju važi. */
  private forfeitDialog: { el: HTMLDivElement; duelId: string } | null = null;
  /** Ko ne zna, ne zna: cijeli ekran runde je u view/kvizView.ts. */
  private readonly kviz: KvizPart;
  /** Skocko: cijeli ekran runde je u view/skockoView.ts. */
  private readonly skocko: SkockoPart;
  /** Kraj partije (bodovi po igrama, animacija pobjede): view/krajView.ts. */
  private readonly kraj: KrajPart;
  /** Gasi uvod „Slaganje“ ako još traje (view/intro.ts). */
  private stopIntro: () => void = () => {};
  /** Grupna igra (2–6 igrača): svoj ekran (view/grupaView.ts), ovdje samo prosljeđujemo događaje. */
  private grupaApi: GrupaBackend | null = null;
  private readonly grupa: GrupaApp;
  /** Kod iz linka za poziv (/sestoboj?kod=ABCD) koji još nije iskorišten (logic/poziv.ts). */
  private invite: string | null = null;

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
    this.spin = new SpinTicker(this.root, () => this.serverNow());
    container.appendChild(this.host);
    if (!reducedMotion()) this.stopIntro = playIntro(this.host, ctx.soundOn);
    this.root.addEventListener('click', this.onClick);
    this.root.addEventListener('input', this.onInput);
    this.root.addEventListener('keydown', this.onKeyDown);
    this.kraj = new KrajPart({ root: this.root, fx: this.fx, reducedMotion });
    this.kviz = new KvizPart({
      root: this.root,
      fx: this.fx,
      wrap: this.host,
      scoreShow: this.scoreShow,
      soundOn: ctx.soundOn,
      vibrationOn: ctx.vibrationOn,
      api: () => this.api,
      duel: () => this.duel,
      me: () => this.mySide(),
      serverNow: () => this.serverNow(),
      isSpinning: (d) => this.isSpinning(d),
      render: () => this.render(),
      applySnapshot: (snap) => this.applySnapshot(snap),
      sync: (force) => void this.sync(force),
      setError: (msg) => {
        this.error = msg;
      },
      name: (d, side, me) => this.playerName(d, side, me),
      flyOne: (...a) => this.flyOne(...a),
    });
    this.skocko = new SkockoPart({
      root: this.root,
      fx: this.fx,
      wrap: this.host,
      scoreShow: this.scoreShow,
      vibrationOn: ctx.vibrationOn,
      api: () => this.api,
      duel: () => this.duel,
      me: () => this.mySide(),
      serverNow: () => this.serverNow(),
      isSpinning: (d) => this.isSpinning(d),
      render: () => this.render(),
      applySnapshot: (snap) => this.applySnapshot(snap),
      sync: (force) => void this.sync(force),
      setError: (msg) => {
        this.error = msg;
      },
      name: (d, side, me) => this.playerName(d, side, me),
      flyOne: (...a) => this.flyOne(...a),
    });

    this.userId = ctx.playerId;
    this.api = supabase && ctx.playerId ? new DuelApi(supabase) : null;
    this.grupaApi = supabase && ctx.playerId ? new GrupaApi(supabase) : null;
    this.grupa = new GrupaApp({
      host: this.host,
      root: this.root,
      fx: this.fx,
      userId: () => this.userId,
      backend: () => this.grupaApi,
      // Grupa ima svoj lični rekord (mod); dvoboj se čuva pod slugom igre, kao i do sada.
      onGameOver: (r) => this.ctx.onGameOver({ ...r, mode: GRUPA_MODE }),
      // značke samo za pravog igrača (probe s lažnim serverom mijenjaju userId)
      onAchievement: (id, value) => {
        if (this.ctx.playerId && this.userId === this.ctx.playerId) this.ctx.onAchievement(id, value);
      },
      toLobby: (message) => {
        this.toLobby();
        if (message) {
          this.error = message;
          this.render();
        }
      },
      share: (code) => this.shareText(grupaShareText(code), code),
      soundOn: ctx.soundOn,
      vibrationOn: ctx.vibrationOn,
    });

    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
    this.pollTimer = setInterval(() => this.poll(), POLL_MS);
    document.addEventListener('visibilitychange', this.onVisibility);
    document.addEventListener('keydown', this.onDocKey);
    window.addEventListener('resize', this.onResize);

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
        /**
         * Kao da je stanje stiglo preko Realtime-a (bez `force`): prolazi istim putem kao
         * prave poruke (redoslijed po updated_at, preskakanje istog stanja, animacije).
         */
        debugMessage: (raw: unknown) => {
          const d = parseDuel(raw);
          if (!d) return 'neispravan duel';
          this.applyDuel(d);
          return 'ok';
        },
        /**
         * Asocijacije bez baze: lažni server (view/asocSim.ts) s istom logikom kao SQL.
         * follow = ekran prati igrača na potezu (igraš obje strane). Vidi komentar u asocSim.ts.
         */
        debugAsocSim: async (opts: { set?: string; follow?: boolean; host?: Side } = {}) => {
          const [{ AsocSim }, raw] = await Promise.all([
            import('./asocSim'),
            import('../../../../scripts/data/asocijacije.json?raw'),
          ]);
          const sets = JSON.parse(raw.default) as import('./asocSim').AsocSetRaw[];
          const set = sets.find((x) => x.id === opts.set) ?? sets[Math.floor(Math.random() * sets.length)];
          const sim = new AsocSim(set, opts.host ?? 'p1');
          const follow = opts.follow ?? true;
          const view = (snap: DuelSnapshot) => {
            if (follow) this.userId = sim.turn === 'p1' ? 'u1' : 'u2';
            this.applySnapshot(snap);
            this.render();
            return 'ok';
          };
          const fakeApi = {
            asocOpen: async (...a: [string, number, number, number]) => snapAfter(await sim.asocOpen(...a)),
            asocGuess: async (...a: [string, number, number, number, string]) => snapAfter(await sim.asocGuess(...a)),
            asocPass: async (...a: [string, number, number]) => snapAfter(await sim.asocPass(...a)),
            sync: async () => snapAfter(await sim.sync()),
          };
          // Kad ekran prati potez, poslije poteza prebaci gledaoca na igrača koji je sad na redu.
          const snapAfter = (snap: DuelSnapshot) => {
            if (follow) setTimeout(() => view(sim.snapshot()), 900);
            return snap;
          };
          this.api = fakeApi as unknown as DuelApi;
          this.userId = 'u1';
          this.screen = 'duel';
          this.clockOffset = 0;
          this.applyDuel(sim.snapshot().duel, true);
          (window as unknown as { __sestoboj: Record<string, unknown> }).__sestoboj.sim = {
            open: (f: number) => view(sim.open(f)),
            guess: (t: number, x: string) => view(sim.guess(t, x)),
            pass: () => view(sim.pass()),
            expire: () => view(sim.expire()),
            set: set.id,
          };
          return `asocijacija: ${set.id}`;
        },
        /**
         * Ko ne zna, ne zna bez baze: lažni server (view/kvizSim.ts) prati SQL iz 0015_kviz.sql.
         * Ti si p1; protivnika igra bot (odgovori stižu kao Realtime poruke). Vidi kvizSim.ts.
         */
        debugKvizSim: async (opts: { bot?: import('./kvizSim').KvizBot | false; host?: Side } = {}) => {
          const [{ KvizSim }, raw] = await Promise.all([
            import('./kvizSim'),
            import('../../../../scripts/data/kviz.json?raw'),
          ]);
          const all = JSON.parse(raw.default) as import('./kvizSim').KvizQuestionRaw[];
          const sim = new KvizSim(all, opts.host ?? 'p1', opts.bot === undefined ? undefined : opts.bot || null);
          sim.onMessage = (snap) => this.applySnapshot(snap);
          const fakeApi = {
            kvizAnswer: (...a: [string, number, number, number]) => sim.kvizAnswer(...a),
            sync: () => sim.sync(),
            leave: async () => sim.snapshot(),
          };
          this.api = fakeApi as unknown as DuelApi;
          this.userId = 'u1';
          this.screen = 'duel';
          this.clockOffset = 0;
          this.applyDuel(sim.snapshot().duel, true);
          (window as unknown as { __sestoboj: Record<string, unknown> }).__sestoboj.kviz = sim;
          return 'kviz: ti si p1 (ana), bot je p2 (bobo)';
        },
        /**
         * Skocko bez baze: lažni server (view/skockoSim.ts) prati SQL iz 0018_skocko.sql.
         * Ti si p1 (pogađaš u 1. rundi), bot je p2 (pogađa u 2. rundi). Vidi skockoSim.ts.
         */
        debugSkockoSim: async (opts: { bot?: import('./skockoSim').SkockoBot } = {}) => {
          const { SkockoSim } = await import('./skockoSim');
          const w = window as unknown as { __sestoboj: Record<string, unknown> };
          (w.__sestoboj.skocko as { destroy?: () => void } | undefined)?.destroy?.();
          const sim = new SkockoSim(opts.bot ?? 'pametan');
          sim.onMessage = (snap) => this.applySnapshot(snap);
          const fakeApi = {
            skockoGuess: (...a: [string, number, number[]]) => sim.skockoGuess(...a),
            sync: () => sim.sync(),
            leave: async () => sim.snapshot(),
          };
          this.api = fakeApi as unknown as DuelApi;
          this.userId = 'u1';
          this.screen = 'duel';
          this.clockOffset = 0;
          this.applyDuel(sim.snapshot().duel, true);
          w.__sestoboj.skocko = sim;
          return 'skocko: ti si p1 (ana), bot je p2 (bobo)';
        },
        /**
         * Grupna igra bez baze: lažni server s botovima (view/grupaSim.ts). Ti si u1 (osnivač).
         * Opcije: bots (1–5), skill (0–1), botSpeed, quitter, only (npr. ['kviz']). Sim je u __sestoboj.grupa.
         */
        debugGrupaSim: async (opts: import('./grupaSim').GrupaSimOpts = {}) => {
          const [{ GrupaSim }, raw, kvizRaw, paroviRaw, asocRaw] = await Promise.all([
            import('./grupaSim'),
            import('../../../../scripts/data/slagalica-rijeci.txt?raw'),
            import('../../../../scripts/data/kviz.json?raw'),
            import('../../../../scripts/data/parovi.json?raw'),
            import('../../../../scripts/data/asocijacije.json?raw'),
          ]);
          const words = raw.default
            .split('\n')
            .map((w) => w.trim().replace(/\*$/, ''))
            .filter((w) => w.length >= 3);
          const w = window as unknown as { __sestoboj: Record<string, unknown> };
          (w.__sestoboj.grupa as { destroy?: () => void } | undefined)?.destroy?.();
          const kviz = JSON.parse(kvizRaw.default) as import('./kvizSim').KvizQuestionRaw[];
          const parovi = JSON.parse(paroviRaw.default) as import('./grupaSim').ParoviSetRaw[];
          const asoc = JSON.parse(asocRaw.default) as import('./asocSim').AsocSetRaw[];
          const sim = new GrupaSim(words, opts, kviz, parovi, asoc);
          w.__sestoboj.grupa = sim;
          this.grupaApi = sim;
          this.userId = 'u1';
          this.busy = false;
          await this.runGrupa((api) => api.create());
          return `grupa: ti si u1 (Ana), botova: ${opts.bots ?? 3}`;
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
      // Adresu ne mijenjamo ovdje: React (StrictMode) u razvoju pokrene igru dvaput, pa bi
      // drugo pokretanje ostalo bez koda. Skida se tek u loadActive (takeInvite).
      this.invite = inviteCode(location.search);
      this.render();
      void this.loadActive();
    }
  }

  destroy() {
    this.destroyed = true;
    this.stopIntro();
    clearInterval(this.tickTimer);
    clearInterval(this.pollTimer);
    this.spin.stop();
    clearTimeout(this.checkTimer);
    clearTimeout(this.paroviFxTimer);
    clearTimeout(this.asocFxTimer);
    this.kviz.destroy();
    this.skocko.destroy();
    this.kraj.stop();
    this.grupa.destroy();
    document.removeEventListener('visibilitychange', this.onVisibility);
    document.removeEventListener('keydown', this.onDocKey);
    window.removeEventListener('resize', this.onResize);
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
      // Grupna partija u toku? Greška (npr. baza još bez grupa) ne smije smetati dvoboju.
      const gs = s
        ? null
        : await this.grupaApi?.myActive().catch((e: unknown) => {
            console.warn('Grupna igra nije dostupna:', e);
            return null;
          });
      if (this.destroyed) return;
      const invite = this.takeInvite();
      if (invite !== null && this.followInvite(invite, s, gs ?? null)) return;
      if (s) return this.enterDuel(s);
      if (gs) this.enterGrupa(gs);
      else this.toLobby();
    } catch (e) {
      if (this.destroyed) return;
      // Bez veze: kod iz poziva ostane upisan, pa igrač samo pritisne „Uđi“.
      this.codeInput = this.takeInvite() ?? this.codeInput;
      this.error = duelErrorMessage(e);
      this.toLobby(false);
    }
  }

  /** Kod iz linka za poziv; skida se iz adrese, da ponovno učitavanje ne uđe opet u sobu. */
  private takeInvite(): string | null {
    const code = this.invite;
    this.invite = null;
    if (code !== null) {
      try {
        history.replaceState(history.state, '', withoutInvite(location.href));
      } catch {
        // adresa ostaje — nije bitno
      }
    }
    return code;
  }

  /**
   * Poziv linkom: uđi u sobu kao „Uđi“ (vraća true ako je ekran već odabran). Partija u toku ima
   * prednost; soba u kojoj sam već (npr. otvorim svoj link) se samo nastavi.
   */
  private followInvite(code: string, s: DuelSnapshot | null, gs: GrupaSnapshot | null): boolean {
    const active = s
      ? { code: s.duel.code, playing: s.duel.status === 'playing' }
      : gs
        ? { code: gs.grupa.code, playing: gs.grupa.status === 'playing' }
        : null;
    if (active?.code === code) return false;
    if (active?.playing) {
      const msg = `Već igraš partiju. Kad završi, uđi s kodom ${code}.`;
      if (s) {
        this.enterDuel(s);
        this.error = msg;
        this.render();
      } else {
        this.enterGrupa(gs!);
        this.grupa.notice(msg);
      }
      return true;
    }
    // Moja soba koja čeka: server je otkaže / izbaci me iz nje kad uđem u novu. Samo dvoboj ne
    // izlazi iz grupne čekaonice, pa to radi joinCode.
    this.codeInput = code;
    this.toLobby();
    this.joinCode(code, gs?.grupa.status === 'waiting' ? gs.grupa.id : null);
    return true;
  }

  private enterGrupa(s: GrupaSnapshot) {
    this.stopWatching();
    this.duel = null;
    this.screen = 'grupa';
    this.busy = false;
    this.error = '';
    this.spin.stop();
    this.grupa.enter(s);
  }

  /** Pravljenje grupne sobe (isti obrazac kao run()). */
  private async runGrupa(action: (api: GrupaBackend) => Promise<GrupaSnapshot>) {
    if (this.busy || !this.grupaApi) return;
    this.busy = true;
    this.error = '';
    this.render();
    try {
      const s = await action(this.grupaApi);
      if (this.destroyed) return;
      this.enterGrupa(s);
    } catch (e) {
      if (this.destroyed) return;
      this.busy = false;
      this.error = duelErrorMessage(e);
      this.render();
    }
  }

  private toLobby(clearError = true) {
    if (this.screen === 'grupa') this.grupa.close();
    this.stopWatching();
    this.duel = null;
    this.revansFor = null;
    this.screen = 'lobby';
    this.busy = false;
    if (clearError) this.error = '';
    this.render();
  }

  private enterDuel(s: DuelSnapshot) {
    // Druga partija (revanš, nova soba): vrijeme igranja se mjeri ispočetka.
    if (this.duel?.id !== s.duel.id) this.playStartedAt = null;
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
        // Presence javlja i kad se ništa nije promijenilo — crtaj samo pri stvarnoj promjeni.
        const same = ids.size === this.online.size && [...ids].every((x) => this.online.has(x));
        this.online = ids;
        if (!same) this.render();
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
    // Potpuno isto stanje (provjera svakih 5 s, ponovljena poruka) → bez ponovnog crtanja,
    // inače cijeli ekran trepne i animacije krenu ispočetka. NE poredi samo updated_at:
    // duel_submit u istoj transakciji upiše „predao“ pa rezultate — oba reda imaju isto vrijeme.
    if (!force && cur && cur.id === d.id && cur.updatedAt === d.updatedAt && JSON.stringify(cur) === JSON.stringify(d)) {
      this.duel = d;
      return;
    }
    this.duel = d;
    this.javiZnacke(d);

    const key = `${d.id}:${d.stage}`;
    if (key !== this.roundKey) {
      this.roundKey = key;
      this.tokens = [];
      this.picked = [];
      this.tileOrder = [];
      this.autoSubmitted = false;
      this.submitting = false;
      this.paroviPending = null;
      this.paroviFx = null;
      this.asocPending = false;
      this.asocTarget = null;
      this.asocText = '';
      this.asocFx = null;
      this.kviz.reset();
      this.skocko.reset();
      // Let bodova prethodne runde koji nije stigao do kraja ne smije ostaviti stari rezultat.
      this.scoreShow.clear();
    }
    // Stiglo je novo stanje Parova → moj poslani potez je obrađen (ili zastario).
    if (d.stageData?.type === 'parovi' && cur?.stageData?.type === 'parovi' && d.stageData.move !== cur.stageData.move) {
      this.paroviPending = null;
    }
    // Asocijacije: novo stanje → moj potez je obrađen; unos se zatvori kad više nije moj red.
    if (d.stageData?.type === 'asocijacije') {
      const a = d.stageData;
      if (cur?.stageData?.type === 'asocijacije' && a.move !== cur.stageData.move) this.asocPending = false;
      const mine = this.userId ? sideOf(d, this.userId) : null;
      if (this.asocTarget !== null && (d.phase !== 'play' || a.turn !== mine || !canGuessTarget(a, this.asocTarget))) {
        this.asocTarget = null;
        this.asocText = '';
      }
    }
    if (d.status === 'playing' && d.phase !== 'ready' && this.playStartedAt === null) {
      this.playStartedAt = Date.now();
    }
    // Animacije prelaza — samo kad prelaz vidimo uživo (ne pri nastavku partije).
    const live = cur !== null && cur.id === d.id && d.status === 'playing';
    const stageKey = `${d.id}:${d.stage}`;
    const intro =
      live && d.phase === 'generate' && (cur.phase === 'ready' || cur.stage !== d.stage) && this.introKey !== stageKey;
    // Parovi bodove dobijaju potez po potez (vidi paroviMoves), ne na kraju runde.
    // Isto i Asocijacije (asocMoves).
    const paroviRound =
      d.stageData?.type === 'parovi' ||
      d.stageData?.type === 'asocijacije' ||
      d.stageData?.type === 'kviz' ||
      d.stageData?.type === 'sifra';
    const points =
      live && !paroviRound && d.phase === 'reveal' && cur.phase !== 'reveal' && cur.stage === d.stage && this.pointsKey !== stageKey;
    // Partija nastavljena (npr. ponovno učitavanje) tek na početku pregleda → i dalje pokaži bodove.
    const res = d.stageResult;
    const resumed =
      !points &&
      (cur === null || cur.id !== d.id) &&
      d.status === 'playing' &&
      d.phase === 'reveal' &&
      d.deadline !== null &&
      this.serverNow() < d.deadline - revealMs(d) + 2500 &&
      this.pointsKey !== stageKey &&
      (res?.type === 'rijec' || res?.type === 'broj');
    const gained = points
      ? { p1: d.p1Score - cur!.p1Score, p2: d.p2Score - cur!.p2Score }
      : resumed && (res?.type === 'rijec' || res?.type === 'broj')
        ? { p1: res.p1.points, p2: res.p2.points }
        : { p1: 0, p2: 0 };
    if ((points || resumed) && (gained.p1 > 0 || gained.p2 > 0)) {
      this.pointsKey = stageKey;
      this.scoreShow.set('p1', d.p1Score - gained.p1);
      this.scoreShow.set('p2', d.p2Score - gained.p2);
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
    const paroviFly = live && cur.stage === d.stage ? this.paroviMoves(cur, d) : [];
    const asocFly = live && cur.stage === d.stage ? this.asocMoves(cur, d) : [];
    // Kviz: bodovi po pitanju, izlazak stare kartice (gleda DOM prije render-a).
    const kvizAfter = this.kviz.onDuel(cur, d, live);
    // Skocko: novi pokušaj / pogodak (unos ispočetka, let „+N“ nakon talasa pobjede).
    const skockoAfter = this.skocko.onDuel(cur, d, live);
    // Parovi: prvi prikaz pregleda uživo → tačni parovi se slože (playParoviSort).
    const sortParovi =
      live && d.stageData?.type === 'parovi' && d.phase === 'reveal' && cur.phase !== 'reveal' && cur.stage === d.stage && this.parSortKey !== stageKey;
    if (sortParovi) this.parSortKey = stageKey;
    this.render();
    for (const f of paroviFly) void this.flyPair(d, f.side, f.l, f.from, f.to);
    for (const f of asocFly) void this.flyAsoc(d, f.side, f.target, f.from, f.to);
    kvizAfter?.();
    skockoAfter?.();
    if (intro) {
      this.introKey = stageKey;
      // Nova runda iste igre → samo kratko „novi domaćin“; nova igra → puna zavjesa.
      const sameGame = cur.phase !== 'ready' && cur.stages[cur.stage] === d.stages[d.stage];
      void (sameGame ? this.playHostSwap(d) : this.playIntro(d));
    }
    if (this.pointsKey === stageKey && this.scoreShow.size && (points || resumed)) void this.flyPoints(d, gained);
    if (sortParovi) void this.playParoviSort(d);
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
    if (this.screen === 'grupa') return this.grupa.poll();
    if (document.hidden || !this.duel) return;
    if (this.duel.status === 'playing' || this.duel.status === 'waiting') void this.sync();
  }

  private onVisibility = () => {
    if (!document.hidden && this.screen === 'grupa') void this.grupa.sync(true);
    else if (!document.hidden) void this.sync(true);
  };

  private serverNow() {
    return Date.now() + this.clockOffset;
  }

  private tick() {
    if (this.screen === 'grupa') return this.grupa.tick();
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
      if (d.stageData?.type === 'sifra') this.skocko.tick(d);
      if (d.stageData?.type === 'kviz') this.kviz.tick(d);
      else if (now > d.deadline + GRACE_MS + 300) void this.sync();
    } else if (now >= d.deadline + 300) {
      void this.sync();
    }
    this.updateTimer();
  }

  /** Da li se brojevi još vrte (između izvlačenja i početka igranja). */
  private isSpinning(d: Duel): boolean {
    return d.phase === 'play' && d.playFrom !== null && this.serverNow() < d.playFrom;
  }

  private reportResult(d: Duel) {
    // Ko je predao, ne dobija sačuvane bodove (logic/rezultat.ts); ispod nule → 0.
    const score = duelResultScore(d, this.userId);
    if (score === null) return;
    const key = `sestoboj.reported.${d.id}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch {
      // privatni režim — prijavi svejedno (najviše jednom po učitavanju)
      if (this.reportedInMemory.has(d.id)) return;
    }
    this.reportedInMemory.add(d.id);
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

  /**
   * Značke iz runde koja je upravo otkrivena (riječ, tačan broj, Skocko iz prve), jednom po
   * rundi, samo za pravog igrača (ne za probe s lažnim serverom).
   */
  private javiZnacke(d: Duel) {
    if (d.phase !== 'reveal' || !d.stageResult) return;
    const side = this.mySide();
    if (!side || !this.ctx.playerId || this.userId !== this.ctx.playerId) return;
    const key = rundaKljuc(d.id, d.stage);
    if (this.znackeJavljene.has(key)) return;
    this.znackeJavljene.add(key);
    for (const [id, v] of duelZnacke(d, side)) this.ctx.onAchievement(id, v);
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
    this.chipPop = this.picked.length - 1;
    this.render();
    this.chipPop = -1;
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
    const i = pickByKeyIndex(d.stageData.letters, this.picked, key);
    if (i < 0) return false;
    this.pickTile(i);
    return true;
  }

  // -------------------------------------------------------------------------
  // Parovi
  // -------------------------------------------------------------------------

  /**
   * Šta se promijenilo između dva stanja iste runde Parova: animacija zadnjeg poteza
   * (pogodak/promašaj) i bodovi koji treba da odlete na tablu. Postavlja scoreShow, pa se
   * mora zvati PRIJE render().
   */
  private paroviMoves(cur: Duel, d: Duel): { side: Side; l: number; from: number; to: number }[] {
    const a = cur.stageData;
    const b = d.stageData;
    if (a?.type !== 'parovi' || b?.type !== 'parovi' || b.move <= a.move) return [];
    const newLinks = b.links.slice(a.links.length);
    const newMisses = b.misses.slice(a.misses.length);
    const lastHit = newLinks.at(-1);
    const lastMiss = newMisses.at(-1);
    // Zadnji potez je pogodak ako je posljednji novi link na najvećem pojmu (sortirano po potezu).
    const hitLast = lastHit && (!lastMiss || lastHit.l >= lastMiss.l);
    const fx = hitLast ? lastHit : lastMiss;
    if (fx) {
      this.paroviFx = { move: b.move, hit: !!hitLast, l: fx.l, r: fx.r };
      clearTimeout(this.paroviFxTimer);
      // Animacija se pusti jednom; kasniji prikazi je ne ponavljaju.
      this.paroviFxTimer = setTimeout(() => (this.paroviFx = null), 900);
    }
    const out: { side: Side; l: number; from: number; to: number }[] = [];
    for (const side of ['p1', 'p2'] as Side[]) {
      const from = side === 'p1' ? cur.p1Score : cur.p2Score;
      const to = side === 'p1' ? d.p1Score : d.p2Score;
      const link = newLinks.filter((x) => x.by === side).at(-1);
      if (to > from && link) {
        if (!reducedMotion()) this.scoreShow.set(side, this.scoreShow.get(side) ?? from);
        out.push({ side, l: link.l, from: this.scoreShow.get(side) ?? from, to });
      }
    }
    return out;
  }

  /** Bodovi za spojen par: „+2“ odleti od para do rezultata na tabli. */
  private async flyPair(d: Duel, side: Side, l: number, from: number, to: number) {
    const key = `${d.id}:${d.stage}`;
    const stale = () => this.destroyed || this.roundKey !== key;
    // Na kraju (i kad let zapne) pravi rezultat — osim ako je krenuo noviji let za istog igrača.
    const done = this.flyGuard(side);
    if (reducedMotion()) return done();
    try {
      await wait(250);
      const src = this.root.querySelector(`[data-pair="${l}"]`);
      if (!stale()) await this.flyOne(side, to - from, from, to, stale, '', src, true);
    } finally {
      done();
    }
  }

  /**
   * Let „+N“ za igrača: vrati funkciju koja na kraju (ili ako let zapne, najkasnije za 4 s)
   * pokaže pravi rezultat iz baze — ali samo ako u međuvremenu nije krenuo noviji let.
   */
  private flyGuard(side: Side) {
    const tok = (this.flyTok.get(side) ?? 0) + 1;
    this.flyTok.set(side, tok);
    const settle = () => {
      clearTimeout(timer);
      if (this.flyTok.get(side) !== tok) return;
      this.scoreShow.delete(side);
      const now = this.duel;
      const el = this.root.querySelector(`[data-score="${side}"]`);
      if (el && now) el.textContent = String(side === 'p1' ? now.p1Score : now.p2Score);
    };
    const timer = setTimeout(settle, 4000);
    return settle;
  }


  /** Igrač na redu tapne desni pojam. */
  private async pickPair(r: number) {
    const d = this.duel;
    const data = d?.stageData;
    if (!d || !this.api || data?.type !== 'parovi' || d.phase !== 'play') return;
    if (this.paroviPending !== null || this.isSpinning(d) || data.turn !== this.mySide()) return;
    if (data.links.some((x) => x.r === r)) return;
    this.paroviPending = r;
    this.error = '';
    this.render();
    try {
      const s = await this.api.pickPair(d.id, d.stage, data.move, r);
      this.paroviPending = null;
      this.applySnapshot(s);
      this.render();
    } catch (e) {
      this.paroviPending = null;
      this.error = duelErrorMessage(e);
      this.render();
      void this.sync(true);
    }
  }

  private onResize = () => this.drawParoviLines();

  /** Linije između spojenih parova, u boji igrača koji ih je spojio (view/shared/paroviLines.ts). */
  private drawParoviLines() {
    const fx = this.paroviFx;
    drawLines(this.root, fx && !fx.hit ? fx : null, sideCls);
  }

  // -------------------------------------------------------------------------
  // Asocijacije
  // -------------------------------------------------------------------------

  /**
   * Šta se promijenilo između dva stanja iste runde Asocijacija: polja koja su se upravo
   * otvorila, pogođen / promašen cilj i bodovi koji lete na tablu. Postavlja scoreShow, pa se
   * mora zvati PRIJE render().
   */
  private asocMoves(cur: Duel, d: Duel): { side: Side; target: number; from: number; to: number }[] {
    const a = cur.stageData;
    const b = d.stageData;
    if (a?.type !== 'asocijacije' || b?.type !== 'asocijacije' || b.move <= a.move) return [];
    // Konačno rješenje otvara sva preostala polja (njihov tekst stiže u stage_result).
    const finalNow = b.final !== null && a.final === null;
    const opened = b.fields.flatMap((f, i) => ((f !== null || finalNow) && a.fields[i] === null ? [i] : []));
    const cols = finalNow ? [0, 1, 2, 3].filter((c) => a.cols[c] === null) : [];
    const guess = b.last?.kind === 'guess' ? b.last : null;
    this.asocFx = {
      move: b.move,
      opened,
      cols,
      hit: guess?.ok ? guess.target : null,
      miss: guess && !guess.ok ? guess.target : null,
    };
    clearTimeout(this.asocFxTimer);
    // Animacija se pusti jednom; kasniji prikazi je ne ponavljaju.
    this.asocFxTimer = setTimeout(() => (this.asocFx = null), 1600);
    const out: { side: Side; target: number; from: number; to: number }[] = [];
    for (const side of ['p1', 'p2'] as Side[]) {
      const from = side === 'p1' ? cur.p1Score : cur.p2Score;
      const to = side === 'p1' ? d.p1Score : d.p2Score;
      if (to > from && guess?.ok && guess.by === side) {
        if (!reducedMotion()) this.scoreShow.set(side, this.scoreShow.get(side) ?? from);
        out.push({ side, target: guess.target, from: this.scoreShow.get(side) ?? from, to });
      }
    }
    return out;
  }

  /** Bodovi za pogođenu kolonu / konačno: „+N“ odleti od rješenja do rezultata na tabli. */
  private async flyAsoc(d: Duel, side: Side, target: number, from: number, to: number) {
    const key = `${d.id}:${d.stage}`;
    const stale = () => this.destroyed || this.roundKey !== key;
    const done = this.flyGuard(side);
    if (reducedMotion()) return done();
    try {
      await wait(350);
      const src = this.root.querySelector(`[data-asoc-t="${target}"]`);
      if (!stale()) await this.flyOne(side, to - from, from, to, stale, '', src, true);
    } finally {
      done();
    }
  }

  /** Potez u Asocijacijama (otvori / pogodi / dalje); dugmad su zaključana dok ne stigne odgovor. */
  private async asocAct(kind: 'open' | 'guess' | 'pass', arg = 0) {
    const d = this.duel;
    const data = d?.stageData;
    if (!d || !this.api || data?.type !== 'asocijacije' || d.phase !== 'play') return;
    if (this.asocPending || this.isSpinning(d) || data.turn !== this.mySide()) return;
    if (kind === 'open' && (!mayOpen(data) || data.fields[arg] !== null)) return;
    if (kind === 'pass' && !mayGuess(data)) return;
    const text = this.asocText.trim();
    if (kind === 'guess' && (!canGuessTarget(data, arg) || !text)) return;
    this.asocPending = true;
    this.error = '';
    this.render();
    try {
      const s =
        kind === 'open'
          ? await this.api.asocOpen(d.id, d.stage, data.move, arg)
          : kind === 'guess'
            ? await this.api.asocGuess(d.id, d.stage, data.move, arg, text)
            : await this.api.asocPass(d.id, d.stage, data.move);
      this.asocPending = false;
      if (kind === 'guess') {
        this.asocTarget = null;
        this.asocText = '';
      }
      this.applySnapshot(s);
      this.render();
    } catch (e) {
      this.asocPending = false;
      this.error = duelErrorMessage(e);
      this.render();
      void this.sync(true);
    }
  }

  /** Otvori unos odgovora za cilj (kolona 0..3 ili konačno). */
  private asocPick(target: number) {
    const d = this.duel;
    const data = d?.stageData;
    if (!d || data?.type !== 'asocijacije' || d.phase !== 'play' || this.isSpinning(d)) return;
    if (data.turn !== this.mySide() || !canGuessTarget(data, target) || this.asocPending) return;
    if (this.asocTarget !== target) this.asocText = '';
    this.asocTarget = target;
    this.render();
    const input = this.root.querySelector<HTMLInputElement>('[data-field="asoc"]');
    input?.focus();
    input?.scrollIntoView({ block: 'nearest' });
  }

  private openForfeit(duelId: string) {
    if (this.forfeitDialog) return;
    const el = document.createElement('div');
    el.className = 'sb sb-dialog-layer';
    el.innerHTML = `
      <div class="sb-card sb-center sb-dialog" role="alertdialog" aria-modal="true"
        aria-labelledby="sb-forfeit-title" aria-describedby="sb-forfeit-text">
        <h2 id="sb-forfeit-title">Predati partiju?</h2>
        <p id="sb-forfeit-text">Protivnik dobija pobjedu.</p>
        <button class="sb-btn sb-btn-main" data-forfeit="no">Nastavi</button>
        <button class="sb-btn" data-forfeit="yes">Predaj</button>
      </div>`;
    el.addEventListener('click', (ev) => {
      const choice = (ev.target as HTMLElement).closest<HTMLElement>('[data-forfeit]')?.dataset.forfeit;
      if (choice === 'no') this.closeForfeit();
      // Dok traje drugi zahtjev, prozor ostaje otvoren (run() bi predaju samo preskočio).
      else if (choice === 'yes' && !this.busy) {
        this.closeForfeit();
        void this.run(() => this.api!.leave(duelId));
      }
    });
    this.forfeitDialog = { el, duelId };
    this.root.inert = true;
    this.host.append(el);
    el.querySelector<HTMLButtonElement>('[data-forfeit="no"]')?.focus({ preventScroll: true });
  }

  private closeForfeit() {
    if (!this.forfeitDialog) return;
    this.forfeitDialog.el.remove();
    this.forfeitDialog = null;
    this.root.inert = false;
    this.root.querySelector<HTMLButtonElement>('[data-act="forfeit"]')?.focus({ preventScroll: true });
  }

  private onClick = (ev: MouseEvent) => {
    if (this.screen === 'grupa') return this.grupa.onClick(ev);
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el || (el as HTMLButtonElement).disabled) return;
    const act = el.dataset.act!;
    const d = this.duel;
    switch (act) {
      case 'create':
        void this.run(() => this.api!.create());
        break;
      case 'grupa-create':
        void this.runGrupa((api) => api.create());
        break;
      case 'join':
        this.joinCode(normalizeCode(this.codeInput));
        break;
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
        if (d) this.openForfeit(d.id);
        break;
      case 'lobby':
        this.toLobby();
        break;
      case 'revans':
        if (d) this.revans(d);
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
      case 'shuffle':
        this.tileOrder = shuffleOrder(this.tileOrder);
        this.render();
        break;
      case 'submit':
        void this.submit();
        break;
      case 'pair':
        void this.pickPair(Number(el.dataset.r));
        break;
      case 'asoc-open':
        void this.asocAct('open', Number(el.dataset.f));
        break;
      case 'asoc-pick':
        this.asocPick(Number(el.dataset.t));
        break;
      case 'asoc-guess':
        if (this.asocTarget !== null) void this.asocAct('guess', this.asocTarget);
        break;
      case 'asoc-cancel':
        this.asocTarget = null;
        this.asocText = '';
        this.render();
        break;
      case 'asoc-pass':
        void this.asocAct('pass');
        break;
      case 'kviz':
        this.kviz.onAct(act, el);
        break;
      case 'sk-key':
      case 'sk-del':
      case 'sk-ok':
        this.skocko.onAct(act, el);
        break;
    }
  };

  private onInput = (ev: Event) => {
    if (this.screen === 'grupa') return this.grupa.onInput(ev);
    const el = ev.target as HTMLInputElement;
    if (el.dataset.field === 'code') {
      const v = normalizeCode(el.value);
      if (v !== el.value) el.value = v;
      this.codeInput = v;
    }
    if (el.dataset.field === 'asoc') {
      this.asocText = el.value;
      const btn = this.root.querySelector<HTMLButtonElement>('[data-act="asoc-guess"]');
      if (btn) btn.disabled = this.asocPending || !el.value.trim();
    }
  };

  private onKeyDown = (ev: KeyboardEvent) => {
    const el = ev.target as HTMLElement;
    if (el.dataset.field === 'code' && ev.key === 'Enter') {
      ev.preventDefault();
      this.root.querySelector<HTMLButtonElement>('[data-act="join"]')?.click();
    }
    if (el.dataset.field === 'asoc' && ev.key === 'Enter') {
      ev.preventDefault();
      this.root.querySelector<HTMLButtonElement>('[data-act="asoc-guess"]')?.click();
    } else if (el.dataset.field === 'asoc' && ev.key === 'Escape') {
      this.root.querySelector<HTMLButtonElement>('[data-act="asoc-cancel"]')?.click();
    }
  };

  /** Tastatura (računar): Slagalica se može kucati — slova, Backspace, Enter. */
  private onDocKey = (ev: KeyboardEvent) => {
    if (this.screen === 'grupa') return this.grupa.onDocKey(ev);
    if (this.forfeitDialog) {
      // Tastatura ne smije igrati ispod prozora.
      if (ev.key === 'Escape') this.closeForfeit();
      return;
    }
    const d = this.duel;
    if (d?.stageData?.type === 'sifra' && this.screen === 'duel') {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as HTMLElement).closest('input, textarea')) return;
      this.skocko.onKey(ev);
      return;
    }
    if (d?.stageData?.type === 'kviz' && this.screen === 'duel') {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as HTMLElement).closest('input, textarea')) return;
      this.kviz.onKey(ev);
      return;
    }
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

  /**
   * „Uđi“ s kodom (i poziv linkom). Isti kod može biti dvoboj ili grupa (kodovi su jedinstveni
   * među sobama koje čekaju), pa prvo dvoboj, a na `duel_not_found` grupa. `leaveGrupa` = grupna
   * čekaonica iz koje treba izaći kad uđem u dvoboj.
   */
  private joinCode(code: string, leaveGrupa: string | null = null) {
    if (!isValidCode(code)) {
      this.error = 'Kod ima 4 znaka (slova i brojevi).';
      this.render();
      return;
    }
    void this.run(async () => {
      let s: DuelSnapshot;
      try {
        s = await this.api!.join(code);
      } catch (e) {
        const msg = (e as { message?: string } | null)?.message ?? '';
        if (!msg.includes('duel_not_found') || !this.grupaApi) throw e;
        const gs = await this.grupaApi.join(code).catch((ge: unknown) => {
          const gm = (ge as { message?: string } | null)?.message ?? '';
          // Baza bez grupa ili nepoznat kod → poruka kao za dvoboj.
          throw gm.includes('grupa_full') ? ge : e;
        });
        this.busy = false;
        this.enterGrupa(gs);
        return null;
      }
      if (leaveGrupa) await this.grupaApi?.leave(leaveGrupa).catch((e: unknown) => console.warn('Izlazak iz grupe:', e));
      return s;
    });
  }

  private push(tok: ExprToken) {
    if (this.mySubmitted() || !canAppend(this.tokens, tok)) return;
    this.tokens = [...this.tokens, tok];
    this.render();
  }

  /**
   * Revanš (0044): uđi u protivnikovu sobu za revanš (odmah spreman) ili napravi svoju; protivnik
   * je vidi na svom kraju partije i uđe jednim dodirom.
   */
  private revans(d: Duel) {
    const opp = this.mySide() === 'p1' ? d.p2Name : d.p1Name;
    void this.run(async () => {
      const s = await this.api!.revans(d.id);
      this.revansFor = s.duel.status === 'waiting' ? { id: s.duel.id, name: opp ?? 'protivnik' } : null;
      return s;
    });
  }

  private async shareCode(code: string) {
    const msg = await this.shareText(`${NAMES.game} – kod sobe: ${code}`, code);
    if (msg) this.error = msg;
    this.render();
  }

  /**
   * Podijeli kod s linkom za poziv (ili ih kopiraj); vraća poruku za prikaz ('' = ništa).
   * Link otvara igru i odmah ulazi u sobu (logic/poziv.ts).
   */
  private async shareText(text: string, code: string): Promise<string> {
    const url = inviteUrl(location.origin, code);
    try {
      if (navigator.share) {
        await navigator.share({ text, url });
        return '';
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      return 'Kod i link su kopirani.';
    } catch {
      return ''; // korisnik je odustao od dijeljenja
    }
  }

  // -------------------------------------------------------------------------
  // Prikaz
  // -------------------------------------------------------------------------

  private render() {
    if (this.destroyed) return;
    if (this.screen === 'grupa') {
      this.spin.stop();
      this.grupa.render();
      return;
    }
    // Partija je završila ili je napuštena dok je prozor za predaju otvoren.
    const open = this.forfeitDialog;
    if (open && (this.screen !== 'duel' || this.duel?.id !== open.duelId || this.duel.status !== 'playing')) {
      this.closeForfeit();
    }
    if (this.screen === 'duel' && this.duel?.status === 'finished' && this.kraj.shows(this.duel)) {
      // Kraj je već na ekranu: samo dno (poziv za revanš, dugmad), bez prekida animacije.
      this.kraj.refreshFoot(this.duel, this.mySide() ?? 'p1', { busy: this.busy, error: this.error });
      return;
    }
    let html = '';
    if (this.screen === 'loading') html = `<p class="sb-center sb-muted">Učitavam…</p>`;
    else if (this.screen === 'signin') html = this.renderSignin();
    else if (this.screen === 'lobby') html = this.renderLobby();
    else html = this.renderDuel();
    // Asocijacije: ponovno crtanje ne smije izgubiti ono što igrač kuca (ni fokus/tastaturu).
    const typing = document.activeElement as HTMLInputElement | null;
    const keep =
      typing?.dataset?.field === 'asoc' && this.root.contains(typing)
        ? { start: typing.selectionStart, end: typing.selectionEnd }
        : null;
    this.root.innerHTML = html;
    const asocInput = this.root.querySelector<HTMLInputElement>('[data-field="asoc"]');
    if (asocInput) {
      asocInput.value = this.asocText;
      if (keep) {
        asocInput.focus({ preventScroll: true });
        asocInput.setSelectionRange(keep.start, keep.end);
      }
    }
    const input = this.root.querySelector<HTMLInputElement>('[data-field="code"]');
    if (input) input.value = this.codeInput;
    const spinning = this.screen === 'duel' && !!this.duel && this.isSpinning(this.duel);
    if (spinning) this.spin.start();
    else this.spin.stop();
    this.spinShown = spinning;
    this.updateTimer();
    if (this.screen === 'duel' && this.duel?.phase === 'play' && this.duel.stageData?.type === 'rijec') {
      this.scheduleCheck();
    }
    this.drawParoviLines();
    if (this.screen === 'duel') this.kviz.afterRender();
    if (this.screen === 'duel') this.skocko.afterRender();
    this.kraj.afterRender();
  }

  private renderSignin() {
    return `
      <div class="sb-page">
        <div class="sb-card sb-center">
          <p>Za dvoboj se moraš prijaviti.</p>
          <button class="sb-btn" data-act="exit">Nazad</button>
        </div>
      </div>`;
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
        <div class="sb-card">
          <button class="sb-btn sb-btn-main" data-act="create" ${this.busy ? 'disabled' : ''}>
            Napravi sobu
          </button>
          ${
            this.grupaApi
              ? `<button class="sb-btn sb-btn-main sb-btn-grp" data-act="grupa-create" ${this.busy ? 'disabled' : ''}>
                   Grupna igra <small>2–6 igrača</small>
                 </button>`
              : ''
          }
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
        </div>
      </div>`;
  }

  private renderDuel() {
    const d = this.duel!;
    if (d.status === 'waiting') return this.renderWaiting(d);
    if (d.status === 'finished') return this.kraj.html(d, this.mySide() ?? 'p1', { busy: this.busy, error: this.error });
    if (d.phase === 'ready') return this.renderReady(d);
    const type = d.stages[d.stage];
    const body =
      d.phase === 'generate'
        ? this.renderGenerate(d)
        : type === 'kviz'
          ? this.kviz.html(d)
        : type === 'sifra'
          ? this.skocko.html(d)
        : type === 'parovi'
          ? d.phase === 'play'
            ? this.renderParoviPlay(d)
            : this.renderParoviReveal(d)
          : type === 'asocijacije'
            ? d.phase === 'play'
              ? this.renderAsocPlay(d)
              : this.renderAsocReveal(d)
          : type === 'rijec'
            ? d.phase === 'play'
              ? this.renderRijecPlay(d)
              : this.renderRijecReveal(d)
            : d.phase === 'play'
              ? this.renderBrojPlay(d)
              : this.renderBrojReveal(d);
    return `
      <div class="sb-page sb-page-duel">
        ${this.renderScoreboard(d)}
        ${body}
        ${this.error ? `<p class="sb-msg">${esc(this.error)}</p>` : ''}
        <button class="sb-link" data-act="forfeit" ${this.busy ? 'disabled' : ''}>Predaj partiju</button>
      </div>`;
  }

  private renderWaiting(d: Duel) {
    const letters = [...d.code].map((c) => `<span>${esc(c)}</span>`).join('');
    return `
      <div class="sb-page">
        <div class="sb-card sb-center">
          <p>Kod sobe</p>
          <div class="sb-code">${letters}</div>
          <button class="sb-btn" data-act="share">Pošalji kod</button>
          <p class="sb-waiting">${
            this.revansFor?.id === d.id ? `Revanš: čekam da ${esc(this.revansFor.name)} prihvati` : 'Čekam protivnika'
          }<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>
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
        <div class="sb-card sb-center">
          <h2>Protivnik je tu</h2>
          <ul class="sb-list sb-ready-list">
            ${row('Ti', meReady, this.realtimeOk)}
            ${row(oppName, oppReady, oppOnline)}
          </ul>
          ${
            meReady
              ? ''
              : `<button class="sb-btn sb-btn-main" data-act="ready" ${this.busy ? 'disabled' : ''}>Spreman sam</button>`
          }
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
      const online = isMe ? this.realtimeOk : id !== null && this.online.has(id);
      const host = hostSide(d.stage) === side;
      const done = this.doneFx(d, side);
      const initial = [...name.trim()][0]?.toLocaleUpperCase('bs') ?? '?';
      return `
        <div class="sb-aside ${isMe ? 'sb-me' : 'sb-opp'} sb-side-${side} ${done.cls}" ${done.style}>
          <i class="sb-asweep" aria-hidden="true"></i>
          <span class="sb-aav" aria-hidden="true">${esc(initial)}<i class="sb-dot ${online ? 'on' : ''}"></i></span>
          <span class="sb-aname"><span>${esc(isMe ? 'Ti' : name)}</span>${host ? `<span class="sb-host" role="img" aria-label="Domaćin runde" title="Domaćin runde">${iconSvg('kruna')}</span>` : ''}<span class="sb-sr">${online ? ', na vezi' : ', nije na vezi'}${done.cls.includes('done') ? ', predao' : ''}</span></span>
          <span class="sb-pscore sb-ascore ${String(score).length > 2 ? 'long' : ''}" data-score="${side}">${score}</span>
        </div>`;
    };
    const type = d.stages[d.stage] ?? '';
    // Dizajn „Arena“ (mockups/sestoboj-1v1-semafor.html): strane u bojama igrača s kosim
    // rezom, vrijeme je medaljon u sredini, ispod traka svih rundi.
    const html = `
      <div class="sb-scoreboard sb-arena">
        <div class="sb-atop">${esc(miniGameName(type))} · <b>runda ${d.stage + 1}/${d.stages.length}</b></div>
        <div class="sb-aduel">
          ${player(me, true)}
          ${player(opp, false)}
          <div class="sb-amed" data-clock>
            <svg viewBox="0 0 44 44" aria-hidden="true">
              <circle class="sb-clock-track" cx="22" cy="22" r="18" />
              <circle class="sb-clock-arc" cx="22" cy="22" r="18" pathLength="100" data-clock-arc />
            </svg>
            <span class="sb-timer" data-timer>–</span>
          </div>
        </div>
        ${this.renderRoundTrack(d)}
      </div>`;
    this.boardDrawn = true;
    return html;
  }

  /**
   * Je li igrač predao (u kvizu: odgovorio na pitanje). Bljesak (`flash`) se pušta jednom:
   * vrijeme prvog viđenja se pamti, a negativni `animation-delay` (--fx) nastavlja animaciju
   * i kad se tabla ponovo iscrta.
   */
  private doneFx(d: Duel, side: Side): { cls: string; style: string } {
    const kviz = this.kviz.playerDone(d, side);
    const done = kviz
      ? kviz.done
      : d.phase === 'play' && (side === 'p1' ? d.p1Submitted : d.p2Submitted);
    if (!done) return { cls: '', style: '' };
    const key = `${d.id}:${d.stage}:${kviz?.key ?? ''}:${side}`;
    const now = performance.now();
    let seen = this.doneSeen.get(key);
    if (seen === undefined) {
      // Pri prvom crtanju runde (npr. nastavak igre) bez bljeska.
      seen = this.boardDrawn ? now : now - DONE_FLASH_MS;
      if (this.doneSeen.size > 40) this.doneSeen.clear();
      this.doneSeen.set(key, seen);
    }
    const ago = now - seen;
    if (ago >= DONE_FLASH_MS || reducedMotion()) return { cls: 'done', style: '' };
    return { cls: 'done flash', style: `style="--fx: -${Math.round(ago)}ms"` };
  }

  /** Traka svih rundi: odigrane u boji pobjednika runde (iz `stagePoints`), trenutna treperi. */
  private renderRoundTrack(d: Duel) {
    const parts = d.stages.map((type, i) => {
      const gap = i > 0 && d.stages[i - 1] !== type ? '<i class="sb-agap"></i>' : '';
      let cls = '';
      let label = 'nije odigrana';
      if (i < d.stage) {
        const pts = d.stagePoints ? (d.stagePoints[String(i)] ?? [0, 0]) : null;
        if (!pts) {
          cls = 'played';
          label = 'odigrana';
        } else if (pts[0] === pts[1]) {
          cls = 'tie';
          label = 'neriješeno';
        } else {
          const won: Side = pts[0] > pts[1] ? 'p1' : 'p2';
          cls = `won sb-side-${won}`;
          label = won === this.mySide() ? 'tvoja' : 'protivnikova';
        }
      } else if (i === d.stage) {
        cls = 'now';
        label = 'u toku';
      }
      return `${gap}<i class="sb-around ${cls}" title="${esc(miniGameName(type))}: ${label}"></i>`;
    });
    return `<div class="sb-atrack" aria-hidden="true">${parts.join('')}</div>`;
  }

  private renderGenerate(d: Duel) {
    const me = this.mySide() ?? 'p1';
    const host = hostSide(d.stage);
    const hostName = (host === 'p1' ? d.p1Name : d.p2Name) ?? 'Protivnik';
    const iAmHost = host === me;
    const type = d.stages[d.stage];
    const rijec = type === 'rijec';
    const parovi = type === 'parovi';
    const asoc = type === 'asocijacije';
    const kviz = type === 'kviz';
    const sifra = type === 'sifra';
    const what = rijec ? 'slova' : 'brojeve';
    const oppName = (host === 'p1' ? d.p2Name : d.p1Name) ?? 'Protivnik';
    const rule = sifra
      ? `${iAmHost ? 'Ti pogađaš' : `${esc(hostName)} pogađa`}: 6 pokušaja, ${HOST_PLAY_MS / 1000}&nbsp;s. Zatim ${iAmHost ? esc(oppName) : 'ti'}: 1 pokušaj, ${OPPONENT_PLAY_MS / 1000}&nbsp;s.`
      : kviz
      ? `Prvi tačan +${KVIZ_FAST} · netačan −${-KVIZ_WRONG} · „Ne znam“ 0`
      : asoc
      ? `${iAmHost ? 'Ti otvaraš' : `${esc(hostName)} otvara`} prvi. ${TURN_SECONDS}&nbsp;s po potezu.`
      : parovi
      ? `${iAmHost ? 'Ti spajaš' : `${esc(hostName)} spaja`} prvi. Promašen par pokušava drugi igrač. ${MOVE_SECONDS}&nbsp;s po potezu.`
      : rijec
        ? 'Ista dužina: bonus dobija domaćin.'
        : 'Isti rezultat: bodove dobija domaćin.';
    // Prazna mjesta čuvaju visinu, da tabla ne poskoči kad stignu slova ili pitanje.
    const top = sifra
      ? this.skocko.idleHtml(d)
      : kviz
      ? this.kviz.idleHtml(d)
      : asoc
      ? this.renderAsocBoard(d, null)
      : parovi
      ? `<div class="sb-par-q">&nbsp;</div>
         ${this.renderIdleParovi()}`
      : rijec
        ? `<div class="sb-word sb-word-idle"></div>
         <div class="sb-tiles sb-letters">${renderIdleLetters()}</div>`
        : `<div class="sb-target-label">Ciljni broj</div>
         <div class="sb-target sb-target-idle">???</div>
         <div class="sb-tiles">${renderIdleTiles()}</div>`;
    return `
      <div class="sb-broj">
        ${top}
        <div class="sb-card sb-center sb-gen">
          ${
            isAutoStart(type)
              ? `<p class="sb-muted sb-small">${rule}</p>
                 <p class="sb-waiting">Igra počinje za <b data-timer-plain>–</b></p>`
              : iAmHost
              ? `<p><b>Ti si domaćin</b><br>
                   <span class="sb-muted sb-small">${rule}</span></p>
                 <button class="sb-btn sb-btn-main" data-act="generate" ${this.busy ? 'disabled' : ''}>Izvuci ${what}</button>`
              : `<p class="sb-waiting">Čekam da ${esc(hostName)} izvuče ${what}<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>
                 <p class="sb-muted sb-small">Automatski za <b data-timer-plain>–</b></p>`
          }
        </div>
      </div>`;
  }

  private renderRijecPlay(d: Duel) {
    const data = d.stageData;
    if (data?.type !== 'rijec') return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const key = `${d.id}:${d.stage}`;
    if (this.isSpinning(d)) {
      this.slotKey = key;
      const stops = slotStops(d.updatedAt, d.playFrom!, data.letters.length);
      return renderRijecSpin(data.letters, stops, this.serverNow());
    }
    // Poslije slot mašine slova su već na mjestu — bez ponovnog „sletanja“.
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
      canCheck: !!this.api,
      land,
      waitText: 'Čekam protivnika',
    });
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
        const bonuses = rijecBonuses(len(res.p1), len(res.p2), res.computer.len, res.host === 'p1', side);
        const parts = [`${r.len} slova`, ...bonuses.map(([n, label]) => `+${n} ${label}`)];
        body = `<b class="sb-res-word">${upper(r.word)}</b> <span class="sb-muted sb-small">${esc(parts.join(' · '))}</span>`;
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
    const last = d.stage + 1 >= d.stages.length;
    const letters = data.letters.map((t) => letterTile(t, 'disabled', 'sb-tile-mini')).join('');

    return `
      <div class="sb-broj">
        <div class="sb-tiles sb-letters sb-letters-mini">${letters}</div>
        ${row('Ti', me)}
        ${row(oppName, opp)}
        <div class="sb-res sb-res-cpu">
          <div class="sb-res-head"><b>Računar</b><span class="sb-muted sb-small">${res.computer.len} slova</span></div>
          <div class="sb-res-expr">${res.computer.word ? `<b class="sb-res-word">${upper(res.computer.word)}</b>` : '<span class="sb-muted">—</span>'}</div>
        </div>
        <p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }

  /** Tabla Asocijacija (view/shared/asocBoard.ts) za trenutno stanje dvoboja. */
  private renderAsocBoard(d: Duel, opts: { play: boolean } | null) {
    const data = d.stageData?.type === 'asocijacije' ? d.stageData : null;
    const res = d.stageResult?.type === 'asocijacije' ? d.stageResult : null;
    const me = this.mySide() ?? 'p1';
    const spinning = this.isSpinning(d);
    const myMove = !!opts?.play && !!data && !spinning && data.turn === me;
    return asocBoardHtml({
      data,
      res,
      reveal: !!res && d.phase === 'reveal',
      spinning,
      // Ulaz tokom vrtnje: polja padnu kvadrant po kvadrant (kašnjenje od početka vrtnje).
      elapsed: spinning ? Math.max(0, this.serverNow() - d.updatedAt) : 0,
      fx: this.asocFx && data && this.asocFx.move === data.move ? this.asocFx : null,
      myMove,
      myTurn: myMove && !this.asocPending && !!this.api,
      target: this.asocTarget,
      text: this.asocText,
      pending: this.asocPending,
      mayOpen: !!data && mayOpen(data),
      canGuess: (t) => !!data && canGuessTarget(data, t),
      ownerCls: sideCls,
    });
  }

  /** Tekst zadnjeg poteza (da oba igrača vide šta je ukucano). */
  private asocLastLine(d: Duel, last: AsocLast | null, me: Side): string {
    if (!last || last.kind === 'open') return '';
    const who = esc(this.playerName(d, last.by, me));
    if (last.kind === 'pass') return `${who}: dalje`;
    if (last.kind === 'timeout') return `${who}: isteklo vrijeme`;
    const where = last.target === FINAL ? 'konačno' : `kolona ${COLUMN_LETTERS[last.target] ?? '?'}`;
    return `${who} (${where}): „${esc(last.text ?? '')}“ ${last.ok ? '✓' : '✗'}`;
  }

  private renderAsocPlay(d: Duel) {
    const data = d.stageData;
    if (data?.type !== 'asocijacije') return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const me = this.mySide() ?? 'p1';
    const spinning = this.isSpinning(d);
    const myTurn = !spinning && data.turn === me;
    const oppName = esc(this.playerName(d, other(me), me));
    const tries = allOpen(data) ? data.left[data.turn] : null;
    const triesTxt = tries === null ? '' : ` · još ${tries} ${tries === 1 ? 'pokušaj' : 'pokušaja'}`;

    let banner: string;
    if (spinning) banner = `<span class="sb-muted">Spremi se…</span>`;
    else if (myTurn && mayOpen(data)) banner = `<b>Tvoj red</b> — otvori jedno polje`;
    else if (myTurn) banner = `<b>Tvoj red</b> — tapni rješenje ili idi dalje${triesTxt}`;
    else if (mayOpen(data)) banner = `${oppName} otvara polje…`;
    else banner = `${oppName} pogađa…${triesTxt}`;

    const target = this.asocTarget;
    const showInput = myTurn && target !== null && canGuessTarget(data, target);
    const canPass = myTurn && mayGuess(data) && !showInput;
    const pass = canPass
      ? `<button class="sb-btn sb-asoc-pass" data-act="asoc-pass" ${this.asocPending ? 'disabled' : ''}>Dalje</button>`
      : '';
    // Pokušaji odgovora se vide u samoj tabli; ispod ostaju samo „dalje“ i isteklo vrijeme.
    const lastLine = data.last?.kind === 'guess' ? '' : this.asocLastLine(d, data.last, me);
    return `
      <div class="sb-broj sb-asoc">
        <div class="sb-par-banner ${myTurn ? 'mine' : ''} sb-side-${data.turn}">${banner}</div>
        ${this.renderAsocBoard(d, { play: true })}
        <p class="sb-asoc-last">${lastLine || '&nbsp;'}</p>
        ${pass}
        ${this.asocPending ? `<p class="sb-center sb-muted sb-small">Šaljem…</p>` : ''}
      </div>`;
  }

  private renderAsocReveal(d: Duel) {
    const data = d.stageData;
    const res = d.stageResult;
    if (data?.type !== 'asocijacije' || res?.type !== 'asocijacije') {
      return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    }
    const me = this.mySide() ?? 'p1';
    const last = d.stage + 1 >= d.stages.length;
    const banner = data.final
      ? `<b>${esc(this.playerName(d, data.final.by, me))}</b>&nbsp;— konačno rješenje pogođeno!`
      : `<span class="sb-muted">Konačno rješenje niko nije pogodio</span>`;
    return `
      <div class="sb-broj sb-asoc">
        <div class="sb-par-banner">${banner}</div>
        ${this.renderAsocBoard(d, null)}
        <p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }

  /** Parovi prije generisanja: prazne kolone 8 × 2. */
  private renderIdleParovi() {
    let cells = '';
    for (let i = 0; i < 8; i++) {
      cells += `<div class="sb-par-item sb-par-l idle"><i class="sb-par-n">${i + 1}</i><span>?</span></div>
        <div class="sb-par-item sb-par-r idle"><span>?</span></div>`;
    }
    return `<div class="sb-par-board sb-par-board-idle">${cells}</div>`;
  }

  private playerName(d: Duel, side: Side, me: Side): string {
    return side === me ? 'Ti' : ((side === 'p1' ? d.p1Name : d.p2Name) ?? 'Protivnik');
  }

  private renderParoviPlay(d: Duel) {
    const data = d.stageData;
    if (data?.type !== 'parovi') return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const me = this.mySide() ?? 'p1';
    const spinning = this.isSpinning(d);
    const done = data.cur >= data.left.length;
    const myTurn = !spinning && !done && data.turn === me;
    const fx = this.paroviFx && this.paroviFx.move === data.move ? this.paroviFx : null;
    const byL = new Map<number, ParoviLink>(data.links.map((x) => [x.l, x]));
    const byR = new Map<number, ParoviLink>(data.links.map((x) => [x.r, x]));
    const curText = esc(data.left[data.cur] ?? '');
    const oppName = esc(this.playerName(d, other(me), me));
    // Ulaz (za vrijeme vrtnje): pitanje se otkuca, lijeva kolona padne kao domine, desna se
    // okrene. Kašnjenja se računaju od početka vrtnje (updated_at), pa ponovno crtanje ne
    // pokreće animaciju ispočetka.
    const spinFrom = d.updatedAt;
    const elapsed = spinning ? Math.max(0, this.serverNow() - spinFrom) : 0;
    const typeMs = Math.min(PAR_TYPE_MS, 1200 / Math.max(1, data.pitanje.length));
    const typed = data.pitanje.length * typeMs + 250;
    const dropAt = (i: number) => Math.round(typed + i * 110 - elapsed);
    const flipAt = (i: number) => Math.round(typed + data.left.length * 110 + 150 + i * 90 - elapsed);
    const shownQ = spinning ? Math.min(data.pitanje.length, Math.floor(elapsed / typeMs)) : data.pitanje.length;
    const question = spinning
      ? `<div class="sb-par-q" data-type="${esc(data.pitanje)}" data-type-from="${spinFrom}" data-type-ms="${typeMs}"><span>${esc(data.pitanje.slice(0, shownQ))}</span><span class="sb-par-ghost">${esc(data.pitanje.slice(shownQ))}</span></div>`
      : `<div class="sb-par-q">${esc(data.pitanje)}</div>`;

    let banner: string;
    if (spinning) banner = `<span class="sb-muted">Spremi se…</span>`;
    else if (done) banner = `<span class="sb-muted">Svi pojmovi su prošli</span>`;
    else if (myTurn && data.steal) banner = `<b>Tvoj pokušaj</b> — spoji: <b class="sb-par-cur">${curText}</b>`;
    else if (myTurn) banner = `<b>Tvoj red</b> — spoji: <b class="sb-par-cur">${curText}</b>`;
    else if (data.steal) banner = `${oppName} preuzima: <b class="sb-par-cur">${curText}</b>`;
    else banner = `${oppName} spaja: <b class="sb-par-cur">${curText}</b>`;

    let cells = '';
    for (let i = 0; i < data.left.length; i++) {
      const lk = byL.get(i);
      const lCls = [
        lk ? `linked sb-side-${lk.by}` : '',
        !spinning && !done && i === data.cur ? `cur sb-side-${data.turn}` : '',
        !lk && i < data.cur ? 'missed' : '',
        fx?.hit && fx.l === i ? 'hit' : '',
        spinning ? 'drop' : '',
      ].join(' ');
      const lAttrs = lk ? `data-to="${lk.r}" data-by="${lk.by}"` : '';
      cells += `<div class="sb-par-item sb-par-l ${lCls}" style="--i:${i}${spinning ? `;--d:${dropAt(i)}ms` : ''}" data-l="${i}" data-pair="${i}" ${lAttrs}>
          <i class="sb-par-n">${i + 1}</i><span>${esc(data.left[i])}</span></div>`;

      const rk = byR.get(i);
      const can = myTurn && !rk && this.paroviPending === null && !!this.api;
      const rCls = [
        rk ? `linked sb-side-${rk.by}` : '',
        fx && !fx.hit && fx.r === i ? 'miss' : '',
        fx?.hit && fx.r === i ? 'hit' : '',
        this.paroviPending === i ? 'pending' : '',
        myTurn && !rk ? 'pickable' : '',
        spinning ? 'flip' : '',
      ].join(' ');
      cells += `<button class="sb-par-item sb-par-r ${rCls}" style="--i:${i}${spinning ? `;--d:${flipAt(i)}ms` : ''}" data-act="pair" data-r="${i}" ${can ? '' : 'disabled'}>
          <span>${esc(data.right[i])}</span>${rk ? `<i class="sb-par-n">${rk.l + 1}</i>` : ''}</button>`;
    }

    return `
      <div class="sb-broj sb-parovi">
        ${question}
        <div class="sb-par-banner ${myTurn ? 'mine' : ''} sb-side-${data.turn}">${banner}</div>
        <div class="sb-par-board">
          <svg class="sb-par-lines" aria-hidden="true"></svg>
          ${cells}
        </div>
      </div>`;
  }

  /**
   * Pregled Parova: ista tabla, ali desna kolona je složena tako da je svaki tačan pojam u
   * redu svog para. Pri prvom prikazu (uživo) pojmovi kliznu sa starih mjesta (playParoviSort),
   * pa se nacrtaju linije: u boji igrača koji je spojio par, isprekidano sivo za nespojene.
   */
  private renderParoviReveal(d: Duel) {
    const data = d.stageData;
    const res = d.stageResult;
    if (data?.type !== 'parovi' || res?.type !== 'parovi') return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const byL = new Map<number, ParoviLink>(data.links.map((x) => [x.l, x]));
    const sorting = this.parSortKey === `${d.id}:${d.stage}`;
    let cells = '';
    for (let i = 0; i < data.left.length; i++) {
      const lk = byL.get(i);
      const r = res.key[i] ?? i;
      const cls = lk ? `linked sb-side-${lk.by}` : 'missed';
      cells += `<div class="sb-par-item sb-par-l ${cls}" data-l="${i}" data-pair="${i}" data-to="${r}" data-by="${lk?.by ?? 'none'}">
          <i class="sb-par-n">${i + 1}</i><span>${esc(data.left[i])}</span></div>
        <div class="sb-par-item sb-par-r ${cls}" data-r="${r}" data-from="${r}" data-row="${i}">
          <span>${esc(data.right[r] ?? '')}</span><i class="sb-par-n">${i + 1}</i></div>`;
    }
    const last = d.stage + 1 >= d.stages.length;
    return `
      <div class="sb-broj sb-parovi">
        <div class="sb-par-q">${esc(data.pitanje)}</div>
        <div class="sb-par-banner"><span class="sb-muted">Tačni parovi</span></div>
        <div class="sb-par-board sb-par-board-sum ${sorting ? 'sorting' : ''}">
          <svg class="sb-par-lines" aria-hidden="true"></svg>
          ${cells}
        </div>
        <p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }

  /**
   * Pregled Parova uživo: desni pojmovi kliznu sa svojih mjesta iz igre u red svog para,
   * pa se nacrtaju linije.
   */
  private async playParoviSort(d: Duel) {
    const key = `${d.id}:${d.stage}`;
    const res = d.stageResult;
    const data = d.stageData;
    const stale = () => this.destroyed || this.roundKey !== key || this.duel?.phase !== 'reveal';
    const finish = () => {
      this.parSortKey = '';
      if (!stale()) this.render();
    };
    if (res?.type !== 'parovi' || data?.type !== 'parovi' || reducedMotion()) return finish();
    try {
      // Lijevi pojmovi stoje u redovima 0..7: svaki desni pojam krene s reda na kojem je bio
      // u igri (data-from) i klizne u red svog para (data-row).
      const rowsY = [...this.root.querySelectorAll<HTMLElement>('.sb-par-board-sum .sb-par-l')].map(
        (e) => e.getBoundingClientRect().top,
      );
      const moves = [...this.root.querySelectorAll<HTMLElement>('.sb-par-board-sum .sb-par-r')].map((e, k) => {
        const dy = (rowsY[Number(e.dataset.from)] ?? 0) - (rowsY[Number(e.dataset.row)] ?? 0);
        return e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
          duration: 650,
          delay: 500 + k * 90,
          easing: 'cubic-bezier(.6,0,.3,1.2)',
          fill: 'backwards',
        }).finished;
      });
      await Promise.all(moves);
      if (stale()) return;
      const board = this.root.querySelector<HTMLElement>('.sb-par-board-sum');
      if (board) {
        board.classList.remove('sorting');
        board.dataset.fresh = '1';
        this.drawParoviLines();
        delete board.dataset.fresh;
      }
    } catch {
      // prekinuto (novi prikaz ili runda)
    } finally {
      finish();
    }
  }

  private renderBrojPlay(d: Duel) {
    const data = d.stageData;
    if (data?.type !== 'broj') return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const key = `${d.id}:${d.stage}`;
    if (this.isSpinning(d)) {
      // Slot mašina: brojevi staju jedan po jedan, ciljni broj zadnji (6 brojeva + cilj = 7 zaustavljanja).
      this.slotKey = key;
      const stops = slotStops(d.updatedAt, d.playFrom!, data.numbers.length + 1);
      return renderBrojSpin(data.numbers, data.target, stops, this.serverNow());
    }
    // Prvi prikaz nakon vrtnje → "sletanje" brojeva (samo ako slot mašina nije viđena).
    const land = this.landKey !== key && this.slotKey !== key;
    this.landKey = key;
    return renderBrojPanel({
      numbers: data.numbers,
      target: data.target,
      tokens: this.tokens,
      submitted: this.mySubmitted(),
      submitting: this.submitting,
      land,
      waitText: 'Čekam protivnika',
    });
  }

  /**
   * Pregled Moj broj — „ljestvica“: računar kao mjera na vrhu, ispod igrači poredani po
   * blizini cilju (isti rezultat → domaćin prvi), uz bodove i razliku do cilja.
   */
  private renderBrojReveal(d: Duel) {
    const data = d.stageData;
    const res = d.stageResult;
    if (data?.type !== 'broj' || res?.type !== 'broj') return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const me = this.mySide() ?? 'p1';
    const host = hostSide(d.stage);
    const distance = (r: BrojPlayerResult) => (r.value === null ? null : Math.abs(data.target - r.value));

    const key = `${d.id}:${d.stage}`;
    let sol = this.solutions.get(key);
    if (!sol) {
      sol = solve(data.numbers, data.target);
      this.solutions.set(key, sol);
    }
    const solText = rpnToText(data.numbers, sol.rpn) ?? '';
    const solDiff = Math.abs(data.target - sol.value);

    // Poredak: ko ima bodove je prvi; inače bliži cilju; bez rješenja zadnji; jednako → domaćin.
    const rank = (side: Side) => {
      const dist = distance(res[side]);
      return [-res[side].points, dist === null ? Infinity : dist, side === host ? 0 : 1];
    };
    const order = (['p1', 'p2'] as Side[]).sort((x, y) => {
      const a = rank(x);
      const b = rank(y);
      return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    });

    const row = (side: Side, place: number) => {
      const r = res[side];
      const text = r.rpn ? rpnToText(data.numbers, r.rpn) : null;
      const dist = distance(r);
      const name = side === me ? 'Ti' : this.playerName(d, side, me);
      const solved = text !== null && r.value !== null;
      return `
        <div class="sb-brl-row sb-side-${side} ${r.points > 0 ? 'win' : ''}" data-side="${side}" style="--d:${place * 120 + 150 - elapsed}ms">
          <span class="sb-brl-place">${place}.</span>
          <div class="sb-brl-main">
            <div><b class="sb-brl-name">${esc(name)}</b>${host === side ? ` <span class="sb-brl-host" role="img" aria-label="Domaćin runde" title="Domaćin runde">${iconSvg('kruna')}</span>` : ''}
              <span class="sb-brl-pts">+${r.points}</span></div>
            <div class="sb-brl-expr">${solved ? esc(text) : 'bez rješenja'}</div>
          </div>
          <div class="sb-brl-val">
            <b>${solved ? r.value : '–'}</b>
            <small>${dist === null ? '' : dist === 0 ? 'tačno' : `±${dist}`}</small>
          </div>
        </div>`;
    };

    const tie = distance(res.p1) !== null && distance(res.p1) === distance(res.p2);
    const last = d.stage + 1 >= d.stages.length;
    // Ulazak redova samo pri prvom prikazu (kašnjenja od updated_at, da ponovni prikaz ne krene ispočetka).
    const elapsed = Math.max(0, this.serverNow() - d.updatedAt);
    const enter = elapsed < 1500;
    return `
      <div class="sb-broj">
        <div class="sb-target-label">Ciljni broj</div>
        <div class="sb-target sb-target-small">${data.target}</div>
        <div class="sb-brl ${enter ? 'enter' : ''}">
          <div class="sb-brl-row sb-brl-cpu" style="--d:${-elapsed}ms">
            <span class="sb-brl-place" aria-hidden="true"></span>
            <div class="sb-brl-main">
              <div><b class="sb-brl-name">Računar</b></div>
              <div class="sb-brl-expr">${esc(solText)}</div>
            </div>
            <div class="sb-brl-val">
              <b>${sol.value}</b>
              <small>${solDiff === 0 ? 'tačno' : `±${solDiff}`}</small>
            </div>
          </div>
          ${order.map((side, i) => row(side, i + 1)).join('')}
        </div>
        ${tie ? '<p class="sb-center sb-muted sb-small">Isti rezultat: bodove dobija domaćin</p>' : ''}
        <p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }

  // -------------------------------------------------------------------------
  // Animacije prelaza (sloj fx iznad igre; ne smetaju ponovnim prikazima)
  // -------------------------------------------------------------------------

  /** Zavjesa prije svake igre (view/shared/curtain.ts). */
  private playIntro(d: Duel) {
    return playCurtain(this.fx, d.stages, d.stage);
  }

  /**
   * Nova runda iste igre: kratka traka „(kruna) Domaćin: ime“ spusti se ispod table,
   * a kruna na tabli poskoči kod novog domaćina.
   */
  private async playHostSwap(d: Duel) {
    const host = hostSide(d.stage);
    const name = host === this.mySide() ? 'ti' : ((host === 'p1' ? d.p1Name : d.p2Name) ?? 'protivnik');
    const el = document.createElement('div');
    el.className = 'sb-hostswap';
    el.innerHTML = `${iconSvg('kruna')} Domaćin: <b>${esc(name)}</b>`;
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

  /**
   * Bodovi runde: zlatna pločica „+N“ iskoči kod reda igrača, leti (s tragom) do njegovog
   * rezultata na tabli, tamo prsnu konfete i rezultat se odbroji do nove vrijednosti.
   * Slagalica ide u koracima: baza (dužina riječi, oba igrača), pa pobjedniku bonus za dužu
   * riječ i bonus prema računaru. Sva tri koraka traju do ~11 s: ako ih produžiš, produži i
   * pregled u bazi (_rijec_reveal_seconds).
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
    // Koraci po igraču: [iznos, natpis]. Moj broj = jedan korak; Slagalica = baza + bonusi.
    const res = d.stageResult;
    const steps = new Map<Side, [number, string][]>();
    for (const s of sides) {
      if (res?.type === 'rijec') {
        const len = (r: RijecPlayerResult) => (r.valid ? r.len : null);
        steps.set(s, [
          [res[s].len, 'baza'],
          ...rijecBonuses(len(res.p1), len(res.p2), res.computer.len, res.host === 'p1', s),
        ]);
      } else {
        steps.set(s, [[gained[s], '']]);
      }
    }
    const shown = new Map<Side, number>(sides.map((s) => [s, target(s) - gained[s]]));
    try {
      await wait(450);
      const count = Math.max(0, ...[...steps.values()].map((x) => x.length));
      for (let k = 0; k < count; k++) {
        const now = sides.filter((s) => steps.get(s)![k]);
        if (!now.length || stale()) continue;
        if (k > 0) await wait(700);
        await Promise.all(
          now.map(async (s, j) => {
            await wait(j * 600);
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

  private async flyOne(
    side: Side,
    gain: number,
    from: number,
    to: number,
    stale: () => boolean,
    label = '',
    /** Odakle let kreće (podrazumijevano: bodovi u redu igrača na prikazu rezultata). */
    srcEl: Element | null = null,
    /** Brži let (Parovi: bodovi za svaki potez, ne smiju kasniti za igrom). */
    fast = false,
  ) {
    const src = srcEl ?? this.root.querySelector(`.sb-res[data-side="${side}"] .sb-points`);
    const dst = this.root.querySelector(`[data-score="${side}"]`);
    if (!src || !dst) {
      if (import.meta.env.DEV) console.warn('flyOne: nema elementa', { side, src: !!src, dst: !!dst });
      return;
    }
    await flyGain({
      host: this.host,
      fx: this.fx,
      src,
      dst,
      gain,
      from,
      to,
      label,
      fast,
      stale,
      scoreEl: () => this.root.querySelector<HTMLElement>(`[data-score="${side}"]`),
      onValue: (v) => this.scoreShow.set(side, v),
    });
  }

  private updateTimer() {
    const d = this.duel;
    if (!d || d.status !== 'playing' || d.deadline === null) return;
    const leftMs = Math.max(0, d.deadline - this.serverNow());
    const secs = Math.ceil(leftMs / 1000);
    const spinning = this.isSpinning(d);
    const playing = d.phase === 'play' && !spinning;
    // Parovi imaju kratak rok po potezu, pa „žuri“ tek pred sam kraj.
    const type = d.stages[d.stage];
    const hurry =
      playing &&
      secs <= (this.skocko.hurrySecs(d) ?? (type === 'kviz' ? 3 : type === 'parovi' ? 4 : type === 'asocijacije' ? 5 : 10));
    const t = this.root.querySelector<HTMLElement>('[data-timer]');
    if (t) {
      t.textContent = playing ? String(secs) : '';
      t.classList.toggle('hurry', hurry);
    }
    const plain = this.root.querySelector<HTMLElement>('[data-timer-plain]');
    if (plain) plain.textContent = `${secs}s`;
    const clock = this.root.querySelector<HTMLElement>('[data-clock]');
    const arc = this.root.querySelector<SVGElement>('[data-clock-arc]');
    if (clock && arc) {
      // Asocijacije: nakon tačnog odgovora rok je kraći (HIT_SECONDS).
      const sd = d.stageData;
      const afterHit = sd?.type === 'asocijacije' && sd.last?.kind === 'guess' && sd.last.ok === true;
      const total =
        d.phase === 'play' && this.kviz.clockTotal(d) !== null
          ? this.kviz.clockTotal(d)!
          : d.phase === 'play' && this.skocko.clockTotal(d) !== null
          ? this.skocko.clockTotal(d)!
          : d.phase === 'play'
          ? afterHit
            ? HIT_SECONDS * 1000
            : playMs(type ?? '')
          : d.phase === 'generate'
            ? generateMs(type)
            : revealMs(d);
      const pct = spinning ? 100 : Math.min(100, (leftMs / total) * 100);
      arc.style.strokeDashoffset = String(100 - pct);
      clock.classList.toggle('reveal', d.phase === 'reveal');
      clock.classList.toggle('generate', d.phase === 'generate');
      clock.classList.toggle('hurry', hurry);
    }
  }
}
