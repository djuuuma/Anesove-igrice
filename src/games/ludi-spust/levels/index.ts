import type { RawLevel } from '../logic/level';
import { MAHALA } from './svijet1';
import { CARSIJA } from './svijet2';
import { STARI_MOST } from './svijet3';
import { PLANINA } from './svijet4';
import { BOB_STAZA } from './svijet5';

/** Nazivi svjetova (svijet `n` je `WORLD_NAMES[n - 1]`), po deset nivoa u svakom. */
export const WORLD_NAMES = ['Mahala', 'Čaršija', 'Stari most', 'Planina', 'Bob-staza'] as const;

/**
 * Nivoi redom kojim se otključavaju. ID nivoa se nikad ne mijenja (na njega su vezani napredak i
 * bodovi); zbir najboljih bodova ovih nivoa je rezultat na rang-listi.
 */
export const LEVELS: readonly RawLevel[] = [...MAHALA, ...CARSIJA, ...STARI_MOST, ...PLANINA, ...BOB_STAZA];

export const LEVEL_IDS: readonly string[] = LEVELS.map((l) => l.id);
