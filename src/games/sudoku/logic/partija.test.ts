import { describe, expect, it } from 'vitest';
import { NIVOI } from '../levels/nivoi';
import { SUSJEDI, bit } from './tabla';
import { gotoviBrojevi, izZapisa, jeGreska, mozeObrisati, novaPartija, obrisi, ponisti, rijesena, uZapis, upisi, zabiljezi, zvjezdice, type Partija } from './partija';

const N = NIVOI[0];
const prazna = N.zadato.flatMap((d, i) => (d ? [] : [i]));
const P = prazna[0];
const tacan = N.rjesenje[P];
const pogresan = (tacan % 9) + 1;
const rijesi = (p: Partija) => prazna.reduce((q, i) => upisi(N, q, i, N.rjesenje[i]), p);

describe('partija', () => {
  it('zadat i tačan broj se ne mijenjaju', () => {
    const p = novaPartija(N), z = N.zadato.findIndex((d) => d > 0);
    expect(upisi(N, p, z, (N.zadato[z] % 9) + 1)).toBe(p);
    const q = upisi(N, p, P, tacan);
    expect(upisi(N, q, P, pogresan)).toBe(q);
    expect(obrisi(N, q, P)).toBe(q);
  });

  it('greška se vidi i broji, može se ispraviti i obrisati', () => {
    const p = upisi(N, novaPartija(N), P, pogresan);
    expect([p.greske, jeGreska(N, p, P)]).toEqual([1, true]);
    expect(upisi(N, p, P, pogresan)).toBe(p); // isti broj se ne broji dvaput
    expect(obrisi(N, p, P).polja[P]).toBe(0);
    expect(upisi(N, p, P, tacan).greske).toBe(1);
  });

  it('tačan broj briše svoju bilješku kod susjeda, a poništavanje je vrati', () => {
    const sused = prazna.find((i) => SUSJEDI[P].includes(i))!;
    const p = zabiljezi(zabiljezi(novaPartija(N), sused, tacan), P, pogresan);
    const q = upisi(N, p, P, tacan);
    expect([q.biljeske[sused], q.biljeske[P]]).toEqual([0, 0]);
    const nazad = ponisti(q);
    expect([nazad.polja[P], nazad.biljeske[sused], nazad.biljeske[P]]).toEqual([0, bit(tacan), bit(pogresan)]);
  });

  it('poništavanje do kraja vrati početnu tablu, ali greške ostaju', () => {
    let p = rijesi(upisi(N, novaPartija(N), P, pogresan));
    expect(rijesena(N, p)).toBe(true);
    while (p.istorija.length) p = ponisti(p);
    expect(p.polja).toEqual(N.zadato);
    expect(p.greske).toBe(1);
    expect(ponisti(p)).toBe(p);
  });

  it('bilješka se dodaje i skida samo na praznom polju', () => {
    const p = zabiljezi(novaPartija(N), P, 4);
    expect([p.biljeske[P], mozeObrisati(N, p, P)]).toEqual([bit(4), true]);
    expect(zabiljezi(p, P, 4).biljeske[P]).toBe(0);
    const q = upisi(N, p, P, tacan);
    expect(zabiljezi(q, P, 4)).toBe(q);
  });

  it('zvjezdice i gotovi brojevi', () => {
    expect([[0, 0], [1, 0], [2, 2], [3, 0], [0, 3]].map(([greske, savjeti]) => zvjezdice({ greske, savjeti }))).toEqual([3, 2, 2, 1, 1]);
    expect(gotoviBrojevi(N, rijesi(novaPartija(N)))).toHaveLength(9);
  });

  it('zapis se vrati isti; tuđ, pokvaren, prazan i riješen se odbace', () => {
    const p = { ...zabiljezi(upisi(N, novaPartija(N), P, pogresan), prazna[1], 3), savjeti: 1, ms: 61_000 };
    const zapis = JSON.parse(JSON.stringify(uZapis(N, p))) as Record<string, unknown>;
    expect(izZapisa(N, zapis)).toEqual(p);
    expect(izZapisa(NIVOI[1], zapis)).toBeNull();
    for (const kvar of [{ p: 'x' }, { b: [1] }, { ms: -1 }, { g: 1.5 }, { i: [[]] }, { i: [[[99, 1, 0]]] }, { p: '0'.repeat(81) }]) {
      expect(izZapisa(N, { ...zapis, ...kvar }), JSON.stringify(kvar)).toBeNull();
    }
    expect(izZapisa(N, null)).toBeNull();
    expect(izZapisa(N, uZapis(N, novaPartija(N)))).toBeNull();
    expect(izZapisa(N, uZapis(N, rijesi(novaPartija(N))))).toBeNull();
  });
});
