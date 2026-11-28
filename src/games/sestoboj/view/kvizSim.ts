/**
 * SAMO ZA RAZVOJ: lažni „server“ za Ko ne zna, ne zna, da se cijela runda može odigrati u
 * pregledniku bez baze (gost, `dev-guest`). Prati SQL iz 0015_kviz.sql korak po korak
 * (`_kviz_advance`, `_kviz_close`, `duel_kviz_answer`), a bodove računa `kvizPoints`
 * (koju PGlite test poredi sa SQL-om).
 *
 * Konzola: `__sestoboj.debugKvizSim({ bot: { tacnost: 0.7, min: 1500, max: 7000 } })` — ti si p1,
 * protivnika (p2) igra „bot“ i njegovi odgovori stižu kao Realtime poruke (applyDuel bez force).
 * Ručno: `__sestoboj.kviz.answer('p2', 2)`, `.expire()` (rok trenutnog koraka je prošao),
 * `.offline(30)` (niko nije bio tu 30 s → sustizanje), `.bot(false)`.
 */
import { parseDuel, type Duel, type Side } from '../logic/duel';
import {
  KVIZ_ANSWER_SECONDS,
  KVIZ_GRACE_MS,
  KVIZ_MIX,
  KVIZ_SHOW_SECONDS,
  kvizPoints,
  type KvizPick,
} from '../logic/kviz';
import type { DuelSnapshot } from '../net/api';

const REVEAL_MS = 10_000;
const SPIN_MS = 5000;

export interface KvizQuestionRaw {
  id: string;
  kategorija: string;
  tezina: 1 | 2 | 3;
  pitanje: string;
  tacan: string;
  netacni: string[];
}

interface SecretQ {
  k: string;
  p: string;
  o: string[];
  c: number;
}

type Json = Record<string, unknown>;

export interface KvizBot {
  /** Vjerovatnoća tačnog odgovora (0..1). */
  tacnost: number;
  /** Vrijeme odgovora od početka pitanja (ms), nasumično između min i max. */
  min: number;
  max: number;
}

const shuffle = <T>(a: T[]) => {
  const o = [...a];
  for (let i = o.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
};

export class KvizSim {
  private raw: Json;
  private readonly qs: SecretQ[];
  private picks: Record<Side, KvizPick | null> = { p1: null, p2: null };
  private res: Json[] = [];
  private deadline: number;
  private botTimer: ReturnType<typeof setTimeout> | undefined;
  /** Šalje stanje kao Realtime poruku. */
  onMessage: (s: DuelSnapshot) => void = () => {};

  constructor(
    all: KvizQuestionRaw[],
    private readonly host: Side = 'p1',
    private botCfg: KvizBot | null = { tacnost: 0.65, min: 1500, max: 8000 },
  ) {
    const pick: KvizQuestionRaw[] = [];
    for (const t of [1, 2, 3] as const) pick.push(...shuffle(all.filter((q) => q.tezina === t)).slice(0, KVIZ_MIX[t]));
    this.qs = pick.map((q) => {
      const o = shuffle([q.tacan, ...q.netacni]);
      return { k: q.kategorija, p: q.pitanje, o, c: o.indexOf(q.tacan) };
    });
    const now = Date.now();
    const playFrom = now + SPIN_MS;
    this.deadline = playFrom;
    this.raw = {
      id: 'sim-kviz',
      code: 'KVIZ',
      status: 'playing',
      p1: 'u1',
      p2: 'u2',
      p1_name: 'ana',
      p2_name: 'bobo',
      stages: ['kviz'],
      stage: host === 'p1' ? 0 : 1,
      phase: 'play',
      play_from: new Date(playFrom).toISOString(),
      deadline: new Date(playFrom).toISOString(),
      stage_result: null,
      p1_score: 0,
      p2_score: 0,
      updated_at: new Date(now).toISOString(),
      stage_data: {
        type: 'kviz', n: this.qs.length, q: 0, step: 'intro', q_from: null, kategorija: null,
        pitanje: null, odgovori: null, answered: { p1: false, p2: false }, last: null, hist: [],
      },
    };
    if (host === 'p2') this.raw.stages = ['kviz', 'kviz'];
  }

  snapshot(): DuelSnapshot {
    return { duel: parseDuel(JSON.parse(JSON.stringify(this.raw))) as Duel, clockOffset: 0 };
  }

  private get data() {
    return this.raw.stage_data as Json;
  }

  private ask(q: number, from: number, hist: unknown[]): Json {
    const s = this.qs[q];
    return {
      type: 'kviz', n: this.qs.length, q, step: 'ask', q_from: new Date(from).toISOString(),
      kategorija: s.k, pitanje: s.p, odgovori: s.o, answered: { p1: false, p2: false }, last: null, hist,
    };
  }

  /** _kviz_close: bodovi, show, historija. */
  private close(data: Json): { data: Json; p1: number; p2: number } {
    const q = data.q as number;
    const c = this.qs[q].c;
    const pts = kvizPoints(c, this.picks.p1, this.picks.p2, this.host);
    const shown = (p: KvizPick | null, n: number) => ({ c: p ? p.c : null, ms: p ? p.ms : null, pts: n });
    const last = { correct: c, p1: shown(this.picks.p1, pts.p1), p2: shown(this.picks.p2, pts.p2) };
    this.res.push(last);
    this.picks = { p1: null, p2: null };
    return { data: { ...data, step: 'show', last, hist: [...(data.hist as unknown[]), pts] }, p1: pts.p1, p2: pts.p2 };
  }

  private commit(data: Json, add1: number, add2: number, next: number, finished: boolean) {
    const now = Date.now();
    this.raw.p1_score = (this.raw.p1_score as number) + add1;
    this.raw.p2_score = (this.raw.p2_score as number) + add2;
    this.raw.stage_data = data;
    if (finished) {
      const hist = data.hist as { p1: number; p2: number }[];
      this.raw.phase = 'reveal';
      this.raw.stage_result = {
        type: 'kviz',
        host: this.host,
        pitanja: this.res.map((r, i) => ({ pitanje: this.qs[i].p, odgovori: this.qs[i].o, correct: this.qs[i].c, p1: r.p1, p2: r.p2 })),
        p1: { points: hist.reduce((a, h) => a + h.p1, 0) },
        p2: { points: hist.reduce((a, h) => a + h.p2, 0) },
      };
      this.deadline = now + REVEAL_MS;
      clearTimeout(this.botTimer);
    } else {
      this.deadline = next;
    }
    this.raw.deadline = new Date(this.deadline).toISOString();
    this.raw.updated_at = new Date(now).toISOString();
  }

  /** _kviz_advance: odradi istekle korake; zadnji napravljeni dobija živo vrijeme. */
  private advance(): boolean {
    if (this.raw.phase !== 'play') return false;
    const now = Date.now();
    let data = this.data;
    let dl = this.deadline;
    let add1 = 0;
    let add2 = 0;
    let changed = false;
    let fin = false;
    let kind = '';
    for (;;) {
      const st = data.step as string;
      const q = data.q as number;
      if ((st === 'intro' || st === 'show') && now >= dl) {
        if (st === 'show' && q + 1 >= this.qs.length) {
          fin = changed = true;
          break;
        }
        data = this.ask(st === 'intro' ? 0 : q + 1, dl, data.hist as unknown[]);
        dl += KVIZ_ANSWER_SECONDS * 1000;
        kind = 'ask';
        changed = true;
      } else if (st === 'ask' && now > dl + KVIZ_GRACE_MS) {
        const r = this.close(data);
        data = r.data;
        add1 += r.p1;
        add2 += r.p2;
        dl += KVIZ_GRACE_MS + KVIZ_SHOW_SECONDS * 1000;
        kind = 'show';
        changed = true;
      } else break;
    }
    if (!changed) return false;
    if (!fin) {
      if (kind === 'ask') {
        data = { ...data, q_from: new Date(now).toISOString() };
        dl = now + KVIZ_ANSWER_SECONDS * 1000;
      } else dl = now + KVIZ_SHOW_SECONDS * 1000;
    }
    this.commit(data, add1, add2, dl, fin);
    if (kind === 'ask' && !fin) this.scheduleBot();
    return true;
  }

  /** duel_kviz_answer */
  private doAnswer(side: Side, q: number, choice: number): DuelSnapshot {
    if (this.raw.phase !== 'play') throw new Error('round_closed');
    if (!Number.isInteger(choice) || choice < -1 || choice > 3) throw new Error('invalid_answer');
    this.advance();
    const data = this.data;
    const now = Date.now();
    if (this.raw.phase !== 'play' || data.step !== 'ask' || q !== data.q || now < Date.parse(data.q_from as string)) {
      return this.snapshot();
    }
    if (this.picks[side]) return this.snapshot();
    this.picks[side] = { c: choice, ms: Math.max(0, now - Date.parse(data.q_from as string)) };
    const next = { ...data, answered: { ...(data.answered as Json), [side]: true } };
    const him: Side = side === 'p1' ? 'p2' : 'p1';
    if (this.picks[him]) {
      const r = this.close(next);
      this.commit(r.data, r.p1, r.p2, now + KVIZ_SHOW_SECONDS * 1000, false);
    } else {
      this.commit(next, 0, 0, this.deadline, false);
    }
    return this.snapshot();
  }

  private scheduleBot() {
    clearTimeout(this.botTimer);
    const cfg = this.botCfg;
    if (!cfg) return;
    const q = this.data.q as number;
    const ms = cfg.min + Math.random() * (cfg.max - cfg.min);
    this.botTimer = setTimeout(() => {
      const right = Math.random() < cfg.tacnost;
      const c = this.qs[q].c;
      this.onMessage(this.doAnswer('p2', q, right ? c : (c + 1 + Math.floor(Math.random() * 3)) % 4));
    }, ms);
  }

  // --- Isti potpisi kao DuelApi (ono što ekran kviza zove) ---
  async kvizAnswer(_id: string, _stage: number, q: number, choice: number) {
    await new Promise((r) => setTimeout(r, 120));
    return this.doAnswer('p1', q, choice);
  }
  async sync() {
    await new Promise((r) => setTimeout(r, 80));
    if (this.raw.phase === 'reveal' && Date.now() >= this.deadline) {
      this.raw.status = 'finished';
      this.raw.winner =
        (this.raw.p1_score as number) > (this.raw.p2_score as number) ? 'u1'
        : (this.raw.p2_score as number) > (this.raw.p1_score as number) ? 'u2' : null;
      this.raw.deadline = null;
      this.raw.updated_at = new Date().toISOString();
    } else this.advance();
    return this.snapshot();
  }

  // --- Iz konzole ---
  answer(side: Side, choice: number) {
    const s = this.doAnswer(side, this.data.q as number, choice);
    this.onMessage(s);
    return s;
  }
  /** Rok trenutnog koraka je prošao (za ask i preko grace perioda). */
  expire() {
    this.shift(Math.max(0, this.deadline - Date.now()) + KVIZ_GRACE_MS + 100);
    return 'ok — sljedeći sync odradi korak';
  }
  /** Niko nije bio tu `s` sekundi nakon roka. */
  offline(s: number) {
    this.shift(Math.max(0, this.deadline - Date.now()) + s * 1000);
    return 'ok — sljedeći sync sustigne';
  }
  bot(on: boolean | KvizBot) {
    this.botCfg = on === true ? { tacnost: 0.65, min: 1500, max: 8000 } : on || null;
    if (!this.botCfg) clearTimeout(this.botTimer);
  }
  stop() {
    clearTimeout(this.botTimer);
  }
  private shift(ms: number) {
    this.deadline -= ms;
    this.raw.deadline = new Date(this.deadline).toISOString();
    const d = this.data;
    if (d.q_from) this.raw.stage_data = { ...d, q_from: new Date(Date.parse(d.q_from as string) - ms).toISOString() };
    if (this.raw.play_from) this.raw.play_from = new Date(Date.parse(this.raw.play_from as string) - ms).toISOString();
  }
}
