/**
 * Koga je igrač već sreo, za Priručnik: ne otkriva protivnike i talase do kojih igrač još nije došao.
 * Računa se iz najvećeg preživljenog talasa po mapi, pa ne treba ništa novo da se pamti.
 */
import { ZADNJI_TALAS, prviDodaci, prviTalasi } from '../data/talasi';
import { TEZINE_PODACI } from '../data/tornjevi';
import type { Cetvrt } from '../maps/cetvrti';
import { POPIS } from '../maps/popis';
import { type Napredak, mapaOtkljucana } from './napredak';
import type { Dodatak, VrstaProtivnika } from './types';

type Popis<C extends string> = readonly { id: string; cetvrt: C }[];

/** Mape i prvi talasi protivnika; testovi daju svoje, s više četvrti. */
interface Svijet<C extends string> {
  popis: Popis<C>;
  prvi(c: C): Partial<Record<VrstaProtivnika, number>>;
}
const IGRA: Svijet<Cetvrt> = { popis: POPIS as Popis<Cetvrt>, prvi: prviTalasi };

/** Četvrti u kojima igrač ima bar jednu otključanu mapu. */
export const otvoreneCetvrti = <C extends string>(n: Napredak, popis: Popis<C>): C[] =>
  [...new Set(popis.filter((m) => mapaOtkljucana(n, m.id, popis)).map((m) => m.cetvrt))];

/** Posljednji talas te četvrti koji je igrač vidio ili mu je najavljen: jedan više od preživljenog, a prije prve partije 1. */
export function vidjenTalas<C extends string>(n: Napredak, cetvrt: C, popis: Popis<C>): number {
  const prezivljen = popis.filter((m) => m.cetvrt === cetvrt).map((m) =>
    Math.max(n.najvisiTalas[m.id] ?? 0, ...(n.medalje[m.id] ?? []).map((t) => TEZINE_PODACI[t].talasa)));
  return Math.min(ZADNJI_TALAS, Math.max(0, ...prezivljen) + 1);
}

function izSvijeta<C extends string>(n: Napredak, { popis, prvi }: Svijet<C>): Set<VrstaProtivnika> {
  const s = new Set<VrstaProtivnika>();
  for (const c of otvoreneCetvrti(n, popis)) {
    const dokle = vidjenTalas(n, c, popis);
    for (const [v, t] of Object.entries(prvi(c)) as [VrstaProtivnika, number][]) if (t <= dokle) s.add(v);
  }
  return s;
}

/** Protivnici koje je igrač sreo na bilo kojoj mapi: ko je sreo Maricu u jednoj četvrti, poznaje je i u drugoj. */
export function sreo(n: Napredak): Set<VrstaProtivnika>;
export function sreo<C extends string>(n: Napredak, svijet: Svijet<C>): Set<VrstaProtivnika>;
export function sreo<C extends string>(n: Napredak, svijet?: Svijet<C>): Set<VrstaProtivnika> {
  return svijet ? izSvijeta(n, svijet) : izSvijeta(n, IGRA);
}

/** Dodaci (civil, termosica, puna oprema) koje je igrač sreo na bilo kojoj mapi. */
export function sreoDodatke(n: Napredak): Set<Dodatak> {
  const popis = POPIS as Popis<Cetvrt>, s = new Set<Dodatak>();
  for (const c of otvoreneCetvrti(n, popis)) {
    const dokle = vidjenTalas(n, c, popis);
    for (const [d, t] of Object.entries(prviDodaci(c)) as [Dodatak, number][]) if (t <= dokle) s.add(d);
  }
  return s;
}
