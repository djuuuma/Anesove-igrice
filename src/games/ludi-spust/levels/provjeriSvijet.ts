import { describe, expect, it } from 'vitest';
import { replayRoute } from '../logic/autopilot';
import { parseLevel, type WorldId } from '../logic/level';
import { scoreRide } from '../logic/score';
import { LEVELS } from './index';
import { LEVEL_TIME, PASSAGE_MIN, badLandings, narrowestPassage } from './provjere';
import { RUTE } from './rute';

/** Šta uraditi kad ruta više ne vodi do ★★★ (nivo je ručno mijenjan ili je promijenjena fizika). */
const NOVE_RUTE = 'ruta ne vodi do ★★★: pokreni `node scripts/ludi-spust-nivoi.mjs --rute`';

/**
 * Test jednog svijeta (svaki svijet ima svoj test fajl). Za svaki nivo: prolaz kroz svaki red
 * prepreka bar 1,5 Pahuljka, mjesto za doskok iza svake rampe, a zapisana ruta autopilota
 * (`rute.ts`) ga najlon kesom pređe bez pada, uzme sva 3 zlatna, u zadanom trajanju i na vrijeme
 * za ★★★. Ponovljena ruta vozi isto kao autopilot (fizika je svuda ista), pa je to dokaz da se
 * nivo može preći sa ★★★, a test traje djelić sekunde po nivou.
 */
export function testWorld(world: WorldId): void {
  const list = LEVELS.filter((l) => l.world === world);

  describe(`svijet ${world}`, () => {
    it('ima 10 nivoa', () => {
      expect(list).toHaveLength(10);
    });

    for (const raw of list) {
      it(`${raw.id} „${raw.name}“`, () => {
        const level = parseLevel(raw);
        const pass = narrowestPassage(level);
        expect(pass.width, `uzak prolaz na s ${pass.s}`).toBeGreaterThanOrEqual(PASSAGE_MIN);
        expect(badLandings(level), 'rampe bez mjesta za doskok').toEqual([]);
        expect(level.goldenCount).toBe(3);

        const route = RUTE[raw.id];
        expect(route, 'nema rute: pokreni `node scripts/ludi-spust-nivoi.mjs --rute`').toBeTruthy();
        const { state, crash } = replayRoute(level, route);
        expect(crash, NOVE_RUTE).toBeNull();
        expect(state.phase, NOVE_RUTE).toBe('cilj');
        expect(state.gold, NOVE_RUTE).toBe(3);
        expect(state.time).toBeGreaterThanOrEqual(LEVEL_TIME[0]);
        expect(state.time).toBeLessThanOrEqual(LEVEL_TIME[1]);
        expect(scoreRide(level, state).stars, NOVE_RUTE).toBe(3);
      });
    }
  });
}
