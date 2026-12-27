import type { StanjeStranke, StrankaId } from '../ugovor';
import { izaberi, poglavlje, STRANKE_TEKST } from '../tekst';

/**
 * Šta stranka kaže kad dođe na red. Dokle je priča stigla zna karijera (koliko je puta dolazila), a
 * ovdje se pamti samo šta je u ovoj igri već rečeno: nastavak koji igrač nije vidio sačeka idući
 * oblačić, pa se nijedan ne preskoči. Poslije ponovnog otvaranja stranka ponovi zadnji.
 */
export class Price {
  private receno: Partial<Record<StrankaId, number>> = {};

  sljedeca(s: StanjeStranke): string {
    const t = STRANKE_TEKST[s.id];
    const dokle = Math.min(t.prica.length, poglavlje(s.put));
    const n = this.receno[s.id] ?? Math.max(0, dokle - 1);
    if (n >= dokle) return izaberi(t.uzgred, s.sjeme, 1);
    this.receno[s.id] = n + 1;
    return t.prica[n]!;
  }
}
