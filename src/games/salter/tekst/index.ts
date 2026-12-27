import type { MjestoId, NabavkaId, StanjeStranke } from '../ugovor';
import { NABAVKA_TEKST } from './nabavka';
import { CELNICI } from './politicari';
import { izaberi } from './pomoc';
import { poglavlje, STRANKE_TEKST } from './stranke';

/**
 * Sav tekst igre. Ostali dijelovi uvoze samo odavde (`tekst/index.ts`), nikad iz pojedinih fajlova.
 * Granice satire su u docs/plan-salter.md §2, stvarni ljudi samo u `politicari.ts`.
 */
export * from './dogadjaji';
export * from './karijera';
export * from './mjesta';
export * from './nabavka';
export * from './okvir';
export { JEZIK_IME, tekstPapira } from './papiri';
export * from './politicari';
export * from './pravila';
export { izaberi, mijesaj, udio } from './pomoc';
export * from './radnici';
export * from './salteri';
export * from './stranke';
export * from './vrh';

export const nabavkaIme = (id: NabavkaId): string => NABAVKA_TEKST[id].ime;

/** Ime čelnika za tablu na vratima. */
export const celnikIme = (m: MjestoId): string => CELNICI[m].ime;

/** Dokle je stigla priča stranke koja je upravo prišla. */
export const rijecStranke = (s: StanjeStranke): string => STRANKE_TEKST[s.id].prica[Math.max(0, poglavlje(s.put) - 1)]!;

/** Šta kaže kad joj strpljenje padne pri kraj. */
export const rijecNestrpljive = (s: StanjeStranke): string => izaberi(STRANKE_TEKST[s.id].nestrpljivo, s.sjeme, 2);
