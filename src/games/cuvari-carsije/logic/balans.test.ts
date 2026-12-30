import { describe, expect, it } from 'vitest';
import { TEZINE_PODACI } from '../data/tornjevi';
import { ucitajSveMape } from '../maps';
import { STRATEGIJE, odigraj } from './bot';
import { tornjeviPrviPut } from './napredak';

const MAPE = (await ucitajSveMape()).filter((m) => m.cetvrt === 'carsija');

/**
 * Balans (plan §12): bot igra svaku mapu. Mješavina je prosječan igrač (miješa tornjeve i
 * nadograđuje), Iskusna zna igru sa slojevima, a Početnik postavlja samo osnovne Ćevabdžije. Lako se igra samo s tornjevima s
 * kojima igrač prvi put dođe na mapu (plan §8), a Teško sa svim tornjevima. Cijeli izvještaj
 * (i Jaka strategija): `BALANS=1 npx vitest run balans.izvjestaj`.
 */
describe('balans', () => {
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

  it('Baščaršija, Lako: prvih 10 talasa je blago, i bez nadogradnji ne prođe niko', () => {
    for (const s of [STRATEGIJE.mjesavina, STRATEGIJE.pocetnik]) {
      expect(odigraj(MAPE[0], 'lako', s, { doTalasa: 10, dostupni: tornjeviPrviPut('bascarsija') }).gubici).toEqual({});
    }
  }, 60_000);

  it('bot igra isto svaki put', () => {
    const a = odigraj(MAPE[0], 'srednje', STRATEGIJE.mjesavina, { doTalasa: 12 });
    const b = odigraj(MAPE[0], 'srednje', STRATEGIJE.mjesavina, { doTalasa: 12 });
    expect(a).toEqual(b);
    expect(a.talas).toBe(12);
    expect(a.tornjeva).toBeGreaterThan(3);
  }, 60_000);
});
