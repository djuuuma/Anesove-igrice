import { doNovogIzazova, kratkiDatum, tekstDoNovog } from '../../../lib/dnevni';
import { iconSvg } from '../../../lib/icons';
import type { DnevniIzazov, GameContext } from '../../types';
import { dnevniKey, jeZavrsen, parseDnevni, serializeDnevni, type DnevniRezultat } from '../logic/dnevni';
import {
  BOARD_SIZE,
  TRAY_SIZE,
  canPlace,
  comboMovesLeft,
  findFullLines,
  fitsAnywhere,
  getShape,
  idx,
  newGame,
  parseRun,
  placePiece,
  serializeRun,
  COMBO_GRACE_MOVES,
  SCORE_SCALE,
  type GameState,
  type MoveResult,
  type SavedRun,
  type Shape,
} from '../logic';
import { CANDY, SKINS, canvasTheme, drawBlock, roundRect, skinColor } from './draw';
import { RecordParty } from './RecordParty';
import { runKey } from '../savedRun';
import { SloziSound } from './sounds';
import logoUrl from '../logo.svg';

const PAD = 16;

interface Layout {
  w: number;
  h: number;
  cell: number;
  boardX: number;
  boardY: number;
  boardPx: number;
  trayY: number;
  trayH: number;
  slotW: number;
  trayCell: number;
}

interface Drag {
  trayIndex: number;
  pointerId: number;
  touch: boolean;
  px: number;
  py: number;
  t0: number;
  /** Ciljna pozicija na tabli ako je potez dozvoljen. */
  target: { row: number; col: number } | null;
  /** Polja koja bi se obrisala ovim potezom. */
  clearing: Set<number>;
}

interface Pop {
  row: number;
  col: number;
  color: number;
  t0: number;
  delay: number;
}

interface Particle {
  x: number; // u jedinicama polja, relativno od table
  y: number;
  vx: number;
  vy: number;
  color: number;
  t0: number;
  life: number;
  r: number;
}

interface FloatText {
  x: number; // u jedinicama polja
  y: number;
  text: string;
  t0: number;
  size: number;
  color: string;
}

/**
 * Lokalni rekord se pamti posebno za svakog igrača (i za gosta).
 * Ključ `slozi.best5.*` čuva bodove nakon množenja sa SCORE_SCALE; stari `slozi.best.*`
 * se pri prvom čitanju pomnoži i prepiše u novi ključ.
 */
const bestKey = (playerId: string | null) => `slozi.best5.${playerId ?? 'gost'}`;
const oldBestKey = (playerId: string | null) => `slozi.best.${playerId ?? 'gost'}`;

function readLocalBest(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

/** Rekord iz novog ključa; ako ga nema, pomnoženi stari rekord (jednom se prepiše). */
function readScaledLocalBest(playerId: string | null): number {
  const key = bestKey(playerId);
  try {
    if (localStorage.getItem(key) !== null) return readLocalBest(key);
  } catch {
    return 0;
  }
  const scaled = readLocalBest(oldBestKey(playerId)) * SCORE_SCALE;
  if (scaled > 0) writeLocalBest(key, scaled);
  return scaled;
}

function writeLocalBest(key: string, v: number) {
  try {
    localStorage.setItem(key, String(v));
  } catch {
    /* privatni prozor i sl. */
  }
}

/** Trenutni stil blokova se pamti na uređaju (zarađuje se čistom tablom). */
const SKIN_KEY = 'slozi.skin';

function readSkin(): number {
  try {
    const v = Number(localStorage.getItem(SKIN_KEY));
    return Number.isInteger(v) && v >= 0 && v < SKINS.length ? v : 0;
  } catch {
    return 0;
  }
}

function writeSkin(v: number) {
  try {
    localStorage.setItem(SKIN_KEY, String(v));
  } catch {
    // privatni režim / pun disk — stil samo neće ostati zapamćen
  }
}

/** Promjena stila: blokovi se „okrenu“ (kao karta) jedan za drugim, a preko table pređe sjaj. */
interface SkinFx {
  from: number;
  to: number;
  t0: number;
}
/** Trajanje okretanja jednog bloka i sjaja preko table (ms). */
const SKIN_FLIP_MS = 320;
const SKIN_SWEEP_MS = 900;

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRun(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* privatni prozor, puna memorija i sl. — partija se tad samo ne pamti */
  }
}

/** Postavka launchera; postavlja je SloziApp pri pokretanju. */
let vibrationOn = true;

function vibrate(pattern: number | number[]) {
  if (!vibrationOn) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* nije podržano */
  }
}

/** Combo vibracija: više i jačih trzaja što je combo veći. */
function comboVibration(combo: number): number[] {
  const pulses = Math.min(combo, 5);
  const len = Math.min(25 + combo * 5, 60);
  const pattern: number[] = [];
  for (let i = 0; i < pulses; i++) pattern.push(len, 35);
  pattern.pop();
  return pattern;
}

const prefersReducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/** Kockica koja otpada s table na kraju igre (jedinice polja, relativno od table). */
interface Falling {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vr: number;
  color: number;
  delay: number;
}

/** Tok kraja igre: ladica „ne staje“ → blokovi padaju → kartica s brojanjem. */
interface Over {
  t0: number;
  phase: 'stuck' | 'fall' | 'card';
  fallT0: number;
  score: number;
  isRecord: boolean;
  /** Rekord prije ove partije. */
  prevBest: number;
}

/** Trajanje faza kraja igre (ms). */
const STUCK_MS = 750;
const FALL_MS = 950;
const COUNT_MS = 900;
const BUTTON_LOCK_MS = 600;
/** Kod rekorda brojanje traje duže — rezultat se „utrkuje“ sa starim rekordom. */
const RECORD_COUNT_MS = 2000;

/** Kruna za novi rekord, složena od blokova: # = zlatni blok, slova = dragulji. */
const CROWN = ['R..B..G', '#.###.#', '#######', '#R#B#G#'];
const CROWN_GEMS: Readonly<Record<string, string>> = { R: '#ff2e63', B: '#2f9bff', G: '#1fdc8a' };
/** Razmak između dolazaka blokova krune i let jednog bloka (ms). */
const CROWN_STEP_MS = 34;
const CROWN_FLY_MS = 420;
/** Gravitacija za blokove koji padaju (polja/s²). */
const FALL_G = 38;

interface Shake {
  t0: number;
  dur: number;
  /** Najveći pomak u pikselima. */
  amp: number;
  /** 'x' = lijevo-desno (kraj igre), 'xy' = kratki udar u svim smjerovima (combo). */
  mode: 'x' | 'xy';
}

/**
 * Uvod „Veliki prasak“ pri ulasku u igru: logo se nadima i trese, pa pukne (talas + konfete),
 * a polja table iskaču od sredine prema ivicama. Dodir bilo gdje ga preskače.
 */
interface Intro {
  t0: number;
  /** Trenutak eksplozije (performance.now). */
  boom: number;
  timers: number[];
}
/** Koliko traje nadimanje loga do eksplozije (ms). */
const INTRO_BOOM_MS = 1220;
/** Polja table: početak, kašnjenje po jedinici udaljenosti od sredine, trajanje (ms). */
const INTRO_CELL_DELAY = 80;
const INTRO_CELL_STEP = 70;
const INTRO_CELL_MS = 420;
/** Uvod je gotov ovoliko nakon eksplozije (zadnja polja su u uglovima). */
const INTRO_AFTER_BOOM_MS =
  INTRO_CELL_DELAY + Math.ceil(Math.hypot(3.5, 3.5) * INTRO_CELL_STEP) + INTRO_CELL_MS;
const INTRO_SPARK_COLORS = ['#ffd23f', '#ff2e63', '#1fdc8a', '#2f7bff', '#ffffff'];

const easeOutBack = (t: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

export class SloziApp {
  private root: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private scoreEl: HTMLElement;
  private bestEl: HTMLElement;
  private comboEl: HTMLElement;
  private newGameBtn: HTMLButtonElement;
  private overlay: HTMLElement;

  private state!: GameState;
  /** Odigrano vrijeme prije trenutnog otvaranja (iz sačuvane partije). */
  private activeMs = 0;
  /** Kad je počelo trenutno neprekinuto igranje; null dok je aplikacija u pozadini. */
  private activeSince: number | null = null;
  private best: number;
  private bestKey: string;
  private runKey: string;
  private bestAtStart = 0;
  private ended = false;
  private shownScore = 0;
  /**
   * Dnevni izazov (null = obična partija): početak iz seeda dana, jedan pokušaj, „Kraj“ umjesto
   * „Nova igra“. Rezultat ide na dnevnu listu, ne u rekorde (docs/plan-dnevni-izazov.md).
   */
  private readonly izazov: DnevniIzazov | null;

  private layout!: Layout;
  private dpr = 1;
  private drag: Drag | null = null;
  private pops: Pop[] = [];
  private particles: Particle[] = [];
  private floats: FloatText[] = [];
  private trayAnimT0 = 0;
  private shake: Shake | null = null;

  private raf = 0;
  private ro: ResizeObserver;
  private over: Over | null = null;
  private falling: Falling[] = [];
  private overTimers: number[] = [];
  private countRaf = 0;
  /** Završava trenutni korak kartice (brojanje ili slaganje krune) kad igrač dodirne ekran. */
  private skipStep: (() => void) | null = null;
  private party: RecordParty | null = null;
  private sound: SloziSound;
  private intro: Intro | null = null;
  private skin = readSkin();
  private skinFx: SkinFx | null = null;
  /** Vrijeme trenutnog kadra (za crtanje blokova usred promjene stila). */
  private now = 0;
  private fx: HTMLDivElement;

  constructor(
    container: HTMLElement,
    private ctx: GameContext,
  ) {
    this.bestKey = bestKey(ctx.playerId);
    this.izazov = ctx.dnevni?.igra === 'slozi' ? ctx.dnevni : null;
    this.runKey = this.izazov ? dnevniKey(ctx.playerId) : runKey(ctx.playerId);
    this.sound = new SloziSound(ctx.soundOn);
    vibrationOn = ctx.vibrationOn;
    this.best = Math.max(ctx.bestScore ?? 0, readScaledLocalBest(ctx.playerId));

    this.root = document.createElement('div');
    this.root.className = 'slozi';
    this.root.innerHTML = `
      <div class="slozi-hud">
        <div class="slozi-stat">
          <span class="slozi-label">${this.izazov ? 'Izazov' : 'Rekord'}</span><span class="slozi-best">0</span>
          ${
            this.izazov
              ? '<button type="button" class="slozi-new" aria-label="Završi izazov" hidden>Kraj</button>'
              : `<button type="button" class="slozi-new" hidden>${iconSvg('nova')} Nova igra</button>`
          }
        </div>
        <div class="slozi-score">0</div>
        <div class="slozi-combo" aria-live="polite"></div>
      </div>
      <div class="slozi-stage"><canvas></canvas><div class="slozi-fx" aria-hidden="true"></div></div>
      <div class="slozi-over" hidden></div>
    `;
    container.appendChild(this.root);

    this.canvas = this.root.querySelector('canvas')!;
    this.g = this.canvas.getContext('2d')!;
    this.scoreEl = this.root.querySelector('.slozi-score')!;
    this.bestEl = this.root.querySelector('.slozi-best')!;
    this.comboEl = this.root.querySelector('.slozi-combo')!;
    this.newGameBtn = this.root.querySelector('.slozi-new')!;
    this.newGameBtn.addEventListener('click', () => this.confirmNewGame());
    this.overlay = this.root.querySelector('.slozi-over')!;
    this.fx = this.root.querySelector('.slozi-fx')!;

    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onCancel);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.root.querySelector('.slozi-stage')!);

    document.addEventListener('visibilitychange', this.onVisibility);

    const played = this.playedChallenge();
    const saved = played ? null : this.readSaved();
    if (played) this.showPlayed(played);
    else if (saved) this.resumeRound(saved);
    else this.startRound();
    this.resize();
    if (!played) this.startIntro();
    if (this.izazov && !played && !saved) {
      // Varijanta A iz plana: isti seed, pa svi dobiju isti prvi set; kasnije zavisi od table.
      const at = this.intro ? this.intro.boom + INTRO_AFTER_BOOM_MS : performance.now() + 300;
      this.floats.push({ x: 4, y: 4.4, text: 'Svi kreću od istih komada', t0: at, size: 0.5, color: canvasTheme().ink });
    }
    // Samo u razvoju: pristup iz konzole radi testiranja (window.__slozi.debugSetState(...)).
    if (import.meta.env.DEV) (window as unknown as { __slozi?: SloziApp }).__slozi = this;
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Samo za razvoj: postavi proizvoljno stanje partije. */
  debugSetState(patch: Partial<GameState>) {
    this.state = { ...this.state, ...patch };
    this.updateHud();
  }

  destroy() {
    this.saveRun(); // zapamti i vrijeme odigrano od zadnjeg poteza
    document.removeEventListener('visibilitychange', this.onVisibility);
    cancelAnimationFrame(this.raf);
    this.clearOverTimers();
    this.finishIntro();
    this.ro.disconnect();
    this.sound.destroy();
    this.root.remove();
  }

  // ---------- Partija ----------

  private startRound() {
    this.storeRun(null);
    if (this.izazov) this.beginRound(newGame(this.izazov.seed), 0, 0);
    else this.beginRound(newGame(), 0, this.best);
  }

  /** Partija u toku za nastavak; u izazovu samo današnji pokušaj s podjelom dana. */
  private readSaved(): SavedRun | null {
    const raw = readRaw(this.runKey);
    if (!this.izazov) return parseRun(raw);
    const z = parseDnevni(raw, this.izazov.dan);
    if (!z || jeZavrsen(z)) return null;
    const run = parseRun(z.run);
    return run && run.state.seed === this.izazov.seed ? run : null;
  }

  /** Sačuvaj (null = obriši) partiju u toku; u izazovu kao pokušaj dana. Završen pokušaj ostaje. */
  private storeRun(value: string | null) {
    if (!this.izazov) writeRun(this.runKey, value);
    else if (value !== null) writeRun(this.runKey, serializeDnevni({ dan: this.izazov.dan, run: value }));
    else if (!jeZavrsen(parseDnevni(readRaw(this.runKey), this.izazov.dan))) writeRun(this.runKey, null);
  }

  /** Rezultat današnjeg izazova ako je već odigran. */
  private playedChallenge(): DnevniRezultat | null {
    if (!this.izazov) return null;
    const z = parseDnevni(readRaw(this.runKey), this.izazov.dan);
    return jeZavrsen(z) ? z : null;
  }

  /** Poruka na kartici izazova: lista i vrijeme do novog izazova. */
  private challengeNote() {
    const lista = this.ctx.playerId ? 'Rezultat je na dnevnoj listi.' : 'Prijavi se da uđeš na dnevnu listu.';
    return `${lista} <span class="slozi-nowrap">${tekstDoNovog(doNovogIzazova())}.</span>`;
  }

  /** Izazov je danas već odigran: tabla dana bez poteza (zaključana) i kartica s rezultatom. */
  private showPlayed(z: DnevniRezultat) {
    const izazov = this.izazov!;
    this.beginRound({ ...newGame(izazov.seed), score: z.score }, z.durationMs, 0);
    this.ended = true;
    this.activeSince = null;
    this.shownScore = z.score;
    this.scoreEl.textContent = String(z.score);
    this.updateHud();
    this.overlay.innerHTML = `
      <div class="slozi-over-card">
        <p class="slozi-kicker">Dnevni izazov · ${kratkiDatum(izazov.dan)}</p>
        <h2>Izazov je odigran</h2>
        <div class="slozi-over-score">${z.score}</div>
        <p>${this.challengeNote()}</p>
        <button type="button" class="slozi-btn slozi-btn-main" data-act="exit">Nazad</button>
      </div>`;
    this.overlay.hidden = false;
    this.overlay.querySelector('[data-act="exit"]')!.addEventListener('click', () => this.ctx.onExit());
  }

  /** Nastavi partiju sačuvanu na uređaju, tačno tamo gdje je stala. */
  private resumeRound(run: SavedRun) {
    this.beginRound(run.state, run.activeMs, Math.min(run.bestAtStart, this.best));
    // Bez „punjenja“ brojača od nule — rezultat se odmah vidi.
    this.shownScore = run.state.score;
    this.scoreEl.textContent = String(run.state.score);
  }

  private beginRound(state: GameState, activeMs: number, bestAtStart: number) {
    this.state = state;
    this.activeMs = activeMs;
    this.activeSince = document.hidden ? null : performance.now();
    this.ended = false;
    this.bestAtStart = bestAtStart;
    this.shownScore = 0;
    this.scoreEl.textContent = '0';
    this.shake = null;
    this.clearOverTimers();
    this.over = null;
    this.falling = [];
    this.pops = [];
    this.particles = [];
    this.floats = [];
    this.drag = null;
    this.trayAnimT0 = performance.now();
    this.overlay.hidden = true;
    this.overlay.innerHTML = '';
    this.updateHud();
  }

  private applyMove(res: MoveResult, row: number, col: number, shape: Shape, placedColor: number) {
    const now = performance.now();
    const prev = this.state;
    this.state = res.state;

    // Animacija brisanja: kockice iskaču redom od mjesta postavljanja
    const centerR = row + shape.height / 2;
    const centerC = col + shape.width / 2;
    const cleared = new Set<number>();
    for (const r of res.clearedRows) for (let c = 0; c < BOARD_SIZE; c++) cleared.add(idx(r, c));
    for (const c of res.clearedCols) for (let r = 0; r < BOARD_SIZE; r++) cleared.add(idx(r, c));
    // Boja: ono što je bilo na tabli + upravo postavljeni komad
    for (const i of cleared) {
      const r = Math.floor(i / BOARD_SIZE);
      const c = i % BOARD_SIZE;
      const inShape = shape.cells.some(([sr, sc]) => sr + row === r && sc + col === c);
      const color = inShape ? placedColor : prev.board[i];
      const dist = Math.hypot(r + 0.5 - centerR, c + 0.5 - centerC);
      this.pops.push({ row: r, col: c, color, t0: now, delay: dist * 28 });
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.5 + Math.random() * 3;
        this.particles.push({
          x: c + 0.5,
          y: r + 0.5,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 2,
          color,
          t0: now + dist * 28,
          life: 600 + Math.random() * 300,
          r: 0.08 + Math.random() * 0.08,
        });
      }
    }

    // Leteći tekst
    const fx = col + shape.width / 2;
    const fy = row + shape.height / 2;
    this.floats.push({ x: fx, y: fy, text: `+${res.points}`, t0: now, size: 0.7, color: canvasTheme().ink });
    if (res.clearedRows.length + res.clearedCols.length > 0) {
      const lines = res.clearedRows.length + res.clearedCols.length;
      const msg =
        res.state.combo >= 2 ? `Combo ×${res.state.combo}!` : lines >= 3 ? 'Super!' : lines === 2 ? 'Bravo!' : '';
      if (msg) this.floats.push({ x: 4, y: 3.4, text: msg, t0: now + 80, size: 1.1, color: CANDY[1] });
      if (res.state.combo >= 2) {
        // značka „Lančana reakcija“ (baza prima najviše 30)
        this.ctx.onAchievement('slozi.kombo', Math.min(res.state.combo, 30));
        vibrate(comboVibration(res.state.combo));
        this.startShake({
          t0: now,
          dur: 260 + Math.min(res.state.combo, 8) * 15,
          amp: Math.min(2 + res.state.combo * 0.8 + (lines - 1) * 0.8, 8),
          mode: 'xy',
        });
        this.sound.combo(res.state.combo, lines);
      } else {
        vibrate(lines >= 2 ? [20, 30, 30] : 25);
        this.sound.clear(lines);
      }
    } else {
      vibrate(8);
      this.sound.place();
    }
    if (res.perfectClear) {
      this.ctx.onAchievement('slozi.cista-tabla'); // značka „Prvi prasak“
      this.floats.push({ x: 4, y: 4.6, text: `Čista tabla! +${res.perfectBonus}`, t0: now + 200, size: 0.9, color: CANDY[4] });
      this.sound.perfect();
      this.changeSkin(now + 450);
    }
    if (res.comboLost) {
      this.floats.push({ x: 4, y: 3.6, text: 'Combo izgubljen', t0: now, size: 0.7, color: '#b08a98' });
      this.sound.comboLost();
    }
    if (res.refilled) {
      this.trayAnimT0 = now;
      if (!this.state.gameOver) this.sound.refill();
    }

    // Izazov ne ulazi u obične rekorde.
    if (!this.izazov && this.state.score > this.best) {
      this.best = this.state.score;
      writeLocalBest(this.bestKey, this.best);
    }
    this.updateHud();

    if (this.state.gameOver) this.endRound();
    else this.saveRun();
  }

  /** Ukupno vrijeme stvarnog igranja ove partije. */
  private playedMs(): number {
    const running = this.activeSince === null ? 0 : performance.now() - this.activeSince;
    return Math.round(this.activeMs + running);
  }

  /** Upiši partiju u toku na uređaj (prazna partija se ne pamti). */
  private saveRun() {
    if (this.ended || this.state.moves === 0) return;
    this.storeRun(serializeRun({ state: this.state, activeMs: this.playedMs(), bestAtStart: this.bestAtStart }));
  }

  /** Dok je aplikacija u pozadini, vrijeme igranja stoji. */
  private onVisibility = () => {
    if (document.hidden) {
      if (this.activeSince !== null) {
        this.activeMs += performance.now() - this.activeSince;
        this.activeSince = null;
      }
      this.saveRun(); // iOS može ugasiti aplikaciju bez upozorenja
    } else if (this.activeSince === null) {
      this.activeSince = performance.now();
    }
  };

  /**
   * „Nova igra“ usred partije: trenutni rezultat se računa kao završena partija. U izazovu je to
   * „Kraj“: pokušaj se zaključuje s trenutnim bodovima.
   */
  private confirmNewGame() {
    if (this.ended || this.state.moves === 0) return;
    this.drag = null;
    const note = this.izazov
      ? 'Pokušaj se zaključuje s ovim bodovima. Izazov se igra jednom dnevno.'
      : this.ctx.playerId
        ? 'Ova partija se završava i rezultat se upisuje na rang-listu.'
        : 'Ova partija se završava.';
    this.overlay.innerHTML = `
      <div class="slozi-over-card">
        <h2>${this.izazov ? 'Završiti izazov?' : 'Nova igra?'}</h2>
        <div class="slozi-over-score">${this.state.score}</div>
        <p class="slozi-over-note">${note}</p>
        <button type="button" class="slozi-btn slozi-btn-main" data-act="new">${this.izazov ? 'Završi izazov' : 'Nova igra'}</button>
        <button type="button" class="slozi-btn" data-act="keep">${this.izazov ? 'Igraj dalje' : 'Nastavi ovu'}</button>
      </div>`;
    this.overlay.hidden = false;
    this.overlay.querySelector('[data-act="keep"]')!.addEventListener('click', () => {
      this.overlay.hidden = true;
      this.overlay.innerHTML = '';
    });
    this.overlay.querySelector('[data-act="new"]')!.addEventListener('click', () => {
      if (this.izazov) {
        this.endChallenge();
        return;
      }
      this.finishRound();
      this.startRound();
    });
  }

  /** „Kraj“ u izazovu: blokovi otpadnu s table, pa kartica izazova (bez „ovi ne stanu“). */
  private endChallenge() {
    const { score } = this.finishRound();
    this.overlay.hidden = true;
    this.overlay.innerHTML = '';
    this.drag = null;
    this.over = { t0: performance.now(), phase: 'stuck', fallT0: 0, score, isRecord: false, prevBest: 0 };
    this.startFall();
    this.overTimers.push(window.setTimeout(() => this.showOverCard(), FALL_MS));
    this.root.addEventListener('pointerdown', this.onOverSkip);
  }

  /**
   * Zaključi partiju: obriši je s uređaja i javi rezultat launcheru. Pokušaj izazova ostaje
   * zapisan kao rezultat dana i ide na dnevnu listu (`dnevni`), ne u rekorde.
   */
  private finishRound(): { score: number; isRecord: boolean } {
    this.ended = true;
    this.storeRun(null);
    const score = this.state.score;
    const durationMs = this.playedMs();
    const dan = this.izazov?.dan;
    if (dan) writeRun(this.runKey, serializeDnevni({ dan, score, durationMs }));
    const isRecord = !dan && score > this.bestAtStart && score > 0;
    try {
      this.ctx.onGameOver(dan ? { score, durationMs, dnevni: dan } : { score, durationMs });
    } catch (e) {
      console.error(e);
    }
    return { score, isRecord };
  }

  /**
   * Kraj igre u tri faze (dodir bilo gdje preskače na karticu):
   * 1) komadi u ladici trepere crveno — „ovi ne stanu“,
   * 2) blokovi otpadaju s table,
   * 3) kartica: rezultat se izbroji; novi rekord dobije krunu i vatromet (vidi recordFinale).
   */
  private endRound() {
    const prevBest = this.bestAtStart;
    const { score, isRecord } = this.finishRound();
    this.over = { t0: performance.now(), phase: 'stuck', fallT0: 0, score, isRecord, prevBest };
    this.drag = null;
    vibrate([30, 50, 30]);
    this.sound.stuck();
    this.overTimers.push(
      window.setTimeout(() => this.startFall(), STUCK_MS),
      window.setTimeout(() => this.showOverCard(), STUCK_MS + FALL_MS),
    );
    this.root.addEventListener('pointerdown', this.onOverSkip);
  }

  private clearOverTimers() {
    this.overTimers.forEach((t) => clearTimeout(t));
    this.overTimers = [];
    cancelAnimationFrame(this.countRaf);
    this.skipStep = null;
    this.party?.destroy();
    this.party = null;
    this.overlay.classList.remove('is-party');
    this.root.removeEventListener('pointerdown', this.onOverSkip);
  }

  /** Dodir preskače trenutni korak; kad je slavlje počelo, pali novi vatromet. */
  private onOverSkip = (e: PointerEvent) => {
    const ov = this.over;
    if (!ov) return;
    if (ov.phase !== 'card') {
      e.preventDefault();
      this.overTimers.forEach((t) => clearTimeout(t));
      this.overTimers = [];
      if (!ov.fallT0) this.startFall(true);
      this.showOverCard();
    } else if (!(e.target as HTMLElement).closest('button')) {
      if (this.skipStep) this.skipStep();
      else if (this.party) {
        this.party.burstAt(e.clientX, e.clientY);
        vibrate(15);
      }
    }
  };

  private startFall(quiet = false) {
    const ov = this.over;
    if (!ov || ov.fallT0) return;
    const now = performance.now();
    ov.phase = 'fall';
    ov.fallT0 = now;
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const v = this.state.board[idx(r, c)];
        if (!v) continue;
        this.falling.push({
          x: c,
          y: r,
          vx: (Math.random() - 0.5) * 3,
          vy: -2 - Math.random() * 3,
          vr: (Math.random() - 0.5) * 8,
          color: v,
          // Donji redovi krenu prvi, uz malo slučajnosti
          delay: (BOARD_SIZE - 1 - r) * 45 + Math.random() * 140,
        });
      }
    }
    if (!quiet) {
      this.sound.fall();
      vibrate(35);
      this.startShake({ t0: now, dur: 300, amp: 4, mode: 'xy' }, true);
    }
  }

  private showOverCard() {
    const ov = this.over;
    if (!ov || ov.phase === 'card') return;
    ov.phase = 'card';
    const { score, isRecord, prevBest } = ov;

    const close = !isRecord && prevBest > 0 && score >= prevBest * 0.6;
    const note = close ? `Još ${prevBest - score} do rekorda` : `Rekord: ${this.best}`;
    const race =
      prevBest > 0
        ? `<div class="slozi-race" style="--mark: ${(prevBest / score) * 100}%">
             <div class="slozi-race-track"><i></i><b></b></div>
             <span>Stari rekord: ${prevBest}</span>
           </div>`
        : '';

    const izazov = this.izazov;
    this.overlay.innerHTML = `
      <div class="slozi-over-card ${isRecord ? 'slozi-record' : ''}">
        ${isRecord ? '<div class="slozi-crown" aria-hidden="true"></div>' : ''}
        ${izazov ? `<p class="slozi-kicker">Dnevni izazov · ${kratkiDatum(izazov.dan)}</p>` : ''}
        <h2>Kraj igre</h2>
        <div class="slozi-over-score">0</div>
        ${
          isRecord
            ? `${race}<div class="slozi-gain">${this.recordPraise(score, prevBest)}</div>`
            : izazov
              ? `<p data-note hidden>${this.challengeNote()}</p>`
              : `<p class="${close ? 'slozi-over-close' : ''}" data-note hidden>${note}</p>`
        }
        ${izazov ? '' : '<button type="button" class="slozi-btn slozi-btn-main" data-act="again" disabled>Igraj ponovo</button>'}
        <button type="button" class="slozi-btn${izazov ? ' slozi-btn-main' : ''}" data-act="exit" disabled>Nazad</button>
      </div>`;
    this.overlay.hidden = false;
    const card = this.overlay.querySelector<HTMLElement>('.slozi-over-card')!;
    const scoreEl = card.querySelector<HTMLElement>('.slozi-over-score')!;
    const raceEl = card.querySelector<HTMLElement>('.slozi-race');
    const buttons = card.querySelectorAll<HTMLButtonElement>('button');
    card.querySelector('[data-act="again"]')?.addEventListener('click', () => this.startRound());
    card.querySelector('[data-act="exit"]')!.addEventListener('click', () => this.ctx.onExit());

    // Zaštita od slučajnog dodira: dugmad rade tek malo kasnije
    this.overTimers.push(window.setTimeout(() => buttons.forEach((b) => (b.disabled = false)), BUTTON_LOCK_MS));

    const show = (value: number) => {
      scoreEl.textContent = String(value);
      if (!raceEl) return;
      raceEl.style.setProperty('--fill', String(value / score));
      // Trenutak kad je stari rekord pretečen
      if (value > prevBest && !raceEl.classList.contains('is-passed')) {
        raceEl.classList.add('is-passed');
        this.sound.recordPassed();
        vibrate([20, 30, 40]);
      }
    };

    const finish = () => {
      cancelAnimationFrame(this.countRaf);
      this.skipStep = null;
      show(score);
      if (isRecord) {
        this.recordFinale(card);
      } else {
        card.querySelector<HTMLElement>('[data-note]')!.hidden = false;
        this.sound.gameOver();
      }
    };
    this.skipStep = finish;

    if (score <= 0) {
      finish();
      return;
    }
    const duration = isRecord ? RECORD_COUNT_MS : COUNT_MS;
    const t0 = performance.now();
    let lastTick = 0;
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / duration));
      const eased = 1 - Math.pow(1 - p, 3);
      show(Math.round(score * eased));
      if (now - lastTick > 75 && p < 1) {
        lastTick = now;
        this.sound.tick(eased);
      }
      if (p < 1) this.countRaf = requestAnimationFrame(step);
      else finish();
    };
    this.countRaf = requestAnimationFrame(step);
  }

  /** Pohvala na kartici rekorda — jača što je napredak veći. */
  private recordPraise(score: number, prevBest: number): string {
    if (prevBest <= 0) return 'Tvoj prvi rekord!';
    const gain = score - prevBest;
    const ratio = gain / prevBest;
    const word = ratio >= 0.5 ? 'Nevjerovatno!' : ratio >= 0.15 ? 'Fantastično!' : 'Bravo!';
    return `${word} Bolje za ${gain}`;
  }

  /**
   * Slavlje za novi rekord: blokovi dolete i slože krunu iznad kartice, pa „udar“ —
   * svjetla se ugase, natpis iskoči, krenu zraci, fanfara i vatromet.
   * Dodir tokom slaganja odmah prelazi na udar, a poslije svaki dodir pali vatromet.
   */
  private recordFinale(card: HTMLElement) {
    const calm = prefersReducedMotion();
    const crown = card.querySelector<HTMLElement>('.slozi-crown')!;
    const blocks = this.buildCrown(crown);
    const timers: number[] = [];

    const slam = () => {
      timers.forEach((t) => clearTimeout(t));
      this.skipStep = null;
      blocks.forEach((b) => b.getAnimations().forEach((a) => a.finish()));

      const title = card.querySelector<HTMLElement>('h2')!;
      const text = 'Novi rekord!';
      title.setAttribute('aria-label', text);
      title.innerHTML = [...text]
        .map((ch, i) => `<span aria-hidden="true" style="--i: ${i}">${ch === ' ' ? '&nbsp;' : ch}</span>`)
        .join('');
      const rays = document.createElement('div');
      rays.className = 'slozi-rays';
      this.overlay.prepend(rays);
      this.overlay.classList.add('is-party');
      card.classList.add('is-record');

      this.sound.recordFanfare();
      vibrate([90, 50, 30, 40, 30, 40, 140]);
      if (calm) return;

      crown.animate(
        [
          { transform: 'translateY(0) scale(1)' },
          { transform: 'translateY(-26px) scale(1.5)', offset: 0.35, easing: 'ease-in' },
          { transform: 'translateY(4px) scale(1.12, 0.82)', offset: 0.6 },
          { transform: 'translateY(0) scale(1)' },
        ],
        { duration: 520, easing: 'ease-out' },
      );
      card.animate(
        [0, -7, 7, -5, 4, 0].map((x) => ({ transform: `translate(${x}px, ${Math.abs(x)}px)` })),
        { duration: 380, delay: 300 },
      );
      this.confetti(card);
      this.party = new RecordParty(this.overlay, () => this.sound.firework());
    };

    if (calm) {
      slam();
      return;
    }
    blocks.forEach((block, i) => {
      const delay = i * CROWN_STEP_MS;
      const angle = Math.random() * Math.PI * 2;
      const dx = Math.cos(angle) * 320;
      const dy = Math.sin(angle) * 320;
      block.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) rotate(${Math.random() * 720 - 360}deg) scale(2)`, opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: CROWN_FLY_MS, delay, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'backwards' },
      );
      timers.push(
        window.setTimeout(() => {
          this.sound.crownBlock(i / (blocks.length - 1));
          vibrate(6);
        }, delay + CROWN_FLY_MS),
      );
    });
    timers.push(window.setTimeout(slam, (blocks.length - 1) * CROWN_STEP_MS + CROWN_FLY_MS + 160));
    this.overTimers.push(...timers);
    this.skipStep = slam;
  }

  /** Napravi blokove krune, od dna prema vrhu (tim redom i dolijeću). */
  private buildCrown(crown: HTMLElement): HTMLElement[] {
    const blocks: HTMLElement[] = [];
    for (let r = CROWN.length - 1; r >= 0; r--) {
      [...CROWN[r]].forEach((ch, c) => {
        if (ch === '.') return;
        const block = document.createElement('i');
        block.style.setProperty('--r', String(r));
        block.style.setProperty('--c', String(c));
        if (CROWN_GEMS[ch]) block.style.setProperty('--block', CROWN_GEMS[ch]);
        crown.appendChild(block);
        blocks.push(block);
      });
    }
    return blocks;
  }

  /** Konfete iz kartice (DOM, da budu iznad zamućene pozadine). */
  private confetti(card: HTMLElement) {
    const box = document.createElement('div');
    box.className = 'slozi-confetti';
    for (let i = 0; i < 60; i++) {
      const bit = document.createElement('i');
      const a = Math.random() * Math.PI * 2;
      const d = 110 + Math.random() * 190;
      bit.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      bit.style.setProperty('--dy', `${Math.sin(a) * d - 60}px`);
      bit.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
      bit.style.background = CANDY[1 + (i % (CANDY.length - 1))];
      bit.style.animationDelay = `${Math.random() * 120}ms`;
      box.appendChild(bit);
    }
    card.appendChild(box);
  }

  private updateHud() {
    this.bestEl.textContent = this.izazov ? kratkiDatum(this.izazov.dan) : String(this.best);
    this.newGameBtn.hidden = this.ended || this.state.moves === 0;
    const left = comboMovesLeft(this.state);
    if (this.state.combo > 0) {
      const pips = Array.from(
        { length: COMBO_GRACE_MOVES },
        (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`,
      ).join('');
      this.comboEl.innerHTML = `<span>Combo ×${this.state.combo}</span><span class="slozi-pips">${pips}</span>`;
      this.comboEl.classList.add('active');
    } else {
      this.comboEl.innerHTML = '';
      this.comboEl.classList.remove('active');
    }
  }

  // ---------- Raspored ----------

  private resize() {
    const stage = this.canvas.parentElement!;
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (w === 0 || h === 0) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    const gap = 20;
    // Tabla = 8 polja, ladica ~2.6 polja visine.
    const cell = Math.floor(Math.min((w - PAD * 2) / BOARD_SIZE, (h - PAD * 2 - gap) / 10.6));
    const boardPx = cell * BOARD_SIZE;
    const slotW = (w - PAD * 2) / TRAY_SIZE;
    const trayCell = Math.min(cell * 0.5, slotW / 5.6);
    const trayH = Math.max(trayCell * 5, cell * 2.6);
    const total = boardPx + gap + trayH;
    // Malo iznad sredine, bliže bodovima
    const boardY = Math.max(PAD, Math.floor((h - total) * 0.4));
    this.layout = {
      w,
      h,
      cell,
      boardPx,
      boardX: Math.floor((w - boardPx) / 2),
      boardY,
      trayY: boardY + boardPx + gap,
      trayH,
      slotW,
      trayCell,
    };
  }

  // ---------- Unos ----------

  private point(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private slotAt(x: number, y: number): number {
    const L = this.layout;
    if (y < L.trayY - 12 || y > L.trayY + L.trayH + 24) return -1;
    const i = Math.floor((x - PAD) / L.slotW);
    return i >= 0 && i < TRAY_SIZE ? i : -1;
  }

  private onDown = (e: PointerEvent) => {
    this.sound.unlock();
    // Dodir tokom uvoda samo preskače uvod (vidi onIntroSkip)
    if (this.intro) return;
    if (this.ended || this.drag) return;
    const { x, y } = this.point(e);
    const i = this.slotAt(x, y);
    if (i < 0 || !this.state.tray[i]) return;
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = {
      trayIndex: i,
      pointerId: e.pointerId,
      touch: e.pointerType !== 'mouse',
      px: x,
      py: y,
      t0: performance.now(),
      target: null,
      clearing: new Set(),
    };
    this.updateTarget();
    vibrate(5);
    this.sound.pickUp();
  };

  private onMove = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    const { x, y } = this.point(e);
    this.drag.px = x;
    this.drag.py = y;
    this.updateTarget();
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    this.drag = null;
    if (!d.target) {
      this.sound.dropBack();
      return;
    }
    const piece = this.state.tray[d.trayIndex]!;
    const shape = getShape(piece.shapeId);
    const res = placePiece(this.state, d.trayIndex, d.target.row, d.target.col);
    if (res) this.applyMove(res, d.target.row, d.target.col, shape, piece.color);
  };

  private onCancel = (e: PointerEvent) => {
    if (this.drag && e.pointerId === this.drag.pointerId) this.drag = null;
  };

  /** Gornji lijevi ugao komada koji se vuče, u pikselima. */
  private dragOrigin(d: Drag, shape: Shape, cell: number) {
    const w = shape.width * cell;
    const h = shape.height * cell;
    const x = d.px - w / 2;
    // Na dodir komad lebdi iznad prsta da ga prst ne zaklanja.
    const y = d.touch ? d.py - h - cell * 1.1 : d.py - h / 2;
    return { x, y };
  }

  private updateTarget() {
    const d = this.drag!;
    const L = this.layout;
    const piece = this.state.tray[d.trayIndex]!;
    const shape = getShape(piece.shapeId);
    const o = this.dragOrigin(d, shape, L.cell);
    const col = Math.round((o.x - L.boardX) / L.cell);
    const row = Math.round((o.y - L.boardY) / L.cell);
    const prevKey = d.target ? `${d.target.row},${d.target.col}` : '';
    if (canPlace(this.state.board, shape, row, col)) {
      d.target = { row, col };
      if (prevKey !== `${row},${col}`) {
        const b = [...this.state.board];
        for (const [r, c] of shape.cells) b[idx(row + r, col + c)] = piece.color;
        const { rows, cols } = findFullLines(b);
        d.clearing = new Set();
        for (const r of rows) for (let c = 0; c < BOARD_SIZE; c++) d.clearing.add(idx(r, c));
        for (const c of cols) for (let r = 0; r < BOARD_SIZE; r++) d.clearing.add(idx(r, c));
      }
    } else {
      d.target = null;
      d.clearing = new Set();
    }
  }

  // ---------- Uvod „Veliki prasak“ ----------

  private startIntro() {
    if (prefersReducedMotion()) return;
    const now = performance.now();
    const boom = now + INTRO_BOOM_MS;
    this.intro = { t0: now, boom, timers: [] };
    // Ladica „iskoči“ (postojeća animacija) malo poslije eksplozije
    this.trayAnimT0 = boom + 450;
    this.root.classList.add('slozi-intro');
    this.root.addEventListener('pointerdown', this.onIntroSkip, true);

    const { x, y } = this.boardCenter();
    const logo = document.createElement('img');
    logo.className = 'slozi-fx-logo';
    logo.src = logoUrl;
    logo.alt = '';
    logo.style.left = `${x}px`;
    logo.style.top = `${y}px`;
    this.fx.appendChild(logo);
    logo.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0) rotate(-30deg)' },
        { transform: 'translate(-50%, -50%) scale(1.1) rotate(6deg)', offset: 0.25 },
        { transform: 'translate(-50%, -50%) scale(1) rotate(0)', offset: 0.35 },
        { transform: 'translate(-50%, -50%) scale(1.05) rotate(-4deg)', offset: 0.5 },
        { transform: 'translate(-50%, -50%) scale(1.12) rotate(5deg)', offset: 0.62 },
        { transform: 'translate(-50%, -50%) scale(1.2) rotate(-6deg)', offset: 0.74 },
        { transform: 'translate(-50%, -50%) scale(1.32) rotate(7deg)', offset: 0.86 },
        { transform: 'translate(-50%, -50%) scale(1.5) rotate(0)', offset: 0.95 },
        { transform: 'translate(-50%, -50%) scale(2.2)', opacity: 0 },
      ],
      { duration: INTRO_BOOM_MS + 80, easing: 'ease-in-out', fill: 'forwards' },
    );
    this.sound.unlock();
    this.sound.introBuild();

    this.intro.timers.push(
      window.setTimeout(() => this.introBoom(), INTRO_BOOM_MS),
      window.setTimeout(() => this.finishIntro(), INTRO_BOOM_MS + INTRO_AFTER_BOOM_MS),
    );
  }

  /** Centar table u pikselima pozornice (otprilike, ako raspored još nije izračunat). */
  private boardCenter(): { x: number; y: number } {
    const L = this.layout;
    if (L) return { x: L.boardX + L.boardPx / 2, y: L.boardY + L.boardPx / 2 };
    const stage = this.canvas.parentElement!;
    return { x: stage.clientWidth / 2, y: stage.clientHeight * 0.4 };
  }

  private introBoom() {
    const { x, y } = this.boardCenter();
    const ring = document.createElement('div');
    ring.className = 'slozi-fx-ring';
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    this.fx.appendChild(ring);
    ring.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.03)', opacity: 1, borderWidth: '14px' },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0, borderWidth: '2px' },
      ],
      { duration: 650, easing: 'ease-out', fill: 'forwards' },
    ).onfinish = () => ring.remove();

    const spread = Math.min(this.layout?.boardPx ?? 300, 420) * 0.8;
    for (let i = 0; i < 40; i++) {
      const s = document.createElement('i');
      s.className = 'slozi-fx-spark';
      const size = 11 * (0.6 + Math.random() * 0.7);
      s.style.width = s.style.height = `${size}px`;
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      s.style.background = INTRO_SPARK_COLORS[i % INTRO_SPARK_COLORS.length];
      this.fx.appendChild(s);
      const ang = Math.random() * Math.PI * 2;
      const d = spread * (0.35 + Math.random() * 0.65);
      const dx = Math.cos(ang) * d;
      const dy = Math.sin(ang) * d + 40;
      s.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1) rotate(0)', opacity: 1 },
          {
            transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.3) rotate(${Math.random() * 600 - 300}deg)`,
            opacity: 0,
          },
        ],
        { duration: 550 + Math.random() * 350, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' },
      ).onfinish = () => s.remove();
    }
    this.sound.introBoom();
    vibrate(35);
  }

  /** Dodir bilo gdje tokom uvoda ga preskače (i ne uzima komad iz ladice). */
  private onIntroSkip = (e: PointerEvent) => {
    if (!this.intro) return;
    e.stopPropagation();
    this.finishIntro();
  };

  private finishIntro() {
    const it = this.intro;
    if (!it) return;
    it.timers.forEach((t) => clearTimeout(t));
    const now = performance.now();
    // Preskočeno prije nego što se ladica pojavila → neka iskoči sad
    if (this.trayAnimT0 > now) this.trayAnimT0 = now;
    this.intro = null;
    this.fx.replaceChildren();
    this.root.classList.remove('slozi-intro');
    this.root.removeEventListener('pointerdown', this.onIntroSkip, true);
  }

  // ---------- Stil blokova ----------

  /** Pređi na sljedeći stil (nagrada za čistu tablu). */
  private changeSkin(t0: number) {
    const from = this.skin;
    const to = (from + 1) % SKINS.length;
    this.skin = to;
    writeSkin(to);
    this.skinFx = prefersReducedMotion() ? null : { from, to, t0 };
    const sk = SKINS[to];
    this.floats.push({ x: 4, y: 5.8, text: `Novi stil: ${sk.name}`, t0: t0 + 250, size: 0.75, color: '#ffd23f' });
    window.setTimeout(() => {
      this.sound.skinChange();
      vibrate([15, 40, 15, 40, 30]);
    }, Math.max(0, t0 - performance.now()));
  }

  /** Stil i horizontalno „okretanje“ bloka u ovom kadru; delay = kašnjenje ovog bloka (ms). */
  private skinAt(delay: number): { skin: number; sx: number } {
    const fx = this.skinFx;
    if (!fx) return { skin: this.skin, sx: 1 };
    const p = (this.now - fx.t0 - delay) / SKIN_FLIP_MS;
    if (p <= 0) return { skin: fx.from, sx: 1 };
    if (p >= 1) return { skin: fx.to, sx: 1 };
    return { skin: p < 0.5 ? fx.from : fx.to, sx: Math.max(0.04, Math.abs(Math.cos(p * Math.PI))) };
  }

  /** Nacrtaj jedan blok u trenutnom stilu (uz okretanje dok se stil mijenja). */
  private block(x: number, y: number, size: number, color: string, delay = 0, raw = false) {
    const { skin, sx } = this.skinAt(delay);
    if (sx === 1) {
      drawBlock(this.g, x, y, size, color, skin, raw);
      return;
    }
    const g = this.g;
    g.save();
    g.translate(x + size / 2, y);
    g.scale(sx, 1);
    drawBlock(g, -size / 2, 0, size, color, skin, raw);
    g.restore();
  }

  /** Sjaj koji pređe preko table i usput pokaže novi stil na praznim poljima. */
  private drawSkinSweep(now: number) {
    const fx = this.skinFx;
    if (!fx) return;
    const t = (now - fx.t0) / SKIN_SWEEP_MS;
    if (t < 0) return;
    const last = (BOARD_SIZE * 2 - 2) * 45 + SKIN_FLIP_MS + 300 * 2;
    if (t >= 1 && now - fx.t0 > last + 600) {
      this.skinFx = null;
      return;
    }
    if (t >= 1) return;
    const g = this.g;
    const { cell, boardX: bx, boardY: by, boardPx } = this.layout;
    // Dijagonalni talas: položaj u jedinicama (red + kolona)
    const front = t * (BOARD_SIZE * 2 + 2) - 1;
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        if (this.state.board[idx(r, c)] !== 0) continue;
        const d = Math.abs(r + c - front);
        if (d > 1.6) continue;
        g.globalAlpha = (1 - d / 1.6) * 0.75;
        drawBlock(g, bx + c * cell, by + r * cell, cell, CANDY[1 + ((r * 3 + c * 5) % (CANDY.length - 1))], fx.to);
      }
    }
    g.globalAlpha = 1;
    // Bijela traka sjaja
    g.save();
    g.beginPath();
    g.rect(bx, by, boardPx, boardPx);
    g.clip();
    const pos = bx - boardPx + t * boardPx * 3;
    const grad = g.createLinearGradient(pos, by, pos + boardPx * 0.5, by + boardPx * 0.5);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(bx, by, boardPx, boardPx);
    g.restore();
  }

  // ---------- Crtanje ----------

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.layout) return;

    // Brojač bodova se "puni" prema stvarnom rezultatu
    const target = this.state.score;
    if (this.shownScore !== target) {
      const diff = target - this.shownScore;
      this.shownScore += Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) * 0.15));
      if ((diff > 0 && this.shownScore > target) || (diff < 0 && this.shownScore < target)) {
        this.shownScore = target;
      }
      this.scoreEl.textContent = String(this.shownScore);
    }

    this.draw(now);
  };

  private draw(now: number) {
    const g = this.g;
    const L = this.layout;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, L.w, L.h);
    this.now = now;

    // Drmanje table (combo i kraj igre); ladica ostaje mirna
    const { x: sx, y: sy } = this.shakeOffset(now);
    g.save();
    g.translate(sx, sy);
    this.drawBoard(now);
    this.drawSkinSweep(now);
    g.restore();

    this.drawTray(now);
    g.save();
    g.translate(sx, sy);
    this.drawEffects(now);
    this.drawFalling(now);
    g.restore();
    if (this.drag) this.drawDragged(now);
  }

  /** force = drmaj i kad je uključeno smanjeno kretanje (kraj igre je ionako blag). */
  private startShake(shake: Shake, force = false) {
    if (!force && prefersReducedMotion()) return;
    // Jači tekući udar se ne prekida slabijim
    if (this.shake && performance.now() - this.shake.t0 < this.shake.dur && this.shake.amp > shake.amp) return;
    this.shake = shake;
  }

  private shakeOffset(now: number): { x: number; y: number } {
    const sh = this.shake;
    if (!sh) return { x: 0, y: 0 };
    const t = (now - sh.t0) / sh.dur;
    if (t >= 1) {
      this.shake = null;
      return { x: 0, y: 0 };
    }
    if (t < 0) return { x: 0, y: 0 };
    const decay = (1 - t) * (1 - t);
    if (sh.mode === 'x') return { x: Math.sin(t * 30) * sh.amp * (1 - t), y: 0 };
    // Combo: kratak "udar" prema dolje + nemirno drmanje koje brzo utihne
    const k = (now - sh.t0) / 1000;
    return {
      x: Math.sin(k * 90) * sh.amp * decay,
      y: (Math.cos(k * 77) * 0.7 + 0.5) * sh.amp * decay,
    };
  }

  private drawBoard(now: number) {
    const g = this.g;
    const L = this.layout;
    const { cell, boardX: bx, boardY: by, boardPx } = L;
    const pad = cell * 0.18;
    const theme = canvasTheme();

    // Uvod: tabla se ne vidi do eksplozije, onda „iskoči“ iz sredine
    const it = this.intro;
    if (it && now < it.boom) return;
    const introT = it ? now - it.boom : Infinity;
    g.save();
    if (introT < INTRO_CELL_MS) {
      const k = introT / INTRO_CELL_MS;
      const s = 0.6 + 0.4 * easeOutBack(k);
      const cx = bx + boardPx / 2;
      const cy = by + boardPx / 2;
      g.globalAlpha = Math.min(1, k * 2);
      g.translate(cx, cy);
      g.scale(s, s);
      g.translate(-cx, -cy);
    }

    g.fillStyle = theme.boardShadow;
    roundRect(g, bx - pad, by - pad + 5, boardPx + pad * 2, boardPx + pad * 2, cell * 0.45);
    g.fill();
    g.fillStyle = theme.board;
    roundRect(g, bx - pad, by - pad, boardPx + pad * 2, boardPx + pad * 2, cell * 0.45);
    g.fill();

    const d = this.drag;
    const dragPiece = d ? this.state.tray[d.trayIndex] : null;
    const ghost = new Set<number>();
    if (d?.target && dragPiece) {
      for (const [r, c] of getShape(dragPiece.shapeId).cells) ghost.add(idx(d.target.row + r, d.target.col + c));
    }
    const pulse = 0.5 + 0.5 * Math.sin(now / 110);

    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        const i = idx(r, c);
        const x = bx + c * cell;
        const y = by + r * cell;
        // Kad blokovi otpadnu, tabla ostaje prazna
        const v = this.over?.fallT0 ? 0 : this.state.board[i];

        // Uvod: polje iskače (malo preko pune veličine) i nakratko zasvijetli bojom bombone
        let flash = 0;
        if (introT < INTRO_AFTER_BOOM_MS) {
          const dist = Math.hypot(r - 3.5, c - 3.5);
          const t = (introT - INTRO_CELL_DELAY - dist * INTRO_CELL_STEP) / INTRO_CELL_MS;
          if (t <= 0) continue;
          if (t < 1) {
            const s = easeOutBack(t);
            flash = 1 - t;
            g.save();
            g.translate(x + cell / 2, y + cell / 2);
            g.scale(s, s);
            g.translate(-(x + cell / 2), -(y + cell / 2));
          }
        }

        g.fillStyle = theme.cell;
        roundRect(g, x + cell * 0.06, y + cell * 0.06, cell * 0.88, cell * 0.88, cell * 0.22);
        g.fill();

        if (v > 0) {
          // Polja koja će se obrisati poprime boju komada koji se vuče
          const color = d?.clearing.has(i) && dragPiece ? CANDY[dragPiece.color] : CANDY[v];
          this.block(x, y, cell, color, (r + c) * 45);
          if (d?.clearing.has(i)) {
            g.fillStyle = `rgba(255,255,255,${0.15 + 0.2 * pulse})`;
            roundRect(g, x + cell * 0.05, y + cell * 0.05, cell * 0.9, cell * 0.9, cell * 0.27);
            g.fill();
          }
        } else if (ghost.has(i) && dragPiece) {
          g.globalAlpha = 0.45;
          this.block(x, y, cell, CANDY[dragPiece.color]);
          g.globalAlpha = 1;
        }

        if (flash > 0) {
          const a = g.globalAlpha;
          g.globalAlpha = a * flash;
          this.block(x, y, cell, CANDY[1 + ((r * 3 + c * 5) % (CANDY.length - 1))]);
          g.globalAlpha = a;
          g.restore();
        }
      }
    }
    g.restore();
  }

  private drawFalling(now: number) {
    const ov = this.over;
    if (!ov?.fallT0 || this.falling.length === 0) return;
    const g = this.g;
    const { cell, boardX: bx, boardY: by, h } = this.layout;
    this.falling = this.falling.filter((f) => {
      const sec = (now - ov.fallT0 - f.delay) / 1000;
      const x = bx + f.x * cell;
      if (sec < 0) {
        this.block(x, by + f.y * cell, cell, CANDY[f.color]);
        return true;
      }
      const px = bx + (f.x + f.vx * sec) * cell;
      const py = by + (f.y + f.vy * sec + 0.5 * FALL_G * sec * sec) * cell;
      if (py > h + cell) return false;
      g.save();
      g.translate(px + cell / 2, py + cell / 2);
      g.rotate(f.vr * sec);
      this.block(-cell / 2, -cell / 2, cell, CANDY[f.color]);
      g.restore();
      return true;
    });
  }

  private drawPiece(shape: Shape, color: number, x: number, y: number, cell: number, delay = 0) {
    for (const [r, c] of shape.cells) this.block(x + c * cell, y + r * cell, cell, CANDY[color], delay + (r + c) * 25);
  }

  private drawTray(now: number) {
    const g = this.g;
    const L = this.layout;
    const appear = Math.min(1, (now - this.trayAnimT0) / 320);

    this.state.tray.forEach((piece, i) => {
      if (!piece || this.drag?.trayIndex === i) return;
      const shape = getShape(piece.shapeId);
      const cx = PAD + L.slotW * (i + 0.5);
      const cy = L.trayY + L.trayH / 2;
      const local = Math.max(0, Math.min(1, appear * 1.4 - i * 0.2));
      const s = easeOutBack(local);
      if (s <= 0) return;
      const cell = L.trayCell * s;
      const fits = this.ended || fitsAnywhere(this.state.board, shape);
      let alpha = fits ? 1 : 0.35;
      let ox = 0;
      let oy = 0;
      let red = 0;
      const ov = this.over;
      if (ov) {
        // „Ovi ne stanu“: crveno treperenje i drmanje, pa nestajanje
        const t = now - ov.t0;
        if (t < STUCK_MS) {
          const k = t / STUCK_MS;
          red = (0.5 + 0.5 * Math.sin(k * Math.PI * 2 * 3 - Math.PI / 2)) * 0.75;
          ox = Math.sin(t / 22 + i * 1.7) * L.trayCell * 0.25 * (1 - k);
        } else {
          red = 0.4;
        }
        if (ov.fallT0) {
          const f = Math.min(1, (now - ov.fallT0) / 450);
          alpha = 1 - f;
          oy = f * f * L.trayCell * 3;
        }
        if (alpha <= 0) return;
      }
      const x0 = cx - (shape.width * cell) / 2 + ox;
      const y0 = cy - (shape.height * cell) / 2 + oy;
      g.globalAlpha = alpha;
      this.drawPiece(shape, piece.color, x0, y0, cell, 250 + i * 90);
      if (red > 0) {
        g.globalAlpha = alpha * red;
        for (const [r, c] of shape.cells) this.block(x0 + c * cell, y0 + r * cell, cell, '#ff1f3d', 0, true);
      }
      g.globalAlpha = 1;
    });
  }

  private drawDragged(now: number) {
    const d = this.drag!;
    const L = this.layout;
    const piece = this.state.tray[d.trayIndex];
    if (!piece) return;
    const shape = getShape(piece.shapeId);
    // Komad "raste" iz veličine u ladici do pune veličine
    const t = Math.min(1, (now - d.t0) / 120);
    const cell = L.trayCell + (L.cell - L.trayCell) * t;
    const o = this.dragOrigin(d, shape, L.cell);
    const w = shape.width * cell;
    const h = shape.height * cell;
    const cx = o.x + (shape.width * L.cell) / 2;
    const cy = o.y + (shape.height * L.cell) / 2;
    this.g.save();
    this.g.shadowColor = canvasTheme().dragShadow;
    this.g.shadowBlur = 12;
    this.g.shadowOffsetY = 6;
    this.drawPiece(shape, piece.color, cx - w / 2, cy - h / 2, cell);
    this.g.restore();
  }

  private drawEffects(now: number) {
    const g = this.g;
    const L = this.layout;
    const { cell, boardX: bx, boardY: by } = L;

    // Kockice koje iskaču i nestaju
    this.pops = this.pops.filter((p) => {
      const t = (now - p.t0 - p.delay) / 260;
      if (t >= 1) return false;
      const x = bx + p.col * cell;
      const y = by + p.row * cell;
      if (t < 0) {
        this.block(x, y, cell, CANDY[p.color]);
        return true;
      }
      const s = t < 0.35 ? 1 + t * 0.6 : (1.21 * (1 - t)) / 0.65;
      const size = cell * s;
      g.globalAlpha = 1 - Math.max(0, t - 0.5) * 2;
      this.block(x + (cell - size) / 2, y + (cell - size) / 2, size, CANDY[p.color]);
      g.globalAlpha = 1;
      return true;
    });

    // Konfete
    this.particles = this.particles.filter((p) => {
      const t = (now - p.t0) / p.life;
      if (t >= 1) return false;
      if (t < 0) return true;
      const sec = (now - p.t0) / 1000;
      const x = bx + (p.x + p.vx * sec) * cell;
      const y = by + (p.y + p.vy * sec + 6 * sec * sec) * cell;
      g.globalAlpha = 1 - t;
      g.fillStyle = skinColor(CANDY[p.color], this.skin);
      g.beginPath();
      g.arc(x, y, p.r * cell * (1 - t * 0.5), 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      return true;
    });

    // Leteći tekst
    const stroke = canvasTheme().textStroke;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    this.floats = this.floats.filter((f) => {
      const t = (now - f.t0) / 1100;
      if (t >= 1) return false;
      if (t < 0) return true;
      const y = by + (f.y - t * 1.2) * cell;
      const pop = t < 0.15 ? easeOutBack(t / 0.15) : 1;
      g.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
      g.font = `800 ${Math.round(f.size * cell * pop)}px 'Baloo 2 Variable', system-ui, sans-serif`;
      // Tekst ostaje unutar ekrana i kad je komad uz ivicu table
      const half = g.measureText(f.text).width / 2 + cell * 0.1;
      const x = Math.min(Math.max(bx + f.x * cell, half), L.w - half);
      g.lineWidth = cell * 0.14;
      g.strokeStyle = stroke;
      g.strokeText(f.text, x, y);
      g.fillStyle = f.color;
      g.fillText(f.text, x, y);
      g.globalAlpha = 1;
      return true;
    });
  }
}
