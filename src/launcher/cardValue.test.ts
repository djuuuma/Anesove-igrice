import { describe, expect, it, vi } from 'vitest';
import type { CustomLeaderboard } from '../games/types';
import { fetchMyWins } from '../lib/scores';
import { rankValueLoader, showsModeBests, winsLabel } from './cardValue';

// Bez mreže: broj pobjeda zadaje test.
vi.mock('../lib/scores', () => ({ fetchMyWins: vi.fn() }));

describe('winsLabel', () => {
  it('bira oblik riječi po broju', () => {
    expect([0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 104, 112].map(winsLabel)).toEqual([
      '0 pobjeda',
      '1 pobjeda',
      '2 pobjede',
      '4 pobjede',
      '5 pobjeda',
      '11 pobjeda',
      '12 pobjeda',
      '14 pobjeda',
      '21 pobjeda',
      '22 pobjede',
      '25 pobjeda',
      '101 pobjeda',
      '104 pobjede',
      '112 pobjeda',
    ]);
  });
});

describe('rankValueLoader', () => {
  it('rang-lista po najboljem rezultatu: kartica pokazuje rekord', () => {
    expect(rankValueLoader({})).toBeNull();
    expect(rankValueLoader({ leaderboard: 'best' })).toBeNull();
  });

  it('rang-lista po pobjedama: broj pobjeda', async () => {
    vi.mocked(fetchMyWins).mockResolvedValueOnce(8).mockResolvedValueOnce(null);
    const load = rankValueLoader({ leaderboard: 'wins' });
    expect(await load?.()).toBe('8 pobjeda');
    expect(await load?.()).toBeNull(); // gost
  });

  it('vlastita rang-lista igre: njena vrijednost kroz format', async () => {
    const mine = vi.fn<CustomLeaderboard['loadMine']>().mockResolvedValueOnce(25).mockResolvedValueOnce(null);
    const board: CustomLeaderboard = {
      note: '',
      load: async () => [],
      loadMine: mine,
      format: (v) => `Nivo ${v + 1}`,
    };
    const load = rankValueLoader({ leaderboard: board });
    expect(await load?.()).toBe('Nivo 26');
    expect(await load?.()).toBeNull(); // još nema napretka
  });
});

describe('showsModeBests', () => {
  const modes = [
    { id: 'igra', name: 'Prvi' },
    { id: 'igra-drugi', name: 'Drugi' },
  ];
  const board: CustomLeaderboard = { note: '', load: async () => [], loadMine: async () => null, format: String };

  it('rekord po modu samo za modove s rang-listom po najboljem rezultatu', () => {
    expect(showsModeBests({ modes })).toBe(true);
    expect(showsModeBests({ modes, leaderboard: 'best' })).toBe(true);
    expect(showsModeBests({})).toBe(false);
    expect(showsModeBests({ modes: [] })).toBe(false);
  });

  it('pobjede ili vlastita lista: vrijednost rang-liste i kad ima modove', () => {
    expect(showsModeBests({ modes, leaderboard: 'wins' })).toBe(false);
    expect(showsModeBests({ modes, leaderboard: board })).toBe(false);
    expect(rankValueLoader({ leaderboard: 'wins' })).not.toBeNull();
  });
});
