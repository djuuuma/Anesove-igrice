import type { Pjesma } from '../logic/pjesma';
import { nizMiljacku } from './niz-miljacku';

/** Redom kako se nude, od lakših ka težim. Objavljenoj pjesmi se `id` ne mijenja. */
export const PJESME: readonly Pjesma[] = [nizMiljacku];
