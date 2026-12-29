/** Ko nosi melodiju kad je igra pjeva: glas i violina naizmjenično, stih po stih. */
import type { Izvedba } from '../logic/pjesma';

export type Boja = 'glas' | 'violina';

/**
 * Boja za svaku frazu. Smjena je samo tamo gdje novi stih počinje poslije daha: stihovi otpjevani u jednom dahu i dah
 * usred stiha ostaju kod istog. Pjesmu uvijek počinje glas.
 */
export function smjena(iz: Pick<Izvedba, 'fraze' | 'stihovi'>): Boja[] {
  let k = -1;
  return iz.fraze.map((f) => {
    if (iz.stihovi.some((s) => Math.abs(s.od - f.od) < 1e-6)) k++;
    return k % 2 ? 'violina' : 'glas';
  });
}
