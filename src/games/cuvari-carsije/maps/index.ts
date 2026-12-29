import { POPIS } from './popis';
import type { Mapa, OpisMape } from './types';

/** Mape igre, redom kojim se otključavaju (plan §7), bez samih podataka mape. */
export { POPIS };

export const opisMape = (id: string): OpisMape | undefined => POPIS.find((m) => m.id === id);

const ucitane = new Map<string, Promise<Mapa>>();

/** Učita mapu (jednom; poslije je odmah tu). Ako ne uspije, npr. bez interneta, smije se probati ponovo. */
export function ucitajMapu(id: string): Promise<Mapa> {
  const ima = ucitane.get(id);
  if (ima) return ima;
  const o = opisMape(id);
  if (!o) return Promise.reject(new Error(`nema mape ${id}`));
  const p = o.ucitaj().then((m) => m.MAPA);
  ucitane.set(id, p);
  p.catch(() => ucitane.delete(id));
  return p;
}

/** Sve mape redom (za testove i izvještaj balansa). */
export const ucitajSveMape = (): Promise<Mapa[]> => Promise.all(POPIS.map((m) => ucitajMapu(m.id)));
