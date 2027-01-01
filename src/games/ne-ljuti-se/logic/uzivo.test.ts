import { describe, expect, it } from 'vitest';
import { Rng } from '../../../lib/rng';
import { odluci } from './racunar';
import { ljudi, pocetnoStanje, sazetak, uzivo, type DogadjajUzivo, type Mjesto, type Odluka, type Soba, type Upis } from './uzivo';
import type { Strana } from './table';

const ana: Mjesto = { id: 'a', ime: 'ana' }, beba: Mjesto = { id: 'b', ime: 'beba' }, robot: Mjesto = { racunar: true };
const soba = (mjesta: Mjesto[], jos: Partial<Soba> = {}): Soba => ({ tabla: 'klasicna', cilj: 2, kutija: 3, seed: 7, mjesta, ...jos });
const UDVOJE = [null, beba, null, ana];

/** Baza: na svako čekanje doda upis koji vrati `ko` (podrazumijevano odluka računara umjesto igrača). */
function odigraj(s: Soba, ko: (d: Extract<DogadjajUzivo, { vrsta: 'ceka' }>, n: number) => { strana: Strana | null; sta: Odluka } | null = () => null, najvise = 20_000) {
  const st = pocetnoStanje(s), tok = uzivo(st, ljudi(s.mjesta)), rng = new Rng(99), upisi: Upis[] = [], vidi: DogadjajUzivo[] = [];
  let upis: Upis | undefined;
  for (;;) {
    const { value: d, done } = tok.next(upis);
    upis = undefined;
    if (done) return { kraj: d, upisi, vidi, st };
    vidi.push(d);
    if (d.vrsta !== 'ceka') continue;
    if (upisi.length === najvise) return { kraj: 'traje', upisi, vidi, st };
    const n = upisi.length + 1;
    upis = { n, rng: rng.int(2 ** 31), ...(ko(d, n) ?? { strana: d.strana, sta: d.pitanje ? odluci(st, d.pitanje) : 'baci' }) };
    upisi.push(upis);
  }
}

describe('partija uživo', () => {
  it('svako iz istih upisa izračuna istu partiju', () => {
    const s = soba([robot, beba, null, ana], { kutija: 6, tabla: 'jezero' }), jedan = odigraj(s), drugi = odigraj(s, (_, n) => jedan.upisi[n - 1]!);
    expect(jedan.kraj).toBe('kraj');
    expect(drugi.vidi).toEqual(jedan.vidi);
    expect(drugi.st.figure).toEqual(jedan.st.figure);
  });
  it('čeka se samo na ljude: na bacanje i na izbor', () => {
    const { vidi } = odigraj(soba([robot, beba, null, ana]));
    const ceka = vidi.flatMap((d) => (d.vrsta === 'ceka' ? [d] : []));
    expect(new Set(ceka.map((d) => d.strana))).toEqual(new Set([1, 3]));
    expect(ceka.some((d) => d.pitanje === null)).toBe(true);
    expect(ceka.some((d) => d.pitanje?.vrsta === 'biraj')).toBe(true);
  });
  it('tuđi upis se preskoči, a besmislen odgovor ne pokvari partiju', () => {
    const r = odigraj(soba(UDVOJE), (d, n) => (n % 3 === 0 ? { strana: d.strana === 3 ? 1 : 3, sta: 2 } : n % 7 === 0 ? { strana: d.strana, sta: 999 } : null));
    expect(r.kraj).toBe('kraj');
    expect(r.vidi.filter((d) => d.vrsta === 'otisao')).toEqual([]);
    const ponovo = r.vidi.flatMap((d) => (d.vrsta === 'ceka' ? [d.ponovo] : []));
    expect(ponovo).toEqual(ponovo.map((_, n) => n > 0 && n % 3 === 0)); // isto pitanje, a prošli upis je bio tuđi
  });
  it('kad istekne rok odluči računar, a poslije dva roka zaredom na tu stranu se više ne čeka', () => {
    const r = odigraj(soba(UDVOJE), (d) => (d.strana === 1 ? { strana: null, sta: 'istek' } : null));
    expect(r.kraj).toBe('kraj');
    expect(r.upisi.filter((u) => u.sta === 'istek')).toHaveLength(2);
    expect(r.vidi.filter((d) => d.vrsta === 'otisao')).toEqual([{ vrsta: 'otisao', strana: 1 }]);
  });
  it('ko izađe može se vratiti', () => {
    const r = odigraj(soba(UDVOJE), (_, n) => (n === 2 ? { strana: 1, sta: 'izlaz' } : n === 6 ? { strana: 1, sta: 'povratak' } : null));
    const kad = (v: string) => r.vidi.findIndex((d) => d.vrsta === v), ceka = r.vidi.map((d, i) => (d.vrsta === 'ceka' && d.strana === 1 ? i : -1)).filter((i) => i >= 0);
    expect(ceka.some((i) => i > kad('otisao') && i < kad('vratio'))).toBe(false);
    expect(ceka.some((i) => i > kad('vratio'))).toBe(true);
  });
  it('kad svi ljudi odu, partija se prekida i niko ne dobija', () => {
    const s = soba([robot, beba, robot, ana]), r = odigraj(s, (_, n) => (n === 3 ? { strana: 1, sta: 'izlaz' } : n === 4 ? { strana: 3, sta: 'izlaz' } : null));
    expect(r.kraj).toBe('prekid');
    expect(sazetak(s, r.upisi)).toEqual({ kraj: 'prekid', igraci: [] });
  });
});

describe('sažetak na kraju', () => {
  it('broji samo ljude, a pobjednik je jedan', () => {
    for (let seed = 0; seed < 40; seed++) {
      const s = soba(UDVOJE, { seed }), r = odigraj(s), z = sazetak(s, r.upisi), kraj = r.vidi.at(-1)!;
      expect(z.kraj).toBe('kraj');
      expect(z.igraci.map((i) => i.strana)).toEqual([1, 3]);
      expect(z.igraci.filter((i) => i.pobjeda).map((i) => i.strana)).toEqual([kraj.vrsta === 'kraj' ? kraj.strana : null]);
      expect(z.igraci.reduce((a, i) => a + i.vracene, 0)).toBe(r.vidi.filter((d) => d.vrsta === 'vracena' && d.ko !== null).length);
      expect(z.igraci.reduce((a, i) => a + i.kutije, 0)).toBe(r.vidi.filter((d) => d.vrsta === 'kutija').length);
      expect(z.igraci.some((i) => i.mirna)).toBe(false); // samo puna partija
    }
  });
  it('dok upisa nema dovoljno, partija traje', () => {
    const s = soba(UDVOJE), { upisi } = odigraj(s);
    expect(sazetak(s, upisi.slice(0, -1))).toEqual({ kraj: 'traje', igraci: [] });
  });
  it('ko je otišao ne dobija, iako je njegove figure uveo računar', () => {
    let nasao = 0;
    for (let seed = 0; seed < 60; seed++) {
      const s = soba(UDVOJE, { seed }), r = odigraj(s, (_, n) => (n === 2 ? { strana: 1, sta: 'izlaz' } : null)), kraj = r.vidi.at(-1)!;
      if (kraj.vrsta !== 'kraj' || kraj.strana !== 1) continue;
      nasao++;
      expect(sazetak(s, r.upisi).igraci.some((i) => i.pobjeda)).toBe(false);
    }
    expect(nasao).toBeGreaterThan(5);
  });
  it('mirna je puna partija u kojoj pobjednika niko nije vratio', () => {
    let mirnih = 0;
    for (let seed = 0; seed < 120; seed++) {
      const s = soba(UDVOJE, { cilj: 4, kutija: 0, seed }), r = odigraj(s), z = sazetak(s, r.upisi), prvi = z.igraci.find((i) => i.pobjeda)!;
      const vracen = r.vidi.some((d) => d.vrsta === 'vracena' && d.strana === prvi.strana);
      expect(prvi.mirna).toBe(!vracen);
      if (prvi.mirna) mirnih++;
    }
    expect(mirnih).toBeGreaterThan(0);
  });
});
