import { CELNIK_MS } from './celnik';
import { korakDogadjaja } from './dogadjaji';
import { prihod } from './ekonomija';
import { provjeriCilj } from './karijera';
import { dodajKm, javi, promijeni, type Partija } from './partija';
import { korakPecata } from './pecat';
import { zaPravila } from './pravila';
import { korakVrha } from './vrh';

/** Jedan korak igre. Vraća true ako je upravo osvojen pečat za uspjeh (tada se odmah čuva). */
export function korak(p: Partija, ms: number): boolean {
  if (p.st.vrh) {
    korakVrha(p, ms);
    return false;
  }
  let km = (prihod(p.st) * ms) / 1000;
  zaPravila(p.st, (x) => { km = x.prihod?.(p, km) ?? km; });
  dodajKm(p, km);
  const prije = p.st.celnik;
  const celnik = p.st.salteri.kabinet.zaposleni ? Math.min(1, Math.round((prije + ms / CELNIK_MS) * 1e6) / 1e6) : 0;
  promijeni(p, { igranoMs: p.st.igranoMs + ms, celnik });
  if (celnik === 1 && prije < 1) javi(p, { tip: 'celnik', faza: 'spreman' });
  korakDogadjaja(p, ms);
  korakPecata(p, ms);
  zaPravila(p.st, (x) => x.korak?.(p, ms));
  return provjeriCilj(p);
}
