import setsRaw from '../../../../scripts/data/parovi.json?raw';
import { describe, expect, it } from 'vitest';
import type { Side } from './duel';
import {
  applyPick,
  availableRights,
  initialState,
  isFinished,
  isValidKey,
  roundPoints,
  shuffleRound,
  type ParoviState,
} from './parovi';

/** Komplet parova kako ga pišemo u scripts/data/parovi.json. */
interface ParoviSet {
  id: string;
  tema: string;
  pitanje: string;
  parovi: [string, string][];
}

/** Najduži pojam koji još stane u kolonu na telefonu. */
const MAX_POJAM = 24;

const sets = JSON.parse(setsRaw) as ParoviSet[];

describe('sadržaj parova (scripts/data/parovi.json)', () => {
  it('ima barem 40 kompleta s jedinstvenim id-jem', () => {
    expect(sets.length).toBeGreaterThanOrEqual(40);
    const ids = sets.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
  });

  it.each(sets.map((s) => [s.id, s] as const))('%s je ispravan komplet', (_id, s) => {
    expect(s.tema.trim()).not.toBe('');
    expect(s.pitanje.trim()).not.toBe('');
    expect(s.parovi).toHaveLength(8);

    const lijevo = s.parovi.map((p) => p[0]);
    const desno = s.parovi.map((p) => p[1]);
    const norm = (t: string) => t.trim().toLocaleLowerCase('bs');

    for (const p of s.parovi) {
      expect(p).toHaveLength(2);
      for (const t of p) {
        expect(t).toBe(t.trim());
        expect(t.length).toBeGreaterThan(0);
        expect(t.length, `predug pojam: ${t}`).toBeLessThanOrEqual(MAX_POJAM);
      }
    }
    // Nema duplih pojmova ni unutar kolone ni između kolona (inače par nije jednoznačan).
    const svi = [...lijevo, ...desno].map(norm);
    expect(new Set(svi).size, 'dupli pojam u kompletu').toBe(16);
  });
});

// ---------------------------------------------------------------------------
// Logika runde (mora odgovarati SQL-u u 0010_parovi.sql)
// ---------------------------------------------------------------------------

const KEY = [3, 0, 7, 1, 5, 2, 6, 4];

/** Odigraj niz poteza; `null` = isteklo vrijeme. */
function play(host: Side, picks: (number | null)[]): ParoviState {
  let s = initialState(host);
  for (const r of picks) {
    const res = applyPick(s, KEY, host, r);
    if (!res) throw new Error(`nedozvoljen potez ${r}`);
    s = res.state;
  }
  return s;
}

describe('logika Parova', () => {
  it('domaćin počinje od prvog pojma', () => {
    expect(initialState('p2')).toEqual({ cur: 0, turn: 'p2', steal: false, move: 0, links: [], misses: [] });
  });

  it('tačan potez: +2 domaćinu, sljedeći pojam opet domaćin', () => {
    const res = applyPick(initialState('p1'), KEY, 'p1', 3)!;
    expect(res.correct).toBe(true);
    expect(res.scorer).toBe('p1');
    expect(res.state).toMatchObject({ cur: 1, turn: 'p1', steal: false, move: 1 });
    expect(res.state.links).toEqual([{ l: 0, r: 3, by: 'p1' }]);
  });

  it('promašaj domaćina → isti pojam odmah dobija protivnik', () => {
    const s = play('p1', [5]);
    expect(s).toMatchObject({ cur: 0, turn: 'p2', steal: true, move: 1 });
    expect(s.misses).toEqual([{ l: 0, r: 5, by: 'p1' }]);
  });

  it('protivnik pogodi preuzeti pojam → +2 protivniku, sljedeći opet domaćin', () => {
    const s = play('p1', [5, 3]);
    expect(s).toMatchObject({ cur: 1, turn: 'p1', steal: false, move: 2 });
    expect(roundPoints(s, 'p2')).toBe(2);
    expect(roundPoints(s, 'p1')).toBe(0);
  });

  it('protivnik promaši → par ostaje nespojen, ide se dalje', () => {
    const s = play('p2', [5, 6]);
    expect(s).toMatchObject({ cur: 1, turn: 'p2', steal: false });
    expect(s.links).toEqual([]);
    expect(s.misses.map((m) => m.by)).toEqual(['p2', 'p1']);
  });

  it('isteklo vrijeme se računa kao promašaj (r = -1)', () => {
    const s = play('p1', [null, null]);
    expect(s.cur).toBe(1);
    expect(s.misses).toEqual([
      { l: 0, r: -1, by: 'p1' },
      { l: 0, r: -1, by: 'p2' },
    ]);
  });

  it('već spojen desni pojam i indeks van opsega su nedozvoljeni', () => {
    const s = play('p1', [3]);
    expect(applyPick(s, KEY, 'p1', 3)).toBeNull();
    expect(applyPick(s, KEY, 'p1', 8)).toBeNull();
    expect(applyPick(s, KEY, 'p1', -1)).toBeNull();
    expect(applyPick(s, KEY, 'p1', 1.5)).toBeNull();
    expect(availableRights(s)).toEqual([0, 1, 2, 4, 5, 6, 7]);
  });

  it('sve tačno: domaćin 16, kraj runde, dalji potezi nedozvoljeni', () => {
    const s = play('p1', KEY);
    expect(isFinished(s)).toBe(true);
    expect(roundPoints(s, 'p1')).toBe(16);
    expect(s.move).toBe(8);
    expect(applyPick(s, KEY, 'p1', 0)).toBeNull();
  });

  it('mješovita runda: zbir bodova i broj poteza', () => {
    // pojam 0 tačno, 1 preuzeo protivnik, 2 niko, 3..7 tačno domaćin
    const wrong = (l: number) => KEY[(l + 1) % 8];
    const s = play('p2', [KEY[0], wrong(1), KEY[1], wrong(2), null, KEY[3], KEY[4], KEY[5], KEY[6], KEY[7]]);
    expect(isFinished(s)).toBe(true);
    expect(roundPoints(s, 'p2')).toBe(12);
    expect(roundPoints(s, 'p1')).toBe(2);
    expect(s.move).toBe(10);
  });

  it('isValidKey prihvata samo permutaciju 0..7', () => {
    expect(isValidKey(KEY)).toBe(true);
    expect(isValidKey([0, 1, 2, 3, 4, 5, 6, 6])).toBe(false);
    expect(isValidKey([0, 1, 2])).toBe(false);
  });

  it('shuffleRound: ključ vodi na tačan desni pojam', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (const s of sets) {
      const round = shuffleRound(s.parovi, rand);
      expect(isValidKey(round.key)).toBe(true);
      round.left.forEach((l, i) => {
        expect(l).toBe(s.parovi[i][0]);
        expect(round.right[round.key[i]]).toBe(s.parovi[i][1]);
      });
    }
  });
});
