import { describe, expect, it } from 'vitest';
import { returnPath, safeReturnPath } from './returnPath';

describe('returnPath', () => {
  it('pamti putanju s upitom i hešom', () => {
    expect(returnPath({ pathname: '/sestoboj', search: '?kod=ABCD', hash: '' })).toBe('/sestoboj?kod=ABCD');
    expect(returnPath({ pathname: '/soliter/rang-lista', search: '?mod=soliter-spider', hash: '#vrh' })).toBe(
      '/soliter/rang-lista?mod=soliter-spider#vrh',
    );
    expect(returnPath({ pathname: '/' })).toBe('/');
  });
});

describe('safeReturnPath', () => {
  it('vraća zapamćenu adresu unutar aplikacije', () => {
    expect(safeReturnPath({ from: '/sestoboj?kod=ABCD' })).toBe('/sestoboj?kod=ABCD');
    expect(safeReturnPath({ from: '/' })).toBe('/');
    expect(safeReturnPath({ from: '/prijavljeni' })).toBe('/prijavljeni');
  });

  it('bez adrese ili s čudnom adresom vodi na početni ekran', () => {
    for (const state of [null, undefined, {}, { from: 5 }, { from: '' }, 'tekst']) {
      expect(safeReturnPath(state)).toBe('/');
    }
    for (const from of ['https://drugi.ba', '//drugi.ba', '/\\drugi.ba', 'sestoboj', '/prijava', '/prijava?x=1']) {
      expect(safeReturnPath({ from })).toBe('/');
    }
  });
});
