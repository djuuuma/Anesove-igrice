import type { GameModule } from '../types';
import { SoliterApp } from './view/SoliterApp';
import './soliter.css';
import logo from './logo.svg';

export const soliter: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, rezultati u bazi i lokalni zapisi. */
  slug: 'soliter',
  name: 'Soliter',
  description: 'Složi sve karte po boji, od asa do kralja.',
  accent: 'linear-gradient(135deg, #7a4fe0 0%, #40248f 100%)',
  logo,
  mount(container, ctx) {
    const app = new SoliterApp(container, ctx);
    return () => app.destroy();
  },
};
