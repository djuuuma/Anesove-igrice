/** Pomoć za testove pravila. */
import { expect } from 'vitest';
import { jePitanje, partija, type Dogadjaj, type Odgovor, type Pitanje } from './pravila';
import { odluci } from './racunar';
import { izZapisa, novaPartija, type Kutija, type Stanje } from './stanje';
import { tablaPo, type Strana } from './table';

export const KUCI = [-1, -1, -1, -1];

/** Četiri igrača, na redu je crvena (3). Kutija nema, osim ako ih test ne stavi. */
export function stanje(figure: readonly (readonly number[])[], jos: Partial<Stanje> = {}): Stanje {
  return { ...novaPartija({ tabla: 'klasicna', igraju: [0, 1, 2, 3], cilj: 4, kutija: 0, seed: 1 }), figure: figure.map((l) => [...l]), naRedu: 3, prvi: 3, rng: 1, ...jos };
}

export const biraPrvu = (p: Pitanje): Odgovor => (p.vrsta === 'biraj' ? p.figure[0] ?? null : p.vrsta === 'gdje' ? p.polja[0]! : p.vrsta === 'koga' ? 0 : 1);

/** Odigraj jedan potez (bez pitanja u spisku) i vrati šta se desilo. */
export function odigraj(st: Stanje, bira: (p: Pitanje) => Odgovor = biraPrvu): Dogadjaj[] {
  const g = partija(st), l: Dogadjaj[] = [];
  let odgovor: Odgovor | undefined;
  for (;;) {
    const { value, done } = g.next(odgovor);
    if (done || (value.vrsta === 'red' && l.length)) return l;
    odgovor = jePitanje(value) ? bira(value) : undefined;
    if (!jePitanje(value)) l.push(value);
  }
}
export const vrste = (l: readonly Dogadjaj[]) => l.map((d) => d.vrsta);

/** Seed kod kojeg prva bacanja budu baš ova. */
export function seedZa(...brojevi: number[]): number {
  for (let rng = 0; rng < 500_000; rng++) {
    const g = partija(stanje([KUCI, KUCI, KUCI, [0, 10, 20, 30]], { rng }));
    for (let e = g.next(), n = 0; !e.done; e = g.next(0)) {
      if (e.value.vrsta !== 'palo') continue;
      if (e.value.broj !== brojevi[n++]) break;
      if (n === brojevi.length) return rng;
    }
  }
  throw new Error('nema takvog seeda');
}

/** Cijela partija računara, uz provjeru da stanje u svakom trenutku ima smisla. */
export function cijela(o: { igraju?: Strana[]; cilj?: 2 | 4; kutija?: Kutija; tabla?: string; seed: number; zapis?: boolean }) {
  const st = novaPartija({ tabla: 'klasicna', igraju: [0, 1, 2, 3], cilj: 2, kutija: 0, ...o }), prvi = st.naRedu, g = partija(st);
  let odgovor: Odgovor | undefined, bacanja = 0, kutija = 0;
  for (;;) {
    const { value: d, done } = g.next(odgovor);
    if (done) throw new Error('partija je stala bez pobjednika');
    if (d.vrsta === 'palo' && ++bacanja > 5000) throw new Error('partija se ne završava');
    if (d.vrsta === 'kutija') kutija++;
    if (d.vrsta === 'kraj') return { pobjednik: d.strana, prvi, bacanja, kutija, st };
    if (o.zapis && d.vrsta === 'red') expect(izZapisa(JSON.parse(JSON.stringify(st)), tablaPo)).toEqual(st);
    odgovor = jePitanje(d) ? odluci(st, d) : undefined;
  }
}
