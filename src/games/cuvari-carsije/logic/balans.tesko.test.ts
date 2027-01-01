import { describe, expect, it } from 'vitest';
import { ucitajSveMape } from '../maps';
import { RJESENJA_TESKO, odigraj } from './bot';

const MAPE = await ucitajSveMape();

// Teško mora biti dobivo na svakoj mapi. Ako promjena brojki pokvari zapisan redoslijed, treba naći nov, a ne obrisati test.
describe('balans: Teško', () => {
  it.each(MAPE.map((m) => [m.naziv, m] as const))('%s: zapisani redoslijed gradnje pobjeđuje', (_, m) => {
    const r = odigraj(m, 'tesko', RJESENJA_TESKO[m.id]);
    expect(r.pobjeda, `talas ${r.talas} ${JSON.stringify(r.gubici)}`).toBe(true);
  }, 90_000);
});
