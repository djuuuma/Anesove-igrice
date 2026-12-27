import { OPCINE } from '../../data/opcine';
import type { Dolazak, Mapa, MjestoId, MjestoScena } from '../../ugovor';
import type { Alat } from '../alat';
import { poKomad, Priprema, type Posao } from '../likovi/posao';
import banjaLuka from './grbovi/banja-luka.svg?url';
import bih from './grbovi/bih.svg?url';
import neum from './grbovi/neum.svg?url';
import sarajevo from './grbovi/sarajevo.svg?url';
import trebinje from './grbovi/trebinje.svg?url';
import vares from './grbovi/vares.svg?url';
import visoko from './grbovi/visoko.svg?url';
import { dolazakU } from './dolazak';
import { mapaBiH } from './mapa';
import { pogledBanjaLuka } from './banja-luka';
import { pogledNeum } from './neum';
import { pogledSarajevo } from './sarajevo';
import { pogledTrebinje } from './trebinje';
import type { OpisDolaska } from './uprava';
import { UPRAVA_BANJA_LUKA } from './uprava-banja-luka';
import { UPRAVA_NEUM } from './uprava-neum';
import { UPRAVA_SARAJEVO } from './uprava-sarajevo';
import { UPRAVA_TREBINJE } from './uprava-trebinje';
import { UPRAVA_VARES } from './uprava-vares';
import { UPRAVA_VISOKO } from './uprava-visoko';
import { pogledVares } from './vares';
import { pogledVisoko } from './visoko';

const POGLEDI: Readonly<Record<MjestoId, (alat: Alat) => Posao<MjestoScena>>> = {
  vares: pogledVares, visoko: pogledVisoko, neum: pogledNeum, trebinje: pogledTrebinje, 'banja-luka': pogledBanjaLuka, sarajevo: pogledSarajevo,
};
const pogledi = new Priprema<MjestoId, MjestoScena>((id, alat) => POGLEDI[id](alat));

/** Pogled kroz prozor. Prvi put traje i do 40 ms ako ga ranije nije pripremio `pripremiMjesto`. */
export function napraviMjesto(id: MjestoId, alat: Alat): MjestoScena {
  return pogledi.uzmi(id, alat);
}

/** Pravi pogled unaprijed, najviše oko `ms` po pozivu; zove se svaki kadar dok ne vrati true. */
export function pripremiMjesto(id: MjestoId, alat: Alat, ms = 2): boolean {
  return pogledi.pripremaj(id, alat, ms);
}

const UPRAVE: Readonly<Record<MjestoId, OpisDolaska>> = { vares: UPRAVA_VARES, visoko: UPRAVA_VISOKO, neum: UPRAVA_NEUM, trebinje: UPRAVA_TREBINJE, 'banja-luka': UPRAVA_BANJA_LUKA, sarajevo: UPRAVA_SARAJEVO };
const dolasci = new Priprema<MjestoId, Dolazak>((id, alat) => dolazakU(id, alat, UPRAVE[id], grbUrl(id)));

/** Dolazak pred zgradu uprave. Bolje ga je ranije pripremiti sa `pripremiDolazak`, dok se gleda mapa. */
export function napraviDolazak(id: MjestoId, alat: Alat): Dolazak {
  return dolasci.uzmi(id, alat);
}

/** Pravi dolazak unaprijed, najviše oko `ms` po pozivu; true kad je spreman. */
export function pripremiDolazak(id: MjestoId, alat: Alat, ms = 2): boolean {
  return dolasci.pripremaj(id, alat, ms);
}

const mape = new Priprema<'mapa', Mapa>((_k, alat) => mapaBiH(alat));

export function napraviMapu(alat: Alat): Mapa {
  return mape.uzmi('mapa', alat);
}

/** Pravi mapu unaprijed, najviše oko `ms` po pozivu; true kad je spremna. */
export function pripremiMapu(alat: Alat, ms = 2): boolean {
  return mape.pripremaj('mapa', alat, ms);
}

/** Iste pripreme kao poslovi za `Poslovi`: `yield* komadiDolaska(id, alat)`, pa onda `napraviDolazak`. */
export const komadiMjesta = (id: MjestoId, alat: Alat): Posao<void> => poKomad((ms) => pripremiMjesto(id, alat, ms));
export const komadiDolaska = (id: MjestoId, alat: Alat): Posao<void> => poKomad((ms) => pripremiDolazak(id, alat, ms));
export const komadiMape = (alat: Alat): Posao<void> => poKomad((ms) => pripremiMapu(alat, ms));

const GRBOVI: Readonly<Record<MjestoId | 'bih', string>> = { vares, visoko, neum, trebinje, 'banja-luka': banjaLuka, sarajevo, bih };

/**
 * Jedini prekidač za prikaz grbova. U razvoju se vide svi nacrtani, a u objavljenoj verziji samo grbovi
 * mjesta koja u `data/opcine.ts` imaju `grbOdobren: true` (plan §2). Probni build za vlasnikov telefon ih
 * pokaže sve uz VITE_SALTER_GRBOVI=svi; za objavu se ta varijabla ne postavlja.
 */
const smijeGrb = (id: MjestoId | 'bih') => import.meta.env.DEV || import.meta.env.VITE_SALTER_GRBOVI === 'svi' || id === 'bih' || OPCINE[id].grbOdobren;

/** URL grba (SVG) za DOM i teksture; null ako grb nije odobren za objavu. */
export function grbUrl(id: MjestoId | 'bih'): string | null {
  return smijeGrb(id) ? GRBOVI[id] : null;
}
