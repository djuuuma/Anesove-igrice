/** Šta saz svira: iz akorda i takta pravi spisak trzaja. Čisto računanje. */
import type { Akord, Izvedba } from '../logic/pjesma';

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
  4: [[[0, 0, 0.62], [0, 2, 0.34], [0.5, 3, 0.24]], [[0, 4, 0.34], [0.5, 2, 0.24]], [[0, 1, 0.55], [0, 3, 0.34], [0.5, 4, 0.24]], [[0, 4, 0.34], [0.5, 3, 0.24], [0.75, 4, 0.16]]],
};

/** Uvod je jedan takt (kod dvočetvrtinskog dva), da se uđe u ritam. */
export const uvodDoba = (iz: Izvedba) => (iz.pjesma.takt === 2 ? 4 : iz.pjesma.takt) + (iz.pjesma.predtakt ? iz.pjesma.takt - iz.pjesma.predtakt : 0);

export function pratnja(iz: Izvedba): Trzaj[] {
  const { takt, predtakt = 0 } = iz.pjesma, obrazac = OBRASCI[takt] ?? OBRASCI[4]!, l: Trzaj[] = [];
  const ukupno = Math.round(iz.akordi[iz.akordi.length - 1]!.do / iz.doba);
  for (let b = -uvodDoba(iz); b < ukupno; b++) {
    const mjesto = (((b - predtakt) % takt) + takt) % takt;
    for (const [pomak, zica, jacina] of obrazac[mjesto]!) {
      const t = (b + pomak) * iz.doba, u = Math.max(0, t + 1e-6), a = iz.akordi.find((x) => u < x.do) ?? iz.akordi[iz.akordi.length - 1]!;
      l.push({ t, p: zice(a)[zica]!, jacina });
    }
  }
  // zadnji akord se polako prebere
  const z = zice(iz.akordi[iz.akordi.length - 1]!);
  z.forEach((p, i) => l.push({ t: iz.traje + i * 0.07, p, jacina: 0.45 }));
  return l;
}
