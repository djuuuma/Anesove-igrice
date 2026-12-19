import { describe, expect, it } from 'vitest';
import { autoRun, recordRoute, replayRoute } from '../logic/autopilot';
import { parseLevel } from '../logic/level';
import { scoreRide } from '../logic/score';
import { LEVEL_IDS, LEVELS, WORLD_NAMES } from './index';
import { PROBNI } from './probni';

describe('lista nivoa', () => {
  it('svi nivoi su ispravni i imaju različite ID-ove', () => {
    for (const raw of LEVELS) expect(() => parseLevel(raw)).not.toThrow();
    expect(new Set(LEVEL_IDS).size).toBe(LEVELS.length);
    for (const id of LEVEL_IDS) expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
  });

  it('50 nivoa: pet svjetova po deset, redom', () => {
    expect(LEVELS).toHaveLength(50);
    expect(WORLD_NAMES).toHaveLength(5);
    LEVELS.forEach((l, i) => expect(l.world).toBe(Math.floor(i / 10) + 1));
    expect(new Set(LEVELS.map((l) => l.name)).size).toBe(50);
  });

  it('nivoi su sve duži iz svijeta u svijet', () => {
    const len = (w: number) => LEVELS.filter((l) => l.world === w).reduce((a, l) => a + l.finish - l.start, 0);
    for (let w = 2; w <= 5; w++) expect(len(w)).toBeGreaterThan(len(w - 1));
  });
});

describe('probni nivo', () => {
  const level = parseLevel(PROBNI);

  // dvije cijele vožnje autopilota; dok se usporedo vrte testovi svjetova, zna trajati duže od 5 s
  it('autopilot ga pređe bez pada i uzme sva 3 zlatna; jakim startom stigne na vrijeme za ★★★', { timeout: 30_000 }, () => {
    for (const pull of [1, 0.4]) {
      const { state, crash } = autoRun(level, { pull });
      expect(crash).toBeNull();
      expect(state.phase).toBe('cilj');
      expect(state.time).toBeGreaterThan(18);
      expect(state.time).toBeLessThan(40);
      expect(state.gold).toBe(3);
      expect(state.kest).toBeGreaterThan(level.chestnutCount / 3);
      expect(scoreRide(level, state).stars).toBe(pull === 1 ? 3 : 2);
    }
  });

  it('ko vozi samo pravo, preskoči kombi s rampe, pa udari u snješka', () => {
    const { state, crash } = autoRun(level, { steer: () => 0 });
    expect(state.phase).toBe('pad');
    expect(crash).toMatchObject({ type: 'snjesko', s: 236 });
  });

  it('ponovljena ruta autopilota vozi isto kao snimljena (na tome stoje testovi svjetova)', { timeout: 30_000 }, () => {
    const rec = recordRoute(level);
    expect(rec.route).toMatch(/^-?\d+(\*\d+)?( -?\d+(\*\d+)?)*$/);
    const again = replayRoute(level, rec.route);
    expect(again.state).toEqual(rec.state);
    expect(again.crash).toEqual(rec.crash);
  });

  it('ista vožnja uvijek daje isti rezultat', () => {
    // prvih 10 s (rampa, kestenovi, ubrzivač) je dovoljno, a test ostaje brz
    const a = autoRun(level, { pull: 0.93, maxTime: 10 });
    const b = autoRun(level, { pull: 0.93, maxTime: 10 });
    expect(b.state).toEqual(a.state);
  });
});
