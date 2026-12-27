import { SALTERI, type SalterId } from '../ugovor';
import { PRAGOVI } from '../data/salteri';
import { javi, promijeni, type Partija } from './partija';
import { zaPravila } from './pravila';

/** Dođu na posao (plaćeni ili poklonjeni) i jave se: otvaranje šaltera, pređeni pragovi, čelnik u Kabinetu. */
export function dodajZaposlene(p: Partija, salter: SalterId, broj: number) {
  const s = p.st.salteri[salter];
  const ukupno = s.zaposleni + broj;
  promijeni(p, { salteri: { ...p.st.salteri, [salter]: { ...s, zaposleni: ukupno } } });
  if (!s.zaposleni) javi(p, { tip: 'otvoren', salter, redni: SALTERI.indexOf(salter) + 1 });
  javi(p, { tip: 'zaposlen', salter, broj, ukupno });
  for (const prag of PRAGOVI) if (s.zaposleni < prag && ukupno >= prag) javi(p, { tip: 'prag', salter, prag });
  if (salter === 'kabinet' && !s.zaposleni) {
    const { karijera, mjesto } = p.st;
    if (!karijera.celnici.includes(mjesto)) promijeni(p, { karijera: { ...karijera, celnici: [...karijera.celnici, mjesto] } });
    javi(p, { tip: 'celnik', faza: 'dolazak' });
  }
}

/** Zaposleni koje je igrač uzeo sam: na njih se troše i besplatna mjesta (vidi `besplatnih` u ekonomiji). */
export function zaposliKupljene(p: Partija, salter: SalterId, broj: number) {
  const otvoren = p.st.salteri[salter].zaposleni > 0;
  dodajZaposlene(p, salter, broj);
  if (otvoren) zaPravila(p.st, (x) => x.naZaposlen?.(p, broj));
}
