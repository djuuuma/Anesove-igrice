/** Šta saz svira: iz akorda i takta pravi spisak trzaja. Čisto računanje. */
import type { Akord, Izvedba, Pjesma } from '../logic/pjesma';

export interface Trzaj { t: number; /** Polutonovi od A4. */ p: number; jacina: number }

/** Pet žica akorda: bas, oktava, kvinta, pa osnovni ton (ili septima) i terca. */
export function zice(a: Pick<Akord, 'ton' | 'mol' | 'septima'>): number[] {
  const bas = a.ton > 6 ? a.ton - 36 : a.ton - 24;
  return [bas, bas + 12, bas + 19, bas + (a.septima ? 22 : 24), bas + (a.mol ? 27 : 28)];
}

/** Za svaku dobu takta: [pomak u dobi, žica, jačina]. */
type Doba = readonly (readonly [number, number, number])[];
const OBRASCI: Readonly<Record<number, readonly Doba[]>> = {
  2: [[[0, 0, 0.62], [0, 2, 0.3], [0.5, 3, 0.26]], [[0, 1, 0.42], [0, 4, 0.32], [0.5, 3, 0.24], [0.75, 4, 0.15]]],
  3: [[[0, 0, 0.62], [0.5, 2, 0.24]], [[0, 3, 0.34], [0, 4, 0.26], [0.5, 2, 0.2]], [[0, 4, 0.32], [0.5, 3, 0.22]]],
  // šest osmina: dvije velike dobe, a između njih žice redom
  6: [[[0, 0, 0.62]], [[0, 2, 0.24]], [[0, 3, 0.26]], [[0, 1, 0.46]], [[0, 4, 0.26]], [[0, 3, 0.22]]],
  // sedam osmina: 3 + 2 + 2
  7: [[[0, 0, 0.62]], [[0, 2, 0.22]], [[0, 3, 0.26]], [[0, 1, 0.46]], [[0, 4, 0.26]], [[0, 0, 0.44]], [[0, 3, 0.26]]],
  4: [[[0, 0, 0.62], [0, 2, 0.34], [0.5, 3, 0.24]], [[0, 4, 0.34], [0.5, 2, 0.24]], [[0, 1, 0.55], [0, 3, 0.34], [0.5, 4, 0.24]], [[0, 4, 0.34], [0.5, 3, 0.24], [0.75, 4, 0.16]]],
};

/** Kad je doba duga, žice se prebiru četiri puta u njoj, da pratnja ne utihne. */
const SPORO = 1.1;
const SPORI: Readonly<Record<number, readonly Doba[]>> = {
  2: [[[0, 0, 0.6], [0.25, 2, 0.2], [0.5, 3, 0.26], [0.75, 4, 0.19]], [[0, 1, 0.44], [0.25, 3, 0.19], [0.5, 4, 0.26], [0.75, 3, 0.18]]],
  3: [[[0, 0, 0.6], [0.25, 2, 0.2], [0.5, 3, 0.25], [0.75, 4, 0.18]], [[0, 1, 0.38], [0.25, 3, 0.19], [0.5, 4, 0.25], [0.75, 3, 0.18]], [[0, 4, 0.32], [0.25, 3, 0.18], [0.5, 2, 0.23], [0.75, 3, 0.18]]],
};

/** Uvod su cijeli taktovi, najmanje dvije sekunde, da se uđe u ritam i nađe početak trake. */
export function uvodDoba({ pjesma: { takt, predtakt = 0 }, doba }: Izvedba): number {
  let b = takt - predtakt;
  while (b * doba < 2.1) b += takt;
  return b;
}

/** Dužina takta u kojem je doba `b` i koja je to doba u njemu. */
export function uTaktu({ takt, predtakt = 0, taktovi }: Pick<Pjesma, 'takt' | 'predtakt' | 'taktovi'>, b: number): [number, number] {
  let m = b - predtakt;
  if (!taktovi || m < 0) return [takt, ((m % takt) + takt) % takt];
  for (let i = 0; ; i++) { const d = taktovi[i % taktovi.length]!; if (m < d) return [d, m]; m -= d; }
}

export function pratnja(iz: Izvedba): Trzaj[] {
  const obrasci = iz.doba >= SPORO ? { ...OBRASCI, ...SPORI } : OBRASCI, l: Trzaj[] = [];
  for (let b = -uvodDoba(iz); b * iz.doba < iz.traje; b++) {
    const [duzina, mjesto] = uTaktu(iz.pjesma, b);
    for (const [pomak, zica, jacina] of obrasci[duzina]![mjesto]!) {
      const t = (b + pomak) * iz.doba;
      if (t > iz.traje - 0.05) continue;
      const u = Math.max(0, t + 1e-6), a = iz.akordi.find((x) => u < x.do) ?? iz.akordi[iz.akordi.length - 1]!;
      l.push({ t, p: zice(a)[zica]!, jacina });
    }
  }
  // zadnji akord se polako prebere
  const z = zice(iz.akordi[iz.akordi.length - 1]!);
  z.forEach((p, i) => l.push({ t: iz.traje + i * 0.07, p, jacina: 0.45 }));
  return l;
}
