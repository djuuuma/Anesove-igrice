import { describe, expect, it, vi } from 'vitest';
import { uKesi, VRSTE } from '../vrste';
import { BROJ_NIVOA, izOdgovora, napisiNapredak, NAJVISE_ZVJEZDICA, otvoren, PRAZAN, prviNerijesen, procitajNapredak, spoji, ukupnoZvjezdica, upisiNivo, upisiPobjedu, uRedove, type Napredak } from './napredak';
import { Uskladjivanje } from './uskladjivanje';

const n = (nivoi: Napredak['nivoi'], pobjede = 0): Napredak => ({ nivoi, pobjede });

describe('napredak', () => {
  it('pamti najbolje, bez obzira na red', () => {
    let a = upisiNivo(PRAZAN, 4, { zvjezdice: 2, udarci: 3 });
    a = upisiNivo(a, 4, { zvjezdice: 1, udarci: 4 });
    a = upisiNivo(a, 4, { zvjezdice: 3, udarci: 2 });
    expect(a.nivoi).toEqual({ 4: { zvjezdice: 3, udarci: 2 } });
    expect(upisiPobjedu(a).pobjede).toBe(1);
    expect(PRAZAN).toEqual({ nivoi: {}, pobjede: 0 });
  });

  it('spajanje je isto u oba smjera i smije se ponoviti', () => {
    const a = n({ 1: { zvjezdice: 3, udarci: 1 }, 2: { zvjezdice: 1, udarci: 4 } }, 5), b = n({ 2: { zvjezdice: 2, udarci: 3 }, 9: { zvjezdice: 1, udarci: 2 } }, 3), c = spoji(a, b);
    expect(c).toEqual(spoji(b, a));
    expect(spoji(c, a)).toEqual(c);
    expect(c.pobjede).toBe(5);
    expect(ukupnoZvjezdica(c)).toBe(6);
  });

  it('otvorena su prva tri neriješena', () => {
    const a = n({ 1: { zvjezdice: 1, udarci: 1 }, 3: { zvjezdice: 1, udarci: 1 } });
    expect([1, 2, 3, 4, 5, 6].map((k) => otvoren(a, k))).toEqual([true, true, true, true, true, false]);
    expect(prviNerijesen(a)).toBe(2);
  });

  it('zapis se vrati isti, a pokvaren ne sruši igru', () => {
    const a = n({ 1: { zvjezdice: 3, udarci: 1 } }, 7);
    expect(procitajNapredak(napisiNapredak(a))).toEqual(a);
    for (const t of [null, '', '{', '5', '{"v":9}']) expect(procitajNapredak(t)).toEqual(PRAZAN);
    expect(procitajNapredak('{"v":1,"nivoi":{"1":{"zvjezdice":9,"udarci":1},"41":{"zvjezdice":1,"udarci":1},"2":{"zvjezdice":2,"udarci":2}},"pobjede":-4}')).toEqual(n({ 2: { zvjezdice: 2, udarci: 2 } }));
  });

  it('red za bazu i odgovor baze', () => {
    const a = n({ 2: { zvjezdice: 2, udarci: 3 } }, 4);
    expect(uRedove(a)).toEqual([{ nivo: 2, zvjezdice: 2, udarci: 3 }]);
    expect(izOdgovora({ nivoi: uRedove(a), pobjede: 4 })).toEqual(a);
    expect(izOdgovora(null)).toEqual(PRAZAN);
    expect(izOdgovora({ nivoi: [null, { nivo: 0, zvjezdice: 1, udarci: 1 }, { nivo: 1 }], pobjede: 'x' })).toEqual(PRAZAN);
  });
});

describe('kesa', () => {
  it('četiri su od početka, a svi se mogu osvojiti', () => {
    expect(uKesi(0, 0)).toEqual([0, 1, 2, 3]);
    expect(uKesi(1000, NAJVISE_ZVJEZDICA)).toHaveLength(VRSTE.length);
    expect(VRSTE).toHaveLength(24);
    expect(new Set(VRSTE.map((v) => v.ime)).size).toBe(24);
    for (const v of VRSTE) if (v.uslov && 'zvjezdice' in v.uslov) expect(v.uslov.zvjezdice).toBeLessThanOrEqual(BROJ_NIVOA * 3);
  });
});

describe('usklađivanje', () => {
  it('poziv usput pokrene još jedan krug, a ono što je riješeno u međuvremenu ne propadne', async () => {
    let stanje = n({ 1: { zvjezdice: 1, udarci: 3 } }), pusti: (() => void) | undefined;
    const posalji = vi.fn((x: Napredak) => new Promise<Napredak>((ok) => { pusti = () => ok(spoji(x, n({}, 9))); }));
    const u = new Uskladjivanje({ posalji, procitaj: () => stanje, upisi: (x) => { stanje = x; } });
    const kraj = u.pokreni();
    stanje = upisiNivo(stanje, 2, { zvjezdice: 3, udarci: 1 });
    void u.pokreni();
    pusti!();
    await vi.waitFor(() => expect(posalji).toHaveBeenCalledTimes(2));
    pusti!();
    await kraj;
    expect(posalji.mock.calls[1]![0].nivoi[2]).toEqual({ zvjezdice: 3, udarci: 1 });
    expect(stanje.pobjede).toBe(9);
  });
});
