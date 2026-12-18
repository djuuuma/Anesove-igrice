import { describe, expect, it } from 'vitest';
import { parseDuel } from './duel';
import { parseGrupa } from './grupa';
import { parseRevans, revansOffer } from './revans';

describe('revanš', () => {
  it('bez kolone revans_id (baza bez 0044) nema revanša', () => {
    expect(parseRevans({ id: 'd1' })).toBeNull();
    expect(revansOffer(null, 'A')).toBe('off');
  });
  it('kolona postoji, niko ga još nije tražio → dugme „Revanš“', () => {
    const r = parseRevans({ revans_id: null, revans_by: null });
    expect(r).toEqual({ id: null, by: null });
    expect(revansOffer(r, 'A')).toBe('offer');
  });
  it('protivnik traži revanš → poziv; moj revanš → opet „Revanš“ (vrati moju sobu)', () => {
    const r = parseRevans({ revans_id: 'd2', revans_by: 'B' });
    expect(revansOffer(r, 'A')).toBe('invite');
    expect(revansOffer(r, 'B')).toBe('offer');
  });
  it('dvoboj i grupa čitaju revanš iz reda', () => {
    const base = { id: 'd1', code: 'KX7P', status: 'finished', p1: 'A', p2: 'B', updated_at: '2026-12-18T10:00:00Z' };
    expect(parseDuel(base)!.revans).toBeNull();
    expect(parseDuel({ ...base, revans_id: 'd2', revans_by: 'B' })!.revans).toEqual({ id: 'd2', by: 'B' });
    const g = { id: 'g1', code: 'GR5P', status: 'finished', owner: 'A', igraci: [], updated_at: '2026-12-18T10:00:00Z' };
    expect(parseGrupa(g)!.revans).toBeNull();
    expect(parseGrupa({ ...g, revans_id: null, revans_by: null })!.revans).toEqual({ id: null, by: null });
  });
});
