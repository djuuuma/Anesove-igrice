import wordsRaw from '../../../../scripts/data/slagalica-rijeci.txt?raw';
import { describe, expect, it } from 'vitest';
import {
  ALPHABET,
  MIN_BEST_LEN,
  TILE_COUNT,
  TILE_WEIGHTS,
  VOWELS,
  computerTargetLen,
  drawLetters,
  findTiles,
  normalizeWord,
  rijecBonuses,
  scoreRijec,
  splitTiles,
  tileAllowed,
  tileLabel,
  wordFromIdx,
} from './slagalica';

/** Mali deterministički generator (mulberry32) za testove. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('pločice', () => {
  it('abeceda ima 30 slova', () => {
    expect(ALPHABET).toHaveLength(30);
    expect(new Set(ALPHABET).size).toBe(30);
  });
  it('dvoznaci su jedna pločica', () => {
    expect(splitTiles('džamija')).toEqual(['dž', 'a', 'm', 'i', 'j', 'a']);
    expect(splitTiles('ljubav')).toEqual(['lj', 'u', 'b', 'a', 'v']);
    expect(splitTiles('konj')).toEqual(['k', 'o', 'nj']);
    expect(splitTiles('kuća')).toHaveLength(4);
  });
  it('prikaz i normalizacija', () => {
    expect(tileLabel('dž')).toBe('DŽ');
    expect(tileLabel('č')).toBe('Č');
    expect(normalizeWord('  KUĆA ')).toBe('kuća');
  });
});

describe('wordFromIdx', () => {
  const L = ['k', 'u', 'ć', 'a', 'e', 'lj', 'o', 't', 'r', 'n', 'i', 's'];
  it('sastavlja riječ iz indeksa', () => {
    expect(wordFromIdx(L, [0, 1, 2, 3])).toBe('kuća');
    expect(wordFromIdx(L, [0, 1, 2, 4])).toBe('kuće');
    expect(wordFromIdx(L, [5, 1, 0, 7])).toBe('ljukt');
  });
  it('odbija duplikate, opseg i prekratko', () => {
    expect(wordFromIdx(L, [0, 0, 1])).toBeNull();
    expect(wordFromIdx(L, [0, 1, 12])).toBeNull();
    expect(wordFromIdx(L, [0, 1])).toBeNull();
    expect(wordFromIdx(L, [0, 1, 1.5])).toBeNull();
    expect(wordFromIdx(L, [])).toBeNull();
  });
});

describe('findTiles', () => {
  it('nalazi pločice za riječ', () => {
    const L = ['a', 'k', 'u', 'ć', 'e', 'i', 'o', 'r', 's', 't', 'n', 'm'];
    const idx = findTiles(L, 'kuća');
    expect(idx).not.toBeNull();
    expect(wordFromIdx(L, idx!)).toBe('kuća');
    expect(findTiles(L, 'kućak')).toBeNull(); // samo jedno k
  });
  it('dvoznak kao jedna pločica ili kao dva slova', () => {
    expect(findTiles(['dž', 'a', 'm', 'i', 'j', 'a'], 'džamija')).toEqual([0, 1, 2, 3, 4, 5]);
    // nema pločice „dž“, ali ima d i ž
    const L = ['n', 'a', 'd', 'ž', 'i', 'v', 'j', 'e', 't', 'i'];
    expect(findTiles(L, 'nadživjeti')).toHaveLength(10);
    // nema pločice „lj“, ali „l“ + „j“ složi isti niz slova
    expect(findTiles(['l', 'j', 'u', 't'], 'ljut')).toEqual([0, 1, 2, 3]);
  });
});

describe('scoreRijec', () => {
  it('duža riječ: slova + 6, gubitnik dobija svoja slova', () => {
    expect(scoreRijec(9, 7, 10, true)).toEqual({ p1: 15, p2: 7, winner: 'p1', computerBonus: 0 });
    expect(scoreRijec(5, 8, 10, true)).toEqual({ p1: 5, p2: 14, winner: 'p2', computerBonus: 0 });
  });
  it('bonus prema računaru: 3 za istu dužinu, 6 za dužu', () => {
    expect(scoreRijec(9, 7, 9, false).p1).toBe(9 + 6 + 3);
    expect(scoreRijec(9, 7, 8, false).p1).toBe(9 + 6 + 6);
    expect(scoreRijec(9, 7, 8, false).computerBonus).toBe(6);
  });
  it('ista dužina: pobjeđuje domaćin', () => {
    expect(scoreRijec(8, 8, 8, true)).toEqual({ p1: 17, p2: 8, winner: 'p1', computerBonus: 3 });
    expect(scoreRijec(8, 8, 8, false)).toEqual({ p1: 8, p2: 17, winner: 'p2', computerBonus: 3 });
  });
  it('neispravna riječ: 0, drugi je pobjednik', () => {
    expect(scoreRijec(null, 4, 9, true)).toEqual({ p1: 0, p2: 10, winner: 'p2', computerBonus: 0 });
    expect(scoreRijec(6, null, 6, false)).toEqual({ p1: 15, p2: 0, winner: 'p1', computerBonus: 3 });
    expect(scoreRijec(null, null, 9, true)).toEqual({ p1: 0, p2: 0, winner: null, computerBonus: 0 });
  });
});

describe('rijecBonuses', () => {
  it('pobjednik: duža riječ pa računar; gubitnik ništa', () => {
    expect(rijecBonuses(9, 7, 8, false, 'p1')).toEqual([[6, 'duža riječ'], [6, 'bolje od računara']]);
    expect(rijecBonuses(9, 7, 9, false, 'p1')).toEqual([[6, 'duža riječ'], [3, 'kao računar']]);
    expect(rijecBonuses(9, 7, 10, false, 'p1')).toEqual([[6, 'duža riječ']]);
    expect(rijecBonuses(9, 7, 8, false, 'p2')).toEqual([]);
  });
  it('ista dužina: +6 dobija domaćin', () => {
    expect(rijecBonuses(8, 8, 10, false, 'p2')).toEqual([[6, 'domaćin']]);
    expect(rijecBonuses(8, 8, 10, false, 'p1')).toEqual([]);
  });
  it('baza + bonusi = bodovi iz scoreRijec', () => {
    for (const a of [null, 5, 8, 9])
      for (const b of [null, 5, 8, 9])
        for (const host of [true, false]) {
          const sc = scoreRijec(a, b, 8, host);
          const sum = (side: 'p1' | 'p2', l: number | null) =>
            rijecBonuses(a, b, 8, host, side).reduce((t, [n]) => t + n, l ?? 0);
          expect([sum('p1', a), sum('p2', b)]).toEqual([sc.p1, sc.p2]);
        }
  });
});

describe('computerTargetLen', () => {
  it('raspodjela 45 / 35 / 20 %', () => {
    expect(computerTargetLen(9, 0)).toBe(9);
    expect(computerTargetLen(9, 0.44)).toBe(9);
    expect(computerTargetLen(9, 0.46)).toBe(8);
    expect(computerTargetLen(9, 0.79)).toBe(8);
    expect(computerTargetLen(9, 0.81)).toBe(7);
    expect(computerTargetLen(9, 0.999)).toBe(7);
  });
  it('ne ide ispod 5 slova (osim ako ni duže nema)', () => {
    expect(computerTargetLen(6, 0.99)).toBe(5);
    expect(computerTargetLen(5, 0.99)).toBe(5);
    expect(computerTargetLen(4, 0.99)).toBe(4);
  });
});

describe('drawLetters', () => {
  it('12 pločica, 4–6 samoglasnika, bez previše ponavljanja', () => {
    const rand = rng(42);
    for (let n = 0; n < 500; n++) {
      const rack = drawLetters(rand);
      expect(rack).toHaveLength(TILE_COUNT);
      const v = rack.filter((t) => VOWELS.has(t)).length;
      expect(v).toBeGreaterThanOrEqual(4);
      expect(v).toBeLessThanOrEqual(6);
      const counts = new Map<string, number>();
      for (const t of rack) counts.set(t, (counts.get(t) ?? 0) + 1);
      for (const [t, c] of counts) {
        expect(c).toBeLessThanOrEqual(TILE_WEIGHTS[t as keyof typeof TILE_WEIGHTS] < 10 ? 1 : 2);
      }
    }
  });
  it('tileAllowed poštuje ograničenja', () => {
    expect(tileAllowed(['a', 'a'], 'a')).toBe(false);
    expect(tileAllowed(['a'], 'a')).toBe(true);
    expect(tileAllowed(['dž'], 'dž')).toBe(false);
  });
});

describe('rječnik (scripts/data/slagalica-rijeci.txt)', () => {
  const lines = wordsRaw.split('\n').filter(Boolean);
  const all = new Set(lines.map((l) => l.replace(/\*$/, '')));
  const computer = lines.filter((l) => l.endsWith('*')).map((l) => l.slice(0, -1));

  it('igrač smije i oblike riječi, računar samo osnovni oblik', () => {
    for (const w of ['kuća', 'kuće', 'kući', 'pišem', 'orkestra']) expect(all.has(w)).toBe(true);
    expect(computer).toContain('kuća');
    expect(computer).not.toContain('kuće');
  });
  it('sve riječi su 3–12 pločica i samo slova abecede', () => {
    const letters = new Set(ALPHABET.join(''));
    // ~281 000 riječi: jedan expect na kraju (dva po riječi su prelazila 5 s uz ostale testove),
    // a poruka i dalje pokaže koje su riječi loše.
    const pogresne: string[] = [];
    for (const w of all) {
      const n = splitTiles(w).length;
      if (n < 3 || n > 12 || ![...w].every((c) => letters.has(c))) pogresne.push(w);
    }
    expect(pogresne).toEqual([]);
  });
  it('generator daje komplete u kojima računar nađe ≥ 7 slova', () => {
    const words = computer
      .map((w) => ({ w, n: splitTiles(w).length }))
      .sort((a, b) => b.n - a.n);
    const best = (rack: string[]) => words.find(({ w }) => findTiles(rack, w) !== null)?.n ?? 0;
    const rand = rng(7);
    let good = 0;
    const N = 60;
    for (let i = 0; i < N; i++) if (best(drawLetters(rand)) >= MIN_BEST_LEN) good++;
    // Bez ponovnog izvlačenja ~90 % kompleta je već dovoljno dobro.
    expect(good / N).toBeGreaterThan(0.75);
  });
});
