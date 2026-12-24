import { describe, expect, it } from 'vitest';
import { gameForScore, leaderboardModes, leaderboardPath, modesHaveOwnBoard, resolveScoreId, scoreIds, scoreName } from './gameModes';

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

describe('modovi i rang-lista koja ne broji najbolji rezultat', () => {
  const byWins = {
    slug: 'duel',
    name: 'Duel',
    leaderboard: 'wins' as const,
    modes: [
      { id: 'duel', name: 'Dvoboj' },
      { id: 'duel-grupa', name: 'Grupa' },
    ],
  };

  it('najbolji rezultat: svaki mod ima svoju listu i tab', () => {
    expect(modesHaveOwnBoard({})).toBe(true);
    expect(modesHaveOwnBoard({ leaderboard: 'best' })).toBe(true);
    expect(leaderboardModes(moded).map((m) => m.id)).toEqual(['karte', 'karte-drugi']);
    expect(leaderboardModes(plain)).toEqual([]);
    expect(leaderboardModes({ ...moded, modes: [moded.modes[0]] })).toEqual([]); // jedan mod: bez tabova
  });

  it('pobjede ili vlastita lista: jedna lista za sve modove, bez tabova i bez ?mod=', () => {
    const custom = { ...byWins, leaderboard: { note: '', load: async () => [], loadMine: async () => null, format: String } };
    for (const g of [byWins, custom]) {
      expect(modesHaveOwnBoard(g)).toBe(false);
      expect(leaderboardModes(g)).toEqual([]);
      expect(leaderboardPath(g, 'duel-grupa')).toBe('/duel/rang-lista');
    }
  });

  it('ali svaki mod i dalje čuva svoj rekord i ime u statistici', () => {
    expect(resolveScoreId(byWins, 'duel-grupa')).toBe('duel-grupa');
    expect(scoreIds(byWins)).toEqual(['duel', 'duel-grupa']);
    expect(scoreName(byWins, 'duel-grupa')).toBe('Duel – Grupa');
  });
});

describe('igra po ID-u rezultata', () => {
  it('nađe igru po slugu i po modu', () => {
    expect(gameForScore([plain, moded], 'obicna')).toBe(plain);
    expect(gameForScore([plain, moded], 'karte-drugi')).toBe(moded);
    expect(gameForScore([plain, moded], 'nema')).toBeNull();
  });
});
