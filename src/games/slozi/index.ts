import type { GameModule } from '../types';
import { SloziApp } from './view/SloziApp';
import './slozi.css';
import logo from './logo.svg';

export const sloziGame: GameModule = {
  slug: 'slozi',
  name: 'Eksplozija Blokova',
  description: 'Slaži komade na tablu 8×8 i briši pune redove i kolone.',
  accent: '#ff8fb1',
  logo,
  mount(container, ctx) {
    const app = new SloziApp(container, ctx);
    return () => app.destroy();
  },
};
