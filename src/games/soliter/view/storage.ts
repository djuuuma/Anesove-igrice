import type { GameContext } from '../../types';
import type { ModeId } from './modes';

/** Zapisi koji nisu uspjeli (privatni prozor, puna memorija): važe dok je aplikacija otvorena. */
const unsaved = new Map<string, string | null>();

export function readItem(key: string): string | null {
  const pending = unsaved.get(key);
  if (pending !== undefined) return pending;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeItem(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
}

/** Rekord i nedovršena partija se pamte posebno za svaki mod i svakog igrača (i za gosta). */
export const bestKey = (mode: ModeId, playerId: string | null) => `${mode}.best.${playerId ?? 'gost'}`;
export const runKey = (mode: ModeId, playerId: string | null) => `${mode}.run.${playerId ?? 'gost'}`;
/** Pokušaj dnevnog izazova moda (logic/dnevni.ts); obični zapis partije se ne dira. */
export const dnevniKey = (mode: ModeId, playerId: string | null) => `${mode}.dnevni.${playerId ?? 'gost'}`;
export const lastModeKey = (playerId: string | null) => `soliter.mode.${playerId ?? 'gost'}`;

/** Veći od rekorda iz baze i onog na uređaju. */
export function readBest(mode: ModeId, ctx: GameContext): number {
  const local = Number(readItem(bestKey(mode, ctx.playerId)));
  return Math.max(ctx.bestScores[mode] ?? 0, Number.isSafeInteger(local) ? local : 0);
}
