import { describe, expect, it } from 'vitest';
import { leaderboardPath, resolveScoreId, scoreName } from '../../../lib/gameModes';
import { NAMES } from '../names';
import { DVOBOJ_MODE, GRUPA_MODE, MODES } from './modovi';

/** Isto kao u index.ts (bez uvoza modula igre, koji vuče CSS i Supabase). */
const game = { slug: 'sestoboj', name: NAMES.game, modes: MODES, leaderboard: 'wins' as const };

describe('modovi Slagalice', () => {
  it('prvi mod je slug igre, pa dvoboj ostaje pod starim rezultatima', () => {
    expect(MODES[0].id).toBe(game.slug);
    expect(DVOBOJ_MODE).toBe(game.slug);
    expect(MODES.map((m) => m.id)).toEqual([DVOBOJ_MODE, GRUPA_MODE]);
  });

  it('rezultat grupe ide pod svoj ID, dvoboj bez moda pod slug', () => {
    expect(resolveScoreId(game, GRUPA_MODE)).toBe('sestoboj-grupa');
    expect(resolveScoreId(game, undefined)).toBe('sestoboj');
    expect(resolveScoreId(game, DVOBOJ_MODE)).toBe('sestoboj');
  });

  it('ID je dozvoljen u bazi (games.id) i ima ime za statistiku', () => {
    for (const m of MODES) expect(m.id).toMatch(/^[a-z0-9-]{1,40}$/);
    expect(scoreName(game, GRUPA_MODE)).toBe(`${NAMES.game} – ${NAMES.modes.grupa}`);
    expect(scoreName(game, DVOBOJ_MODE)).toBe(`${NAMES.game} – ${NAMES.modes.dvoboj}`);
  });

  it('rang-lista ima jednu adresu za oba moda', () => {
    expect(leaderboardPath(game, DVOBOJ_MODE)).toBe('/sestoboj/rang-lista');
  });
});
