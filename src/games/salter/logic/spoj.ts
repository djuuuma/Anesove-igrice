import { ocistiZapis } from './ocisti';
import { VERZIJA_ZAPISA, type Veza } from './zapis';

/** Toliko neposlane igre se ne pita: iPhone zna prekinuti zadnje slanje pri zatvaranju. */
export const MALO_MS = 3 * 60_000;

/**
 * - `nova`: zapisa nema nigdje;
 * - `uzmi`: važi spis s naloga;
 * - `posalji`: nalog ga još nema;
 * - `nastavi`: isti spis, na nalog ide samo ono što je neposlano;
 * - `pitaj`: igrano je na dva mjesta odvojeno („Dva spisa“);
 * - `osvjezi`: na nalogu je zapis novije igre, pa se igra s uređaja i ne šalje ništa.
 */
export type Odluka = 'nova' | 'uzmi' | 'posalji' | 'nastavi' | 'pitaj' | 'osvjezi';

/**
 * Ko pobjeđuje kad se zapisi razlikuju (docs/plan-salter-nalog.md §2). Isto važi pri otvaranju, pri povratku u
 * aplikaciju i kad baza odbije upis.
 */
export function odluci(uredjaj: Veza | null, nalog: { izdanje: number; verzija: number; mojUredjaj: boolean } | null): Odluka {
  if (nalog && nalog.verzija > VERZIJA_ZAPISA) return 'osvjezi';
  if (!nalog) return uredjaj ? 'posalji' : 'nova';
  if (!uredjaj) return 'uzmi';
  // Kad je zadnji upisao ovaj uređaj, samo se odgovor izgubio: telefon se ne smije posvađati sam sa sobom.
  if (nalog.mojUredjaj || uredjaj.osnova === nalog.izdanje) return 'nastavi';
  return uredjaj.vazno || uredjaj.neposlanoMs > MALO_MS ? 'pitaj' : 'uzmi';
}

/** Za zapis iz verzije 1.0.0, koji o nalogu ne zna ništa. Štele donosi tek pečat za uspjeh, pa je s njima već „važan“. */
export function prvaVeza(zapis: unknown): Veza {
  const st = ocistiZapis(zapis)?.stanje;
  return { osnova: 0, neposlanoMs: st?.igranoMs ?? 0, vazno: st?.karijera.stele ? 1 : 0, kad: 0 };
}
