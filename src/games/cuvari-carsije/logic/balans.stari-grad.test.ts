import { describe, expect, it } from 'vitest';
import { TEZINE_PODACI } from '../data/tornjevi';
import { ucitajSveMape } from '../maps';
import { STRATEGIJE, odigraj } from './bot';
import { tornjeviPrviPut } from './napredak';

const MAPE = (await ucitajSveMape()).filter((m) => m.cetvrt === 'stari-grad');

/** Balans Starog grada, kao `balans.test.ts` za Čaršiju; po fajl za četvrt, da idu istovremeno. */
describe('balans: Stari grad', () => {
  for (const m of MAPE) {
    it(`${m.naziv}: Lako se dobije s bar 50 fildžana i s tornjevima s kojima se prvi put dođe`, () => {
      const r = odigraj(m, 'lako', STRATEGIJE.mjesavina, { dostupni: tornjeviPrviPut(m.id) });
      expect(r.pobjeda, JSON.stringify(r.gubici)).toBe(true);
      expect(r.zivoti).toBeGreaterThanOrEqual(50);
    }, 60_000);

    it(`${m.naziv}: iskusan igrač dobije Srednje`, () => {
      const r = odigraj(m, 'srednje', STRATEGIJE.iskusna);
      expect(r.pobjeda, JSON.stringify(r.gubici)).toBe(true);
    }, 60_000);

    it(`${m.naziv}: Teško nije prelako`, () => {
      // samo osnovni tornjevi ne prolaze, a prosječan igrač ne pobijedi s više od pola fildžana
      expect(odigraj(m, 'tesko', STRATEGIJE.pocetnik).pobjeda).toBe(false);
      const r = odigraj(m, 'tesko', STRATEGIJE.mjesavina);
      if (r.pobjeda) expect(r.zivoti).toBeLessThanOrEqual(TEZINE_PODACI.tesko.zivoti / 2);
    }, 60_000);
  }
});
