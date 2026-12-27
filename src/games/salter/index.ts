import type { GameModule } from '../types';
import './ui/salter.css';
import logo from './logo.svg';
import { imaZapis } from './logic/zapis';

export const salter: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa i lokalni zapisi. */
  slug: 'salter',
  name: 'Šalter',
  description: 'Udaraj pečate, zaposli rodbinu i napreduj od podruma u Varešu do Sarajeva.',
  accent: 'linear-gradient(135deg, #8a5a34 0%, #3a2418 100%)',
  logo,
  leaderboard: 'nema',
  hasSavedRun: imaZapis,
  mount(container, ctx) {
    const root = document.createElement('div');
    root.className = 'salter';
    // Uvod launchera stoji preko igre dok se ne nacrta prvi kadar kancelarije (`SalterApp` ovo skida).
    root.dataset.ucitava = '';
    root.innerHTML = '<div class="sa-ucitava"><b>Učitavam…</b></div>';
    container.appendChild(root);
    let app: { destroy(): void } | null = null;
    let gone = false;
    // 3D prikaz (three.js) se učitava tek ovdje, pa ne ulazi u glavni paket launchera.
    import('./SalterApp').then(
      ({ SalterApp }) => {
        if (!gone) app = new SalterApp(root, ctx);
      },
    ).catch((err: unknown) => {
      console.warn('Šalter se nije učitao:', err);
      delete root.dataset.ucitava;
      if (!gone) root.innerHTML = '<div class="sa-ucitava"><b>Igra se nije učitala.</b><span>Provjeri internet i otvori je ponovo.</span></div>';
    });
    return () => {
      gone = true;
      app?.destroy();
      root.remove();
    };
  },
};
