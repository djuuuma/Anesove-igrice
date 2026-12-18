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
  mount(container, ctx) {
    const app = new SestobojApp(container, ctx, supabase);
    return () => app.destroy();
  },
};
