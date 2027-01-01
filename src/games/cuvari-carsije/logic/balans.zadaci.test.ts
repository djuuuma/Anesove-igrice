import { describe, expect, it } from 'vitest';
import { ZADACI } from '../data/zadaci';
import { ucitajMapu } from '../maps';
import { odigraj } from './bot';
import { RJESENJA_ZADATAKA } from './rjesenja.zadaci';

const igraj = async (i: number, red: (typeof RJESENJA_ZADATAKA)[string]) => {
  const z = ZADACI[i];
  return odigraj(await ucitajMapu(z.mapa), 'srednje', { naziv: z.naziv, red, sposobnosti: true }, { zadatak: z });
};
const SVI = ZADACI.map((z, i) => [`${z.mapa}/${z.id}`, i] as const);

// Ako promjena brojki pokvari zapisan redoslijed, treba naći nov, a ne obrisati test.
describe('balans: zadaci', () => {
  it.each(SVI)('%s: zapisani redoslijed gradnje prođe zadatak', async (k, i) => {
    const r = await igraj(i, RJESENJA_ZADATAKA[k]);
    expect(r.pobjeda, `talas ${r.talas}, fildžana ${r.zivoti}, ${JSON.stringify(r.gubici)}`).toBe(true);
  }, 30_000);

  it.each(SVI)('%s: s jednim tornjem se ne prolazi', async (_, i) => {
    for (const t of ZADACI[i].tornjevi) expect((await igraj(i, [{ t }])).pobjeda, t).toBe(false);
  }, 30_000);
});
