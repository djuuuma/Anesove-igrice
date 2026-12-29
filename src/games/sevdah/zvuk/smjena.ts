/** Ko nosi melodiju: glas, violina ili naizmjenično, stih po stih. */
import type { Izvedba } from '../logic/pjesma';

export type Boja = 'glas' | 'violina';
export type Izbor = 'oboje' | Boja;

/**
 * Boja za svaku frazu. Smjena je samo tamo gdje novi stih počinje poslije daha: stihovi otpjevani u jednom dahu i dah
 * usred stiha ostaju kod istog. Pjesmu uvijek počinje glas.
 */
export function smjena(iz: Pick<Izvedba, 'fraze' | 'stihovi'>, izbor: Izbor): Boja[] {
  let k = -1;
  return iz.fraze.map((f) => {
    if (iz.stihovi.some((s) => Math.abs(s.od - f.od) < 1e-6)) k++;
    return izbor !== 'oboje' ? izbor : k % 2 ? 'violina' : 'glas';
  });
}
