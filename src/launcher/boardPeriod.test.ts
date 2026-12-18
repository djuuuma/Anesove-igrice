import { describe, expect, it } from 'vitest';
import type { CustomLeaderboard } from '../games/types';
import { boardParams, hasPeriodTabs, PERIODS, readPeriod } from './boardPeriod';

const custom: CustomLeaderboard = { note: '', load: async () => [], loadMine: async () => null, format: String };

describe('tabovi vremena na rang-listi', () => {
  it('„Ova sedmica“ pa „Sve vrijeme“', () => {
    expect(PERIODS.map((p) => p.name)).toEqual(['Ova sedmica', 'Sve vrijeme']);
  });

  it('za najbolji rezultat i pobjede da, za vlastitu rang-listu ne', () => {
    expect(hasPeriodTabs({})).toBe(true);
    expect(hasPeriodTabs({ leaderboard: 'best' })).toBe(true);
    expect(hasPeriodTabs({ leaderboard: 'wins' })).toBe(true);
    expect(hasPeriodTabs({ leaderboard: custom })).toBe(false);
  });

  it('čita vrijeme iz adrese', () => {
    expect(readPeriod(new URLSearchParams('period=sedmica'))).toBe('sedmica');
    expect(readPeriod(new URLSearchParams('mod=x&period=sedmica'))).toBe('sedmica');
    expect(readPeriod(new URLSearchParams(''))).toBe('sve');
    expect(readPeriod(new URLSearchParams('period=godina'))).toBe('sve');
  });

  it('pravi upit s modom i vremenom', () => {
    expect(boardParams('soliter', 'soliter', 'sve')).toEqual({});
    expect(boardParams('soliter', 'soliter', 'sedmica')).toEqual({ period: 'sedmica' });
    expect(boardParams('soliter', 'soliter-spider', 'sve')).toEqual({ mod: 'soliter-spider' });
    expect(boardParams('soliter', 'soliter-spider', 'sedmica')).toEqual({ mod: 'soliter-spider', period: 'sedmica' });
  });
});
