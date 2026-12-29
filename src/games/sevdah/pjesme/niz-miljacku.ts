import type { Pjesma } from '../logic/pjesma';

/** Naša pjesma, u harmonijskom molu sa završetkom na petom stupnju, kako se često pjeva i sevdalinka. */
export const nizMiljacku: Pjesma = {
  id: 'niz-miljacku',
  ime: 'Niz Miljacku',
  vrsta: 'nova pjesma',
  prica: 'Nova pjesma, u istom duhu: draga kasni, a magla pada niz Miljacku.',
  bpm: 76,
  takt: 4,
  stihovi: [
    [['Niz', 1, 'E4'], ['Mi-', 1, 'A4'], ['ljac-', 2, 'B4 C5~'], ['ku', 1, 'B4'], ['mag-', 1, 'A4'], ['la', 1, 'B4 A4'], ['pa-', 1.5, 'G#4 F4 G#4'], ['da,', 2.5, 'A4~'], ['', 1, '-']],
    [['če-', 1, 'A4'], ['kam', 1, 'C5'], ['dra-', 2, 'D5 E5 D5 C5'], ['gu', 1, 'C5'], ['is-', 1, 'B4'], ['pod', 1, 'A4'], ['gra-', 1.5, 'G#4 F4'], ['da.', 2.5, 'E4~'], ['', 1, '-']],
    [['A-', 1, 'C5'], ['ko', 1, 'D5'], ['do-', 2, 'E5~'], ['đe,', 1, 'D5'], ['do-', 1, 'C5'], ['bro', 1, 'D5 C5'], ['do-', 1.5, 'B4 C5 B4'], ['šla,', 2.5, 'A4~'], ['', 1, '-']],
    [['a-', 1, 'A4'], ['ko', 1, 'B4'], ['ne-', 2, 'C5 B4 A4 B4'], ['će,', 1, 'G#4'], ['zo-', 1, 'A4'], ['ra', 1, 'G#4'], ['pro-', 1.5, 'F4 G#4 F4'], ['šla.', 3.5, 'E4~']],
  ],
  akordi: 'Am:7 E:2 Am:3 Am:2 Dm:2 Am:3 Dm:2 E:3 Am:4 Dm:1 Am:2 E:2 Am:3 Am:4 E:1 Am:1 E:1 Dm:2 E:3',
  izvor: 'Tekst i napjev su napisani za ovu igru, pa ovo nije stara sevdalinka.',
};
