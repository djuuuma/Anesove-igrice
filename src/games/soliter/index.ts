import type { GameModule } from '../types';
import { MODES } from './view/modes';
import { SoliterApp } from './view/SoliterApp';
import './soliter.css';
import logo from './logo.svg';

export const soliter: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, rezultati u bazi i lokalni zapisi. */
  slug: 'soliter',
  name: 'Soliter',
  description: 'Klasični ili Spider: složi sve karte.',
  accent: 'linear-gradient(135deg, #7a4fe0 0%, #40248f 100%)',
  logo,
  modes: MODES.map(({ id, name }) => ({ id, name })),
  mount(container, ctx) {
    const app = new SoliterApp(container, ctx);
    return () => app.destroy();
  },
};
