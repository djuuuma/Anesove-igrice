import { useEffect, useState } from 'react';
import type { DnevniIzazov, GameModule } from '../games/types';
import { danas, DNEVNE_IGRE, dnevniSeed, doNovogIzazova, jeDnevnaIgra, type DnevnaIgra } from '../lib/dnevni';
import { scoreIds } from '../lib/gameModes';

export interface DnevnaIgraInfo {
  igra: DnevnaIgra;
  game: GameModule;
  /** Kratko ime za dugme: mod (npr. „Spider“) ili ime igre. */
  naziv: string;
}

/** Igre koje imaju dnevni izazov, redom iz `DNEVNE_IGRE`; igra ga mora i sama navesti. */
export function dnevneIgre(list: readonly GameModule[]): DnevnaIgraInfo[] {
  return DNEVNE_IGRE.flatMap((igra) => {
    const game = list.find((g) => g.dnevni?.includes(igra) && scoreIds(g).includes(igra));
    if (!game) return [];
    return [{ igra, game, naziv: game.modes?.find((m) => m.id === igra)?.name ?? game.name }];
  });
}

/** Izazov za `?dnevni=<igra>` u ovoj igri; null ako igra taj izazov nema. */
export function izazovZaIgru(
  game: Pick<GameModule, 'slug' | 'name' | 'modes' | 'dnevni'>,
  igra: string | null,
  dan: string = danas(),
): DnevniIzazov | null {
  if (!jeDnevnaIgra(igra) || !game.dnevni?.includes(igra) || !scoreIds(game).includes(igra)) return null;
  return { dan, igra, seed: dnevniSeed(dan, igra) };
}

/** Današnji dan izazova; sam se promijeni u ponoć (i kad se telefon probudi). */
export function useDanas(): string {
  const [dan, setDan] = useState(() => danas());
  useEffect(() => {
    const osvjezi = () => setDan(danas());
    const t = setTimeout(osvjezi, doNovogIzazova() + 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') osvjezi();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [dan]);
  return dan;
}
