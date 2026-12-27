import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { opis, SVI } from './index';
import { kroji, skroji } from './lik';
import { BROJ_KOSTIJU } from './kosti';

const trouglova = (g: THREE.BufferGeometry | null) => (g ? g.index!.count / 3 : 0);

/** Nova stranka ne smije zaustaviti igru: kroj mora imati mnogo mjesta na kojima smije stati. */
describe('kroj po komadima', () => {
  for (const id of SVI)
    it(id, () => {
      let komada = 0;
      for (const _ of kroji(opis(id), false)) komada++;
      expect(komada).toBeGreaterThan(400);
    });
});

/** Nepoznat ID vrati načelnika Vareša, pa se zaboravljen red inače ne bi primijetio. */
it('svako ima svoj opis', () => {
  expect(new Set(SVI.map(opis)).size).toBe(SVI.length);
});

/** Vrh mandata: tri člana izbliza ili šest lidera odjednom. */
it('sjednica i pregovori staju u svoj dio kadra', () => {
  const zbir = (pocetak: string, k: 'puna' | 'laka') =>
    SVI.filter((id) => id.startsWith(pocetak)).reduce((s, id) => s + skroji(opis(id), true).mreze.reduce((z, m) => z + trouglova(m[k]), 0), 0);
  expect(zbir('clan-', 'puna')).toBeLessThan(35_000);
  expect(zbir('lider-', 'laka')).toBeLessThan(45_000);
});

/** Granice iz ugovora: u kadru je do pet likova, a telefon ih mora nositi. */
describe('lagani model lika', () => {
  for (const id of SVI)
    it(id, () => {
      const { mreze } = skroji(opis(id), true);
      const pun = mreze.reduce((s, m) => s + trouglova(m.puna), 0);
      const lak = mreze.reduce((s, m) => s + trouglova(m.laka), 0);
      expect(pun).toBeLessThan(12_500);
      expect(lak).toBeLessThan(4_600);
      expect(lak).toBeGreaterThan(1_000);
      expect(mreze.filter((m) => m.laka).length).toBeLessThan(mreze.filter((m) => m.puna).length);
      for (const { laka } of mreze) {
        if (!laka) continue;
        for (const x of laka.attributes.position!.array) if (!Number.isFinite(x)) throw new Error('tačka bez vrijednosti');
        expect(Math.max(...laka.attributes.skinIndex!.array)).toBeLessThan(BROJ_KOSTIJU);
        expect(Math.max(...laka.index!.array)).toBeLessThan(laka.attributes.position!.count);
      }
    });
});
