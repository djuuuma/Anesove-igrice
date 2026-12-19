import { describe, expect, it } from 'vitest';
import type { GameModule } from '../games/types';
import { dnevniSeed } from '../lib/dnevni';
import { dnevneIgre, izazovZaIgru } from './dnevneIgre';

const igra = (slug: string, extra: Partial<GameModule> = {}) =>
  ({ slug, name: slug.toUpperCase(), ...extra }) as GameModule;
const soliter = igra('soliter', {
  modes: [
    { id: 'soliter', name: 'Klasični' },
    { id: 'soliter-tri', name: 'Tri karte' },
    { id: 'soliter-spider', name: 'Spider' },
  ],
  dnevni: ['soliter', 'soliter-spider'],
});
const slozi = igra('slozi', { dnevni: ['slozi'] });

describe('dnevne igre', () => {
  it('samo igre koje navode izazov, redom iz spiska', () => {
    expect(dnevneIgre([slozi, soliter, igra('block-escape')]).map((d) => [d.igra, d.game.slug, d.naziv])).toEqual([
      ['soliter', 'soliter', 'Klasični'],
      ['soliter-spider', 'soliter', 'Spider'],
      ['slozi', 'slozi', 'SLOZI'],
    ]);
    expect(dnevneIgre([igra('slozi')])).toEqual([]);
    // Igra ne može navesti izazov koji nije u spisku (baza ga ne bi primila).
    expect(dnevneIgre([igra('soliter', { modes: soliter.modes, dnevni: ['soliter-tri'] })])).toEqual([]);
  });
  it('izazov iz adrese', () => {
    expect(izazovZaIgru(soliter, 'soliter-spider', '2026-12-19')).toEqual({
      dan: '2026-12-19',
      igra: 'soliter-spider',
      seed: dnevniSeed('2026-12-19', 'soliter-spider'),
    });
    expect(izazovZaIgru(soliter, null)).toBeNull();
    expect(izazovZaIgru(soliter, 'soliter-tri')).toBeNull();
    expect(izazovZaIgru(soliter, 'slozi')).toBeNull();
    expect(izazovZaIgru(igra('slozi'), 'slozi')).toBeNull();
  });
});
