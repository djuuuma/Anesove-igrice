import type { GameModule } from '../types';
import './ui/salter.css';
import logo from './logo.svg';
import { imaZapis } from './logic/zapis';
import { ZNACKE } from './znacke';

export const salter: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa i lokalni zapisi. */
  slug: 'salter',
  name: 'Šalter',
  description: 'Udaraj pečate, zaposli rodbinu i napreduj od podruma u Varešu do Sarajeva.',
  accent: 'linear-gradient(135deg, #8a5a34 0%, #3a2418 100%)',
  logo,
  leaderboard: 'nema',
  achievements: ZNACKE,
  hasSavedRun: imaZapis,
  mount(container, ctx) {
    const root = document.createElement('div');
    root.className = 'salter';
    // Uvod launchera stoji preko igre dok se ne nacrta prvi kadar kancelarije (`SalterApp` ovo skida).
    root.dataset.ucitava = '';
    root.innerHTML = '<div class="sa-ucitava"><b>Učitavam…</b></div>';
    container.appendChild(root);
    let ugasi: (() => void) | null = null;
    let gone = false;
    const greska = (err: unknown) => {
      console.warn('Šalter se nije učitao:', err);
      delete root.dataset.ucitava;
      if (!gone) root.innerHTML = '<div class="sa-ucitava"><b>Igra se nije učitala.</b><span>Provjeri internet i otvori je ponovo.</span></div>';
    };
    // 3D prikaz (three.js) se učitava tek ovdje, pa ne ulazi u glavni paket launchera. Uporedo s njim se čita nalog.
    const kod = import('./SalterApp');
    kod.catch(() => {}); // javi je `pokreni`, i kad njegov kod stigne poslije ovog
    import('./pokretanje').then(({ pokreni }) => {
      if (!gone) ugasi = pokreni(root, ctx, kod, greska);
    }).catch(greska);
    return () => {
      gone = true;
      ugasi?.();
      root.remove();
    };
  },
};
