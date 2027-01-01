import type { GameModule } from '../types';
import logo from './logo.svg';
import { rangLista } from './net/rangLista';
import { hasSavedRun } from './savedRun';

/**
 * Čuvari čaršije: tower defense na stvarnim ulicama Sarajeva. Prikaz (three.js) se učitava tek
 * kad se igra otvori, pa launcher ne postaje sporiji.
 */
export const cuvariCarsije: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, rezultati u bazi i lokalni zapisi. */
  slug: 'cuvari-carsije',
  name: 'Čuvari čaršije',
  description: 'Odbrani Baščaršiju: postavi ćevabdžije, nane i golubare uz put i zaustavi policiju.',
  accent: 'linear-gradient(135deg, #a35b2b 0%, #3a2719 100%)',
  logo,
  /** Rang-lista po broju medalja i pečata, pa najvećem talasu (RPC get_cuvari_carsije_leaderboard, migracija 0056). */
  leaderboard: rangLista,
  hasSavedRun,
  /** Značke (docs/plan-dostignuca.md §6): sve računa baza iz cuvari_carsije_progress, i stari napredak. */
  achievements: [
    {
      id: 'cuvari-carsije.medalje',
      name: 'Čuvar',
      icon: 'stit',
      description: 'medalje za odbranjene mape (lako, srednje, teško)',
      goal: '{n} {w}',
      words: ['medalja', 'medalje', 'medalja'],
    },
    {
      id: 'cuvari-carsije.talas',
      name: 'Talas za talasom',
      icon: 'talas',
      description: 'najveći preživljeni talas',
      goal: 'preživljen {n}. talas',
    },
    {
      id: 'cuvari-carsije.tesko',
      name: 'Zlatni čuvar',
      icon: 'rekord',
      description: 'pobjeda na Teškom',
      goal: 'pobjeda na Teškom (bilo koja mapa)',
    },
    {
      id: 'cuvari-carsije.pecati',
      name: 'Pečati',
      icon: 'pecat',
      description: 'pečati za riješene zadatke',
      goal: '{n} {w}',
      words: ['pečat', 'pečata', 'pečata'],
    },
  ],
  mount(container, ctx) {
    let app: { destroy(): void } | null = null;
    let ugasena = false;
    container.innerHTML = '<p style="text-align:center;padding:40px 16px;opacity:.7">Učitavam…</p>';
    Promise.all([import('./view/App'), document.fonts.load("800 40px 'Baloo 2 Variable'").catch(() => [])])
      .then(([m]) => {
        if (ugasena) return;
        container.textContent = '';
        app = new m.CuvariApp(container, ctx);
      })
      .catch((e: unknown) => {
        console.error(e);
        if (!ugasena) container.innerHTML = '<p style="text-align:center;padding:40px 16px">Igra se nije učitala. Provjeri internet i pokušaj ponovo.</p>';
      });
    return () => {
      ugasena = true;
      app?.destroy();
      container.textContent = '';
    };
  },
};
