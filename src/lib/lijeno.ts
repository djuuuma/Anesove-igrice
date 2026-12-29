import type { GameModule } from '../games/types';

/**
 * `mount` za igru čiji se kod i stilovi učitaju tek kad se otvori, da ih početni ekran ne čeka.
 * Igra u posebnom fajlu izveze `pokreni` i uveze svoje stilove, npr. `mount: lijeno(() => import('./igra'))`.
 *
 * Dok traje, u igri piše tačno „Učitavam…“: po tome launcher zna da uvod još stoji (`launcher/ulaz.ts`).
 */
export function lijeno(ucitaj: () => Promise<{ pokreni: GameModule['mount'] }>): GameModule['mount'] {
  return (container, ctx) => {
    let ugasi: (() => void) | null = null;
    let ugasena = false;
    container.innerHTML = '<p class="igra-ucitava">Učitavam…</p>';
    ucitaj()
      .then(({ pokreni }) => {
        if (ugasena) return;
        container.textContent = '';
        ugasi = pokreni(container, ctx);
      })
      .catch((err: unknown) => {
        console.error('Igra se nije učitala:', err);
        if (ugasena) return;
        container.innerHTML =
          '<div class="igra-ucitava"><p>Igra se nije učitala. Provjeri internet i pokušaj ponovo.</p><button type="button" class="btn">Pokušaj ponovo</button></div>';
        // Preglednik zna zapamtiti neuspjelo učitavanje, pa pomaže tek nova stranica.
        container.querySelector('button')?.addEventListener('click', () => location.reload());
      });
    return () => {
      ugasena = true;
      ugasi?.();
      container.textContent = '';
    };
  };
}
