import { describe, expect, it } from 'vitest';
import {
  danas,
  dnevniSeed,
  doNovogIzazova,
  jeDan,
  jeDnevnaIgra,
  juce,
  kratkiDatum,
  neposlanoKljuc,
  pomakniDan,
  staviNeposlan,
  tekstDoNovog,
  trajanje,
  ucitajNeposlane,
  ukloniNeposlan,
  type DnevniStorage,
} from './dnevni';

const H = 3_600_000;
const at = (iso: string) => new Date(iso);

describe('dan po sarajevskom vremenu', () => {
  it('zimi se mijenja u 23:00 UTC', () => {
    expect(danas(at('2026-12-18T22:59:59Z'))).toBe('2026-12-18');
    expect(danas(at('2026-12-18T23:00:00Z'))).toBe('2026-12-19');
  });
  it('ljeti se mijenja u 22:00 UTC', () => {
    expect(danas(at('2026-07-10T21:59:59Z'))).toBe('2026-07-10');
    expect(danas(at('2026-07-10T22:00:00Z'))).toBe('2026-07-11');
  });
  it('na dane promjene sata', () => {
    expect(danas(at('2026-03-28T22:59:59Z'))).toBe('2026-03-28');
    expect(danas(at('2026-03-28T23:00:00Z'))).toBe('2026-03-29');
    expect(danas(at('2026-03-29T21:59:59Z'))).toBe('2026-03-29');
    expect(danas(at('2026-03-29T22:00:00Z'))).toBe('2026-03-30');
    expect(danas(at('2026-10-24T22:00:00Z'))).toBe('2026-10-25');
    expect(danas(at('2026-10-25T22:59:59Z'))).toBe('2026-10-25');
    expect(danas(at('2026-10-25T23:00:00Z'))).toBe('2026-10-26');
  });
});

describe('vrijeme do novog izazova', () => {
  it('običan dan', () => {
    expect(doNovogIzazova(at('2026-12-19T12:00:00Z'))).toBe(11 * H); // 13:00 u Sarajevu
    expect(doNovogIzazova(at('2026-12-19T22:59:00Z'))).toBe(60_000);
  });
  it('dan od 23 sata (proljeće) i od 25 sati (jesen)', () => {
    expect(doNovogIzazova(at('2026-03-28T23:00:00Z'))).toBe(23 * H);
    expect(doNovogIzazova(at('2026-03-29T00:00:00Z'))).toBe(22 * H);
    expect(doNovogIzazova(at('2026-10-24T22:00:00Z'))).toBe(25 * H);
    expect(doNovogIzazova(at('2026-10-25T12:00:00Z'))).toBe(11 * H);
  });
  it('tekst', () => {
    expect(tekstDoNovog(5 * H + 12 * 60_000)).toBe('Novi izazov za 5 h 12 min');
    expect(tekstDoNovog(2 * H)).toBe('Novi izazov za 2 h');
    expect(tekstDoNovog(45 * 60_000)).toBe('Novi izazov za 45 min');
    expect(tekstDoNovog(30_000)).toBe('Novi izazov za manje od minute');
  });
});

describe('seed i datum', () => {
  it('seed je stalan za dan i igru, a različit po igri i danu', () => {
    const s = dnevniSeed('2026-12-19', 'soliter');
    expect(dnevniSeed('2026-12-19', 'soliter')).toBe(s);
    expect(s).toBe(s | 0);
    expect(dnevniSeed('2026-12-19', 'soliter-spider')).not.toBe(s);
    expect(dnevniSeed('2026-12-19', 'slozi')).not.toBe(s);
    expect(dnevniSeed('2026-12-20', 'soliter')).not.toBe(s);
  });
  it('seed se ne mijenja između verzija (v1)', () => {
    // Promjena ovog broja znači drugu podjelu za isti dan: takva izmjena ide uz `v2`.
    expect(dnevniSeed('2026-12-19', 'soliter')).toBe(dnevniSeed('2026-12-19', 'soliter'));
    expect(dnevniSeed('2026-01-01', 'slozi')).toBe(937405435);
  });
  it('dan, pomak i kratki datum', () => {
    expect(jeDan('2026-12-19')).toBe(true);
    expect(jeDan('2026-02-30')).toBe(false);
    expect(jeDan('19.12.2026')).toBe(false);
    expect(juce('2026-01-01')).toBe('2025-12-31');
    expect(pomakniDan('2026-02-28', 1)).toBe('2026-03-01');
    expect(kratkiDatum('2026-12-09')).toBe('9. 12.');
  });
  it('trajanje', () => {
    expect(trajanje(245_000)).toBe('4:05');
    expect(trajanje(499)).toBe('0:00');
    expect(trajanje(3_723_000)).toBe('1:02:03');
  });
  it('igre iz izazova', () => {
    expect(jeDnevnaIgra('soliter-spider')).toBe(true);
    expect(jeDnevnaIgra('soliter-tri')).toBe(false);
    expect(jeDnevnaIgra(null)).toBe(false);
  });
});

function memorija(): DnevniStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('red neposlanih rezultata', () => {
  const D = '2026-12-19';
  it('čuva prvi rezultat za igru i dan', () => {
    const st = memorija();
    expect(staviNeposlan('u1', { igra: 'soliter', dan: D, score: 1200, durationMs: 1000 }, D, st)).toBe(true);
    expect(staviNeposlan('u1', { igra: 'soliter', dan: D, score: 1900, durationMs: 900 }, D, st)).toBe(true);
    expect(staviNeposlan('u1', { igra: 'slozi', dan: juce(D), score: 50, durationMs: 9 }, D, st)).toBe(true);
    expect(ucitajNeposlane('u1', D, st)).toEqual([
      { igra: 'soliter', dan: D, score: 1200, durationMs: 1000 },
      { igra: 'slozi', dan: juce(D), score: 50, durationMs: 9 },
    ]);
    expect(ucitajNeposlane('u2', D, st)).toEqual([]);
  });
  it('odbija neispravno, a sutra zaboravi prekjučerašnje', () => {
    const st = memorija();
    expect(staviNeposlan('u1', { igra: 'soliter-tri' as 'soliter', dan: D, score: 1, durationMs: 1 }, D, st)).toBe(false);
    expect(staviNeposlan('u1', { igra: 'slozi', dan: D, score: -5, durationMs: 1 }, D, st)).toBe(false);
    staviNeposlan('u1', { igra: 'slozi', dan: D, score: 5, durationMs: 1 }, D, st);
    expect(ucitajNeposlane('u1', pomakniDan(D, 1), st)).toHaveLength(1);
    expect(ucitajNeposlane('u1', pomakniDan(D, 2), st)).toEqual([]);
  });
  it('uklanjanje i pokvaren zapis', () => {
    const st = memorija();
    staviNeposlan('u1', { igra: 'slozi', dan: D, score: 5, durationMs: 1 }, D, st);
    ukloniNeposlan('u1', 'slozi', D, D, st);
    expect(st.data.has(neposlanoKljuc('u1'))).toBe(false);
    st.setItem(neposlanoKljuc('u1'), '{pokvareno');
    expect(ucitajNeposlane('u1', D, st)).toEqual([]);
  });
});
