import { CLANOVI, LIDERSKE, MJESTA, RADNICI, STRANKE, type ClanId, type LiderId, type Lik, type LikId, type RadnikId, type StrankaId } from '../../ugovor';
import type { Alat } from '../alat';
import { celnik } from './celnici';
import { CLANOVI_OPIS } from './clanovi';
import { LIDERI_OPIS } from './lideri';
import { pripremaj, sastavi, type OpisLika } from './lik';
import { poKomad, type Posao } from './posao';
import { RADNICI_OPIS } from './radnici';
import { adnan } from './sako';
import { STRANKE_OPIS } from './stranke';

/** Od rednog broja zavisi sjeme pokreta, pa se novi dodaju samo na kraj. */
export const SVI: readonly LikId[] = [
  ...STRANKE, ...RADNICI, ...MJESTA.map((m) => `celnik-${m}` as const), ...CLANOVI.map((c) => `clan-${c}` as const), ...LIDERSKE.map((l) => `lider-${l}` as const),
];

export function opis(id: LikId): OpisLika {
  if (id === 'adnan') return adnan;
  if (id.startsWith('clan-')) return CLANOVI_OPIS[id.slice(5) as ClanId];
  if (id.startsWith('lider-')) return LIDERI_OPIS[id.slice(6) as LiderId];
  return STRANKE_OPIS[id as StrankaId] ?? RADNICI_OPIS[id as Exclude<RadnikId, 'adnan'>] ?? celnik(id);
}

/** Radnik je uvijek uz pult, a član i lider za stolom, pa im lagani model nema donji dio tijela. */
const izaPulta = (id: LikId) => (RADNICI as readonly LikId[]).includes(id) || id.startsWith('clan-') || id.startsWith('lider-');

/**
 * Lik po ID-ju. Prvi put se računa građa, a svaki sljedeći put samo mreže i kosti (oko 1 ms), jer se
 * stranke stalno smjenjuju. Da ni prvi put ne zastane, zovi prije toga `pripremiLika`.
 */
export function napraviLika(id: LikId, alat: Alat): Lik {
  return sastavi(id, opis(id), alat, SVI.indexOf(id) + 1, izaPulta(id));
}

/**
 * Pravi lika unaprijed, najviše oko `ms` milisekundi po pozivu. Zove se svaki kadar dok ne vrati
 * true; poslije toga `napraviLika` traje oko 1 ms.
 */
export function pripremiLika(id: LikId, alat: Alat, ms = 2): boolean {
  return pripremaj(id, opis(id), alat, izaPulta(id), ms);
}

/** Isto, kao posao za `Poslovi`: `yield* komadiLika(id, alat)`, a poslije toga `napraviLika`. Komad je do 1 ms. */
export const komadiLika = (id: LikId, alat: Alat): Posao<void> => poKomad((ms) => pripremiLika(id, alat, ms));
