import type { NalazId, SalterId } from '../ugovor';

/** Šta donosi nalaz iz Visokog. Isti nalaz se smije uzeti više puta, pa se učinci množe. */
export interface UcinakNalaza {
  salter?: SalterId;
  /** Množi `salter`, a bez njega prihod svih šaltera. */
  prihod?: number;
  pecat?: number;
  /** Koliko puta brže se puni tinta. */
  tinta?: number;
  /** Množilac cijene zaposlenih. */
  cijena?: number;
  /** Sljedećih toliko zaposlenih je besplatno. */
  besplatnih?: number;
  /** Odmah toliko sekundi prihoda. */
  sekundi?: number;
  /** Množilac broja pečata do sljedećeg nalaza. */
  kopanje?: number;
}

/** Kugla, energija i turisti su iz plana §5. Opis u igri mora stati u jedan red. */
export const NALAZ: Readonly<Record<NalazId, UcinakNalaza>> = {
  /** Katastar ×2. */
  kugla: { salter: 'katastar', prihod: 2 },
  /** Tinta se puni duplo brže. */
  energija: { tinta: 2 },
  /** Sljedeća 3 zaposlena besplatno. */
  turisti: { besplatnih: 3 },
  /** Pečat ×1,5. */
  ploca: { pecat: 1.5 },
  /** Zaposleni 10 % jeftiniji. */
  tunel: { cijena: 0.9 },
  /** Svi šalteri +20 %. */
  kristal: { prihod: 1.2 },
  /** Odmah 60 s prihoda. */
  majice: { sekundi: 60 },
  /** Sljedeći nalazi za četvrtinu pečata prije. */
  lopata: { kopanje: 0.75 },
};
