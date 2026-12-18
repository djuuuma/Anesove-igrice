import type { Draw } from '../logic/game';

/** ID-evi su vezani za rezultate u bazi i lokalne zapise: ne mijenjati ih. Prvi je slug igre. */
export const KLASICNI = 'soliter';
export const TRI_KARTE = 'soliter-tri';
export const SPIDER = 'soliter-spider';

export type KlasicniMode = typeof KLASICNI | typeof TRI_KARTE;
export type ModeId = KlasicniMode | typeof SPIDER;

export const MODES: readonly { id: ModeId; name: string; about: string }[] = [
  { id: KLASICNI, name: 'Klasični', about: '7 kolona · iz špila po jedna karta' },
  { id: TRI_KARTE, name: 'Tri karte', about: '7 kolona · iz špila po tri karte · teže' },
  { id: SPIDER, name: 'Spider', about: '10 kolona · jedna boja · složi 8 nizova' },
];

export const isKlasicni = (mode: ModeId): mode is KlasicniMode =>
  mode === KLASICNI || mode === TRI_KARTE;

/** Koliko karata se otvara iz špila u modu Klasičnog pasijansa. */
export const drawFor = (mode: KlasicniMode): Draw => (mode === TRI_KARTE ? 3 : 1);
