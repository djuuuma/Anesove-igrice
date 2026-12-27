import type { MjestoId, MjestoPravila, UsloviMjesta } from '../ugovor';
import { OPCINE } from './opcine';

/** Drugi mandat (plan §8). Fotelja je trajna; svaki partner nosi isto, ma ko bio. */
export const FOTELJA_X = 3;
/** Sve što se kupuje je skuplje: s foteljom, partnerima i štelama bi se inače svi šalteri otvorili za minutu. */
export const CIJENE_X = 10;
/** „Dajak“ u drugom mandatu: stalni množilac šaltera dok se prst drži (u prvom ×1,5). */
export const DRZANJE_DRUGOG = 2.5;
/** Bonus jednog partnera na sve šaltere. */
export const PARTNER_X = 1.5;
/** Resor partnera: zaposleni su skuplji, jer partner dovodi svoje. */
export const RESOR_CIJENA_X = 1.5;

const MIN = 60_000;
/**
 * Ciljevi i rokovi drugog mandata, izmjereni simulacijom kao i prvi. Ciljevi su mnogo veći od ×30: igrač donese
 * štele iz prvog mandata, pa bi s ×30 svako mjesto trajalo oko minute.
 */
export const USLOVI_DRUGOG: Readonly<Record<MjestoId, UsloviMjesta>> = {
  vares: { cilj: 100e9, rokPlavogMs: 9 * MIN, crveni: OPCINE.vares.crveni },
  visoko: { cilj: 500e9, rokPlavogMs: 9 * MIN, crveni: OPCINE.visoko.crveni },
  neum: { cilj: 300e9, rokPlavogMs: 7 * MIN, crveni: { tip: 'zaposlenih', salter: 'pisarnica', broj: 140 } },
  trebinje: { cilj: 10e12, rokPlavogMs: 7 * MIN, crveni: OPCINE.trebinje.crveni },
  'banja-luka': { cilj: 100e12, rokPlavogMs: 9 * MIN, crveni: { tip: 'zaposlenih', salter: 'maticni', broj: 170 } },
  sarajevo: { cilj: 100e12, rokPlavogMs: 14 * MIN, crveni: OPCINE.sarajevo.crveni },
};

/** Koaliciono pravilo: u drugom mandatu mjesto uz svoje dobije i pravilo drugog mjesta. „Nadležnost“ ostaje samo u Sarajevu. */
export const KOALICIONO_PRAVILO: Readonly<Record<MjestoId, MjestoPravila>> = {
  vares: 'banja-luka', visoko: 'neum', neum: 'trebinje', trebinje: 'visoko', 'banja-luka': 'visoko', sarajevo: 'banja-luka',
};
