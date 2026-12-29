import { talas, talasSBossom } from '../data/talasi';
import type { Cetvrt } from '../maps/cetvrti';

/** Tempo partije: brzina i „Sam pusti talase“ (prošireni plan §8). Pamti se na uređaju. */
export interface Tempo { brzina: 1 | 2 | 3; sam: boolean }

export const OBICAN_TEMPO: Tempo = { brzina: 1, sam: false };

export const sljedecaBrzina = (b: Tempo['brzina']): Tempo['brzina'] => (b === 3 ? 1 : ((b + 1) as 2 | 3));

/** Toliko sekundi igrač ima da nešto uradi prije nego što sljedeći talas krene sam. */
export const SAM_ZA = 3;

/** Zašto sljedeći talas ne kreće sam: dolazi boss ili je u prošlom neko prošao. null = može. */
export function zastoStaje(c: Cetvrt, sljedeci: number, izgubljeno: number): 'boss' | 'prosao' | null {
  if (talasSBossom(talas(c, sljedeci))) return 'boss';
  return izgubljeno > 0 ? 'prosao' : null;
}

/** Tempo iz sačuvanog JSON-a; sve što ne valja postaje obično. */
export function procitajTempo(x: unknown): Tempo {
  const t = (x && typeof x === 'object' ? x : {}) as Partial<Tempo>;
  return { brzina: t.brzina === 2 || t.brzina === 3 ? t.brzina : 1, sam: t.sam === true };
}
