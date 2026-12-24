import { describe, expect, it } from 'vitest';
import { replayRoute } from '../logic/autopilot';
import { parseLevel, POWER_TYPES, type WorldId } from '../logic/level';
import { scoreRide } from '../logic/score';
import { LEVELS } from './index';
import {
  LEVEL_TIME, PASSAGE_MIN, archHits, badLandings, blindSpots, blockedPowers, lostAfterCrest, narrowestPassage, speeds, steepest,
} from './provjere';
import { RUTE } from './rute';

/** Šta uraditi kad ruta više ne vodi do ★★★ (nivo je ručno mijenjan ili je promijenjena fizika). */
const NOVE_RUTE = 'ruta ne vodi do ★★★: pokreni `node scripts/ludi-spust-nivoi.mjs --rute`';

/**
 * Test jednog svijeta (svaki svijet ima svoj test fajl). Za svaki nivo: prolaz kroz svaki red
 * prepreka bar 1,5 Pahuljka, siguran skok s svake rampe pri svakoj brzini, prepreke vidljive bar
 * SEE_MIN sekundi (i iza ruba strmine), slobodni lukovi, 1–3 dostupna pojačanja, a zapisana ruta autopilota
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

    it('ima svih pet pojačanja i veliku strminu u skoro svakom nivou', () => {
      const types = new Set(list.flatMap((l) => (l.powers ?? []).map((p) => p.type)));
      expect([...types].sort()).toEqual([...POWER_TYPES].sort());
      expect(list.filter((l) => steepest(parseLevel(l)).length >= 30).length).toBeGreaterThanOrEqual(9);
    });

    for (const raw of list) {
      it(`${raw.id} „${raw.name}“`, () => {
        const level = parseLevel(raw);
        const sp = speeds(level);
        const pass = narrowestPassage(level, sp);
        expect(pass.width, `uzak prolaz na s ${pass.s}`).toBeGreaterThanOrEqual(PASSAGE_MIN);
        expect(badLandings(level, sp), 'rampe s kojih se udari u prepreku').toEqual([]);
        expect(lostAfterCrest(level, sp), 'rampa ili ubrzivač odmah iza ruba strmine').toEqual([]);
        expect(archHits(level, sp), 'ćilimi i rampe s kojih se udari u natpis na luku').toEqual([]);
        expect(blindSpots(level, sp.fast), 'prepreke koje se kasno vide').toEqual([]);
        expect(blockedPowers(level), 'pojačanja zatvorena preprekama').toEqual([]);
        expect(level.powers.length).toBeGreaterThanOrEqual(1);
        expect(level.powers.length).toBeLessThanOrEqual(3);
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
