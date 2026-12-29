// GENERISANO: node scripts/build_cuvari_carsije_mape.mjs — ne mijenjati ručno.
import type { OpisMape } from './types';

export const POPIS: readonly OpisMape[] = [
  { id: 'bascarsija', naziv: 'Baščaršija', cetvrt: 'carsija', pravila: [], ucitaj: () => import('./bascarsija') },
  { id: 'ferhadija', naziv: 'Ferhadija', cetvrt: 'carsija', pravila: ['dva-ulaza'], ucitaj: () => import('./ferhadija') },
  { id: 'obala', naziv: 'Obala Miljacke', cetvrt: 'carsija', pravila: ['rijeka'], ucitaj: () => import('./obala') },
];
