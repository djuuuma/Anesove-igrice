import type { Snimak } from './alat';
import { nacrtajPetlju, type Petlja } from './petlje';
import { nacrtajUzorak, type Ime } from './uzorci';

/** Zvuk i njegov oblik („kovanica:3“) ili petlja („vjetar“). */
export type Kljuc = `${Ime}:${number}` | Petlja;

export function nacrtaj(kljuc: Kljuc, sr: number): Snimak {
  const [ime, n] = kljuc.split(':');
  return n === undefined ? nacrtajPetlju(ime as Petlja) : nacrtajUzorak(ime as Ime, Number(n), sr);
}
