import { describe, expect, it } from 'vitest';
import type { GameStats } from '../lib/scores';
import {
  countWord,
  gameOfScore,
  orderStats,
  PARTIJA,
  recordLabel,
  statsName,
  statsUnit,
  totalGames,
  winPercent,
  winScoreFor,
  type StatsGame,
} from './stats';

const games: StatsGame[] = [
  { slug: 'blokovi', name: 'Blokovi' },
  { slug: 'duel', name: 'Duel', leaderboard: 'wins' },
  {
    slug: 'karte',
    name: 'Karte',
    modes: [
      { id: 'karte', name: 'Klasični' },
      { id: 'karte-spider', name: 'Spider' },
    ],
    statsWinScore: { karte: 1000 },
  },
  { slug: 'nivoi', name: 'Nivoi', statsUnit: ['nivo', 'nivoa', 'nivoa'] },
];
const stat = (gameId: string, gamesPlayed: number): GameStats => ({
  gameId,
  bestScore: 1,
  gamesPlayed,
  lastPlayedAt: '2026-12-18T10:00:00Z',
});

describe('countWord', () => {
  it('partija / partije / partija', () => {
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111].map((n) => `${n} ${countWord(n, PARTIJA)}`)).toEqual([
      '1 partija',
      '2 partije',
      '4 partije',
      '5 partija',
      '11 partija',
      '12 partija',
      '14 partija',
      '21 partija',
      '22 partije',
      '25 partija',
      '101 partija',
      '111 partija',
    ]);
  });

  it('nivo / nivoa / nivoa', () => {
    const nivo = ['nivo', 'nivoa', 'nivoa'] as const;
    expect([1, 3, 7, 11, 21].map((n) => `${n} ${countWord(n, nivo)}`)).toEqual([
      '1 nivo',
      '3 nivoa',
      '7 nivoa',
      '11 nivoa',
      '21 nivo',
    ]);
  });
});

describe('igra i naziv rezultata', () => {
  it('nalazi igru po slugu ili modu', () => {
    expect(gameOfScore(games, 'karte-spider')?.slug).toBe('karte');
    expect(gameOfScore(games, 'nepoznata')).toBeUndefined();
    expect(statsName(games, 'karte-spider')).toBe('Karte – Spider');
    expect(statsName(games, 'nepoznata')).toBe('nepoznata');
  });

  it('riječ za broj: podrazumijevano partija, igra može dati svoju', () => {
    expect(statsUnit(games[0])).toBe(PARTIJA);
    expect(statsUnit(undefined)).toBe(PARTIJA);
    expect(statsUnit(games[3])).toEqual(['nivo', 'nivoa', 'nivoa']);
  });
});

describe('redoslijed i zbir', () => {
  it('redom kao u registru, nepoznati na kraju', () => {
    const order = orderStats(
      [stat('zzz', 1), stat('nivoi', 1), stat('karte-spider', 1), stat('blokovi', 1), stat('karte', 1), stat('aaa', 1)],
      games,
    );
    expect(order.map((s) => s.gameId)).toEqual(['blokovi', 'karte', 'karte-spider', 'nivoi', 'aaa', 'zzz']);
  });

  it('„Ukupno partija“ ne broji nivoe', () => {
    expect(totalGames([stat('blokovi', 3), stat('karte', 4), stat('nivoi', 40), stat('nepoznata', 2)], games)).toBe(9);
  });
});

describe('pobjede', () => {
  it('prag pobjede samo gdje ga igra da', () => {
    expect(winScoreFor(games, 'karte')).toBe(1000);
    expect(winScoreFor(games, 'karte-spider')).toBeUndefined();
    expect(winScoreFor(games, 'blokovi')).toBeUndefined();
  });

  it('postotak pobjeda', () => {
    expect(winPercent(1, 3)).toBe(33);
    expect(winPercent(2, 3)).toBe(67);
    expect(winPercent(0, 5)).toBe(0);
    expect(winPercent(5, 5)).toBe(100);
    expect(winPercent(7, 5)).toBe(100); // npr. partija upisana između dva zahtjeva
    expect(winPercent(0, 0)).toBeNull();
  });

  it('pobjede, porazi i neriješeno', () => {
    expect(recordLabel({ wins: 12, losses: 5, draws: 0 })).toBe('Pobjede 12 · porazi 5 · neriješeno 0');
  });
});
