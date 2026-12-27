import type { GranaId } from '../ugovor';

/** Cijena prvog, drugog, trećeg i četvrtog koraka u svakoj grani. */
export const CIJENA_KORAKA = [2, 4, 7, 12] as const;

/** Zbir svih kupljenih koraka. Množioci počinju od 1, ostalo od vrijednosti bez štela. */
export interface Ucinci {
  /** Prihod svih šaltera. */
  salteri: number;
  /** Vrijednost pečata. */
  pecat: number;
  /** Koliko pečata traje jedna bočica. */
  tintaPecata: number;
  /** Pečata u sekundi dok se drži prst. */
  drzanje: number;
  /** Događaji češći (dijeli razmak). */
  cesce: number;
  /** Nagrade događaja: KM i trajanje pojačanja. */
  nagrade: number;
  /** Propuštena ponuda odmah dobije zamjenu. */
  drugaPonuda: boolean;
  /** Množilac kafe. */
  kafa: number;
  /** Dodatni zaposleni na početku mjesta: Pisarnica, i prva tri šaltera. */
  uPisarnici: number;
  uPrvaTri: number;
  /** Drugi printer je besplatan (ne kupi se sam, zbog Crvenog pečata „bez printera“). */
  besplatanPrinter: boolean;
  /** Dio prihoda dok igrača nema. */
  pozadina: number;
}

export const BEZ_STELA: Readonly<Ucinci> = {
  salteri: 1, pecat: 1, tintaPecata: 12, drzanje: 5, cesce: 1, nagrade: 1, drugaPonuda: false, kafa: 2,
  uPisarnici: 0, uPrvaTri: 0, besplatanPrinter: false, pozadina: 0.05,
};

/** Četiri grane po četiri koraka (plan §8). */
export const STELE: Readonly<Record<GranaId, readonly ((u: Ucinci) => void)[]>> = {
  rodbina: [
    (u) => { u.salteri *= 1.25; },
    (u) => { u.salteri *= 1.25; },
    (u) => { u.salteri *= 1.5; },
    (u) => { u.salteri *= 2; },
  ],
  ruka: [
    (u) => { u.pecat *= 1.5; },
    (u) => { u.tintaPecata = 36; },
    (u) => { u.drzanje = 8; u.pecat *= 2; },
    (u) => { u.pecat *= 6; },
  ],
  kafa: [
    (u) => { u.cesce = 1.2; },
    (u) => { u.nagrade = 1.5; },
    (u) => { u.drugaPonuda = true; },
    (u) => { u.kafa = 3; },
  ],
  papirologija: [
    (u) => { u.uPisarnici = 5; },
    (u) => { u.besplatanPrinter = true; },
    (u) => { u.pozadina = 0.08; },
    (u) => { u.uPrvaTri = 10; },
  ],
};
