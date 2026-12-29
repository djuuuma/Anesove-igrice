import type { Pjesma } from '../logic/pjesma';
import { djevojcicaRuzu, dvaCvijeta, jahorina, karaMustafa, kisaIde, majkaMaru, nemaTakveLule, sarajevoRano, udaraloUTamburu, uOmera } from './kuhac';
import { nizMiljacku } from './niz-miljacku';

/** Redom kako se nude, od lakših ka težim: teške su brze, a ne ukrašene. Objavljenoj pjesmi se `id` ne mijenja. */
export const PJESME: readonly Pjesma[] = [
  djevojcicaRuzu, sarajevoRano, jahorina, uOmera, karaMustafa, kisaIde, nemaTakveLule, nizMiljacku, majkaMaru, dvaCvijeta, udaraloUTamburu,
];
