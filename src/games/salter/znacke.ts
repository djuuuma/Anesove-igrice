import type { GameAchievement } from '../types';

/**
 * Značke igre (docs/plan-salter-nalog.md §5): pragovi su u bazi (0051), a vrijednosti računa `logic/znacke.ts`.
 * Učitava se s launcherom, pa ovdje smiju samo tipovi. Peta, „Legalizovano“, je među tajnama u `src/lib/dostignuca.ts`.
 */
export const ZNACKE: readonly GameAchievement[] = [
  {
    id: 'salter.mjesta',
    name: 'Premještaj',
    icon: 'mapa',
    description: 'završena mjesta, od Vareša do Sarajeva',
    goal: '{n} {w}',
    words: ['završeno mjesto', 'završena mjesta', 'završenih mjesta'],
  },
  {
    id: 'salter.pecati',
    name: 'Sve uredno',
    icon: 'pecat',
    description: 'pečati za uspjeh iz oba mandata',
    goal: '{n} {w} za uspjeh',
    words: ['pečat', 'pečata', 'pečata'],
  },
  {
    id: 'salter.konsenzus',
    name: 'Konsenzus',
    icon: 'ljudi',
    description: 'sjednica Predsjedništva',
    goal: 'sva tri člana Predsjedništva saglasna',
  },
  {
    id: 'salter.penzija',
    name: 'Penzija',
    icon: 'fildzan',
    description: 'kraj karijere',
    goal: 'rješenje o penziji poslije drugog mandata',
  },
];
