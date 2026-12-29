// GENERISANO: node scripts/build_cuvari_carsije_mape.mjs — ne mijenjati ručno.
import type { OpisMape } from './types';

export const POPIS: readonly OpisMape[] = [
  { id: 'bascarsija', naziv: 'Baščaršija', cetvrt: 'carsija', pravila: [], ucitaj: () => import('./bascarsija') },
  { id: 'ferhadija', naziv: 'Ferhadija', cetvrt: 'carsija', pravila: ['dva-ulaza'], ucitaj: () => import('./ferhadija') },
  { id: 'obala', naziv: 'Obala Miljacke', cetvrt: 'carsija', pravila: ['rijeka'], ucitaj: () => import('./obala') },
  { id: 'bezistan', naziv: 'Bezistan', cetvrt: 'stari-grad', pravila: ['natkriveno'], ucitaj: () => import('./bezistan') },
  { id: 'vijecnica', naziv: 'Vijećnica', cetvrt: 'stari-grad', pravila: ['tijesno'], ucitaj: () => import('./vijecnica') },
  { id: 'drvenija', naziv: 'Drvenija', cetvrt: 'stari-grad', pravila: ['racvanje'], ucitaj: () => import('./drvenija') },
];
