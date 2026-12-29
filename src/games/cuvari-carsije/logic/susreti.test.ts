import { describe, expect, it } from 'vitest';
import { prviTalasi } from '../data/talasi';
import { POPIS } from '../maps/popis';
import { noviNapredak, upisiPobjedu, upisiTalas } from './napredak';
import { otvoreneCetvrti, sreo, sreoDodatke, vidjenTalas } from './susreti';
import type { VrstaProtivnika } from './types';

const prvi = prviTalasi('carsija');
const doTalasa = (n: number) => (Object.keys(prvi) as VrstaProtivnika[]).filter((v) => prvi[v]! <= n).sort();

describe('koga je igrač sreo', () => {
  it('prije prve partije samo protivnike prvog talasa', () => {
    expect([...sreo(noviNapredak())]).toEqual(['parking']);
  });

  it('poslije talasa n i one koji su najavljeni za sljedeći, ali ne i dalje', () => {
    for (const t of [1, 7, 13, 19, 38]) {
      const n = upisiTalas(noviNapredak(), 'bascarsija', t);
      expect([...sreo(n)].sort()).toEqual(doTalasa(t + 1));
      expect(sreo(n).has('kolona')).toBe(false);
    }
    // džip izlazi iz kolone, pa se sretnu zajedno
    const n = upisiTalas(noviNapredak(), 'bascarsija', 39);
    expect(sreo(n).has('kolona') && sreo(n).has('dzip')).toBe(true);
  });

  it('medalja vrijedi i kad najveći talas nije zapisan (stariji zapis)', () => {
    const n = { ...noviNapredak(), medalje: { bascarsija: ['lako' as const] } };
    expect(vidjenTalas(n, 'carsija', POPIS)).toBe(31);
    expect(sreo(n).has('komandir')).toBe(true);
  });

  it('broji se najbolja mapa četvrti, a poslije posljednjeg talasa nema novih', () => {
    let n = upisiTalas(noviNapredak(), 'bascarsija', 30);
    n = upisiTalas(n, 'ferhadija', 12);
    expect(vidjenTalas(n, 'carsija', POPIS)).toBe(31);
    expect(vidjenTalas(upisiTalas(n, 'obala', 73), 'carsija', POPIS)).toBe(50);
  });

  it('dodaci se otkriju tek kad ih igrač sretne', () => {
    const carsija = upisiTalas(noviNapredak(), 'bascarsija', 50);
    expect([...sreoDodatke(noviNapredak())]).toEqual([]);
    expect([...sreoDodatke(carsija)]).toEqual(['oprema']);
    let n = carsija;
    for (const m of ['bascarsija', 'ferhadija']) n = upisiPobjedu(n, m, 'lako').napredak;
    expect(sreoDodatke(n).has('termosica')).toBe(false); // Stari grad je otvoren, ali još nije igran
    expect([...sreoDodatke(upisiTalas(n, 'bezistan', 11))].sort()).toEqual(['oprema', 'termosica']);
    expect([...sreoDodatke(upisiTalas(n, 'bezistan', 30))].sort()).toEqual(['civil', 'oprema', 'termosica']);
  });

  describe('s više četvrti', () => {
    const popis = ['a1', 'a2', 'a3', 'b1', 'b2', 'b3'].map((id) => ({ id, cetvrt: id[0] as 'a' | 'b' }));
    const svijet = {
      popis,
      prvi: (c: 'a' | 'b'): Partial<Record<VrstaProtivnika, number>> => (c === 'a' ? { parking: 1, sipa: 14 } : { patrola: 1, sipa: 3, pauk: 5 }),
    };

    it('zaključana četvrt ne otkriva ništa', () => {
      expect(otvoreneCetvrti(noviNapredak(), popis)).toEqual(['a']);
      expect([...sreo(noviNapredak(), svijet)]).toEqual(['parking']);
    });

    it('otvorena četvrt otkriva svoj prvi talas, a poznati protivnici ostaju poznati', () => {
      let n = noviNapredak();
      for (const m of ['a1', 'a2']) n = upisiTalas(upisiPobjedu(n, m, 'lako', popis).napredak, m, 30);
      expect(otvoreneCetvrti(n, popis)).toEqual(['a', 'b']);
      expect(vidjenTalas(n, 'b', popis)).toBe(1);
      expect([...sreo(n, svijet)].sort()).toEqual(['parking', 'patrola', 'sipa']);
      expect(sreo(upisiTalas(n, 'b2', 4), svijet).has('pauk')).toBe(true);
    });
  });
});
