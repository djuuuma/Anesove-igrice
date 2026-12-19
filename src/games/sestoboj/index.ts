import type { GameModule } from '../types';
import { supabase } from '../../lib/supabase';
import { MODES } from './logic/modovi';
import { NAMES } from './names';
import { SestobojApp } from './view/SestobojApp';
import './colorway.css';
import './sestoboj.css';
import './kviz.css';
import './skocko.css';
import './kraj.css';
import './grupa.css';
import logo from './logo.svg';

export const sestoboj: GameModule = {
  /** Adresa /sestoboj i rezultati u bazi su vezani za slug — ne mijenja se s imenom igre. */
  slug: 'sestoboj',
  name: NAMES.game,
  description: NAMES.tagline,
  accent: 'linear-gradient(135deg, #8a2bd6 0%, #4a1680 100%)',
  logo,
  /** Rang-lista = ukupan broj pobjeda na bodove (bez predaja); baza ih broji iz dvoboja i grupa. */
  leaderboard: 'wins',
  /** Dvoboj i grupa imaju odvojen lični rekord i statistiku; rang-lista je zajednička. */
  modes: MODES,
  /**
   * Značke (docs/plan-dostignuca.md §6): pobjede, niz, protivnike i grupu računa baza iz
   * dvoboja i grupa; riječ, Skocko iz prve i tačan broj javlja igra (logic/znacke.ts).
   */
  achievements: [
    {
      id: 'sestoboj.pobjede',
      name: 'Šampion',
      icon: 'trofej',
      description: 'pobjede u dvoboju ili grupi',
      goal: '{n} {w}',
      words: ['pobjeda', 'pobjede', 'pobjeda'],
    },
    {
      id: 'sestoboj.niz',
      name: 'U naletu',
      icon: 'plamen',
      description: 'pobjede zaredom (poraz ili neriješeno prekida niz)',
      goal: '{n} {w} zaredom',
      words: ['pobjeda', 'pobjede', 'pobjeda'],
    },
    {
      id: 'sestoboj.protivnici',
      name: 'Društven',
      icon: 'ljudi',
      description: 'pobjede protiv različitih igrača',
      goal: 'pobjeda protiv {n} {w}',
      words: ['igrača', 'različita igrača', 'različitih igrača'],
    },
    {
      id: 'sestoboj.rijec',
      name: 'Rječnik',
      icon: 'rijec',
      description: 'duga riječ u Slagalici',
      goal: 'riječ od {n} slova',
    },
    {
      id: 'sestoboj.grupa',
      name: 'Prvi u grupi',
      icon: 'kruna',
      description: 'pobjeda u grupi',
      goal: 'pobjeda u grupi od bar 3 igrača',
    },
    {
      id: 'sestoboj.skocko',
      name: 'Iz prve',
      icon: 'sifra',
      description: 'Skocko pogođen odmah',
      goal: 'pogodi Skocka u prvom pokušaju',
    },
    {
      id: 'sestoboj.moj-broj',
      name: 'Na dlaku',
      icon: 'broj',
      description: 'tačan broj u Mom broju',
      goal: 'dobij tačan broj u Mom broju',
    },
  ],
  mount(container, ctx) {
    const app = new SestobojApp(container, ctx, supabase);
    return () => app.destroy();
  },
};
