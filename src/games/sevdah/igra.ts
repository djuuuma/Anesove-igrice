import type { GameContext } from '../types';
import { SevdahApp } from './view/SevdahApp';
import './sevdah.css';

/** Sve što se učita tek kad se igra otvori (`lib/lijeno.ts`); početni ekran uvozi samo `index.ts`. */
export function pokreni(container: HTMLElement, ctx: GameContext): () => void {
  const app = new SevdahApp(container, ctx);
  return () => app.unisti();
}
