import { tempo } from './ekonomija';
import { usloviMjesta } from './mandat';
import { dodajKm, javi, promijeni, type Partija } from './partija';
import { ucinci } from './stele';

/** Dok igrača nema (plan §3). */
const SAT = 3_600_000;
export const NAJVISE_SATI = 8;
/** Granica zarade po odsutnosti: bez nje bi jedna noć završila cijeli cilj. */
export const NAJVISE_CILJA = 0.1;
export const HRPA_NA_SAT = 30;
export const NAJVECA_HRPA = 240;
/** Za kraće odsustvo Ruža nema šta izvijestiti. */
const JAVI_POSLIJE_MS = 60_000;

/** Obračuna `ms` odsutnosti. Pomjeren sat unazad (negativno vrijeme) ne donosi ništa. */
export function obracunajOdsutnost(p: Partija, ms: number) {
  // Dok traje vrh mandata, mjesto miruje i kad igrača nema.
  if (!(ms > 0) || p.st.vrh) return;
  const { st } = p;
  const sati = Math.min(NAJVISE_SATI, ms / SAT);
  // Nikad više nego što je u mjestu već zarađeno: noć na samom početku bi inače preskočila pola mjesta.
  const zarada = Math.min(tempo(st).redovno * sati * 3600 * ucinci(st.karijera.koraci).pozadina, usloviMjesta(st).cilj * NAJVISE_CILJA, st.zaradjeno);
  const hrpa = Math.min(NAJVECA_HRPA, st.hrpa + Math.floor(HRPA_NA_SAT * sati));
  dodajKm(p, zarada);
  promijeni(p, { hrpa });
  if (ms >= JAVI_POSLIJE_MS) javi(p, { tip: 'povratak', sati, zarada, hrpa: hrpa - st.hrpa });
}
