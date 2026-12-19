import { describe, expect, it } from 'vitest';
import { dnevniSeed } from '../../../lib/dnevni';
import { DNEVNI_MODOVI } from '../view/modes';
import { dnevniKey } from '../view/storage';
import { jeZavrsen, parseDnevni, serializeDnevni } from './dnevni';
import { deal } from './game';
import { parseRun, serializeRun } from './run';
import { deal as spiderDeal } from './spider/game';

const DAN = '2026-12-19';

describe('zapis dnevnog izazova', () => {
  it('pokušaj koji traje čuva zapis partije za taj dan', () => {
    const run = serializeRun({ seed: 7, moves: [{ t: 'draw' }], undos: 0, activeMs: 1200, bestAtStart: 0 });
    const z = parseDnevni(serializeDnevni({ dan: DAN, run }), DAN);
    expect(z).toEqual({ dan: DAN, run });
    expect(jeZavrsen(z)).toBe(false);
    expect(parseRun(z && !jeZavrsen(z) ? z.run : null)?.run.seed).toBe(7);
  });

  it('završen pokušaj pamti bodove i vrijeme', () => {
    const z = parseDnevni(serializeDnevni({ dan: DAN, score: 1840, durationMs: 245_000 }), DAN);
    expect(z).toEqual({ dan: DAN, score: 1840, durationMs: 245_000 });
    expect(jeZavrsen(z)).toBe(true);
  });

  it('zapis drugog dana se ne računa', () => {
    const raw = serializeDnevni({ dan: '2026-12-18', score: 900, durationMs: 1000 });
    expect(parseDnevni(raw, DAN)).toBeNull();
  });

  it('neispravan zapis se ne računa', () => {
    for (const raw of [
      null,
      '',
      'nije json',
      '[]',
      JSON.stringify({ dan: DAN }),
      JSON.stringify({ dan: DAN, score: -1, durationMs: 0 }),
      JSON.stringify({ dan: DAN, score: 1.5, durationMs: 0 }),
      JSON.stringify({ dan: DAN, score: 10, durationMs: 'x' }),
      JSON.stringify({ dan: DAN, run: 5 }),
    ]) {
      expect(parseDnevni(raw, DAN)).toBeNull();
    }
  });
});

describe('modovi izazova', () => {
  it('Klasični i Spider s jednom bojom, ključ odvojen od obične partije', () => {
    expect(DNEVNI_MODOVI).toEqual(['soliter', 'soliter-spider']);
    expect(dnevniKey('soliter', 'abc')).toBe('soliter.dnevni.abc');
    expect(dnevniKey('soliter-spider', null)).toBe('soliter-spider.dnevni.gost');
  });

  it('podjela dana je ista za sve i različita po modu', () => {
    const k = dnevniSeed(DAN, 'soliter');
    const s = dnevniSeed(DAN, 'soliter-spider');
    expect(k).not.toBe(s);
    expect(deal(k)).toEqual(deal(dnevniSeed(DAN, 'soliter')));
    expect(spiderDeal(s, 1)).toEqual(spiderDeal(dnevniSeed(DAN, 'soliter-spider'), 1));
    expect(deal(k)).not.toEqual(deal(dnevniSeed('2026-12-20', 'soliter')));
  });
});
