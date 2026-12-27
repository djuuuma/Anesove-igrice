import type { SalterId } from '../ugovor';

/** Osam šaltera (plan §4): cijena prvog zaposlenog i KM u sekundi po zaposlenom. */
export const SALTER: Readonly<Record<SalterId, { cijena: number; prihod: number }>> = {
  pisarnica: { cijena: 15, prihod: 0.5 },
  maticni: { cijena: 150, prihod: 2.8 },
  prijemna: { cijena: 1_800, prihod: 15 },
  komunalni: { cijena: 21_000, prihod: 80 },
  katastar: { cijena: 250_000, prihod: 430 },
  urbanizam: { cijena: 3e6, prihod: 2_300 },
  nabavke: { cijena: 36e6, prihod: 12_500 },
  kabinet: { cijena: 430e6, prihod: 67_000 },
};

/** Svaki novi zaposleni poskupi sljedećeg. */
export const RAST_CIJENE = 1.13;
/** Na ovoliko zaposlenih šalter radi dvostruko brže. */
export const PRAGOVI = [10, 25, 50, 100, 150, 200, 250, 300] as const;
/** „Fali Vam još jedan papir“: na ovoliko zaposlenih sljedeći šalter dobije još 25 %. */
export const PRILOZI = [25, 50, 100] as const;
export const PRILOG = 0.25;

/** Nacionalni ključ: šefovi iz sva četiri naroda. */
export const KLJUC = 1.2;
/** Stolica za Ostale; u Varešu dođe na red uz četvrti šalter, kad ključ prvi put i može biti ispunjen. */
export const STOLICA_KM = 25_000;
