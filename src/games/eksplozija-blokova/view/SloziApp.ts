import type { GameContext } from '../../types';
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
  type GameState,
  type MoveResult,
  type SavedRun,
  type Shape,
} from '../logic';
import { CANDY, canvasTheme, drawCandy, roundRect } from './draw';
import { SloziSound } from './sounds';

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

/** Lokalni rekord se pamti posebno za svakog igrača (i za gosta). */
const bestKey = (playerId: string | null) => `slozi.best.${playerId ?? 'gost'}`;

function readLocalBest(key: string): number {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

function writeLocalBest(key: string, v: number) {
  try {
    localStorage.setItem(key, String(v));
  } catch {
    /* privatni prozor i sl. */
  }
}

/** Nedovršena partija se pamti posebno za svakog igrača (i za gosta). */
const runKey = (playerId: string | null) => `slozi.run.${playerId ?? 'gost'}`;

function readRun(key: string): SavedRun | null {
  try {
    return parseRun(localStorage.getItem(key));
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

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* nije podržano */
  }
}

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

  private layout!: Layout;
  private dpr = 1;
  private drag: Drag | null = null;
  private pops: Pop[] = [];
  private particles: Particle[] = [];
  private floats: FloatText[] = [];
  private trayAnimT0 = 0;
  private shakeT0 = -1;

  private raf = 0;
  private ro: ResizeObserver;
  private gameOverTimer = 0;
  private sound: SloziSound;

  constructor(
    container: HTMLElement,
    private ctx: GameContext,
  ) {
    this.bestKey = bestKey(ctx.playerId);
    this.runKey = runKey(ctx.playerId);
    this.sound = new SloziSound(ctx.soundOn);
    this.best = Math.max(ctx.bestScore ?? 0, readLocalBest(this.bestKey));

    this.root = document.createElement('div');
    this.root.className = 'slozi';
    this.root.innerHTML = `
      <div class="slozi-hud">
        <div class="slozi-stat">
          <span class="slozi-label">Rekord</span><span class="slozi-best">0</span>
          <button type="button" class="slozi-new" hidden>↻ Nova igra</button>
        </div>
        <div class="slozi-score">0</div>
        <div class="slozi-combo" aria-live="polite"></div>
      </div>
      <div class="slozi-stage"><canvas></canvas></div>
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

    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onCancel);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.root.querySelector('.slozi-stage')!);

    document.addEventListener('visibilitychange', this.onVisibility);

    const saved = readRun(this.runKey);
    if (saved) this.resumeRound(saved);
    else this.startRound();
    this.resize();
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
    clearTimeout(this.gameOverTimer);
    this.ro.disconnect();
    this.sound.destroy();
    this.root.remove();
  }

  // ---------- Partija ----------

  private startRound() {
    writeRun(this.runKey, null);
    this.beginRound(newGame(), 0, this.best);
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
    this.shakeT0 = -1;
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
      vibrate(lines >= 2 ? [20, 30, 30] : 25);
      if (res.state.combo >= 2) this.sound.combo(res.state.combo, lines);
      else this.sound.clear(lines);
    } else {
      vibrate(8);
      this.sound.place();
    }
    if (res.perfectClear) {
      this.floats.push({ x: 4, y: 4.6, text: `Čista tabla! +${res.perfectBonus}`, t0: now + 200, size: 0.9, color: CANDY[4] });
      this.sound.perfect();
    }
    if (res.comboLost) {
      this.floats.push({ x: 4, y: 3.6, text: 'Combo izgubljen', t0: now, size: 0.7, color: '#b08a98' });
      this.sound.comboLost();
    }
    if (res.refilled) {
      this.trayAnimT0 = now;
      if (!this.state.gameOver) this.sound.refill();
    }

    if (this.state.score > this.best) {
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
    writeRun(
      this.runKey,
      serializeRun({ state: this.state, activeMs: this.playedMs(), bestAtStart: this.bestAtStart }),
    );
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

  /** „Nova igra“ usred partije: trenutni rezultat se računa kao završena partija. */
  private confirmNewGame() {
    if (this.ended || this.state.moves === 0) return;
    this.drag = null;
    this.overlay.innerHTML = `
      <div class="slozi-over-card">
        <h2>Nova igra?</h2>
        <div class="slozi-over-score">${this.state.score}</div>
        <p class="slozi-over-note">${this.ctx.playerId ? 'Ova partija se završava i rezultat se upisuje na rang-listu.' : 'Ova partija se završava.'}</p>
        <button type="button" class="slozi-btn slozi-btn-main" data-act="new">Nova igra</button>
        <button type="button" class="slozi-btn" data-act="keep">Nastavi ovu</button>
      </div>`;
    this.overlay.hidden = false;
    this.overlay.querySelector('[data-act="keep"]')!.addEventListener('click', () => {
      this.overlay.hidden = true;
      this.overlay.innerHTML = '';
    });
    this.overlay.querySelector('[data-act="new"]')!.addEventListener('click', () => {
      this.finishRound();
      this.startRound();
    });
  }

  /** Zaključi partiju: obriši je s uređaja i javi rezultat launcheru. */
  private finishRound(): { score: number; isRecord: boolean } {
    this.ended = true;
    writeRun(this.runKey, null);
    const score = this.state.score;
    const isRecord = score > this.bestAtStart && score > 0;
    try {
      this.ctx.onGameOver({ score, durationMs: this.playedMs() });
    } catch (e) {
      console.error(e);
    }
    return { score, isRecord };
  }

  private endRound() {
    this.shakeT0 = performance.now();
    vibrate([40, 60, 40]);
    const { score, isRecord } = this.finishRound();
    this.sound.gameOver(isRecord);

    this.gameOverTimer = window.setTimeout(() => {
      this.overlay.innerHTML = `
        <div class="slozi-over-card${isRecord ? ' is-record' : ''}">
          <h2>${isRecord ? 'Novi rekord! 🎉' : 'Kraj igre'}</h2>
          <div class="slozi-over-score">${score}</div>
          <p>Rekord: ${this.best}</p>
          <button type="button" class="slozi-btn slozi-btn-main" data-act="again">Igraj ponovo</button>
          <button type="button" class="slozi-btn" data-act="exit">Nazad</button>
        </div>`;
      this.overlay.hidden = false;
      this.overlay.querySelector('[data-act="again"]')!.addEventListener('click', () => this.startRound());
      this.overlay.querySelector('[data-act="exit"]')!.addEventListener('click', () => this.ctx.onExit());
    }, 900);
  }

  private updateHud() {
    this.bestEl.textContent = String(this.best);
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

    // Blago drmanje na kraju igre
    let sx = 0;
    if (this.shakeT0 > 0) {
      const t = (now - this.shakeT0) / 400;
      if (t < 1) sx = Math.sin(t * 30) * 6 * (1 - t);
      else this.shakeT0 = -1;
    }
    g.save();
    g.translate(sx, 0);
    this.drawBoard(now);
    g.restore();

    this.drawTray(now);
    this.drawEffects(now);
    if (this.drag) this.drawDragged(now);
  }

  private drawBoard(now: number) {
    const g = this.g;
    const L = this.layout;
    const { cell, boardX: bx, boardY: by, boardPx } = L;
    const pad = cell * 0.18;
    const theme = canvasTheme();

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
        const v = this.state.board[i];

        g.fillStyle = theme.cell;
        roundRect(g, x + cell * 0.06, y + cell * 0.06, cell * 0.88, cell * 0.88, cell * 0.22);
        g.fill();

        if (v > 0) {
          // Polja koja će se obrisati poprime boju komada koji se vuče
          const color = d?.clearing.has(i) && dragPiece ? CANDY[dragPiece.color] : CANDY[v];
          drawCandy(g, x, y, cell, color);
          if (d?.clearing.has(i)) {
            g.fillStyle = `rgba(255,255,255,${0.15 + 0.2 * pulse})`;
            roundRect(g, x + cell * 0.05, y + cell * 0.05, cell * 0.9, cell * 0.9, cell * 0.27);
            g.fill();
          }
        } else if (ghost.has(i) && dragPiece) {
          g.globalAlpha = 0.45;
          drawCandy(g, x, y, cell, CANDY[dragPiece.color]);
          g.globalAlpha = 1;
        }
      }
    }
  }

  private drawPiece(shape: Shape, color: number, x: number, y: number, cell: number) {
    for (const [r, c] of shape.cells) drawCandy(this.g, x + c * cell, y + r * cell, cell, CANDY[color]);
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
      g.globalAlpha = fits ? 1 : 0.35;
      this.drawPiece(shape, piece.color, cx - (shape.width * cell) / 2, cy - (shape.height * cell) / 2, cell);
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
        drawCandy(g, x, y, cell, CANDY[p.color]);
        return true;
      }
      const s = t < 0.35 ? 1 + t * 0.6 : (1.21 * (1 - t)) / 0.65;
      const size = cell * s;
      g.globalAlpha = 1 - Math.max(0, t - 0.5) * 2;
      drawCandy(g, x + (cell - size) / 2, y + (cell - size) / 2, size, CANDY[p.color]);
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
      g.fillStyle = CANDY[p.color];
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
