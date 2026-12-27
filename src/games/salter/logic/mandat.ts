import type { MjestoId, Stanje, UsloviMjesta } from '../ugovor';
import { CIJENE_X, FOTELJA_X, PARTNER_X, USLOVI_DRUGOG } from '../data/koalicija';
import { OPCINE } from '../data/opcine';

/* Šta mandat mijenja u brojkama (plan §8). U prvom je sve ×1, pa se ovo ne osjeti. */

export const uslovi = (mandat: number): Readonly<Record<MjestoId, UsloviMjesta>> => (mandat > 1 ? USLOVI_DRUGOG : OPCINE);
export const usloviMjesta = (st: Stanje): UsloviMjesta => uslovi(st.mandat)[st.mjesto];

/** Sve što se kupuje u drugom mandatu je skuplje. */
export const skupoca = (st: Stanje): number => (st.mandat > 1 ? CIJENE_X : 1);

/** Fotelja i partneri: množe šaltere i osnovu pečata, ali ne i dio koji pečat dobija od šaltera. */
export const vlast = (st: Stanje): number => FOTELJA_X ** (st.mandat - 1) * PARTNER_X ** st.karijera.koalicija.length;
