import { vrijemeTekst } from '../../lib/dostignuca';
import type { GameModule } from '../types';
import { hasSavedRun } from './savedRun';
import { DNEVNI_MODOVI, MODES } from './view/modes';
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
  /** Dnevni izazov (docs/plan-dnevni-izazov.md): Klasični i Spider s jednom bojom. */
  dnevni: DNEVNI_MODOVI,
  /**
   * Značke (docs/plan-dostignuca.md §6): pobjede i Munju računa baza iz rezultata (≥ 1000);
   * „Pauk“ javlja spider.ts, „Bez kajanja“ klasicni.ts (`ctx.onAchievement`).
   */
  achievements: [
    {
      id: 'soliter.pobjede',
      name: 'Pasijans',
      icon: 'karte',
      description: 'pobjede u Klasičnom ili Tri karte',
      goal: '{n} {w}',
      words: ['pobjeda', 'pobjede', 'pobjeda'],
    },
    {
      id: 'soliter.munja',
      name: 'Munja',
      icon: 'munja',
      description: 'brza pobjeda u Klasičnom ili Tri karte',
      goal: 'pobjeda za manje od {n}',
      format: vrijemeTekst, // pragovi su u milisekundama: 5:00 / 3:00 / 1:30
    },
    {
      id: 'soliter-spider.etape',
      name: 'Pauk',
      icon: 'pauk',
      description: 'dobijene etape u jednoj seriji Spidera (bilo koja boja)',
      goal: '{n} {w} u seriji',
      words: ['etapa', 'etape', 'etapa'],
    },
    {
      id: 'soliter.bez-ponistavanja',
      name: 'Bez kajanja',
      icon: 'ponisti',
      description: 'pobjeda bez poništavanja',
      goal: 'pobjeda u Klasičnom ili Tri karte bez ijednog poništavanja',
    },
  ],
  mount(container, ctx) {
    const app = new SoliterApp(container, ctx);
    return () => app.destroy();
  },
};
