/**
 * SAMO ZA RAZVOJ: lažni „server“ za Asocijacije, da se cijela runda može odigrati u
 * pregledniku bez baze (gost, `dev-guest`). Pravila su ista kao u bazi jer koristi
 * logic/asocijacije.ts (koju PGlite test poredi sa SQL-om).
 *
 * Konzola: `__sestoboj.debugAsocSim({ set: 'kuca', follow: true })`, zatim igraj tapovima.
 * `follow: true` → ekran uvijek gleda igrač na potezu (igraš obje strane);
 * `follow: false` → ti si p1, a protivnika pomjeraš s `__sestoboj.sim.open(f)` / `.guess(t, x)` /
 * `.pass()` / `.timeout()` — to stiže kao Realtime poruka (applyDuel bez force).
 */
import {
  applyGuess,
  applyOpen,
  applyPass,
  applyTimeout,
  HIT_SECONDS,
  initialState,
  isFinished,
  roundPoints,
  TURN_SECONDS,
  type AsocSecret,
  type AsocState,
  type StepResult,
} from '../logic/asocijacije';
import { parseDuel, type Duel } from '../logic/duel';
import type { DuelSnapshot } from '../net/api';

const GRACE_MS = 2000;
const REVEAL_MS = 10_000;
const SPIN_MS = 5000;

export interface AsocSetRaw {
  id: string;
  konacno: string;
  prihvata: string[];
  kolone: { polja: string[]; rjesenje: string; prihvata: string[] }[];
}

export class AsocSim {
  private st: AsocState;
  private readonly secret: AsocSecret;
  private raw: Record<string, unknown>;
  private deadline: number;

  constructor(set: AsocSetRaw, host: 'p1' | 'p2' = 'p1') {
    this.secret = {
      fields: set.kolone.flatMap((k) => k.polja),
      cols: set.kolone.map((k) => [k.rjesenje, ...k.prihvata]),
      final: [set.konacno, ...set.prihvata],
    };
    this.st = initialState(host);
    const now = Date.now();
    const playFrom = now + SPIN_MS;
    this.deadline = playFrom + TURN_SECONDS * 1000;
    this.raw = {
      id: 'sim',
      code: 'SIMA',
      status: 'playing',
      p1: 'u1',
      p2: 'u2',
      p1_name: 'ana',
      p2_name: 'bobo',
      stages: ['asocijacije', 'asocijacije'],
      stage: host === 'p1' ? 0 : 1,
      phase: 'play',
      play_from: new Date(playFrom).toISOString(),
      deadline: new Date(this.deadline).toISOString(),
      stage_result: null,
      p1_score: 0,
      p2_score: 0,
      updated_at: new Date(now).toISOString(),
    };
    this.write(0, false);
  }

  get turn() {
    return this.st.turn;
  }

  snapshot(): DuelSnapshot {
    return { duel: parseDuel(this.raw) as Duel, clockOffset: 0 };
  }

  private write(points: number, hit: boolean, by = this.st.turn) {
    const now = Date.now();
    if (points) {
      const k = `${by}_score`;
      this.raw[k] = (this.raw[k] as number) + points;
    }
    if (isFinished(this.st)) {
      this.raw.phase = 'reveal';
      this.raw.stage_result = {
        type: 'asocijacije',
        host: this.raw.stage === 0 ? 'p1' : 'p2',
        fields: this.secret.fields,
        cols: this.secret.cols.map((c) => c[0]),
        final: this.secret.final[0],
        p1: { points: roundPoints(this.st, 'p1') },
        p2: { points: roundPoints(this.st, 'p2') },
      };
      this.deadline = now + REVEAL_MS;
    } else if (points || !hit) {
      this.deadline = now + (hit ? HIT_SECONDS : TURN_SECONDS) * 1000;
    }
    this.raw.stage_data = { type: 'asocijacije', ...JSON.parse(JSON.stringify(this.st)) };
    this.raw.deadline = new Date(this.deadline).toISOString();
    this.raw.updated_at = new Date(now).toISOString();
  }

  private catchUp() {
    while (this.raw.phase === 'play' && !isFinished(this.st) && Date.now() > this.deadline + GRACE_MS) {
      const free = this.st.fields.flatMap((f, i) => (f === null ? [i] : []));
      const f = free.length ? free[Math.floor(Math.random() * free.length)] : null;
      const r = applyTimeout(this.st, this.secret, f);
      if (!r) break;
      this.st = r.state;
      const dl = this.deadline + GRACE_MS + TURN_SECONDS * 1000;
      this.write(0, false);
      this.deadline = dl;
      this.raw.deadline = new Date(dl).toISOString();
    }
  }

  private step(move: number, f: (s: AsocState) => StepResult | null): DuelSnapshot {
    this.catchUp();
    if (this.raw.phase !== 'play') throw new Error('round_closed');
    if (Date.now() < Date.parse(this.raw.play_from as string) || move !== this.st.move) return this.snapshot();
    const by = this.st.turn;
    const r = f(this.st);
    if (!r) throw new Error('invalid_answer');
    this.st = r.state;
    this.write(r.points, r.hit, by);
    return this.snapshot();
  }

  // --- Isti potpisi kao DuelApi (ono što ekran Asocijacija zove) ---
  async asocOpen(_id: string, _stage: number, move: number, field: number) {
    await new Promise((r) => setTimeout(r, 150));
    return this.step(move, (s) => applyOpen(s, this.secret, field));
  }
  async asocGuess(_id: string, _stage: number, move: number, target: number, text: string) {
    await new Promise((r) => setTimeout(r, 150));
    return this.step(move, (s) => applyGuess(s, this.secret, target, text));
  }
  async asocPass(_id: string, _stage: number, move: number) {
    await new Promise((r) => setTimeout(r, 150));
    return this.step(move, (s) => applyPass(s));
  }
  async sync() {
    this.catchUp();
    return this.snapshot();
  }

  // --- Protivnikovi potezi iz konzole (bez provjere „čiji je red“ na ekranu) ---
  open(field: number) {
    return this.step(this.st.move, (s) => applyOpen(s, this.secret, field));
  }
  guess(target: number, text: string) {
    return this.step(this.st.move, (s) => applyGuess(s, this.secret, target, text));
  }
  pass() {
    return this.step(this.st.move, (s) => applyPass(s));
  }
  /** Pomjeri rok u prošlost, kao da je igrač na potezu zaspao. */
  expire() {
    this.deadline = Date.now() - GRACE_MS - 100;
    this.raw.deadline = new Date(this.deadline).toISOString();
    this.catchUp();
    return this.snapshot();
  }
}
