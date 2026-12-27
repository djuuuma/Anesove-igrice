import { NIVOI, OPCINE_SARAJEVA, type Stanje, type VelikiPredmet } from '../../ugovor';
import { cijeli, dodajKm, izvuci, javi, noviPapir, promijeni, promijeniPravilo, type Partija } from '../partija';
import { broj, cio, jedanOd, obj } from '../provjera';
import type { Pravilo } from './tip';

/**
 * „Nadležnost“: veliki predmet ide Općina → Grad → Kanton → Federacija. Na svakom nivou se skupi 8 pečata, pa igrač
 * riješi ili proslijedi. Proslijeđen se može zagubiti, a ko ga s Federacije vrati u općinu, dobije najviše.
 */
export const RAZMAK_PREDMETA_MS = 40_000;
export const PECATA_PO_NIVOU = 8;
export const SANSA_GUBITKA = 0.15;
/** Predmet riješen u općini vrijedi toliko sekundi prihoda. */
export const PREDMET_SEKUNDI = 3;
const VRIJEDI = { opcina: 1, grad: 2, kanton: 4, federacija: 8 } as const;
const VRACEN = 20;

const polje = (st: Stanje) => st.pravilo.sarajevo!;
const spreman = (v: VelikiPredmet) => v.pecata >= v.treba;

/** Dok se predmet skuplja, na stolu je njegov list; „tri verzije“ se prvo završe. */
function staviNaSto(p: Partija) {
  const v = polje(p.st).predmet;
  if (!v || spreman(v) || p.st.triVerzije || p.st.papir.predmet) return;
  promijeni(p, { papir: { ...noviPapir(p.tajno, p.st.papir.broj + 1), predmet: { nivo: v.nivo, opcina: v.opcina } } });
}

function zavrsi(p: Partija, v: VelikiPredmet, sta: 'rijesen' | 'vracen' | 'zagubljen', nagradaKm?: number) {
  promijeniPravilo(p, 'sarajevo', { ...polje(p.st), predmet: null, doPredmetaMs: RAZMAK_PREDMETA_MS });
  if (nagradaKm) dodajKm(p, nagradaKm);
  javi(p, { tip: 'pravilo', mjesto: 'sarajevo', sta, nivo: v.nivo, opcina: v.opcina, ...(nagradaKm !== undefined && { nagradaKm }) });
}

/** Nov predmet. Svečana sjednica ga donese pravo na Federaciju; onaj koji je već na stolu se podigne tamo. */
export function stiziPredmet(p: Partija, nivo: VelikiPredmet['nivo']) {
  const s = polje(p.st);
  const opcina = s.predmet?.opcina ?? OPCINE_SARAJEVA[cijeli(p.tajno, OPCINE_SARAJEVA.length)];
  if (!s.predmet) p.tajno.brojPredmeta++;
  promijeniPravilo(p, 'sarajevo', { ...s, predmet: { broj: p.tajno.brojPredmeta, nivo, opcina, pecata: 0, treba: PECATA_PO_NIVOU } });
  if (p.st.papir.predmet) promijeni(p, { papir: { ...p.st.papir, predmet: undefined } });
  staviNaSto(p);
  javi(p, { tip: 'pravilo', mjesto: 'sarajevo', sta: 'stigao', nivo, opcina });
}

export const sarajevo: Pravilo<'sarajevo'> = {
  pocetak: () => ({ predmet: null, doPredmetaMs: RAZMAK_PREDMETA_MS }),
  izZapisa(x) {
    const v = obj(x.predmet);
    const nivo = jedanOd(v.nivo, NIVOI);
    const opcina = jedanOd(v.opcina, OPCINE_SARAJEVA);
    return {
      predmet: nivo && opcina ? { broj: cio(v.broj, 1), nivo, opcina, pecata: cio(v.pecata, 0, 0, PECATA_PO_NIVOU), treba: PECATA_PO_NIVOU } : null,
      doPredmetaMs: broj(x.doPredmetaMs, RAZMAK_PREDMETA_MS, 0, RAZMAK_PREDMETA_MS),
    };
  },
  korak(p, ms) {
    const s = polje(p.st);
    if (s.predmet) staviNaSto(p);
    else if (s.doPredmetaMs > ms) promijeniPravilo(p, 'sarajevo', { ...s, doPredmetaMs: s.doPredmetaMs - ms });
    else stiziPredmet(p, 'opcina');
  },
  naPecat(p, papir) {
    const s = polje(p.st);
    if (!papir.predmet || !s.predmet || spreman(s.predmet)) return;
    const v = { ...s.predmet, pecata: s.predmet.pecata + 1 };
    promijeniPravilo(p, 'sarajevo', { ...s, predmet: v });
    // Novi list je već na stolu, samo mu treba oznaka.
    if (!spreman(v)) promijeni(p, { papir: { ...p.st.papir, predmet: papir.predmet } });
    else javi(p, { tip: 'pravilo', mjesto: 'sarajevo', sta: 'spreman', nivo: v.nivo, opcina: v.opcina });
  },
  akcija(p, izbor, redovno) {
    const s = polje(p.st);
    const v = s.predmet;
    if (!v || !spreman(v) || (izbor !== 0 && izbor !== 1)) return false;
    const km = PREDMET_SEKUNDI * redovno;
    if (izbor === 0) zavrsi(p, v, 'rijesen', km * VRIJEDI[v.nivo]);
    else if (izvuci(p.tajno) < SANSA_GUBITKA) zavrsi(p, v, 'zagubljen');
    else if (v.nivo === 'federacija') zavrsi(p, v, 'vracen', km * VRACEN);
    else {
      const nivo = NIVOI[NIVOI.indexOf(v.nivo) + 1];
      promijeniPravilo(p, 'sarajevo', { ...s, predmet: { ...v, nivo, pecata: 0 } });
      staviNaSto(p);
      javi(p, { tip: 'pravilo', mjesto: 'sarajevo', sta: 'proslijedjen', nivo, opcina: v.opcina });
    }
    return true;
  },
  brojke(st, redovno) {
    const v = polje(st).predmet;
    if (!v) return undefined;
    const km = PREDMET_SEKUNDI * redovno;
    const sljedeci = NIVOI[NIVOI.indexOf(v.nivo) + 1];
    return { rijesi: km * VRIJEDI[v.nivo], dalje: km * (sljedeci ? VRIJEDI[sljedeci] : VRACEN) };
  },
};
