import type { GameModule } from '../types';
import { hasSavedRun } from './savedRun';
import { SloziApp } from './view/SloziApp';
import './slozi.css';
import logo from './logo.svg';

export const eksplozijaBlokova: GameModule = {
  /** Ostaje 'slozi': na njega su vezani adresa /slozi, rezultati u bazi i lokalni rekordi. */
  slug: 'slozi',
  name: 'Block Blast',
  description: 'Slaži komade na tablu 8×8 i briši pune redove i kolone.',
  accent: 'linear-gradient(135deg, #2549c4 0%, #16287a 100%)',
  logo,
  hasSavedRun,
  /** Dnevni izazov (docs/plan-dnevni-izazov.md): isti seed za sve, pa svi kreću od istih komada. */
  dnevni: ['slozi'],
  /**
   * Značke (docs/plan-dostignuca.md §6): bodovi i partije računa baza iz rezultata; kombo i
   * čistu tablu javlja SloziApp (`ctx.onAchievement`).
   */
  achievements: [
    {
      id: 'slozi.bodovi',
      name: 'Majstor eksplozija',
      icon: 'prasak',
      description: 'bodovi u jednoj partiji',
      goal: '{n} bodova u partiji',
    },
    {
      id: 'slozi.partije',
      name: 'Još jedna partija',
      icon: 'kalendar',
      description: 'odigrane partije',
      goal: '{n} {w}',
      words: ['partija', 'partije', 'partija'],
    },
    {
      id: 'slozi.kombo',
      name: 'Lančana reakcija',
      icon: 'lanac',
      description: 'brisanje linija u više poteza zaredom',
      goal: 'combo ×{n}',
    },
    {
      id: 'slozi.cista-tabla',
      name: 'Prvi prasak',
      icon: 'tabla',
      description: 'očišćena cijela tabla',
      goal: 'očisti cijelu tablu',
    },
  ],
  mount(container, ctx) {
    const app = new SloziApp(container, ctx);
    return () => app.destroy();
  },
};
