import type { GameModule } from '../types';
import { POBJEDA } from './logic/bodovi';
import { hasSavedRun } from './sacuvano';
import logo from './logo.svg';

export const klikeri: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, rezultati u bazi i lokalni zapisi. */
  slug: 'klikeri',
  name: 'Klikeri',
  description: 'Krug kredom na asfaltu: izbij sedam klikera prije komšije, riješi 40 izazova i napuni kesu.',
  accent: 'linear-gradient(135deg, #55616b 0%, #2c353d 100%)',
  logo,
  leaderboard: 'best',
  modes: [
    { id: 'klikeri', name: 'Protiv komšije' },
    { id: 'klikeri-izazovi', name: 'Izazovi' },
  ],
  statsWinScore: { klikeri: POBJEDA },
  hasSavedRun,
  /** Značke (docs/plan-dostignuca.md §6): prve dvije računa baza (0054), podvig javlja igra. */
  achievements: [
    {
      id: 'klikeri.pobjede',
      name: 'Strah mahale',
      icon: 'trofej',
      description: 'pobjede protiv komšije',
      goal: '{n} {w}',
      words: ['pobjeda', 'pobjede', 'pobjeda'],
    },
    {
      id: 'klikeri.zvjezdice',
      name: 'Četiri dvorišta',
      icon: 'zvijezda',
      description: 'zvjezdice u izazovima',
      goal: '{n} {w}',
      words: ['zvjezdica', 'zvjezdice', 'zvjezdica'],
    },
    {
      id: 'klikeri.niz',
      name: 'Bez predaha',
      icon: 'munja',
      description: 'sedam klikera u jednom nizu',
      goal: 'izbij svih 7 zaredom, na Teško',
    },
  ],
  mount(container, ctx) {
    const root = document.createElement('div');
    root.className = 'kl';
    root.style.height = '100%';
    root.innerHTML = '<p class="muted center">Učitavam…</p>';
    container.appendChild(root);
    let app: { unisti(): void } | null = null;
    let gone = false;
    // Igra se učitava tek ovdje, pa ne ulazi u glavni paket launchera.
    import('./view/KlikeriApp').then(
      ({ KlikeriApp }) => {
        if (!gone) app = new KlikeriApp(root, ctx);
      },
      (err: unknown) => {
        console.warn('Klikeri se nisu učitali:', err);
        if (!gone) root.innerHTML = '<p class="center">Igra se nije učitala. Provjeri internet i otvori je ponovo.</p>';
      },
    );
    return () => {
      gone = true;
      app?.unisti();
      root.remove();
    };
  },
};
