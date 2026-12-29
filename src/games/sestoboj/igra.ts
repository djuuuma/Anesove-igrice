import { supabase } from '../../lib/supabase';
import type { GameContext } from '../types';
import { SestobojApp } from './view/SestobojApp';
import './colorway.css';
import './sestoboj.css';
import './kviz.css';
import './skocko.css';
import './kraj.css';
import './grupa.css';

/** Sve što se učita tek kad se igra otvori (`lib/lijeno.ts`); početni ekran uvozi samo `index.ts`. */
export function pokreni(container: HTMLElement, ctx: GameContext): () => void {
  const app = new SestobojApp(container, ctx, supabase);
  return () => app.destroy();
}
