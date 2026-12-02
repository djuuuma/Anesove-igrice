import { describe, expect, it } from 'vitest';
import { leaderboardPath, resolveScoreId, scoreIds, scoreName } from './gameModes';

const plain = { slug: 'obicna', name: 'Obična' };
const moded = {
  slug: 'karte',
  name: 'Karte',
  modes: [
    { id: 'karte', name: 'Prvi' },
    { id: 'karte-drugi', name: 'Drugi' },
  ],
};

describe('igra bez modova', () => {
  it('sve čuva pod svojim slugom', () => {
    expect(scoreIds(plain)).toEqual(['obicna']);
    expect(scoreIds({ ...plain, modes: [] })).toEqual(['obicna']);
    expect(resolveScoreId(plain)).toBe('obicna');
    expect(resolveScoreId(plain, null)).toBe('obicna');
    expect(resolveScoreId(plain, 'obicna')).toBe('obicna');
    expect(resolveScoreId(plain, 'karte-drugi')).toBeNull();
    expect(scoreName(plain, 'obicna')).toBe('Obična');
    expect(scoreName(plain, 'karte')).toBeNull();
    expect(leaderboardPath(plain)).toBe('/obicna/rang-lista');
  });
});

describe('igra s modovima', () => {
  it('prihvata samo svoje modove', () => {
    expect(scoreIds(moded)).toEqual(['karte', 'karte-drugi']);
    expect(resolveScoreId(moded)).toBe('karte');
    expect(resolveScoreId(moded, 'karte-drugi')).toBe('karte-drugi');
    expect(resolveScoreId(moded, 'nepoznat')).toBeNull();
    expect(resolveScoreId(moded, '')).toBeNull();
  });

  it('ima naziv i rang-listu za svaki mod', () => {
    expect(scoreName(moded, 'karte')).toBe('Karte – Prvi');
    expect(scoreName(moded, 'karte-drugi')).toBe('Karte – Drugi');
    expect(scoreName(moded, 'nepoznat')).toBeNull();
    expect(leaderboardPath(moded, null)).toBe('/karte/rang-lista');
    expect(leaderboardPath(moded, 'karte')).toBe('/karte/rang-lista');
    expect(leaderboardPath(moded, 'karte-drugi')).toBe('/karte/rang-lista?mod=karte-drugi');
    expect(leaderboardPath(moded, 'nepoznat')).toBe('/karte/rang-lista');
  });
});
