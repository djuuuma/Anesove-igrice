import type { Progress } from './progress';

export type SledId = 'najlon' | 'tepsija' | 'lavor' | 'drvene' | 'guma' | 'bob' | 'raketa';

/**
 * Sanjkalo (plan §5): cijena u kestenovima, opis za garažu i osobine u vožnji. Razlike su male,
 * da svaki nivo ostane rješiv s prvim sanjkalom. Mijenjanje brojeva mijenja vožnju svih nivoa.
 */
export interface Sled {
  id: SledId;
  name: string;
  price: number;
  text: string;
  /** Samo za prikaz u garaži (1–5): brzina, upravljanje, otpornost. */
  stats: readonly [number, number, number];
  /** Množioci: najveće brzine, otpora zraka, bočne brzine, kočenja uz nasip i cijene penjanja u koritu. */
  vmax: number;
  drag: number;
  steer: number;
  wallDrag: number;
  pipeUp: number;
  /** Koliko udaraca u prepreku preživi po vožnji (odbije se). */
  shield: number;
  /** Sekunde raketnog ubrzanja odmah poslije izbacivanja. */
  rocket: number;
}

const BASE = { vmax: 1, drag: 1, steer: 1, wallDrag: 1, pipeUp: 1, shield: 0, rocket: 0 };

export const SLEDS: readonly Sled[] = [
  { ...BASE, id: 'najlon', name: 'Najlon kesa', price: 0, text: 'Prosječna u svemu. Svako je počeo s njom.', stats: [3, 3, 2] },
  { ...BASE, id: 'tepsija', name: 'Tepsija', price: 150, text: 'Brža na ledu, teže skreće.', stats: [4, 2, 2], vmax: 1.05, drag: 0.85, steer: 0.82 },
  { ...BASE, id: 'lavor', name: 'Lavor', price: 300, text: 'Lako skreće, malo sporiji.', stats: [2, 4, 2], vmax: 0.97, drag: 1.1, steer: 1.25 },
  { ...BASE, id: 'drvene', name: 'Drvene sanke', price: 600, text: 'Stabilne: snijeg pored staze manje usporava.', stats: [3, 3, 4], wallDrag: 0.4 },
  { ...BASE, id: 'guma', name: 'Guma od traktora', price: 1000, text: 'Jednom po vožnji odbije se od prepreke.', stats: [3, 2, 5], steer: 0.9, shield: 1 },
  { ...BASE, id: 'bob', name: 'Bob', price: 1600, text: 'Jače ubrzava u koritu.', stats: [4, 3, 3], vmax: 1.02, pipeUp: 0.55 },
  { ...BASE, id: 'raketa', name: 'Sanke s raketom', price: 2500, text: 'Na startu 3 sekunde raketnog ubrzanja.', stats: [5, 3, 3], rocket: 3 },
];

export const FIRST_SLED: SledId = 'najlon';

const BY_ID = new Map<string, Sled>(SLEDS.map((s) => [s.id, s]));

export const isSledId = (id: string): id is SledId => BY_ID.has(id);

/** Sanjkalo po ID-u; nepoznat ID daje prvo sanjkalo. */
export function sledById(id: string): Sled {
  return BY_ID.get(id) ?? SLEDS[0];
}

export type SledState = 'izabrano' | 'tvoje' | 'moze' | 'malo';

/** Šta garaža nudi za sanjkalo: izabrano je, imaš ga, možeš ga uzeti ili nemaš dovoljno kestenova. */
export function sledState(p: Progress, id: SledId): SledState {
  if (p.sled === id) return 'izabrano';
  if (p.owned.includes(id)) return 'tvoje';
  return p.kest >= sledById(id).price ? 'moze' : 'malo';
}

/**
 * Uzmi (kupi ako ga nemaš) i izaberi sanjkalo; vraća novi napredak ili null ako nema dovoljno
 * kestenova. Stari napredak se ne mijenja.
 */
export function takeSled(p: Progress, id: SledId): Progress | null {
  if (p.owned.includes(id)) return { ...p, sled: id };
  const price = sledById(id).price;
  if (p.kest < price) return null;
  return { ...p, kest: p.kest - price, owned: [...p.owned, id], sled: id };
}
