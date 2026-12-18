import { describe, expect, it, vi } from 'vitest';
import {
  addPending,
  isRetryable,
  loadPending,
  makePending,
  mightBeSaved,
  parsePending,
  PENDING_MAX,
  pendingKey,
  queueScore,
  sendPendingScores,
  type PendingScore,
  type PendingStorage,
} from './pendingScores';

/** localStorage u memoriji; `full` glumi pun telefon. */
function memoryStorage() {
  const data = new Map<string, string>();
  const s = {
    data,
    full: false,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (s.full) throw new Error('QuotaExceededError');
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  };
  return s;
}

const U = 'igrac-1';
const item = (score: number, at = 1000, maybeSaved = false): PendingScore =>
  makePending('slozi', { score, durationMs: 5000 }, maybeSaved, at)!;

describe('red na telefonu', () => {
  it('pravi stavku samo od ispravnog rezultata', () => {
    expect(makePending('slozi', { score: 12.4, durationMs: 99.6 }, true, 5)).toMatchObject({
      gameId: 'slozi',
      score: 12,
      durationMs: 100,
      at: 5,
      maybeSaved: true,
    });
    expect(makePending('slozi', { score: -1, durationMs: 0 }, false)).toBeNull();
    expect(makePending('Loš ID', { score: 1, durationMs: 0 }, false)).toBeNull();
  });

  it('čita samo ispravne stavke', () => {
    const ok = item(10);
    expect(parsePending(JSON.stringify([ok, { ...ok, id: 5 }, { ...ok, score: -3 }, null, 'x']))).toEqual([ok]);
    expect(parsePending('nije json')).toEqual([]);
    expect(parsePending('{"a":1}')).toEqual([]);
    expect(parsePending(null)).toEqual([]);
  });

  it('ima granicu: otpadaju najstariji', () => {
    let q: PendingScore[] = [];
    for (let i = 0; i < PENDING_MAX + 5; i++) q = addPending(q, item(i, i));
    expect(q).toHaveLength(PENDING_MAX);
    expect(q[0].score).toBe(5);
    expect(q[q.length - 1].score).toBe(PENDING_MAX + 4);
  });

  it('čuva red po igraču', () => {
    const st = memoryStorage();
    expect(queueScore(U, 'soliter', { score: 1200, durationMs: 60_000 }, true, st, 7)).toBe(true);
    expect(queueScore('drugi', 'slozi', { score: 50, durationMs: 1 }, false, st)).toBe(true);
    expect(loadPending(U, st)).toMatchObject([{ gameId: 'soliter', score: 1200, at: 7, maybeSaved: true }]);
    expect(st.data.has(pendingKey(U))).toBe(true);
    expect(pendingKey(U)).toBe('igrice.neposlano.igrac-1');
  });

  it('bez localStorage-a ili kad je pun: javi da nije sačuvano', () => {
    expect(queueScore(U, 'slozi', { score: 1, durationMs: 1 }, false, null)).toBe(false);
    const st = memoryStorage();
    st.full = true;
    expect(queueScore(U, 'slozi', { score: 1, durationMs: 1 }, false, st)).toBe(false);
    const broken: PendingStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(loadPending(U, broken)).toEqual([]);
  });
});

describe('koje greške čekaju', () => {
  it('mreža, isteklo vrijeme, server i ograničenje: da', () => {
    for (const e of [
      { message: 'timeout' },
      { message: 'TypeError: Failed to fetch' },
      { message: 'TypeError: Load failed' },
      { message: 'TypeError: NetworkError when attempting to fetch resource.' },
      { message: 'rate_limited: previše rezultata u minuti' },
      { message: 'JWT expired', code: 'PGRST301' },
      { message: 'permission denied for table scores', code: '42501' },
      { message: '<html>', status: 502 },
      { message: '', status: 0 },
    ]) {
      expect(isRetryable(e)).toBe(true);
    }
  });

  it('neispravan rezultat ili nepoznata igra: ne', () => {
    for (const e of [
      { message: 'new row for relation "scores" violates check constraint', code: '23514', status: 400 },
      { message: 'insert or update on table "scores" violates foreign key constraint', code: '23503', status: 409 },
      { message: 'invalid_result' },
      null,
      undefined,
    ]) {
      expect(isRetryable(e)).toBe(false);
    }
  });

  it('poslije ograničenja rezultat sigurno nije upisan, poslije isteka možda jeste', () => {
    expect(mightBeSaved({ message: 'rate_limited' })).toBe(false);
    expect(mightBeSaved({ message: 'timeout' })).toBe(true);
  });
});

describe('slanje reda', () => {
  const setup = (items: PendingScore[]) => {
    const st = memoryStorage();
    st.setItem(pendingKey(U), JSON.stringify(items));
    return st;
  };

  it('šalje redom i briše poslane', async () => {
    const st = setup([item(1, 1), item(2, 2), item(3, 3)]);
    const sent: number[] = [];
    const r = await sendPendingScores(U, {
      storage: st,
      send: async (q) => void sent.push(q.score),
      alreadySaved: async () => false,
    });
    expect(sent).toEqual([1, 2, 3]);
    expect(r).toEqual({ sent: 3, dropped: 0, left: 0, stoppedBy: null });
    expect(st.data.has(pendingKey(U))).toBe(false);
  });

  it('bez mreže stane i ništa ne briše', async () => {
    const st = setup([item(1, 1), item(2, 2)]);
    const r = await sendPendingScores(U, {
      storage: st,
      send: async () => {
        throw new Error('TypeError: Failed to fetch');
      },
      alreadySaved: async () => false,
    });
    expect(r).toEqual({ sent: 0, dropped: 0, left: 2, stoppedBy: 'network' });
    expect(loadPending(U, st)).toHaveLength(2);
  });

  it('na ograničenje baze stane, ostatak čeka', async () => {
    const st = setup([item(1, 1), item(2, 2), item(3, 3)]);
    let n = 0;
    const r = await sendPendingScores(U, {
      storage: st,
      send: async () => {
        if (++n === 2) throw new Error('rate_limited: previše rezultata u minuti');
      },
      alreadySaved: async () => false,
    });
    expect(r).toEqual({ sent: 1, dropped: 0, left: 2, stoppedBy: 'rate_limited' });
    expect(loadPending(U, st).map((q) => q.score)).toEqual([2, 3]);
  });

  it('šalje najviše `batch` u jednom krugu', async () => {
    const st = setup([item(1, 1), item(2, 2), item(3, 3)]);
    const r = await sendPendingScores(U, { storage: st, batch: 2, send: async () => {}, alreadySaved: async () => false });
    expect(r).toEqual({ sent: 2, dropped: 0, left: 1, stoppedBy: 'batch' });
  });

  it('rezultat koji baza ne prihvata se izbaci, ostali idu dalje', async () => {
    const st = setup([item(1, 1), item(2, 2)]);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sent: number[] = [];
    const r = await sendPendingScores(U, {
      storage: st,
      send: async (q) => {
        if (q.score === 1) throw Object.assign(new Error('violates check constraint'), { code: '23514', status: 400 });
        sent.push(q.score);
      },
      alreadySaved: async () => false,
    });
    warn.mockRestore();
    expect(sent).toEqual([2]);
    expect(r).toEqual({ sent: 1, dropped: 1, left: 0, stoppedBy: null });
  });

  it('„možda upisan“ se prvo provjeri: pronađen se ne šalje ponovo', async () => {
    const st = setup([item(1, 1, true), item(2, 2, true), item(3, 3, false)]);
    const checked: number[] = [];
    const sent: number[] = [];
    const r = await sendPendingScores(U, {
      storage: st,
      send: async (q) => void sent.push(q.score),
      alreadySaved: async (q) => {
        checked.push(q.score);
        return q.score === 1;
      },
    });
    expect(checked).toEqual([1, 2]); // treći je sigurno neupisan (rate_limited)
    expect(sent).toEqual([2, 3]);
    expect(r).toEqual({ sent: 2, dropped: 1, left: 0, stoppedBy: null });
  });

  it('provjera bez mreže: stani; provjera s drugom greškom: ipak pošalji', async () => {
    const st = setup([item(1, 1, true)]);
    let r = await sendPendingScores(U, {
      storage: st,
      send: async () => {},
      alreadySaved: async () => {
        throw new Error('timeout');
      },
    });
    expect(r.stoppedBy).toBe('network');
    expect(loadPending(U, st)).toHaveLength(1);
    r = await sendPendingScores(U, {
      storage: st,
      send: async () => {},
      alreadySaved: async () => {
        throw new Error('nešto čudno');
      },
    });
    expect(r).toEqual({ sent: 1, dropped: 0, left: 0, stoppedBy: null });
  });

  it('vidi i rezultat dodan dok slanje traje', async () => {
    const st = setup([item(1, 1)]);
    const sent: number[] = [];
    await sendPendingScores(U, {
      storage: st,
      send: async (q) => {
        sent.push(q.score);
        if (q.score === 1) queueScore(U, 'slozi', { score: 9, durationMs: 5000 }, false, st, 9);
      },
      alreadySaved: async () => false,
    });
    expect(sent).toEqual([1, 9]);
    expect(loadPending(U, st)).toEqual([]);
  });
});
