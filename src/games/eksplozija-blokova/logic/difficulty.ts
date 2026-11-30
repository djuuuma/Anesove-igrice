import type { Shape } from './shapes';

/**
 * Postepena težina partije.
 *
 * Igra nikad ne postaje „zla“ (generator ne bira namjerno loše komade) —
 * na početku samo pomaže, a pomoć se s vremenom glatko povlači:
 *  - pomoćna trojka: jedan komad sigurno može obrisati liniju,
 *  - mali oblici češći na početku, veliki postepeno dolaze do normale.
 *
 * Sva tri komada skoro uvijek stanu na tablu nekim redoslijedom: na početku uvijek,
 * a kasnije se ta provjera vrlo rijetko preskoči (`UNCHECKED_CHANCE`).
 */

/** Broj poteza za koji težina glatko dođe od 0 do 1. */
export const DIFFICULTY_RAMP_MOVES = 180;

/** Do ovog nivoa težine svaka trojka sigurno ima rješenje. */
export const ALWAYS_SOLVABLE_UNTIL_LEVEL = 0.35;

/**
 * Kasnije: šansa da se trojka ne provjerava. To nije šansa za nerješivu trojku — i
 * neprovjerena je nerješiva tek u oko 1 % slučajeva, pa takva dođe jednom u mnogo partija.
 */
export const UNCHECKED_CHANCE = 0.02;

/** Šansa za pomoćnu trojku na početku i na kraju krive (prije uticaja table). */
export const HELP_CHANCE_START = 0.6;
export const HELP_CHANCE_END = 0.05;

/** Kad je tabla ovoliko puna, dolazi i „spasilac“ — dodatna šansa za pomoć. */
export const RESCUE_FILL = 0.55;
export const RESCUE_CHANCE = 0.12;

/** Množitelji težine pojavljivanja: [početak, kraj]. */
const BIG_SCALE: readonly [number, number] = [0.4, 1.25];
const SMALL_SCALE: readonly [number, number] = [1.3, 0.9];

export interface Difficulty {
  /** 0 = najlakše (početak), 1 = puna težina. */
  level: number;
  /** Vjerovatnoća da nova trojka sadrži komad koji sigurno briše liniju. */
  helpChance: number;
  /** Vjerovatnoća da se ne provjerava može li se cijela trojka postaviti (0 = uvijek može). */
  uncheckedChance: number;
  /** Množitelj za velike oblike (5+ polja). */
  bigScale: number;
  /** Množitelj za male oblike (do 3 polja). */
  smallScale: number;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** Nivo težine nakon datog broja poteza (glatka kriva, bez skokova). */
export function difficultyLevel(moves: number): number {
  return smoothstep(clamp01(moves / DIFFICULTY_RAMP_MOVES));
}

/**
 * Parametri generatora za novu trojku.
 * @param moves broj odigranih poteza
 * @param fill popunjenost table, 0..1
 */
export function difficultyAt(moves: number, fill: number): Difficulty {
  const level = difficultyLevel(moves);
  // Na skoro praznoj tabli pomoć nema smisla; što je tabla punija, to je pomoć vjerovatnija.
  const fillFactor = clamp01((fill - 0.15) / 0.3);
  const rescue = fill >= RESCUE_FILL ? RESCUE_CHANCE : 0;
  const helpChance = clamp01(lerp(HELP_CHANCE_START, HELP_CHANCE_END, level) * fillFactor + rescue);
  return {
    level,
    helpChance,
    uncheckedChance: level < ALWAYS_SOLVABLE_UNTIL_LEVEL ? 0 : UNCHECKED_CHANCE,
    bigScale: lerp(BIG_SCALE[0], BIG_SCALE[1], level),
    smallScale: lerp(SMALL_SCALE[0], SMALL_SCALE[1], level),
  };
}

/** Težina pojavljivanja oblika uz trenutnu težinu partije. */
export function scaledWeight(shape: Shape, d: Difficulty): number {
  const n = shape.cells.length;
  if (n >= 5) return shape.weight * d.bigScale;
  if (n <= 3) return shape.weight * d.smallScale;
  return shape.weight;
}
