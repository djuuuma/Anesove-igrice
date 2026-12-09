/**
 * Samo za razvoj: grupna igra bez baze. Lažni server s istim tokom kao 0029_sestoboj_grupe.sql
 * (čekaonica → izvlačenje 5 s → okretanje 5 s → igra → pregled → …) i botovima koji ulaze u
 * sobu, spremni su i predaju odgovore. Ti si u1 (osnivač). Pokretanje u konzoli:
 *   __sestoboj.debugGrupaSim({ bots: 4 })
 * Izmjene stižu kao Realtime poruke (watch → onGrupa), kao s pravim serverom.
 */
import { evalRpn, solve, type RpnItem } from '../logic/broj';
import {
  grupaStages,
  grupaWinner,
  scoreBrojGrupa,
  scoreRijecGrupa,
  type Grupa,
  type GrupaIgrac,
  type GrupaStageResult,
} from '../logic/grupa';
import { computerTargetLen, COMPUTER_MIN_LEN, drawLetters, findTiles, MIN_BEST_LEN, MAX_REROLLS, wordFromIdx } from '../logic/slagalica';
import type { GrupaBackend, GrupaSnapshot } from '../net/grupaApi';

const AUTO_S = 5;
const SPIN_S = 5;
const PLAY_S: Record<string, number> = { rijec: 60, broj: 90 };
const REVEAL_S = 10;
const GRACE_MS = 2000;
const BOT_NAMES = ['Bobo', 'Ceca', 'Dino', 'Ema', 'Faruk'];

type Answer = { idx?: number[] | null; rpn?: RpnItem[] | null };

export interface GrupaSimOpts {
  /** Broj botova (1–5). */
  bots?: number;
  /** Koliko su botovi dobri: 0 (slabi) … 1 (najbolji). */
  skill?: number;
  /** Brzina (1 = pravo vrijeme, 3 = botovi tri puta brže predaju). */
  botSpeed?: number;
  /** Bot izađe iz partije nakon prve runde. */
  quitter?: boolean;
}

export class GrupaSim implements GrupaBackend {
  private g: Grupa;
  private answers = new Map<string, Answer>();
  private handlers: { onGrupa(g: Grupa): void; onPresence(ids: Set<string>): void }[] = [];
  private timers: ReturnType<typeof setTimeout>[] = [];
  private loop: ReturnType<typeof setInterval>;
  private readonly words: string[];
  private readonly dict: Set<string>;
  private readonly bots: number;
  private readonly skill: number;
  private readonly botSpeed: number;
  private readonly quitter: boolean;
  private last = 0;

  constructor(words: string[], opts: GrupaSimOpts = {}) {
    this.words = words;
    this.dict = new Set(words);
    this.bots = Math.max(1, Math.min(5, opts.bots ?? 3));
    this.skill = Math.max(0, Math.min(1, opts.skill ?? 0.6));
    this.botSpeed = Math.max(0.2, opts.botSpeed ?? 1);
    this.quitter = opts.quitter ?? false;
    const now = this.stamp();
    this.g = {
      id: 'g-sim',
      code: 'GRP42',
      status: 'waiting',
      owner: 'u1',
      igraci: [this.player('u1', 'Ana', 0, true)],
      stages: [],
      stage: 0,
      phase: 'lobby',
      stageData: null,
      stageResult: null,
      stagePoints: {},
      playFrom: null,
      deadline: null,
      winner: null,
      endedEarly: false,
      createdAt: now,
      updatedAt: now,
    };
    this.loop = setInterval(() => this.tick(), 200);
  }

  destroy() {
    clearInterval(this.loop);
    this.timers.forEach(clearTimeout);
    this.handlers = [];
  }

  // ---- GrupaBackend ------------------------------------------------------

  async myActive() {
    return this.g.status === 'waiting' || this.g.status === 'playing' ? this.snap() : null;
  }
  async create() {
    // Botovi ulaze jedan po jedan i nakon malo vremena su spremni.
    for (let i = 0; i < this.bots; i++) {
      this.later(900 * (i + 1), () => {
        if (this.g.status !== 'waiting') return;
        const id = `u${i + 2}`;
        this.mutate((g) => ({ ...g, igraci: [...g.igraci, this.player(id, BOT_NAMES[i], g.igraci.length, false)] }));
        this.later(1200 + Math.random() * 1500, () => {
          if (this.g.status !== 'waiting') return;
          this.mutate((g) => ({ ...g, igraci: g.igraci.map((p) => (p.id === id ? { ...p, ready: true } : p)) }));
        });
      });
    }
    return this.snap();
  }
  async join(): Promise<GrupaSnapshot> {
    throw new Error('grupa_not_found');
  }
  async ready(_id: string, ready: boolean) {
    this.mutate((g) => ({ ...g, igraci: g.igraci.map((p) => (p.id === 'u1' ? { ...p, ready } : p)) }));
    return this.snap();
  }
  async start() {
    const g = this.g;
    if (g.igraci.length < 2) throw new Error('not_enough_players');
    if (!g.igraci.every((p) => p.id === g.owner || p.ready)) throw new Error('not_all_ready');
    this.mutate((x) => ({
      ...x,
      status: 'playing',
      stages: grupaStages(x.igraci.length),
      stage: 0,
      phase: 'generate',
      deadline: this.stamp() + AUTO_S * 1000,
    }));
    return this.snap();
  }
  async sync() {
    this.tick();
    return this.snap();
  }
  async leave() {
    if (this.g.status === 'waiting') {
      this.mutate((g) => ({ ...g, status: 'cancelled' }));
    } else this.quit('u1');
    return this.snap();
  }
  async submitRijec(_id: string, stage: number, idx: number[] | null) {
    this.submit('u1', stage, { idx });
    return this.snap();
  }
  async submitBroj(_id: string, stage: number, rpn: RpnItem[] | null) {
    this.submit('u1', stage, { rpn });
    return this.snap();
  }
  async checkWord(word: string) {
    return this.dict.has(word);
  }
  watch(_id: string, _uid: string, h: { onGrupa(g: Grupa): void; onPresence(ids: Set<string>): void; onStatus(ok: boolean): void }) {
    this.handlers.push(h);
    setTimeout(() => {
      h.onStatus(true);
      h.onPresence(new Set(this.g.igraci.map((p) => p.id)));
    }, 50);
    return () => {
      this.handlers = this.handlers.filter((x) => x !== h);
    };
  }

  /** Iz konzole: neka bot izađe (npr. sim.quit('u3')). */
  quit(id: string) {
    const g = this.g;
    if (g.status !== 'playing') return;
    this.mutate((x) => ({ ...x, igraci: x.igraci.map((p) => (p.id === id ? { ...p, left: true } : p)) }));
    if (this.g.igraci.filter((p) => !p.left).length < 2) return this.finish(true);
    if (this.g.phase === 'play' && this.allSubmitted()) this.resolve();
  }

  // ---- „Server“ ------------------------------------------------------------

  private player(id: string, name: string, seat: number, ready: boolean): GrupaIgrac {
    return { id, name, seat, score: 0, ready, submitted: false, left: false };
  }

  /** Strogo rastuće vrijeme (kao updated_at), da klijent ne odbaci poruku. */
  private stamp() {
    this.last = Math.max(Date.now(), this.last + 1);
    return this.last;
  }

  private snap(): GrupaSnapshot {
    return { grupa: structuredClone(this.g), clockOffset: 0 };
  }

  private later(ms: number, fn: () => void) {
    this.timers.push(setTimeout(fn, ms));
  }

  /** Jedna izmjena = jedan UPDATE = jedna Realtime poruka. */
  private mutate(fn: (g: Grupa) => Grupa) {
    this.g = { ...fn(this.g), updatedAt: this.stamp() };
    const copy = structuredClone(this.g);
    setTimeout(() => {
      this.handlers.forEach((h) => {
        h.onGrupa(structuredClone(copy));
        // Prisustvo: botovi su na vezi dok ne izađu.
        h.onPresence(new Set(copy.igraci.filter((p) => !p.left).map((p) => p.id)));
      });
    }, 30);
  }

  private allSubmitted() {
    return this.g.igraci.every((p) => p.left || p.submitted);
  }

  private tick() {
    const g = this.g;
    if (g.status !== 'playing' || g.deadline === null) return;
    const now = Date.now();
    if (g.phase === 'generate' && now >= g.deadline) this.startStage();
    else if (g.phase === 'play' && now >= g.deadline + GRACE_MS) this.resolve();
    else if (g.phase === 'reveal' && now >= g.deadline) this.advance();
  }

  private startStage() {
    const type = this.g.stages[this.g.stage];
    const data = type === 'rijec' ? { type: 'rijec' as const, letters: this.drawRack() } : this.drawBroj();
    this.answers.clear();
    const pf = this.stamp() + SPIN_S * 1000;
    this.mutate((g) => ({
      ...g,
      phase: 'play',
      stageData: data,
      stageResult: null,
      playFrom: pf,
      deadline: pf + PLAY_S[type] * 1000,
      igraci: g.igraci.map((p) => ({ ...p, submitted: false })),
    }));
    // Botovi predaju u nasumično vrijeme tokom igre.
    const stage = this.g.stage;
    this.g.igraci.forEach((p) => {
      if (p.id === 'u1' || p.left) return;
      const ms = SPIN_S * 1000 + ((4 + Math.random() * (PLAY_S[type] - 10)) * 1000) / this.botSpeed;
      this.later(ms, () => this.botAnswer(p.id, stage));
    });
  }

  private drawRack(): string[] {
    for (let i = 0; i < MAX_REROLLS; i++) {
      const letters = drawLetters(Math.random);
      const best = this.fitting(letters).reduce((m, w) => Math.max(m, w.len), 0);
      if (best >= MIN_BEST_LEN) return letters;
    }
    return drawLetters(Math.random);
  }

  private fitting(letters: string[]) {
    const out: { word: string; len: number; idx: number[] }[] = [];
    for (const w of this.words) {
      if (w.length > 14) continue;
      const idx = findTiles(letters, w);
      if (idx && idx.length >= 3) out.push({ word: w, len: idx.length, idx });
    }
    return out;
  }

  private drawBroj() {
    const d = () => 1 + Math.floor(Math.random() * 9);
    return {
      type: 'broj' as const,
      numbers: [d(), d(), d(), d(), [10, 15, 20][Math.floor(Math.random() * 3)], [25, 50, 75, 100][Math.floor(Math.random() * 4)]],
      target: 100 + Math.floor(Math.random() * 900),
    };
  }

  private botAnswer(id: string, stage: number) {
    const g = this.g;
    const data = g.stageData;
    if (g.phase !== 'play' || g.stage !== stage || !data) return;
    const p = g.igraci.find((x) => x.id === id);
    if (!p || p.left || p.submitted) return;
    if (data.type === 'rijec') {
      const words = this.fitting(data.letters);
      if (!words.length || Math.random() < 0.08) return this.submit(id, stage, { idx: null });
      const best = Math.max(...words.map((w) => w.len));
      const want = Math.max(3, Math.round(best - (1 - this.skill) * 4 * Math.random()));
      const pool = words.filter((w) => w.len === want);
      const pick = (pool.length ? pool : words)[Math.floor(Math.random() * (pool.length || words.length))];
      return this.submit(id, stage, { idx: pick.idx });
    }
    if (data.type === 'broj') {
      // Dobar bot traži tačan cilj; slabiji „promaši“ cilj za nekoliko.
      const miss = Math.random() < this.skill ? 0 : Math.round((Math.random() - 0.5) * 40);
      const sol = solve(data.numbers, data.target + miss);
      return this.submit(id, stage, { rpn: Math.random() < 0.05 ? null : sol.rpn });
    }
  }

  private submit(id: string, stage: number, answer: Answer) {
    const g = this.g;
    if (g.phase !== 'play' || g.stage !== stage) throw new Error('wrong_stage');
    if (g.playFrom !== null && Date.now() < g.playFrom) throw new Error('not_started');
    const p = g.igraci.find((x) => x.id === id);
    if (!p || p.left || p.submitted) return;
    this.answers.set(id, answer);
    this.mutate((x) => ({ ...x, igraci: x.igraci.map((q) => (q.id === id ? { ...q, submitted: true } : q)) }));
    if (this.allSubmitted()) this.later(400, () => this.g.phase === 'play' && this.g.stage === stage && this.resolve());
  }

  private resolve() {
    const g = this.g;
    const data = g.stageData;
    if (g.phase !== 'play' || !data) return;
    let result: GrupaStageResult;
    let points: number[];
    let reveal = REVEAL_S;
    if (data.type === 'rijec') {
      const rows = g.igraci.map((p) => {
        const idx = p.left ? null : (this.answers.get(p.id)?.idx ?? null);
        const word = idx ? wordFromIdx(data.letters, idx) : null;
        const valid = word !== null && this.dict.has(word);
        return { word, len: valid && idx ? idx.length : 0, valid };
      });
      const words = this.fitting(data.letters);
      const bestPossible = words.reduce((m, w) => Math.max(m, w.len), 0);
      const target = Math.max(Math.min(COMPUTER_MIN_LEN, bestPossible), computerTargetLen(bestPossible, Math.random()));
      const comp = words.filter((w) => w.len <= target).sort((a, b) => b.len - a.len)[0] ?? null;
      const score = scoreRijecGrupa(
        rows.map((r) => (r.valid ? r.len : null)),
        comp?.len ?? 0,
      );
      points = score.points;
      if (score.computerBonus > 0) reveal = 14;
      result = {
        type: 'rijec',
        computer: { word: comp?.word ?? null, len: comp?.len ?? 0 },
        igraci: rows.map((r, i) => ({ ...r, points: points[i] })),
      };
    } else if (data.type === 'broj') {
      const rows = g.igraci.map((p) => {
        const rpn = p.left ? null : (this.answers.get(p.id)?.rpn ?? null);
        const value = rpn ? evalRpn(data.numbers, rpn) : null;
        return { rpn: value === null ? null : rpn, value };
      });
      points = scoreBrojGrupa(
        rows.map((r) => r.value),
        data.target,
      );
      result = { type: 'broj', igraci: rows.map((r, i) => ({ ...r, points: points[i] })) };
    } else return;
    this.mutate((x) => ({
      ...x,
      phase: 'reveal',
      stageResult: result,
      stagePoints: { ...x.stagePoints, [x.stage]: points },
      deadline: this.stamp() + reveal * 1000,
      igraci: x.igraci.map((p, i) => ({ ...p, score: p.score + points[i] })),
    }));
    if (this.quitter && g.stage === 0) {
      const bot = this.g.igraci.find((p) => p.id !== 'u1' && !p.left);
      if (bot) this.later(1500, () => this.quit(bot.id));
    }
  }

  private advance() {
    if (this.g.stage + 1 >= this.g.stages.length) return this.finish(false);
    this.mutate((g) => ({
      ...g,
      stage: g.stage + 1,
      phase: 'generate',
      stageData: null,
      stageResult: null,
      playFrom: null,
      deadline: this.stamp() + AUTO_S * 1000,
      igraci: g.igraci.map((p) => ({ ...p, submitted: false })),
    }));
  }

  private finish(early: boolean) {
    this.mutate((g) => ({
      ...g,
      status: 'finished',
      endedEarly: early,
      deadline: null,
      winner: grupaWinner(g.igraci, early),
    }));
  }
}
