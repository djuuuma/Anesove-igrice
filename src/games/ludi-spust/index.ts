import type { GameModule } from '../types';
import './ludi-spust.css';
import logo from './logo.svg';

export const ludiSpust: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, rezultati u bazi i lokalni zapisi. */
  slug: 'ludi-spust',
  name: 'Ludi spust',
  description: 'Sankanje kroz mahalu: praćkom na led, pa između snješka, auta i sanduka do cilja.',
  accent: 'linear-gradient(135deg, #3b6f9e 0%, #1f2f4a 100%)',
  logo,
  /** Značke (docs/plan-dostignuca.md §6): napredak je na uređaju, pa sve tri javlja LudiSpustApp. */
  achievements: [
    {
      id: 'ludi-spust.nivoi',
      name: 'Sankaš',
      icon: 'sanke',
      description: 'završeni nivoi',
      goal: '{n} {w}',
      words: ['završen nivo', 'završena nivoa', 'završenih nivoa'],
    },
    {
      id: 'ludi-spust.zvjezdice',
      name: 'Zvjezdana staza',
      icon: 'zvijezda',
      description: 'zvjezdice sa svih nivoa',
      goal: '{n} {w}',
      words: ['zvjezdica', 'zvjezdice', 'zvjezdica'],
    },
    {
      id: 'ludi-spust.garaza',
      name: 'Puna garaža',
      icon: 'garaza',
      description: 'sva sanjkala u garaži',
      goal: 'skupi svih 7 sanjkala u garaži',
    },
  ],
  mount(container, ctx) {
    const root = document.createElement('div');
    root.className = 'ludi-spust';
    root.innerHTML = '<div class="ls-ucitava"><b>Učitavam…</b></div>';
    container.appendChild(root);
    let app: { destroy(): void } | null = null;
    let gone = false;
    // 3D prikaz (three.js) se učitava tek ovdje, pa ne ulazi u glavni paket launchera.
    import('./view/LudiSpustApp').then(
      ({ LudiSpustApp }) => {
        if (!gone) app = new LudiSpustApp(root, ctx);
      },
      (err: unknown) => {
        console.warn('Ludi spust se nije učitao:', err);
        if (!gone) root.innerHTML = '<div class="ls-ucitava"><b>Igra se nije učitala.</b><span>Provjeri internet i otvori je ponovo.</span></div>';
      },
    );
    return () => {
      gone = true;
      app?.destroy();
      root.remove();
    };
  },
};
