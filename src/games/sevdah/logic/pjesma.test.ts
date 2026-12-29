import { describe, expect, it } from 'vitest';
import { PJESME } from '../pjesme';
import { frazaU, razvij, strofe, tekstStiha, visina, visinaTona, type Pjesma } from './pjesma';

const mala: Pjesma = {
  id: 'proba', ime: 'Proba', zanr: 'svijet', vrsta: '', prica: '', bpm: 60, takt: 2, izvor: '', akordi: 'Am:4 E7:2',
  stihovi: [[['Ej', 1, 'A4'], ['do-', 2, 'C5:3 B4'], ['bra', 1, 'A4~'], ['', 1, '-']], [['noć', 1, 'E4']]],
};

describe('zapis pjesme', () => {
  it('čita tonove', () => {
    expect([visinaTona('A4'), visinaTona('C5'), visinaTona('G#4'), visinaTona('Bb4'), visinaTona('E4')]).toEqual([0, 3, -1, 1, -5]);
    expect(() => visinaTona('H4')).toThrow();
  });
  it('dijeli slog na tonove po omjeru i siječe traku na dahu', () => {
    const iz = razvij(mala);
    expect(iz.fraze.map((f) => [f.od, f.do])).toEqual([[0, 4], [5, 6]]);
    expect(iz.fraze[0]!.note.map((n) => [n.s, n.d])).toEqual([[0, 1], [1, 1.5], [2.5, 0.5], [3, 1]]);
    expect(iz.traje).toBe(6);
    expect(iz.stihovi.map((s) => s.tekst)).toEqual(['Ej dobra', 'noć']);
    expect(iz.akordi).toEqual([{ od: 0, do: 4, ton: 0, mol: true, septima: false }, { od: 4, do: 6, ton: 7, mol: false, septima: true }]);
    expect(frazaU(iz, 4.5)).toBeNull();
  });
  it('slaže strofe na isti napjev i javi kad slogova nema koliko i nota', () => {
    const napjev = ['1 A4 | 2/4 C5:3 B4 | .5 -', '1 G4'];
    expect(strofe(napjev, ['Oj đe-', 'vo'], ['Moj di-', 'ko'])).toEqual([
      [['Oj', 1, 'A4'], ['đe-', 0.5, 'C5:3 B4'], ['', 0.5, '-']], [['vo', 1, 'G4']],
      [['Moj', 1, 'A4'], ['di-', 0.5, 'C5:3 B4'], ['', 0.5, '-']], [['ko', 1, 'G4']],
    ]);
    expect(() => strofe(napjev, ['Oj', 'vo'])).toThrow();
    expect(() => strofe(napjev, ['Oj đe-voj-', 'ko'])).toThrow();
    expect(() => strofe(napjev, ['Oj đe-'])).toThrow();
  });
  it('pomak visine mijenja i glas i akorde', () => {
    const a = razvij(mala), b = razvij({ ...mala, ton: -5 });
    expect(b.fraze[0]!.note.map((n) => n.p)).toEqual(a.fraze[0]!.note.map((n) => n.p - 5));
    expect(b.akordi.map((x) => x.ton)).toEqual([7, 2]);
  });
  it('kriva pogodi svaki ton u sredini i nema skokova', () => {
    const f = razvij(mala).fraze[0]!;
    expect(visina(f, 0.5)).toBe(0);
    expect(visina(f, 1.7)).toBe(3);
    for (let t = 0; t < 3.99; t += 0.001) expect(Math.abs(visina(f, t + 0.001) - visina(f, t))).toBeLessThan(0.05);
  });
});

describe.each(PJESME.map((p) => [p.ime, p] as const))('%s', (_, p) => {
  const iz = razvij(p);
  it('akordi traju koliko i pjesma', () => {
    const dobe = p.stihovi.flat().reduce((z, [, d]) => z + d, 0);
    expect(iz.akordi[iz.akordi.length - 1]!.do / iz.doba).toBeCloseTo(dobe, 6);
  });
  it('ima cijele taktove', () => {
    const dobe = p.stihovi.flat().reduce((z, [, d]) => z + d, 0) - (p.predtakt ?? 0);
    const krug = p.taktovi?.reduce((z, d) => z + d, 0) ?? p.takt, ostatak = (dobe + 1e-6) % krug;
    // zadnjem taktu smije faliti samo onoliko koliko je uzeo predtakt
    expect(Math.min(ostatak, Math.abs(ostatak - krug + (p.predtakt ?? 0)))).toBeLessThan(1e-4);
  });
  it('staje na ekran i u minutu i po', () => {
    expect(iz.najvise - iz.najnize).toBeLessThanOrEqual(17);
    // više od toga strojni glas pišti, niže ga zvučnik telefona ne čuje
    expect(iz.najvise).toBeLessThanOrEqual(8);
    expect(iz.najnize).toBeGreaterThanOrEqual(-9);
    expect(iz.traje).toBeGreaterThan(20);
    expect(iz.traje).toBeLessThan(95);
  });
  it('za svaki ton ima vremena', () => {
    for (const f of iz.fraze) for (const n of f.note) expect(n.d).toBeGreaterThan(0.12);
  });
  it('svaki stih ima dovoljno daha i tekst', () => {
    for (const s of p.stihovi) expect(tekstStiha(s).length).toBeGreaterThan(3);
    for (const f of iz.fraze) expect(f.do - f.od).toBeLessThan(14);
  });
  it('na kraju ima najviše šest izvezenih redova', () => expect(p.stihovi.length).toBeLessThanOrEqual(6));
  it('navodi izvor', () => expect(p.izvor.length).toBeGreaterThan(20));
});

it('id pjesme se ne ponavlja i odgovara bazi', () => {
  const ids = PJESME.map((p) => p.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,40}$/);
});
