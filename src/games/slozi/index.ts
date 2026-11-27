import type { GameModule } from '../types';

export const sloziGame: GameModule = {
  slug: 'slozi',
  name: 'Složi!',
  description: 'Slaži komade na tablu 8×8 i briši pune redove i kolone.',
  accent: '#ff8fb1',
  mount(container) {
    // Prikaz i kontrole dolaze u fazi 3; logika je u ./logic.
    container.innerHTML =
      '<p style="text-align:center;padding:2rem">Igra stiže uskoro 🍬</p>';
    return () => {
      container.innerHTML = '';
    };
  },
};
