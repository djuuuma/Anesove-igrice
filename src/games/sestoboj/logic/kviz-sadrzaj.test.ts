import raw from '../../../../scripts/data/kviz.json?raw';
import { describe, expect, it } from 'vitest';
import { KVIZ_MIX } from './kviz';

/** Pitanje kako ga pišemo u scripts/data/kviz.json. */
interface Pitanje {
  id: string;
  kategorija: string;
  tezina: 1 | 2 | 3;
  pitanje: string;
  tacan: string;
  netacni: string[];
}

const MAX_PITANJE = 140;
/** Najduži odgovor koji stane u dugme na 360 px u dva reda. */
const MAX_ODGOVOR = 28;
/** Partije bez ponavljanja pitanja. */
const PARTIJA = 30;

const all = JSON.parse(raw) as Pitanje[];
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/dž/g, 'dz')
    .replace(/đ/g, 'dj')
    .replace(/[čć]/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .replace(/[^a-z0-9]/g, '');

describe('sadržaj kviza', () => {
  it('ispravna polja', () => {
    for (const q of all) {
      expect(q.id, JSON.stringify(q)).toMatch(/^[a-z]{3}-\d{3}$/);
      expect([1, 2, 3]).toContain(q.tezina);
      expect(q.kategorija.length).toBeGreaterThan(0);
      expect(q.pitanje.length, q.id).toBeLessThanOrEqual(MAX_PITANJE);
      expect(q.pitanje.trim(), q.id).toBe(q.pitanje);
      expect(q.pitanje, q.id).toMatch(/[?]$/);
      expect(q.netacni, q.id).toHaveLength(3);
      for (const o of [q.tacan, ...q.netacni]) {
        expect(o.length, `${q.id}: ${o}`).toBeGreaterThan(0);
        expect(o.length, `${q.id}: ${o}`).toBeLessThanOrEqual(MAX_ODGOVOR);
        expect(o.trim(), q.id).toBe(o);
      }
    }
  });

  it('4 različita odgovora, bez „sve navedeno“', () => {
    for (const q of all) {
      const o = [q.tacan, ...q.netacni].map(norm);
      expect(new Set(o).size, q.id).toBe(4);
      for (const x of o) expect(x, q.id).not.toMatch(/svenavedeno|nistaodnavedenog|nijedno/);
    }
  });

  it('tačan odgovor se ne vidi u pitanju', () => {
    for (const q of all) {
      const t = norm(q.tacan);
      if (t.length >= 3) expect(norm(q.pitanje), q.id).not.toContain(t);
    }
  });

  it('jedinstveni id i pitanja', () => {
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    expect(new Set(all.map((q) => norm(q.pitanje))).size).toBe(all.length);
  });

  it(`dovoljno pitanja svake težine za ${PARTIJA} partija`, () => {
    for (const t of [1, 2, 3] as const) {
      const n = all.filter((q) => q.tezina === t).length;
      expect(n, `težina ${t}`).toBeGreaterThanOrEqual(KVIZ_MIX[t] * PARTIJA);
    }
  });

  it('kategorije su izbalansirane', () => {
    const by = new Map<string, number>();
    for (const q of all) by.set(q.kategorija, (by.get(q.kategorija) ?? 0) + 1);
    expect(by.size).toBeGreaterThanOrEqual(8);
    for (const [k, n] of by) expect(n, k).toBeGreaterThanOrEqual(25);
  });
});
