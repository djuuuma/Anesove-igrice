import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Move } from './logic/game';
import { serializeRun } from './logic/run';
import { START_HINTS, serializeSpider, type SpiderRun } from './logic/spider/series';
import { hasSavedRun, hasSavedRunIn, savedGame } from './savedRun';
import { KLASICNI, MODES, SPIDER, SPIDER_2, TRI_KARTE } from './view/modes';

const store = (entries: Record<string, string>) => (key: string) => entries[key] ?? null;
const klasicni = (draw: 1 | 3, moves: Move[] = [{ t: 'draw' }]) =>
  serializeRun({ seed: 4, moves, undos: 0, activeMs: 10, bestAtStart: 0 }, draw);
const spider = (p: Partial<SpiderRun> = {}) => serializeSpider({
  v: 2, won: [], seed: 7, moves: [{ t: 'deal' }], undos: 0, hintBank: START_HINTS, hints: 0,
  activeMs: 10, bestAtStart: 0, recordShown: false, ...p,
});

afterEach(() => { vi.unstubAllGlobals(); });

describe('„Nastavi“ (hasSavedRun)', () => {
  it('započeta partija u bilo kojem od četiri moda; gost ima svoj ključ', () => {
    expect(MODES.map((m) => m.id)).toEqual([KLASICNI, TRI_KARTE, SPIDER, SPIDER_2]);
    expect(hasSavedRunIn(store({}), 'ana')).toBe(false);
    expect(hasSavedRunIn(store({ 'soliter.run.ana': klasicni(1) }), 'ana')).toBe(true);
    expect(hasSavedRunIn(store({ 'soliter-tri.run.ana': klasicni(3) }), 'ana')).toBe(true);
    expect(hasSavedRunIn(store({ 'soliter-spider.run.ana': spider() }), 'ana')).toBe(true);
    expect(hasSavedRunIn(store({ 'soliter-spider-2.run.ana': spider({ suits: 2 }) }), 'ana')).toBe(true);
    expect(hasSavedRunIn(store({ 'soliter.run.ana': klasicni(1) }), 'bobo')).toBe(false);
    expect(hasSavedRunIn(store({ 'soliter.run.gost': klasicni(1) }), null)).toBe(true);
    expect(hasSavedRunIn(store({ 'soliter.run.gost': klasicni(1) }), 'ana')).toBe(false);
  });

  it('netaknuta, pokvarena ili tuđa (drugi mod) partija se ne računa', () => {
    expect(hasSavedRunIn(store({ 'soliter.run.ana': klasicni(1, []) }), 'ana')).toBe(false);
    expect(hasSavedRunIn(store({ 'soliter-spider.run.ana': spider({ moves: [] }) }), 'ana')).toBe(false);
    expect(hasSavedRunIn(store({ 'soliter.run.ana': '{"v":1' }), 'ana')).toBe(false);
    // zapis „Tri karte“ pod ključem Klasičnog (i obrnuto) igra ne bi nastavila
    expect(hasSavedRunIn(store({ 'soliter.run.ana': klasicni(3) }), 'ana')).toBe(false);
    expect(hasSavedRunIn(store({ 'soliter-tri.run.ana': klasicni(1) }), 'ana')).toBe(false);
    expect(hasSavedRunIn(store({ 'soliter-spider.run.ana': spider({ suits: 2 }) }), 'ana')).toBe(false);
    expect(hasSavedRunIn(store({ 'soliter-spider-2.run.ana': spider() }), 'ana')).toBe(false);
  });

  it('Spider: nova etapa bez poteza je i dalje započet niz; izbor moda vidi etapu', () => {
    const next = spider({ won: [{ activeMs: 1000, moves: 120 }], moves: [], hintBank: START_HINTS + 1 });
    expect(savedGame(SPIDER, 'ana', store({ 'soliter-spider.run.ana': next }))).toEqual({ stage: 2 });
    expect(hasSavedRunIn(store({ 'soliter-spider.run.ana': next }), 'ana')).toBe(true);
  });

  it('nikad ne baca grešku, ni bez localStoragea ni kad on baca', () => {
    expect(hasSavedRun('ana')).toBe(false); // Node nema localStorage
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blokirano'); } });
    expect(hasSavedRun('ana')).toBe(false);
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'soliter-spider-2.run.ana' ? spider({ suits: 2 }) : null) });
    expect(hasSavedRun('ana')).toBe(true);
  });
});
