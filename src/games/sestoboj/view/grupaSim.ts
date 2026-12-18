/**
 * Samo za razvoj: grupna igra bez baze. Lažni server s istim tokom kao 0029_sestoboj_grupe.sql
 * (čekaonica → izvlačenje 5 s → okretanje 5 s → igra → pregled → …) i kviz kao
 * 0030_sestoboj_grupa_kviz.sql (uvod → pitanje 10 s → prikaz 4 s → …, bez pregleda na kraju) i
 * Skocko kao 0032_sestoboj_grupa_skocko.sql (svako svoja tabla, ista tajna, 90 s) i Parovi kao
 * 0034_sestoboj_grupa_parovi.sql (svako svoja tabla, isti parovi, 60 s) i Asocijacije kao
 * 0036_sestoboj_grupa_asocijacije.sql (N rundi, red poteza po mjestima), s botovima koji
 * ulaze u sobu, spremni su i odgovaraju. Ti si u1 (osnivač). Pokretanje u konzoli:
 *   __sestoboj.debugGrupaSim({ bots: 4 })
 *   __sestoboj.debugGrupaSim({ bots: 5, only: ['kviz'] })    // samo kviz
 *   __sestoboj.debugGrupaSim({ bots: 5, only: ['sifra'] })   // samo Skocko
 *   __sestoboj.debugGrupaSim({ bots: 5, only: ['parovi'] })  // samo Parovi
 *   __sestoboj.debugGrupaSim({ bots: 2, only: ['asocijacije'] })  // samo Asocijacije (× N)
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
import {
  GRUPA_KVIZ_MIX,
  GRUPA_KVIZ_QUESTIONS,
  GRUPA_KVIZ_SHOW_SECONDS,
  scoreKvizGrupa,
  type GrupaKvizData,
} from '../logic/grupaKviz';
import { KVIZ_ANSWER_SECONDS, KVIZ_GRACE_MS, type KvizPick } from '../logic/kviz';
import { GRUPA_SKOCKO_ATTEMPTS, scoreSkockoGrupa, solvedAttempt, type GrupaSkockoGuess, type GrupaSkockoResult } from '../logic/grupaSkocko';
import { COMBO_LENGTH, feedback, isValidCombo } from '../logic/skocko';
import { applyGrupaPick, linkedRights, scoreParoviGrupa, type GrupaParoviPick, type GrupaParoviResult } from '../logic/grupaParovi';
import { PAIR_COUNT, shuffleRound } from '../logic/parovi';
import { FINAL, TURN_SECONDS, HIT_SECONDS, type AsocSecret } from '../logic/asocijacije';
import {
  applyGuessGrupa,
  applyLeaveGrupa,
  applyOpenGrupa,
  applyPassGrupa,
  applyTimeoutGrupa,
  canGuessTargetGrupa,
  firstAsocStage,
  grupaAsocInitial,
  isFinishedGrupa,
  mayOpenGrupa,
  roundPointsGrupa,
  type GrupaAsocData,
  type GrupaAsocStep,
} from '../logic/grupaAsocijacije';
import type { AsocSetRaw } from './asocSim';
import type { GrupaBackend, GrupaSnapshot } from '../net/grupaApi';
import type { KvizQuestionRaw } from './kvizSim';

const AUTO_S = 5;
const SPIN_S = 5;
const PLAY_S: Record<string, number> = { rijec: 60, broj: 90, sifra: 90, parovi: 60 };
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
  /** Samo ove runde (npr. ['kviz']), umjesto pravog spiska. */
  only?: string[];
}

/** Komplet iz scripts/data/parovi.json. */
export interface ParoviSetRaw {
  id: string;
  pitanje: string;
  parovi: [string, string][];
}

interface KvizSecretQ {
  k: string;
  p: string;
  o: string[];
  c: number;
}

const shuffle = <T>(a: readonly T[]) => {
  const o = [...a];
  for (let i = o.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
};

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
  private readonly only: string[] | null;
  private readonly kvizAll: KvizQuestionRaw[];
  /** Tajni dio kviza: pitanja s tačnim odgovorom i izbori po mjestu dok pitanje traje. */
  private kvizQs: KvizSecretQ[] = [];
  private kvizPicks: (KvizPick | null)[] = [];
  /** Tajni dio Skocka: tajna i table po igraču (id). */
  private skSecret: number[] = [];
  private skBoards = new Map<string, GrupaSkockoGuess[]>();
  private readonly paroviAll: ParoviSetRaw[];
  /** Tajni dio Parova: ključ (key[l] = tačan desni) i table po igraču (id). */
  private parKey: number[] = [];
  private parBoards = new Map<string, GrupaParoviPick[]>();
  private readonly asocAll: AsocSetRaw[];
  /** Tajni dio Asocijacija: tabla i prihvaćeni oblici; korištene asocijacije u partiji. */
  private asocSecret: AsocSecret | null = null;
  private asocUsed = new Set<string>();
  private last = 0;

  constructor(
    words: string[],
    opts: GrupaSimOpts = {},
    kviz: KvizQuestionRaw[] = [],
    parovi: ParoviSetRaw[] = [],
    asoc: AsocSetRaw[] = [],
  ) {
    this.words = words;
    this.dict = new Set(words);
    this.bots = Math.max(1, Math.min(5, opts.bots ?? 3));
    this.skill = Math.max(0, Math.min(1, opts.skill ?? 0.6));
    this.botSpeed = Math.max(0.2, opts.botSpeed ?? 1);
    this.quitter = opts.quitter ?? false;
    this.only = opts.only?.length ? opts.only : null;
    this.kvizAll = kviz;
    this.paroviAll = parovi.filter((x) => Array.isArray(x.parovi) && x.parovi.length === PAIR_COUNT);
    this.asocAll = asoc.filter((x) => Array.isArray(x.kolone) && x.kolone.length === 4);
    this.g = this.lobby('u1', [this.player('u1', 'Ana', 0, true)]);
    this.loop = setInterval(() => this.tick(), 200);
  }

  /** Nova čekaonica (pri pokretanju sima i za revanš). */
  private lobby(owner: string, igraci: GrupaIgrac[]): Grupa {
    const now = this.stamp();
    return {
      // Svaki sim ima svoj id: s istim id-em bi ekran ostao vezan za prethodni (ugašeni) sim.
      id: `g-sim-${now}`,
      code: 'GRP42',
      status: 'waiting',
      owner,
      igraci,
      stages: [],
      stage: 0,
      phase: 'lobby',
      stageData: null,
      kviz: null,
      skocko: null,
      parovi: null,
      asoc: null,
      stageResult: null,
      stagePoints: {},
      playFrom: null,
      deadline: null,
      winner: null,
      endedEarly: false,
      revans: { id: null, by: null },
      createdAt: now,
      updatedAt: now,
    };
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
    this.botsJoin();
    return this.snap();
  }
  /** Botovi ulaze jedan po jedan i nakon malo vremena su spremni. */
  private botsJoin() {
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
  }
  /**
   * Revanš (0044): nova čekaonica s istim botovima. Ako ga je tražio bot (botRevans), on je
   * osnivač: svi su odmah unutra i spremni, a bot pokrene partiju; inače sam ja osnivač.
   */
  async revans(): Promise<GrupaSnapshot> {
    if (this.g.status !== 'finished') throw new Error('revans_closed');
    const by = this.g.revans?.by && this.g.revans.by !== 'u1' ? this.g.revans.by : null;
    if (!by) {
      this.g = this.lobby('u1', [this.player('u1', 'Ana', 0, true)]);
      this.botsJoin();
      return this.snap();
    }
    const old = this.g.igraci.filter((p) => p.id !== 'u1');
    const order = [...old.filter((p) => p.id === by), ...old.filter((p) => p.id !== by), ...this.g.igraci.filter((p) => p.id === 'u1')];
    this.g = this.lobby(by, order.map((p, i) => this.player(p.id, p.name, i, true)));
    this.later(1500, () => void this.start());
    return this.snap();
  }
  /** Iz konzole: bot traži revanš na kraju partije (kao UPDATE starog reda, isti updated_at). */
  botRevans(id = 'u2') {
    if (this.g.status !== 'finished') return 'partija nije završena';
    this.g = { ...this.g, revans: { id: 'g-sim-revans', by: id } };
    const copy = structuredClone(this.g);
    setTimeout(() => this.handlers.forEach((h) => h.onGrupa(structuredClone(copy))), 30);
    return 'ok';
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
      // only: ['asocijacije'] → Asocijacije × N (svako jednom domaćin), kao u pravoj partiji.
      stages: this.only
        ? this.only.flatMap((t) => (t === 'asocijacije' ? x.igraci.map(() => t) : [t]))
        : grupaStages(x.igraci.length),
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
  async kvizAnswer(_id: string, stage: number, q: number, choice: number) {
    this.kvizPick('u1', stage, q, choice);
    return this.snap();
  }
  async skockoGuess(_id: string, stage: number, combo: number[]) {
    this.skGuess('u1', stage, combo);
    return { ...this.snap(), moje: { guesses: structuredClone(this.skBoards.get('u1') ?? []) } };
  }
  async paroviPick(_id: string, stage: number, l: number, r: number) {
    this.parPick('u1', stage, l, r);
    return { ...this.snap(), moje: { picks: structuredClone(this.parBoards.get('u1') ?? []) } };
  }
  async asocOpen(_id: string, stage: number, move: number, field: number) {
    this.asocMove('u1', stage, move, (s, gone) => applyOpenGrupa(s, gone, this.asocSecret!, field));
    return this.snap();
  }
  async asocGuess(_id: string, stage: number, move: number, target: number, text: string) {
    this.asocMove('u1', stage, move, (s, gone) => applyGuessGrupa(s, gone, this.asocSecret!, target, text));
    return this.snap();
  }
  async asocPass(_id: string, stage: number, move: number) {
    this.asocMove('u1', stage, move, (s, gone) => applyPassGrupa(s, gone));
    return this.snap();
  }
  async moje() {
    this.tick();
    const g = this.g;
    const sk = g.skocko !== null || g.stageResult?.type === 'sifra';
    const par = g.parovi !== null || g.stageResult?.type === 'parovi';
    if (par) return { ...this.snap(), moje: this.parBoards.has('u1') ? { picks: structuredClone(this.parBoards.get('u1')!) } : null };
    return { ...this.snap(), moje: sk && this.skBoards.has('u1') ? { guesses: structuredClone(this.skBoards.get('u1')!) } : null };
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
    if (this.g.phase === 'play' && this.g.asoc) {
      // Asocijacije: ako je bio na potezu, potez odmah ide dalje.
      const s = this.g.asoc;
      const seat = this.g.igraci.findIndex((p) => p.id === id);
      const gone = this.gone();
      if (s.turn === seat) this.asocCommit(applyLeaveGrupa(s, gone), seat, 0, Math.max(Date.now(), this.g.playFrom ?? 0) + TURN_SECONDS * 1000);
      else if (isFinishedGrupa(s, gone)) this.asocCommit(s, seat, 0, this.g.deadline ?? Date.now());
    } else if (this.g.phase === 'play' && this.g.kviz) {
      if (this.g.kviz.step === 'ask' && this.allSubmitted()) this.kvizClose();
    } else if (this.g.phase === 'play' && this.allSubmitted()) this.resolve();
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
    else if (g.phase === 'play' && g.kviz) this.kvizAdvance();
    else if (g.phase === 'play' && now >= g.deadline + GRACE_MS) this.resolve();
    else if (g.phase === 'reveal' && now >= g.deadline) this.advance();
  }

  private startStage() {
    const type = this.g.stages[this.g.stage];
    if (type === 'kviz') return this.kvizStart();
    if (type === 'sifra') return this.skStart();
    if (type === 'parovi') return this.parStart();
    if (type === 'asocijacije') return this.asocStart();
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
    if (g.phase === 'play' && g.skocko) return this.skResolve();
    if (g.phase === 'play' && g.parovi) return this.parResolve();
    if (g.phase === 'play' && g.asoc) return this.asocTimeout();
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

  // ---- Kviz (kao 0030_sestoboj_grupa_kviz.sql) --------------------------------

  private kvizStart() {
    const pool = (t: number) => shuffle(this.kvizAll.filter((q) => q.tezina === t)).slice(0, GRUPA_KVIZ_MIX[t as 1 | 2 | 3]);
    const chosen = [...pool(1), ...pool(2), ...pool(3)].slice(0, GRUPA_KVIZ_QUESTIONS);
    if (!chosen.length) throw new Error('no_sets');
    this.kvizQs = chosen.map((q) => {
      const o = shuffle([q.tacan, ...q.netacni]);
      return { k: q.kategorija, p: q.pitanje, o, c: o.indexOf(q.tacan) };
    });
    this.kvizPicks = this.g.igraci.map(() => null);
    const pf = this.stamp() + SPIN_S * 1000;
    const kviz: GrupaKvizData = {
      type: 'kviz',
      n: this.kvizQs.length,
      q: 0,
      step: 'intro',
      qFrom: null,
      kategorija: null,
      pitanje: null,
      odgovori: null,
      last: null,
      hist: [],
    };
    this.mutate((g) => ({ ...g, phase: 'play', stageData: null, kviz, stageResult: null, playFrom: pf, deadline: pf }));
  }

  /** Istekli koraci (bez sustizanja više pitanja odjednom — sim se tiče svakih 200 ms). */
  private kvizAdvance() {
    const g = this.g;
    const d = g.kviz;
    if (!d || g.deadline === null) return;
    const now = Date.now();
    if ((d.step === 'intro' || d.step === 'show') && now >= g.deadline) {
      if (d.step === 'show' && d.q + 1 >= d.n) return this.advance();
      this.kvizAsk(d.step === 'intro' ? 0 : d.q + 1);
    } else if (d.step === 'ask' && now > g.deadline + KVIZ_GRACE_MS) this.kvizClose();
  }

  private kvizAsk(q: number) {
    const sq = this.kvizQs[q];
    const from = this.stamp();
    this.kvizPicks = this.g.igraci.map(() => null);
    this.mutate((g) => ({
      ...g,
      kviz: { ...g.kviz!, q, step: 'ask', qFrom: from, kategorija: sq.k, pitanje: sq.p, odgovori: sq.o, last: null },
      deadline: from + KVIZ_ANSWER_SECONDS * 1000,
      igraci: g.igraci.map((p) => ({ ...p, submitted: false })),
    }));
    // Botovi odgovaraju u nasumično vrijeme; bolji bot češće tačno.
    const stage = this.g.stage;
    this.g.igraci.forEach((p) => {
      if (p.id === 'u1' || p.left) return;
      const ms = (1200 + Math.random() * 7500) / this.botSpeed;
      if (ms > KVIZ_ANSWER_SECONDS * 1000 - 200 || Math.random() < 0.06) return; // ne stigne
      this.later(ms, () => {
        const r = Math.random();
        const choice = r < 0.07 ? -1 : r < 0.35 + 0.55 * this.skill ? sq.c : (sq.c + 1 + Math.floor(Math.random() * 3)) % 4;
        this.kvizPick(p.id, stage, q, choice);
      });
    });
  }

  private kvizPick(id: string, stage: number, q: number, choice: number) {
    const g = this.g;
    const d = g.kviz;
    if (g.phase !== 'play' || g.stage !== stage || !d) {
      if (id === 'u1') throw new Error('round_closed');
      return; // bot zakasnio u sljedeću rundu
    }
    if (d.step !== 'ask' || d.q !== q || d.qFrom === null || g.deadline === null) return;
    const now = Date.now();
    if (now < d.qFrom || now > g.deadline + KVIZ_GRACE_MS) return;
    const seat = g.igraci.findIndex((p) => p.id === id);
    const p = g.igraci[seat];
    if (!p || p.left || this.kvizPicks[seat]) return;
    this.kvizPicks[seat] = { c: choice, ms: Math.max(0, now - d.qFrom) };
    this.mutate((x) => ({ ...x, igraci: x.igraci.map((y) => (y.id === id ? { ...y, submitted: true } : y)) }));
    if (this.allSubmitted()) this.kvizClose();
  }

  private kvizClose() {
    const g = this.g;
    const d = g.kviz;
    if (!d || d.step !== 'ask') return;
    const picks = g.igraci.map((p, i) => (p.left ? null : (this.kvizPicks[i] ?? null)));
    const correct = this.kvizQs[d.q].c;
    const pts = scoreKvizGrupa(correct, picks);
    const prev = g.stagePoints[g.stage] ?? g.igraci.map(() => 0);
    this.kvizPicks = g.igraci.map(() => null);
    this.mutate((x) => ({
      ...x,
      kviz: {
        ...d,
        step: 'show',
        last: { correct, igraci: picks.map((p, i) => ({ c: p?.c ?? null, ms: p?.ms ?? null, pts: pts[i] })) },
        hist: [...d.hist, pts],
      },
      stagePoints: { ...x.stagePoints, [x.stage]: prev.map((v, i) => v + pts[i]) },
      deadline: this.stamp() + GRUPA_KVIZ_SHOW_SECONDS * 1000,
      igraci: x.igraci.map((p, i) => ({ ...p, score: p.score + pts[i] })),
    }));
  }

  // ---- Skocko (kao 0032_sestoboj_grupa_skocko.sql) ---------------------------

  private skStart() {
    const r = () => Math.floor(Math.random() * 6);
    this.skSecret = [r(), r(), r(), r()];
    this.skBoards.clear();
    const n = this.g.igraci.length;
    const pf = this.stamp() + SPIN_S * 1000;
    this.mutate((g) => ({
      ...g,
      phase: 'play',
      stageData: null,
      kviz: null,
      skocko: { type: 'sifra', tries: new Array<number>(n).fill(0), solved: new Array<boolean>(n).fill(false) },
      stageResult: null,
      playFrom: pf,
      deadline: pf + PLAY_S.sifra * 1000,
      igraci: g.igraci.map((p) => ({ ...p, submitted: false })),
    }));
    // Bot unaprijed „zna“ u kojem pokušaju pogađa (bolji bot ranije, ponekad nikad).
    const stage = this.g.stage;
    this.g.igraci.forEach((p) => {
      if (p.id === 'u1' || p.left) return;
      const solveAt = Math.random() < 0.2 ? null : 2 + Math.floor(Math.random() * (5 - 3 * this.skill));
      let t = SPIN_S * 1000;
      for (let a = 1; a <= GRUPA_SKOCKO_ATTEMPTS; a++) {
        t += (5000 + Math.random() * 9000) / this.botSpeed;
        const hit = a === solveAt;
        this.later(t, () => this.skGuess(p.id, stage, hit ? this.skSecret : this.skWrong()));
        if (hit) break;
      }
    });
  }

  private skWrong(): number[] {
    for (;;) {
      const c = Array.from({ length: COMBO_LENGTH }, () => Math.floor(Math.random() * 6));
      if (c.join() !== this.skSecret.join()) return c;
    }
  }

  private skGuess(id: string, stage: number, combo: number[]) {
    const g = this.g;
    const d = g.skocko;
    const fail = (code: string) => {
      if (id === 'u1') throw new Error(code);
    };
    if (g.phase !== 'play' || g.stage !== stage || !d) return fail('round_closed');
    const now = Date.now();
    if (g.playFrom !== null && now < g.playFrom - 1000) return fail('too_early');
    if (g.deadline !== null && now > g.deadline + GRACE_MS) return fail('round_closed');
    if (!isValidCombo(combo)) return fail('invalid_answer');
    const seat = g.igraci.findIndex((p) => p.id === id);
    const p = g.igraci[seat];
    if (!p || p.left || p.submitted) return fail('round_closed');
    const list = this.skBoards.get(id) ?? [];
    if (list.length >= GRUPA_SKOCKO_ATTEMPTS) return fail('round_closed');
    const next = [...list, { combo: [...combo], ...feedback(this.skSecret, combo) }];
    this.skBoards.set(id, next);
    const solved = next[next.length - 1].red === COMBO_LENGTH;
    const fin = solved || next.length >= GRUPA_SKOCKO_ATTEMPTS;
    this.mutate((x) => ({
      ...x,
      skocko: {
        type: 'sifra',
        tries: x.skocko!.tries.map((t, i) => (i === seat ? next.length : t)),
        solved: x.skocko!.solved.map((v, i) => (i === seat ? solved : v)),
      },
      igraci: fin ? x.igraci.map((q, i) => (i === seat ? { ...q, submitted: true } : q)) : x.igraci,
    }));
    if (fin && this.allSubmitted()) this.skResolve();
  }

  private skResolve() {
    const g = this.g;
    if (g.phase !== 'play' || !g.skocko) return;
    const boards = g.igraci.map((p) => (p.left ? [] : (this.skBoards.get(p.id) ?? [])));
    const points = boards.map((b) => scoreSkockoGrupa(b));
    const result: GrupaSkockoResult = {
      type: 'sifra',
      secret: [...this.skSecret],
      igraci: boards.map((b, i) => ({ guesses: structuredClone(b), attempt: solvedAttempt(b), points: points[i] })),
    };
    this.mutate((x) => ({
      ...x,
      phase: 'reveal',
      stageResult: result,
      stagePoints: { ...x.stagePoints, [x.stage]: points },
      deadline: this.stamp() + REVEAL_S * 1000,
      igraci: x.igraci.map((p, i) => ({ ...p, score: p.score + points[i] })),
    }));
  }

  // ---- Parovi (kao 0034_sestoboj_grupa_parovi.sql) ---------------------------

  private parStart() {
    const set = this.paroviAll[Math.floor(Math.random() * this.paroviAll.length)] ?? {
      id: 'x',
      pitanje: 'Spoji broj s njegovim imenom',
      parovi: ['jedan', 'dva', 'tri', 'četiri', 'pet', 'šest', 'sedam', 'osam'].map((w, i) => [String(i + 1), w] as [string, string]),
    };
    const round = shuffleRound(set.parovi);
    this.parKey = round.key;
    this.parBoards.clear();
    const n = this.g.igraci.length;
    const pf = this.stamp() + SPIN_S * 1000;
    this.mutate((g) => ({
      ...g,
      phase: 'play',
      stageData: null,
      kviz: null,
      skocko: null,
      parovi: {
        type: 'parovi',
        pitanje: set.pitanje,
        left: round.left,
        right: round.right,
        done: new Array<number>(n).fill(0),
        hits: new Array<number>(n).fill(0),
      },
      stageResult: null,
      playFrom: pf,
      deadline: pf + PLAY_S.parovi * 1000,
      igraci: g.igraci.map((p) => ({ ...p, submitted: false })),
    }));
    // Bot spaja pojam po pojam (2–7 s po potezu); bolji bot češće pogodi.
    const stage = this.g.stage;
    this.g.igraci.forEach((p) => {
      if (p.id === 'u1' || p.left) return;
      let t = SPIN_S * 1000;
      for (let l = 0; l < PAIR_COUNT; l++) {
        t += (2000 + Math.random() * 5000) / this.botSpeed;
        const hit = Math.random() < 0.4 + 0.55 * this.skill;
        this.later(t, () => {
          const list = this.parBoards.get(p.id) ?? [];
          if (list.length !== l) return;
          const used = linkedRights(list);
          const wrong = [...Array(PAIR_COUNT).keys()].filter((r) => r !== this.parKey[l] && !used.has(r));
          const r = hit || !wrong.length ? this.parKey[l] : wrong[Math.floor(Math.random() * wrong.length)];
          this.parPick(p.id, stage, l, r);
        });
      }
    });
  }

  private parPick(id: string, stage: number, l: number, r: number) {
    const g = this.g;
    const d = g.parovi;
    const fail = (code: string) => {
      if (id === 'u1') throw new Error(code);
    };
    if (g.phase !== 'play' || g.stage !== stage || !d) return fail('round_closed');
    const now = Date.now();
    if (g.deadline !== null && now > g.deadline + GRACE_MS) return fail('round_closed');
    if (g.playFrom !== null && now < g.playFrom - 1000) return fail('too_early');
    if (!Number.isInteger(l) || !Number.isInteger(r) || l < 0 || l >= PAIR_COUNT || r < 0 || r >= PAIR_COUNT) return fail('invalid_answer');
    const seat = g.igraci.findIndex((p) => p.id === id);
    const p = g.igraci[seat];
    if (!p || p.left || p.submitted) return fail('round_closed');
    const list = this.parBoards.get(id) ?? [];
    if (list.length >= PAIR_COUNT) return fail('round_closed');
    if (l !== list.length) return; // zastario potez
    const next = applyGrupaPick(list, this.parKey, r);
    if (!next) return fail('invalid_answer');
    this.parBoards.set(id, next);
    const fin = next.length >= PAIR_COUNT;
    const hits = next.filter((x) => x.ok).length;
    this.mutate((x) => ({
      ...x,
      parovi: {
        ...x.parovi!,
        done: x.parovi!.done.map((v, i) => (i === seat ? next.length : v)),
        hits: x.parovi!.hits.map((v, i) => (i === seat ? hits : v)),
      },
      igraci: fin ? x.igraci.map((q, i) => (i === seat ? { ...q, submitted: true } : q)) : x.igraci,
    }));
    if (fin && this.allSubmitted()) this.parResolve();
  }

  private parResolve() {
    const g = this.g;
    if (g.phase !== 'play' || !g.parovi) return;
    const boards = g.igraci.map((p) => (p.left ? [] : (this.parBoards.get(p.id) ?? [])));
    const points = boards.map((b) => scoreParoviGrupa(b));
    const result: GrupaParoviResult = {
      type: 'parovi',
      key: [...this.parKey],
      igraci: boards.map((b, i) => ({ picks: structuredClone(b), points: points[i] })),
    };
    this.mutate((x) => ({
      ...x,
      phase: 'reveal',
      stageResult: result,
      stagePoints: { ...x.stagePoints, [x.stage]: points },
      deadline: this.stamp() + REVEAL_S * 1000,
      igraci: x.igraci.map((p, i) => ({ ...p, score: p.score + points[i] })),
    }));
  }

  // ---- Asocijacije (kao 0036_sestoboj_grupa_asocijacije.sql) ------------------

  private gone() {
    return this.g.igraci.map((p) => p.left);
  }

  private asocStart() {
    // Runda domaćina koji je izašao se preskače (Asocijacije su zadnje u partiji).
    const first = firstAsocStage(this.g.stages);
    let st = this.g.stage;
    while (st < this.g.stages.length && this.g.igraci[st - first]?.left !== false) st++;
    if (st >= this.g.stages.length) return this.finish(false);
    const fresh = this.asocAll.filter((x) => !this.asocUsed.has(x.id));
    const set = (fresh.length ? fresh : this.asocAll)[Math.floor(Math.random() * (fresh.length || this.asocAll.length))];
    if (!set) throw new Error('no_sets');
    this.asocUsed.add(set.id);
    this.asocSecret = {
      fields: set.kolone.flatMap((k) => k.polja),
      cols: set.kolone.map((k) => [k.rjesenje, ...k.prihvata]),
      final: [set.konacno, ...set.prihvata],
    };
    const pf = this.stamp() + SPIN_S * 1000;
    this.mutate((g) => ({
      ...g,
      stage: st,
      phase: 'play',
      stageData: null,
      kviz: null,
      skocko: null,
      parovi: null,
      asoc: grupaAsocInitial(g.igraci.length, st - first),
      stageResult: null,
      playFrom: pf,
      deadline: pf + TURN_SECONDS * 1000,
    }));
    this.asocBotLater();
  }

  /** Potez igrača `id` (provjere kao _grupa_asoc_check); zastario potez se tiho ignoriše. */
  private asocMove(
    id: string,
    stage: number,
    move: number,
    fn: (s: GrupaAsocData, gone: boolean[]) => GrupaAsocStep | null,
  ) {
    const g = this.g;
    const s = g.asoc;
    const fail = (code: string) => {
      if (id === 'u1') throw new Error(code);
    };
    if (g.phase !== 'play' || g.stage !== stage || !s || !this.asocSecret) return fail('round_closed');
    const seat = g.igraci.findIndex((p) => p.id === id);
    if (seat < 0 || g.igraci[seat].left) return fail('round_closed');
    const now = Date.now();
    if (g.deadline !== null && now > g.deadline + GRACE_MS) return this.asocTimeout();
    if ((g.playFrom !== null && now < g.playFrom) || move !== s.move) return; // zastario / prerani potez
    if (s.turn !== seat) return fail('not_your_turn');
    const step = fn(s, this.gone());
    if (!step) return fail('invalid_answer');
    const kind = step.state.last?.kind;
    const next = kind === 'open' ? (g.deadline ?? now) : now + (step.hit ? HIT_SECONDS : TURN_SECONDS) * 1000;
    this.asocCommit(step.state, seat, step.points, next);
  }

  /** Jedna izmjena: bodovi poteza + sljedeći rok, ili kraj runde (kao _grupa_asoc_commit). */
  private asocCommit(s: GrupaAsocData, seat: number, pts: number, next: number) {
    const gone = this.gone();
    const round = this.g.igraci.map((_, i) => roundPointsGrupa(s, i));
    const fin = isFinishedGrupa(s, gone);
    const sec = this.asocSecret!;
    this.mutate((x) => ({
      ...x,
      asoc: s,
      igraci: x.igraci.map((p, i) => (i === seat ? { ...p, score: p.score + pts } : p)),
      stagePoints: { ...x.stagePoints, [x.stage]: round },
      ...(fin
        ? {
            phase: 'reveal' as const,
            stageResult: {
              type: 'asocijacije' as const,
              host: s.host,
              fields: [...sec.fields],
              cols: sec.cols.map((c) => c[0]),
              final: sec.final[0],
              igraci: round.map((points) => ({ points })),
            },
            deadline: this.stamp() + REVEAL_S * 1000,
          }
        : { deadline: next }),
    }));
    if (!fin) this.asocBotLater();
  }

  /** Istekao rok poteza (sim se tiče svakih 200 ms, pa najviše jedan propušten potez). */
  private asocTimeout() {
    const g = this.g;
    const s = g.asoc;
    if (g.phase !== 'play' || !s || !this.asocSecret || g.deadline === null) return;
    const closed = s.fields.flatMap((f, i) => (f === null ? [i] : []));
    const field = mayOpenGrupa(s, this.gone()) ? closed[Math.floor(Math.random() * closed.length)] : null;
    const step = applyTimeoutGrupa(s, this.gone(), this.asocSecret, field);
    if (!step) return;
    this.asocCommit(step.state, s.turn, 0, g.deadline + GRACE_MS + TURN_SECONDS * 1000);
  }

  /** Bot na potezu odigra korak nakon malo „razmišljanja“ (poslije vrtnje). */
  private asocBotLater() {
    const g = this.g;
    const s = g.asoc;
    if (g.phase !== 'play' || !s) return;
    const p = g.igraci[s.turn];
    if (!p || p.id === 'u1' || p.left) return;
    // Ponekad bot zaboravi da igra (rok istekne).
    if (s.last?.kind !== 'open' && Math.random() < 0.05) return;
    const wait = Math.max(0, (g.playFrom ?? 0) - Date.now()) + (1500 + Math.random() * 3500) / this.botSpeed;
    const stage = g.stage;
    const move = s.move;
    this.later(wait, () => this.asocBot(p.id, stage, move));
  }

  private asocBot(id: string, stage: number, move: number) {
    const g = this.g;
    const s = g.asoc;
    const sec = this.asocSecret;
    if (g.phase !== 'play' || g.stage !== stage || !s || !sec || s.move !== move) return;
    const gone = this.gone();
    const act = (fn: (s: GrupaAsocData, gone: boolean[]) => GrupaAsocStep | null) => this.asocMove(id, stage, move, fn);
    if (mayOpenGrupa(s, gone)) {
      // Otvara polje u nekoj neriješenoj koloni.
      const closed = s.fields.flatMap((f, i) => (f === null && s.cols[Math.floor(i / 4)] === null ? [i] : []));
      const any = s.fields.flatMap((f, i) => (f === null ? [i] : []));
      const pool = closed.length ? closed : any;
      return act((x, gn) => applyOpenGrupa(x, gn, sec, pool[Math.floor(Math.random() * pool.length)]));
    }
    // Pogađa: konačno (češće kad je više riješeno), pa kolona s najviše otvorenih polja.
    const solved = s.cols.filter((c) => c !== null).length;
    const open = s.fields.filter((f) => f !== null).length;
    if (canGuessTargetGrupa(s, gone, FINAL) && Math.random() < this.skill * (0.05 + 0.18 * solved) * (0.4 + open / 16)) {
      return act((x, gn) => applyGuessGrupa(x, gn, sec, FINAL, sec.final[0]));
    }
    const cols = [0, 1, 2, 3]
      .filter((c) => canGuessTargetGrupa(s, gone, c))
      .map((c) => ({ c, n: [0, 1, 2, 3].filter((r) => s.fields[c * 4 + r] !== null).length }))
      .sort((a, b) => b.n - a.n);
    const best = cols[0];
    if (best && Math.random() < 0.08 + this.skill * (best.n / 4) * 0.8) {
      return act((x, gn) => applyGuessGrupa(x, gn, sec, best.c, sec.cols[best.c][0]));
    }
    if (best && Math.random() < 0.3) return act((x, gn) => applyGuessGrupa(x, gn, sec, best.c, 'nešto'));
    return act((x, gn) => applyPassGrupa(x, gn));
  }

  private advance() {
    if (this.g.stage + 1 >= this.g.stages.length) return this.finish(false);
    this.mutate((g) => ({
      ...g,
      stage: g.stage + 1,
      phase: 'generate',
      stageData: null,
      kviz: null,
      skocko: null,
      parovi: null,
      asoc: null,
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
