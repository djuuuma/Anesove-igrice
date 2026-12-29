import type { Pjesma } from '../logic/pjesma';
import { auldLangSyne, bellaCiao, cucaracha, frereJacques, korobuska, myBonnie, odaRadosti, rodjendan, rowYourBoat, twinkle } from './poznate';

/** Redom kako se nude: po žanrovima (`ZANROVI`), a u žanru od lakših ka težim. Objavljenoj pjesmi se `id` ne mijenja. */
export const PJESME: readonly Pjesma[] = [
  rodjendan, odaRadosti, auldLangSyne,
  bellaCiao, myBonnie, cucaracha, korobuska,
  twinkle, frereJacques, rowYourBoat,
];
