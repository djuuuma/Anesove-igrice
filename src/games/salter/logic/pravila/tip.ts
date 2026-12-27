import type { Izracun, MjestoPravila, SalterId, Stanje, StanjePapira, StanjePravila } from '../../ugovor';
import type { Partija } from '../partija';

/**
 * Pravilo mjesta kao dodatak (plan §12). Čita i mijenja samo svoje polje u `Stanje.pravilo` i važi dok to polje
 * postoji: u svom mjestu, kad ga donese poznanik i u koaliciji. Zato nikad ne pretpostavlja da je samo.
 *
 * Fajlove pravila uvozi samo `index.ts`, a oni sami ne uvoze ekonomiju: redovan prihod dobiju kao broj.
 */
export interface Pravilo<M extends MjestoPravila = MjestoPravila> {
  /** Polje u mjestu kojem pravilo pripada. */
  pocetak(t: { sjeme: number }): NonNullable<StanjePravila[M]>;
  /** Polje koje u svako drugo mjesto donese poznanik; bez toga ga tamo nema. */
  poznanik?(t: { sjeme: number }): NonNullable<StanjePravila[M]>;
  /** Pokvareno polje iz zapisa se popravi; `pocetno` je ono što bi stajalo na početku mjesta. */
  izZapisa(x: Record<string, unknown>, pocetno: NonNullable<StanjePravila[M]>): NonNullable<StanjePravila[M]>;

  korak?(p: Partija, ms: number): void;
  /** Prihod šaltera u jednom koraku; vraća koliko odmah ide igraču. */
  prihod?(p: Partija, km: number): number;
  /** `dodir` je false dok se prst samo drži. Vraća koliko puta baš ovaj pečat vrijedi više (ništa = ×1). */
  prijePecata?(p: Partija, dodir: boolean): number | void;
  /** Poslije pečata; `papir` je onaj koji je udaren, a na stolu je već sljedeći. */
  naPecat?(p: Partija, papir: StanjePapira): void;
  naZaposlen?(p: Partija, broj: number): void;
  /** Kontrola pravila (`Akcija` `pravilo`). */
  akcija?(p: Partija, izbor: number, redovno: number): boolean;

  /** Množi jedan šalter; vidi se kao strelica u spisku. */
  mnozilacSaltera?(st: Stanje, id: SalterId): number;
  /** Trajno množi sve šaltere. */
  mnozilacSvih?(st: Stanje): number;
  mnozilacPecata?(st: Stanje): number;
  /** Trenutno množi šaltere, kao privremeno pojačanje: pečat i nagrade se računaju kao da ga nema. */
  mnozilacPrihoda?(st: Stanje): number;
  /** Cijena zaposlenih. */
  cijena?(st: Stanje): number;
  besplatnih?(st: Stanje): number;
  tinta?(st: Stanje): number;
  /** Brojke uz kontrolu pravila. */
  brojke?(st: Stanje, redovno: number): Izracun['pravila'][M & keyof Izracun['pravila']];
}
