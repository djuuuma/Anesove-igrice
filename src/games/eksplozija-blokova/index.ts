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
  mount(container, ctx) {
    const app = new SloziApp(container, ctx);
    return () => app.destroy();
  },
};
