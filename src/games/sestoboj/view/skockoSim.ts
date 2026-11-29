/**
 * SAMO ZA RAZVOJ: lažni „server“ za Skocko, da se runda može odigrati u pregledniku bez baze
 * (gost, `dev-guest`). Prati SQL iz 0018_skocko.sql (`duel_skocko_guess`, `_skocko_finish`,
 * `_skocko_to_opponent`, `_duel_tick`); feedback i bodove računa logic/skocko.ts (PGlite test
 * ih poredi sa SQL-om).
 *
 * Konzola: `__sestoboj.debugSkockoSim({ bot: 'pametan' })` — ti si p1 (domaćin 1. runde), bot je
 * p2 (domaćin 2. runde; ti tada gledaš i dobijaš 7. pokušaj ako on ne pogodi).
 * Bot: 'pametan' (bira kombinacije u skladu s krugovima), 'slucajan' (skoro nikad ne pogodi),
 * false (ništa ne radi). Ručno: `__sestoboj.skocko.expire()` (rok je prošao), `.secret()`.
 */
import { hostSide, parseDuel, type Side } from '../logic/duel';
import {
  COMBO_LENGTH,
  feedback,
  HOST_ATTEMPTS,
  HOST_PLAY_MS,
  OPPONENT_PLAY_MS,
  pointsFor,
  SYMBOL_COUNT,
} from '../logic/skocko';
import type { DuelSnapshot } from '../net/api';

const SPIN_MS = 5000;
const HANDOVER_MS = 3000;
const AUTO_MS = 5000;
const REVEAL_MS = 10_000;
const GRACE_MS = 2000;

export type SkockoBot = 'pametan' | 'slucajan' | false;

type Json = Record<string, unknown>;
type Guess = { by: Side; combo: number[]; red: number; yellow: number };

const iso = (ms: number) => new Date(ms).toISOString();
const randCombo = () => Array.from({ length: COMBO_LENGTH }, () => Math.floor(Math.random() * SYMBOL_COUNT));
const ALL: number[][] = [];
for (let n = 0; n < SYMBOL_COUNT ** COMBO_LENGTH; n++) {
  ALL.push([0, 1, 2, 3].map((i) => Math.floor(n / SYMBOL_COUNT ** i) % SYMBOL_COUNT));
}

export class SkockoSim {
  private raw: Json;
  private secrets: number[][] = [randCombo(), randCombo()];
  private guesses: Guess[] = [];
  private turn: 'host' | 'opponent' = 'host';
  private botTimer: ReturnType<typeof setTimeout> | undefined;
  private tickTimer: ReturnType<typeof setInterval>;
  /** Šalje stanje kao Realtime poruku. */
  onMessage: (s: DuelSnapshot) => void = () => {};

  constructor(private bot: SkockoBot = 'pametan') {
    const now = Date.now();
    this.raw = {
      id: 'sim-skocko',
      code: 'SKOK',
      status: 'playing',
      p1: 'u1',
      p2: 'u2',
      p1_name: 'ana',
      p2_name: 'bobo',
      stages: ['sifra', 'sifra'],
      stage: 0,
      phase: 'generate',
      stage_data: null,
      stage_result: null,
      play_from: null,
      deadline: iso(now + AUTO_MS),
      p1_score: 0,
      p2_score: 0,
      winner: null,
      forfeit_by: null,
      updated_at: iso(now),
    };
    // Lažni server sam pomjera rokove (kao da drugi igrač zove duel_sync).
    this.tickTimer = setInterval(() => {
      if (this.tick()) this.push();
    }, 500);
  }

  destroy() {
    clearInterval(this.tickTimer);
    clearTimeout(this.botTimer);
  }

  secret() {
    return this.secrets[this.raw.stage as number];
  }

  snapshot(): DuelSnapshot {
    return { duel: parseDuel(this.raw)!, clockOffset: 0 };
  }

  private push() {
    this.onMessage(this.snapshot());
    this.scheduleBot();
  }

  private update(patch: Json) {
    Object.assign(this.raw, patch, { updated_at: iso(Date.now()) });
  }

  private data() {
    return { type: 'sifra', turn: this.turn, guesses: this.guesses.map((g) => ({ ...g })) };
  }

  private host(): Side {
    return hostSide(this.raw.stage as number);
  }

  private generate() {
    const pf = Date.now() + SPIN_MS;
    this.guesses = [];
    this.turn = 'host';
    this.update({ phase: 'play', stage_data: this.data(), play_from: iso(pf), deadline: iso(pf + HOST_PLAY_MS) });
  }

  private toOpponent() {
    const pf = Date.now() + HANDOVER_MS;
    this.turn = 'opponent';
    this.update({ stage_data: this.data(), play_from: iso(pf), deadline: iso(pf + OPPONENT_PLAY_MS) });
  }

  private finish() {
    const last = this.guesses.at(-1);
    let solved: Side | null = null;
    let att: number | null = null;
    let pts = 0;
    if (last && last.red === COMBO_LENGTH) {
      solved = last.by;
      att = this.turn === 'opponent' ? 7 : this.guesses.length;
      pts = pointsFor(att);
    }
    this.update({
      phase: 'reveal',
      stage_data: this.data(),
      stage_result: {
        type: 'sifra',
        host: this.host(),
        secret: this.secret(),
        solved_by: solved,
        attempt: att,
        p1: { points: solved === 'p1' ? pts : 0 },
        p2: { points: solved === 'p2' ? pts : 0 },
      },
      p1_score: (this.raw.p1_score as number) + (solved === 'p1' ? pts : 0),
      p2_score: (this.raw.p2_score as number) + (solved === 'p2' ? pts : 0),
      deadline: iso(Date.now() + REVEAL_MS),
    });
  }

  /** Kao _duel_tick; true ako se stanje promijenilo. */
  private tick(): boolean {
    if (this.raw.status !== 'playing') return false;
    const now = Date.now();
    const deadline = Date.parse(this.raw.deadline as string);
    if (this.raw.phase === 'generate' && now >= deadline) this.generate();
    else if (this.raw.phase === 'play' && now > deadline + GRACE_MS) {
      if (this.turn === 'host') this.toOpponent();
      else this.finish();
    } else if (this.raw.phase === 'reveal' && now >= deadline) {
      const stage = this.raw.stage as number;
      if (stage + 1 < 2) {
        this.update({ stage: stage + 1, phase: 'generate', stage_data: null, stage_result: null, play_from: null, deadline: iso(now + AUTO_MS) });
      } else {
        const p1 = this.raw.p1_score as number;
        const p2 = this.raw.p2_score as number;
        this.update({ status: 'finished', deadline: null, winner: p1 > p2 ? 'u1' : p2 > p1 ? 'u2' : null });
      }
    } else return false;
    return true;
  }

  /** Kao duel_skocko_guess. */
  private guessAs(side: Side, combo: number[]) {
    if (this.raw.phase !== 'play') throw new Error('round_closed');
    if (Date.now() < Date.parse(this.raw.play_from as string) - 1000) throw new Error('too_early');
    const host = this.host();
    if ((this.turn === 'host') !== (side === host)) throw new Error('not_your_turn');
    const f = feedback(this.secret(), combo);
    const n = this.guesses.length;
    this.guesses.push({ by: side, combo: [...combo], red: f.red, yellow: f.yellow });
    if (f.red === COMBO_LENGTH || this.turn === 'opponent') this.finish();
    else if (n + 1 >= HOST_ATTEMPTS) this.toOpponent();
    else this.update({ stage_data: this.data() });
  }

  async skockoGuess(_id: string, stage: number, combo: number[]): Promise<DuelSnapshot> {
    await new Promise((r) => setTimeout(r, 120)); // „mreža“
    if (stage !== this.raw.stage) throw new Error('round_closed');
    this.guessAs('p1', combo);
    const snap = this.snapshot();
    setTimeout(() => this.push(), 60); // Realtime kopija istog stanja
    return snap;
  }

  async sync(): Promise<DuelSnapshot> {
    this.tick();
    return this.snapshot();
  }

  /** Ručno: rok trenutne faze je prošao. */
  expire() {
    const past = Date.now() - GRACE_MS - 100;
    this.update({ deadline: iso(past), play_from: this.raw.play_from ? iso(past - 1000) : null });
    this.tick();
    this.push();
  }

  private scheduleBot() {
    clearTimeout(this.botTimer);
    if (!this.bot || this.raw.phase !== 'play') return;
    const botTurn = (this.turn === 'host') === (this.host() === 'p2');
    if (!botTurn) return;
    const wait = Math.max(0, Date.parse(this.raw.play_from as string) - Date.now()) + 1500 + Math.random() * 1500;
    this.botTimer = setTimeout(() => {
      if (this.raw.phase !== 'play') return;
      const fits = ALL.filter((c) =>
        this.guesses.every((g) => {
          const f = feedback(c, g.combo);
          return f.red === g.red && f.yellow === g.yellow;
        }),
      );
      const combo = this.bot === 'pametan' && fits.length ? fits[Math.floor(Math.random() * fits.length)] : randCombo();
      try {
        this.guessAs('p2', combo);
        this.push();
      } catch {
        // nije njegov red
      }
    }, wait);
  }
}
