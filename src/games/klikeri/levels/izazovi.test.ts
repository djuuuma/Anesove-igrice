import { describe, expect, it } from 'vitest';
import { doKraja, TRENJE } from '../logic/fizika';
import { noviIzazov, tijelaIzazova, udariIzazov, zavrsiUdaracIzazova, zvjezdice } from '../logic/izazov';
import { BROJ_NIVOA, PO_DVORISTU } from '../logic/napredak';
import { CRTA_Y, SIRINA } from '../logic/partija';
import { IZAZOVI } from './izazovi';
import { RJESENJA } from './rjesenja';

describe('izazovi', () => {
  it('četiri dvorišta po deset, svako sa svojim dodatkom', () => {
    expect(IZAZOVI).toHaveLength(BROJ_NIVOA);
    ['skola', 'garaze', 'park', 'carsija'].forEach((d, i) => expect(IZAZOVI.slice(i * PO_DVORISTU, (i + 1) * PO_DVORISTU).every((n) => n.dvoriste === d)).toBe(true));
    for (const n of IZAZOVI) {
      expect(!!n.zidovi || n.dvoriste !== 'garaze').toBe(true);
      expect(!!n.trava).toBe(n.dvoriste === 'park');
      expect(!!n.nagib).toBe(n.dvoriste === 'carsija');
      // kliker koji stoji ne smije sam krenuti nizbrdo
      if (n.nagib) expect(Math.hypot(...n.nagib)).toBeLessThan(TRENJE * 0.7);
      expect(n.moj[1]).toBe(CRTA_Y);
      expect(n.krug[0] - n.krug[2]).toBeGreaterThan(10);
      expect(n.krug[0] + n.krug[2]).toBeLessThan(SIRINA - 10);
    }
  });

  it.each(IZAZOVI.map((n, i) => [i + 1, n] as const))('izazov %i se može riješiti za tri zvjezdice', (broj, nivo) => {
    const s = noviIzazov(nivo);
    for (const [dx, dy, jacina] of RJESENJA[broj - 1]!) {
      expect(s.kraj).toBeNull();
      udariIzazov(s, { dx, dy, jacina });
      doKraja(tijelaIzazova(s), nivo);
      zavrsiUdaracIzazova(s);
    }
    expect(s.kraj).toBe('uspjeh');
    expect(zvjezdice(nivo, s.udaraca)).toBe(3);
  });

  it('crni van kruga je kraj, i previše udaraca je kraj', () => {
    const nivo = IZAZOVI.find((n) => n.crni)!, a = noviIzazov(nivo);
    a.crni[0]!.x += 400;
    zavrsiUdaracIzazova(a);
    expect(a.kraj).toBe('crni');
    const b = noviIzazov(nivo);
    for (let i = 0; i < nivo.par + 1; i++) { zavrsiUdaracIzazova(b); expect(b.kraj).toBeNull(); }
    zavrsiUdaracIzazova(b);
    expect(b.kraj).toBe('potroseno');
  });
});
