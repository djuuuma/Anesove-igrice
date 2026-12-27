import type { Karijera, MjestoId, MjestoPravila, Stanje, StanjePravila } from '../../ugovor';
import { KOALICIONO_PRAVILO } from '../../data/koalicija';
import { obj } from '../provjera';
import { banjaLuka } from './banja-luka';
import { neum } from './neum';
import { sarajevo } from './sarajevo';
import type { Pravilo } from './tip';
import { trebinje } from './trebinje';
import { visoko } from './visoko';

/** Vareš nema svoje pravilo: tu se uče osnove. */
export const PRAVILA: { readonly [M in MjestoPravila]: Pravilo<M> } = { visoko, neum, trebinje, 'banja-luka': banjaLuka, sarajevo };
const SVA = Object.entries(PRAVILA) as [MjestoPravila, Pravilo][];

/** Prođe kroz sva pravila koja sada važe, uvijek istim redom. */
export function zaPravila(st: Stanje, f: (p: Pravilo, m: MjestoPravila) => void) {
  for (const [m, p] of SVA) if (st.pravilo[m]) f(p, m);
}

/** Umnožak onoga što kaže svako pravilo koje važi (1 ako ne kaže ništa). */
export function umnozakPravila(st: Stanje, f: (p: Pravilo) => number | undefined): number {
  let z = 1;
  for (const [m, p] of SVA) if (st.pravilo[m]) z *= f(p) ?? 1;
  return z;
}

/** Polja na početku mjesta: njegovo pravilo, u drugom mandatu i koaliciono, i ono što donesu poznanici. */
export function pocetnaPravila(t: { sjeme: number }, mjesto: MjestoId, karijera: Karijera, mandat: number): StanjePravila {
  const polja: Partial<Record<MjestoPravila, unknown>> = {};
  for (const [m, p] of SVA) {
    if (m === mjesto || (mandat > 1 && m === KOALICIONO_PRAVILO[mjesto])) polja[m] = p.pocetak(t);
    else if (p.poznanik && karijera.poznanici.includes(m)) polja[m] = p.poznanik(t);
  }
  return polja as StanjePravila;
}

/** Zapis se čita preko početnih polja: polje koje fali ili ne valja počinje iznova, a suvišno se izostavi. */
export function pravilaIzZapisa(x: unknown, pocetna: StanjePravila): StanjePravila {
  const polja: Partial<Record<MjestoPravila, unknown>> = { ...pocetna };
  for (const [m, p] of SVA) {
    const pocetno = pocetna[m];
    if (pocetno && obj(x)[m]) polja[m] = p.izZapisa(obj(obj(x)[m]), pocetno);
  }
  return polja as StanjePravila;
}
export { stiziPredmet } from './sarajevo';
export type { Pravilo } from './tip';
