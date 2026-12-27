import { STRANKE_TEKST, poglavlje } from '../tekst/stranke';
import type { Karijera } from '../ugovor';

/** Vrijednosti znački (docs/plan-salter-nalog.md §5) iz karijere: ID → vrijednost, samo veće od nule. */
export function mjereZnacki(k: Readonly<Karijera>): Record<string, number> {
  const mandati = [...k.prosli, k.pecati];
  const mjesta = new Set(mandati.flatMap((m) => Object.entries(m).filter(([, p]) => p.includes('zeleni')).map(([id]) => id)));
  const mjere = {
    'salter.mjesta': mjesta.size,
    'salter.pecati': mandati.reduce((z, m) => z + Object.values(m).flat().length, 0),
    // Novi mandat vrati `saglasnost` na false, a u njega se ne može bez saglasnosti u prethodnom.
    'salter.konsenzus': Number(k.saglasnost || k.prosli.length > 0),
    'salter.penzija': Number(k.kraj),
    'salter.garaza': Number(poglavlje(k.stranke.milan ?? 0) >= STRANKE_TEKST.milan.prica.length),
  };
  return Object.fromEntries(Object.entries(mjere).filter(([, v]) => v > 0));
}
