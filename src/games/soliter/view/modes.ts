import type { Draw } from '../logic/game';
import type { Suits } from '../logic/spider/cards';

/** ID-evi su vezani za rezultate u bazi i lokalne zapise: ne mijenjati ih. Prvi je slug igre. */
export const KLASICNI = 'soliter';
export const TRI_KARTE = 'soliter-tri';
export const SPIDER = 'soliter-spider';
export const SPIDER_2 = 'soliter-spider-2';

export type KlasicniMode = typeof KLASICNI | typeof TRI_KARTE;
export type SpiderMode = typeof SPIDER | typeof SPIDER_2;
export type ModeId = KlasicniMode | SpiderMode;

/** Redom u dvije kolone izbora: lakši mod lijevo, teži desno. */
export const MODES: readonly { id: ModeId; name: string; about: string }[] = [
  { id: KLASICNI, name: 'Klasični', about: '7 kolona · iz špila po jedna karta' },
  { id: TRI_KARTE, name: 'Tri karte', about: '7 kolona · iz špila po tri karte · teže' },
  { id: SPIDER, name: 'Spider', about: '10 kolona · jedna boja · složi 8 nizova' },
  { id: SPIDER_2, name: 'Spider 2 boje', about: '10 kolona · pik i srce · teže' },
];

/** Modovi s dnevnim izazovom (docs/plan-dnevni-izazov.md §2); isti spisak je u `index.ts`. */
export const DNEVNI_MODOVI: readonly ModeId[] = [KLASICNI, SPIDER];

export const isKlasicni = (mode: ModeId): mode is KlasicniMode =>
  mode === KLASICNI || mode === TRI_KARTE;

/** Koliko karata se otvara iz špila u modu Klasičnog pasijansa. */
export const drawFor = (mode: KlasicniMode): Draw => (mode === TRI_KARTE ? 3 : 1);

/** Broj boja u modu Spidera. */
export const suitsFor = (mode: SpiderMode): Suits => (mode === SPIDER_2 ? 2 : 1);
