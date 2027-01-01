import { describe, expect, it } from 'vitest';
import { partija, type Dogadjaj, type Odgovor, type Pitanje } from './pravila';
import { odluci } from './racunar';
import { cekaSesticu, cilj, izZapisa, novaPartija, poredak, potezi, prijetnji, tudja, type Stanje } from './stanje';
import { KLASICNA, mjesto, STRANE, TABLE, tablaPo, type Strana } from './table';

const stanje = (figure: number[][], jos: Partial<Stanje> = {}): Stanje => ({ tabla: 'klasicna', igraju: [0, 1, 2, 3], cilj: 4, naRedu: 3, figure, zivci: [0, 0, 0, 0], rng: 1, ...jos });
const KUCI = [-1, -1, -1, -1];

/** Seed kod kojeg prva bacanja budu baš ova. */
function seedZa(...brojevi: number[]): number {
  for (let rng = 0; rng < 500_000; rng++) {
    const st = stanje([KUCI, KUCI, KUCI, [0, 10, 20, 30]].map((l) => [...l]), { rng }), g = partija(st);
    let n = 0;
    for (let e = g.next(); n < brojevi.length; e = g.next(0)) {
      if (e.done) break;
      if (e.value.vrsta === 'palo' && e.value.broj !== brojevi[n++]) { n = Infinity; break; }
      if (n === brojevi.length) return rng;
    }
  }
  throw new Error('nema takvog seeda');
}
/** Odigraj jedan potez i vrati šta se desilo. */
function odigraj(st: Stanje, bira: (p: Pitanje) => Odgovor = (p) => p.figure[0] ?? null): Dogadjaj[] {
  const g = partija(st), l: Dogadjaj[] = [];
  let odgovor: Odgovor | undefined;
  for (;;) {
    const { value, done } = g.next(odgovor);
    if (done || (value.vrsta === 'red' && l.length)) return l;
    l.push(value);
    odgovor = value.vrsta === 'biraj' ? bira(value) : undefined;
  }
}
const vrste = (l: Dogadjaj[]) => l.map((d) => d.vrsta);

describe('table', () => {
  it.each(TABLE.map((t) => [t.ime, t] as const))('%s: 40 različitih polja u krug, kuća kreće uz zadnje polje', (_, t) => {
    expect(new Set(t.put.map(String)).size).toBe(40);
    const razmak = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
    t.put.forEach((m, i) => expect(razmak(m, t.put[(i + 1) % 40]!)).toBeCloseTo(1, 1));
    for (const s of STRANE) {
      expect(t.kuca[s]).toHaveLength(4);
      expect(t.dom[s]).toHaveLength(4);
      expect(razmak(mjesto(t, s, 0, 39), mjesto(t, s, 0, 40))).toBeCloseTo(1, 1);
    }
  });
  it('figura kod kuće ima svoje mjesto', () => expect(mjesto(KLASICNA, 1, 2, -1)).toEqual(KLASICNA.dom[1]![2]));
});

describe('potez', () => {
  it('kuću otvara samo šestica, i to na start', () => {
    const st = stanje([KUCI, KUCI, KUCI, [5, -1, -1, -1]]);
    expect(cilj(st, 3, 1, 5)).toBeNull();
    expect(cilj(st, 3, 1, 6)).toBe(0);
    expect(potezi(st, 3, 6)).toEqual([0, 1, 2, 3]);
  });
  it('na svoju figuru se ne staje, a u kuću se ulazi tačno', () => {
    const st = stanje([KUCI, KUCI, KUCI, [0, 3, 39, 41]]);
    expect(cilj(st, 3, 0, 3)).toBeNull();
    expect(cilj(st, 3, 2, 2)).toBeNull();
    expect(cilj(st, 3, 2, 4)).toBe(43);
    expect(cilj(st, 3, 2, 5)).toBeNull();
    expect(cilj(st, 3, 3, 2)).toBe(43);
  });
  it('vraća tuđu figuru i ljuti njenog vlasnika', () => {
    // polje 31 je prvi korak crvene, a dvadeset prvi žute
    const st = stanje([KUCI, [21, -1, -1, -1], KUCI, [0, -1, -1, -1]], { rng: seedZa(1) });
    expect(tudja(st, 3, 1)).toEqual([1, 0]);
    expect(odigraj(st).slice(-2)).toEqual([{ vrsta: 'korak', strana: 3, figura: 0, od: 0, do: 1 }, { vrsta: 'vracena', strana: 1, figura: 0, od: 21, ko: 3 }]);
    expect(st.figure[1]![0]).toBe(-1);
    expect(st.zivci).toEqual([0, 1, 0, 0]);
    expect(st.naRedu).toBe(0);
  });
  it('vraćanje nije obavezno', () => {
    const st = stanje([KUCI, [21, -1, -1, -1], KUCI, [0, 10, -1, -1]], { rng: seedZa(1) });
    odigraj(st, () => 1);
    expect(st.figure[3]).toEqual([0, 11, -1, -1]);
    expect(st.figure[1]![0]).toBe(21);
  });
  it('figure u kućama niko ne dira, ni kad je korak isti', () => expect(tudja(stanje([[40, -1, -1, -1], KUCI, KUCI, KUCI]), 3, 40)).toBeNull());
  it('šestica daje novo bacanje', () => {
    const st = stanje([KUCI, KUCI, KUCI, [0, -1, -1, -1]], { rng: seedZa(6, 2) });
    expect(odigraj(st, () => 0).filter((d) => d.vrsta === 'baci').map((d) => d.zasto)).toEqual(['prvo', 'sestica']);
    expect(st.figure[3]![0]).toBe(8);
  });
});

describe('tri pokušaja i živci', () => {
  it('tri pokušaja samo kad pomaže jedino šestica', () => {
    const ceka = (l: number[]) => cekaSesticu(stanje([KUCI, KUCI, KUCI, l]), 3);
    expect(ceka(KUCI)).toBe(true);
    expect(ceka([43, 42, -1, -1])).toBe(true);
    expect(ceka([42, -1, -1, -1])).toBe(false); // može još naprijed
    expect(ceka([43, 41, -1, -1])).toBe(false);
    expect(ceka([5, -1, -1, -1])).toBe(false);
  });
  it('tri promašaja podignu živac', () => {
    const st = stanje([KUCI, KUCI, KUCI, [...KUCI]], { rng: seedZa(1, 2, 3) });
    expect(vrste(odigraj(st))).toEqual(['red', 'baci', 'palo', 'baci', 'palo', 'baci', 'palo', 'zivac']);
    expect(st.zivci[3]).toBe(1);
  });
  it('pun živac daje još jedno bacanje i padne na nulu', () => {
    const st = stanje([KUCI, KUCI, KUCI, [0, -1, -1, -1]], { rng: seedZa(1, 5), zivci: [0, 0, 0, 3] });
    const l = odigraj(st, (p) => (p.udarac ? 'udari' : 0));
    expect(l.filter((d) => d.vrsta === 'palo')).toEqual([{ vrsta: 'palo', strana: 3, broj: 1, udarac: false }, { vrsta: 'palo', strana: 3, broj: 5, udarac: true }]);
    expect(st.figure[3]![0]).toBe(5);
    expect(st.zivci[3]).toBe(0);
  });
  it('udarac se ne nudi dok živac nije pun, a pogrešan odgovor ne pokvari partiju', () => {
    const st = stanje([KUCI, KUCI, KUCI, [0, 10, -1, -1]], { rng: seedZa(3), zivci: [0, 0, 0, 2] });
    odigraj(st, () => 'udari');
    expect(st.figure[3]).toEqual([3, 10, -1, -1]);
    expect(st.zivci[3]).toBe(2);
  });
});

it('prijetnja je tuđa figura do šest polja iza, koja još ne skreće u kuću', () => {
  expect(prijetnji(stanje([KUCI, [18, -1, -1, -1], KUCI, [0, -1, -1, -1]]), 3, 0)).toBe(1); // žuta je dva polja iza
  expect(prijetnji(stanje([KUCI, [13, -1, -1, -1], KUCI, [0, -1, -1, -1]]), 3, 0)).toBe(0);
  expect(prijetnji(stanje([[38, -1, -1, -1], KUCI, KUCI, KUCI]), 3, 12)).toBe(0); // plava prije toga uđe u kuću
});

describe('cijela partija računara', () => {
  function igraj(igraju: Strana[], koliko: 2 | 4, seed: number, zapis = false) {
    const st = novaPartija({ tabla: 'klasicna', igraju, cilj: koliko, seed }), prvi = st.naRedu, g = partija(st);
    let odgovor: Odgovor | undefined, bacanja = 0;
    for (;;) {
      const { value: d, done } = g.next(odgovor);
      if (done) throw new Error('partija je stala bez pobjednika');
      if (d.vrsta === 'palo' && ++bacanja > 5000) throw new Error('partija se ne završava');
      if (d.vrsta === 'kraj') return { pobjednik: d.strana, prvi, bacanja, st };
      if (zapis && d.vrsta === 'red') expect(izZapisa(JSON.parse(JSON.stringify(st)), tablaPo)).toEqual(st);
      odgovor = d.vrsta === 'biraj' ? odluci(st, d) : undefined;
    }
  }
  const mnogo = (igraju: Strana[], koliko: 2 | 4, n: number) => Array.from({ length: n }, (_, i) => igraj(igraju, koliko, i * 7919 + 13, i < 10));

  it('u četvero: završi se, ko počinje nema prednost i nijedan lik ne odskače', () => {
    const l = mnogo([0, 1, 2, 3], 2, 1200), dio = (f: (x: (typeof l)[number]) => boolean) => l.filter(f).length / l.length;
    expect(dio((x) => x.pobjednik === x.prvi)).toBeGreaterThan(0.21);
    expect(dio((x) => x.pobjednik === x.prvi)).toBeLessThan(0.31);
    for (const s of STRANE) {
      expect(dio((x) => x.pobjednik === s)).toBeGreaterThan(0.19);
      expect(dio((x) => x.pobjednik === s)).toBeLessThan(0.32);
    }
    for (const x of l) {
      expect(poredak(x.st)[0]).toBe(x.pobjednik);
      expect(x.st.figure[x.pobjednik]!.filter((k) => k >= 40).length).toBe(2);
    }
  });
  it('puna partija i partija u dvoje se završe', () => {
    for (const x of mnogo([0, 1, 2, 3], 4, 60)) expect(x.st.figure[x.pobjednik]!.every((k) => k >= 40)).toBe(true);
    for (const x of mnogo([1, 3], 2, 200)) expect([1, 3]).toContain(x.pobjednik);
  });
  it('isti seed i isti izbori daju istu partiju', () => expect(igraj([0, 2, 3], 2, 42)).toEqual(igraj([0, 2, 3], 2, 42)));
});

describe('zapis', () => {
  const dobar = () => novaPartija({ tabla: 'klasicna', igraju: [3, 1], cilj: 2, seed: 5 });
  it('strane se poredaju, a ko ne igra nema figuru na putu', () => {
    expect(dobar().igraju).toEqual([1, 3]);
    expect(dobar().figure[0]).toEqual(KUCI);
  });
  it.each([
    ['ništa', () => null],
    ['nepoznata tabla', () => ({ ...dobar(), tabla: 'mars' })],
    ['jedan igrač', () => ({ ...dobar(), igraju: [3], naRedu: 3 })],
    ['na redu neko ko ne igra', () => ({ ...dobar(), naRedu: 0 })],
    ['korak izvan table', () => ({ ...dobar(), figure: [KUCI, [44, -1, -1, -1], KUCI, KUCI] })],
    ['dvije figure na istom polju', () => ({ ...dobar(), figure: [KUCI, [20, -1, -1, -1], KUCI, [0, -1, -1, -1]] })],
    ['završena partija', () => ({ ...dobar(), figure: [KUCI, [43, 42, -1, -1], KUCI, KUCI] })],
  ])('odbija: %s', (_, z) => expect(izZapisa(z(), tablaPo)).toBeNull());
});
