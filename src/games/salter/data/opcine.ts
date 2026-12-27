import type { MjestoId, PecatUspjeha, UslovCrvenog } from '../ugovor';

export interface Opcina {
  /** Koliko KM treba zaraditi (plan §8). */
  cilj: number;
  /** Aktivno vrijeme za Plavi pečat: oko petine duže od brze igre s pravilom mjesta (izmjereno simulacijom). */
  rokPlavogMs: number;
  crveni: UslovCrvenog;
  /**
   * Smije li se prikazati stvarni grb. Dok nema odobrenja (plan §2), umjesto grba stoji mesingana
   * tabla s imenom mjesta. Mijenja se na `true` tek kad je dozvola potvrđena.
   */
  grbOdobren: boolean;
}

const MIN = 60_000;

export const OPCINE: Readonly<Record<MjestoId, Opcina>> = {
  vares: { cilj: 1e6, rokPlavogMs: 10 * MIN, crveni: { tip: 'bezNabavke', id: 'drugi-printer' }, grbOdobren: true },
  visoko: { cilj: 100e6, rokPlavogMs: 10 * MIN, crveni: { tip: 'kljuc' }, grbOdobren: true },
  neum: { cilj: 2e9, rokPlavogMs: 15 * MIN, crveni: { tip: 'zaposlenih', salter: 'pisarnica', broj: 125 }, grbOdobren: true },
  trebinje: { cilj: 8e9, rokPlavogMs: 18 * MIN, crveni: { tip: 'bezNabavke', id: 'klima' }, grbOdobren: true },
  'banja-luka': { cilj: 500e9, rokPlavogMs: 10 * MIN, crveni: { tip: 'zaposlenih', salter: 'maticni', broj: 150 }, grbOdobren: true },
  sarajevo: { cilj: 2e12, rokPlavogMs: 15 * MIN, crveni: { tip: 'bezNabavke', id: 'fondovi' }, grbOdobren: true },
};

/** Koliko štela nosi koji pečat za uspjeh. */
export const STELE_PO_PECATU: Readonly<Record<PecatUspjeha, number>> = { zeleni: 4, plavi: 2, crveni: 2 };
