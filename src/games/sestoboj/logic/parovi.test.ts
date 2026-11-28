import setsRaw from '../../../../scripts/data/parovi.json?raw';
import { describe, expect, it } from 'vitest';

/** Komplet parova kako ga pišemo u scripts/data/parovi.json. */
interface ParoviSet {
  id: string;
  tema: string;
  pitanje: string;
  parovi: [string, string][];
}

/** Najduži pojam koji još stane u kolonu na telefonu. */
const MAX_POJAM = 24;

const sets = JSON.parse(setsRaw) as ParoviSet[];

describe('sadržaj parova (scripts/data/parovi.json)', () => {
  it('ima barem 40 kompleta s jedinstvenim id-jem', () => {
    expect(sets.length).toBeGreaterThanOrEqual(40);
    const ids = sets.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
  });

  it.each(sets.map((s) => [s.id, s] as const))('%s je ispravan komplet', (_id, s) => {
    expect(s.tema.trim()).not.toBe('');
    expect(s.pitanje.trim()).not.toBe('');
    expect(s.parovi).toHaveLength(8);

    const lijevo = s.parovi.map((p) => p[0]);
    const desno = s.parovi.map((p) => p[1]);
    const norm = (t: string) => t.trim().toLocaleLowerCase('bs');

    for (const p of s.parovi) {
      expect(p).toHaveLength(2);
      for (const t of p) {
        expect(t).toBe(t.trim());
        expect(t.length).toBeGreaterThan(0);
        expect(t.length, `predug pojam: ${t}`).toBeLessThanOrEqual(MAX_POJAM);
      }
    }
    // Nema duplih pojmova ni unutar kolone ni između kolona (inače par nije jednoznačan).
    const svi = [...lijevo, ...desno].map(norm);
    expect(new Set(svi).size, 'dupli pojam u kompletu').toBe(16);
  });
});
