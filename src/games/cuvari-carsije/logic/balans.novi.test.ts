import { describe, expect, it } from 'vitest';
import { ucitajMapu } from '../maps';
import { STRATEGIJE, odigraj } from './bot';

// Novi tornjevi trebaju biti koristan izbor: uz njih se srednje dobije, a početnik ih ne može samo naređati.
describe('balans novih tornjeva', () => {
  it('mješavina s Kazandžijom i mješavina s Harmonikašem prođu srednje na Baščaršiji', async () => {
    const m = await ucitajMapu('bascarsija');
    expect(odigraj(m, 'srednje', STRATEGIJE.kazandzija).pobjeda).toBe(true);
    expect(odigraj(m, 'srednje', STRATEGIJE.harmonikas).pobjeda).toBe(true);
  }, 90_000);

  it('mješavina sa Šahistima prođe srednje na Baščaršiji', async () => {
    expect(odigraj(await ucitajMapu('bascarsija'), 'srednje', STRATEGIJE.sahisti).pobjeda).toBe(true);
  }, 90_000);

  // zrak im je slabost, pa ih ni sve nadogradnje ne spase od dronova
  it('samo Šahisti ne prođu srednje, ni obični ni nadograđeni', async () => {
    const m = await ucitajMapu('bascarsija'), t = 'sahisti';
    for (const [a, b] of [[0, 0], [4, 2], [2, 4]]) {
      const r = odigraj(m, 'srednje', { naziv: t, sposobnosti: true, red: [{ t }, { t }], ponavljaj: [{ t, a, b }] });
      expect(r.pobjeda).toBe(false);
      expect(r.talas).toBeGreaterThan(3);
    }
  }, 90_000);

  it('samo nenadograđene Kazandžije ili samo nenadograđeni Harmonikaši ne prođu srednje', async () => {
    const m = await ucitajMapu('bascarsija');
    for (const t of ['kazandzija', 'harmonikas'] as const) {
      const red = [{ t }, { t }], r = odigraj(m, 'srednje', { naziv: t, sposobnosti: true, red, ponavljaj: [{ t, a: 0, b: 0 }] });
      expect(r.pobjeda).toBe(false);
      expect(r.talas).toBeGreaterThan(3);
    }
  }, 90_000);
});
