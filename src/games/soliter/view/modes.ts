/** ID-evi su vezani za rezultate u bazi i lokalne zapise: ne mijenjati ih. Prvi je slug igre. */
export const KLASICNI = 'soliter';
export const SPIDER = 'soliter-spider';

export type ModeId = typeof KLASICNI | typeof SPIDER;

export const MODES: readonly { id: ModeId; name: string; about: string }[] = [
  { id: KLASICNI, name: 'Klasični', about: '7 kolona · slaži po boji od asa do kralja' },
  { id: SPIDER, name: 'Spider', about: '10 kolona · jedna boja · složi 8 nizova od kralja do asa' },
];
