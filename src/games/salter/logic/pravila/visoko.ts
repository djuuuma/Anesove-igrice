import { NALAZI, type NalazId, type PraviloVisoko, type Stanje } from '../../ugovor';
import { NALAZ, type UcinakNalaza } from '../../data/nalazi';
import { cijeli, dodajKm, javi, promijeniPravilo, type Partija } from '../partija';
import { cio, podskup } from '../provjera';
import type { Pravilo } from './tip';

/** „Iskop“: svakih 150 pečata tri kartice, uzima se jedna, najviše 8. */
export const PECATA_ZA_NALAZ = 150;
const NAJVISE_NALAZA = 8;
const KARTICA = 3;

const polje = (st: Stanje) => st.pravilo.visoko!;

/** Tri različita nalaza. Poznanik „Vodič“ ne nudi lopatu: u drugim mjestima se više ne kopa. */
function izvuci(t: { sjeme: number }, seKopa: boolean): NalazId[] {
  const kutija = NALAZI.filter((n) => seKopa || !NALAZ[n].kopanje);
  return Array.from({ length: KARTICA }, () => kutija.splice(cijeli(t, kutija.length), 1)[0]);
}

const umnozak = (st: Stanje, f: (u: UcinakNalaza) => number | undefined) => polje(st).uzeti.reduce((z, n) => z * (f(NALAZ[n]) ?? 1), 1);

/** Uz ispunjen broj pečata sljedeća ponuda čeka samo da se prethodna riješi. */
function ponudi(p: Partija) {
  const s = polje(p.st);
  if (!s.treba || s.ponuda || s.pecata < s.treba || s.uzeti.length >= NAJVISE_NALAZA) return;
  promijeniPravilo(p, 'visoko', { ...s, pecata: 0, ponuda: izvuci(p.tajno, true) });
  javi(p, { tip: 'pravilo', mjesto: 'visoko', sta: 'ponuda' });
}

export const visoko: Pravilo<'visoko'> = {
  pocetak: () => ({ pecata: 0, treba: PECATA_ZA_NALAZ, ponuda: null, uzeti: [], besplatnih: 0 }),
  poznanik: (t) => ({ pecata: 0, treba: 0, ponuda: izvuci(t, false), uzeti: [], besplatnih: 0 }),
  izZapisa(x, pocetno) {
    const uzeti = (Array.isArray(x.uzeti) ? x.uzeti : []).filter((n): n is NalazId => NALAZI.includes(n)).slice(0, NAJVISE_NALAZA);
    const ponuda = podskup(x.ponuda, NALAZI);
    const treba = pocetno.treba && cio(x.treba, pocetno.treba, 1, PECATA_ZA_NALAZ);
    // Vodičev izbor se nudi dok nije iskorišten, pa i kad se zapis pokvari.
    const nova = ponuda.length === KARTICA ? ponuda : treba || uzeti.length ? null : pocetno.ponuda;
    return { pecata: cio(x.pecata, 0, 0, treba), treba, ponuda: nova, uzeti, besplatnih: cio(x.besplatnih, 0, 0, 100) } satisfies PraviloVisoko;
  },
  naPecat(p) {
    const s = polje(p.st);
    if (!s.treba || s.uzeti.length >= NAJVISE_NALAZA) return;
    if (s.pecata < s.treba) promijeniPravilo(p, 'visoko', { ...s, pecata: s.pecata + 1 });
    ponudi(p);
  },
  naZaposlen(p, broj) {
    const s = polje(p.st);
    if (s.besplatnih) promijeniPravilo(p, 'visoko', { ...s, besplatnih: Math.max(0, s.besplatnih - broj) });
  },
  akcija(p, izbor, redovno) {
    const s = polje(p.st);
    const nalaz = s.ponuda?.[izbor];
    if (!nalaz) return false;
    const u = NALAZ[nalaz];
    promijeniPravilo(p, 'visoko', {
      ...s, ponuda: null, uzeti: [...s.uzeti, nalaz], besplatnih: s.besplatnih + (u.besplatnih ?? 0), treba: Math.ceil(s.treba * (u.kopanje ?? 1)),
    });
    if (u.sekundi) dodajKm(p, u.sekundi * redovno);
    javi(p, { tip: 'pravilo', mjesto: 'visoko', sta: 'uzeto', nalaz });
    ponudi(p);
    return true;
  },
  mnozilacSaltera: (st, id) => umnozak(st, (u) => (u.salter === id ? u.prihod : 1)),
  mnozilacSvih: (st) => umnozak(st, (u) => (u.salter ? 1 : u.prihod)),
  mnozilacPecata: (st) => umnozak(st, (u) => u.pecat),
  cijena: (st) => umnozak(st, (u) => u.cijena),
  besplatnih: (st) => polje(st).besplatnih,
  tinta: (st) => umnozak(st, (u) => u.tinta),
};
