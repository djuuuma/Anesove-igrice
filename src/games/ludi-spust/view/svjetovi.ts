import type { WorldId } from '../logic/level';

/**
 * Izgled svakog svijeta (plan §4): nebo, magla, svjetlo i boje terena. Okolina (kuće, rijeka, šuma,
 * bob-staza) je u `okolina.ts`.
 */
export interface Theme {
  /** Nebo: vrh, sredina i obzor. */
  sky: readonly [string, string, string];
  fog: string;
  /** Do koje udaljenosti (m) magla sve sakrije. */
  fogFar: number;
  /** Svjetlo neba: boja odozgo, boja odozdo, jačina. */
  hemi: readonly [string, string, number];
  /** Sunce (noću mjesec): boja i jačina. */
  sun: readonly [string, number];
  /** Brda: tamnija i svjetlija boja snijega. */
  hill: readonly [string, string];
  /** Boja izmaglice preko planina na obzoru. */
  haze: string;
  /** Koliki dio prozora svijetli. */
  windows: number;
  /** Zvijezde i mjesec na nebu. */
  night: boolean;
}

export const THEMES: Readonly<Record<WorldId, Theme>> = {
  // mahala: jutro, ružičasto-narandžasto
  1: {
    sky: ['#8fa9c9', '#e9c9bb', '#f6dcc6'], fog: '#ecdccf', fogFar: 380,
    hemi: ['#f1e2dc', '#e6d8c6', 1.55], sun: ['#ffd8b0', 2.3],
    hill: ['#e6e0d8', '#f7f3ee'], haze: '#e3d6d0', windows: 0.35, night: false,
  },
  // čaršija: podne, mint-plavo
  2: {
    sky: ['#78aebf', '#b9dad4', '#e4efe8'], fog: '#dde8e3', fogFar: 380,
    hemi: ['#e3f0ee', '#ddd8cc', 1.7], sun: ['#fff7ea', 2.5],
    hill: ['#e2e4e0', '#f6f6f2'], haze: '#d6e2df', windows: 0.2, night: false,
  },
  // stari most: zalazak, ljubičasto
  3: {
    sky: ['#4e4478', '#a77396', '#eeb089'], fog: '#cfa9a8', fogFar: 360,
    hemi: ['#d8c0d4', '#a98f86', 1.3], sun: ['#ffae78', 2.0],
    hill: ['#e2d3d0', '#f1e6e2'], haze: '#c9a6ab', windows: 0.55, night: false,
  },
  // planina: večer, plavo-zlatno
  4: {
    sky: ['#233a63', '#56759d', '#dfb877'], fog: '#93a5b9', fogFar: 340,
    hemi: ['#a7b9d4', '#7f7f80', 1.2], sun: ['#ffc36a', 1.7],
    hill: ['#d5dbe3', '#e9edf2'], haze: '#8fa1b6', windows: 0.7, night: false,
  },
  // bob-staza: noć, lampioni i zvijezde
  5: {
    sky: ['#03060c', '#0c1628', '#22314f'], fog: '#141d2e', fogFar: 260,
    hemi: ['#6a7da4', '#2a3142', 1.05], sun: ['#a8bde6', 0.9],
    hill: ['#aab4c4', '#c4ccd8'], haze: '#1c2638', windows: 0.9, night: true,
  },
};
