import type { FazaVrha } from '../../ugovor';
import { Dvorana } from './dvorana';
import { IzbornaNoc } from './izbori';
import { Pregovori } from './pregovori';
import type { OkoVrha, ProstorVrha } from './prostor';

export type { OkoVrha, ProstorVrha } from './prostor';

/** Prostor te faze; `null` = obična kancelarija. */
export function napraviProstor(faza: FazaVrha, o: OkoVrha): ProstorVrha | null {
  switch (faza) {
    case 'sjednica': return new Dvorana(o);
    case 'izbori': return new IzbornaNoc(o);
    case 'koalicija': return new Pregovori(o);
    default: return null;
  }
}
