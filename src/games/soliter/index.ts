import type { GameModule } from '../types';
import { hasSavedRun } from './savedRun';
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
  /** Klasični i Tri karte: rezultat ≥ 1000 je uvijek pobjeda (vidi CODEBASE.md → Logic). */
  statsWinScore: { soliter: 1000, 'soliter-tri': 1000 },
  hasSavedRun,
  mount(container, ctx) {
    const app = new SoliterApp(container, ctx);
    return () => app.destroy();
  },
};
