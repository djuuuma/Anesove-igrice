import { MAPA as BASCARSIJA } from './bascarsija';
import { MAPA as FERHADIJA } from './ferhadija';
import { MAPA as OBALA } from './obala';
import type { Mapa } from './types';

/** Mape igre, redom kojim se otključavaju (plan §7). */
export const MAPE: Mapa[] = [BASCARSIJA, FERHADIJA, OBALA];

export const mapaPoId = (id: string): Mapa | undefined => MAPE.find((m) => m.id === id);
