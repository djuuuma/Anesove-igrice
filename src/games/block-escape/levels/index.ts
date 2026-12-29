import type { RawLevel } from '../logic/types';
import { LEVELS_PER_WORLD } from './broj';
import { PROBNI } from './probni';
import { RUCNI } from './rucni';
import { SVIJET1 } from './svijet1';
import { SVIJET2 } from './svijet2';
import { SVIJET3 } from './svijet3';
import { SVIJET4 } from './svijet4';
import { SVIJET5 } from './svijet5';

export { LEVELS_PER_WORLD, WORLDS } from './broj';

/**
 * Pravi nivoi igre, trajnim redoslijedom (k1-01 … k5-20): ručni uvodni nivoi i generisani.
 * Poslije objave se ne mijenjaju, a novi idu samo na kraj.
 */
export const LEVELS: RawLevel[] = [...RUCNI, ...SVIJET1, ...SVIJET2, ...SVIJET3, ...SVIJET4, ...SVIJET5]
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

export const LEVEL_IDS = LEVELS.map((l) => l.id);

/** Svijet (0–4) nivoa po indeksu. */
export const worldOf = (index: number) => Math.floor(index / LEVELS_PER_WORLD);

/** Svi nivoi koje provjeravaju skripta i testovi. */
export const ALL_LEVELS: RawLevel[] = [...PROBNI, ...LEVELS];
