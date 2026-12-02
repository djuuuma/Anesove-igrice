import type { GameModule } from '../types';
import { BlockEscapeApp } from './view/BlockEscapeApp';
import './block-escape.css';
import logo from './logo.svg';

export const blockEscape: GameModule = {
  /** Ne mijenjati: na njega su vezani adresa, rezultati u bazi i lokalni zapisi. */
  slug: 'block-escape',
  name: 'Block Escape',
  description: 'Izvedi sve blokove kroz vrata njihove boje. 100 nivoa na putu od vrta do svemira.',
  accent: 'linear-gradient(135deg, #2b94ac 0%, #1d5f7a 100%)',
  logo,
  mount(container, ctx) {
    const app = new BlockEscapeApp(container, ctx);
    return () => app.destroy();
  },
};
