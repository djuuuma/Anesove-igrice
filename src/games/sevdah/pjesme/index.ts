import type { Pjesma } from '../logic/pjesma';
import { auldLangSyne, bellaCiao, cucaracha, frereJacques, korobuska, myBonnie, odaRadosti, rodjendan, rowYourBoat, twinkle } from './poznate';
import { ajdeJano, bembasa, jingleBells, kalinka, ociCornije, sanoDuso } from './zbirka';

/** Redom kako se nude: po žanrovima (`ZANROVI`), a u žanru od lakših ka težim. Objavljenoj pjesmi se `id` ne mijenja. */
export const PJESME: readonly Pjesma[] = [
  bembasa, sanoDuso, ajdeJano,
  rodjendan, jingleBells, odaRadosti, auldLangSyne,
  bellaCiao, kalinka, ociCornije, myBonnie, cucaracha, korobuska,
  twinkle, frereJacques, rowYourBoat,
];
