import type { GameContext } from '../../types';
import { KlasicniTable } from './klasicni';
import { showModeMenu } from './modeMenu';
import { DNEVNI_MODOVI, isKlasicni, type ModeId } from './modes';
import { SpiderTable } from './spider';
import { lastModeKey, writeItem } from './storage';

/**
 * Prikazuje izbor moda ili jednu partiju. Svaki mod čuva svoju nedovršenu partiju. Dnevni izazov
 * (`ctx.dnevni`) odmah otvara sto tog moda, bez izbora moda.
 */
export class SoliterApp {
  private close: () => void = () => {};
  /** Okvir svih ekrana igre. */
  private host: HTMLDivElement;

  constructor(
    container: HTMLElement,
    private ctx: GameContext,
  ) {
    this.host = document.createElement('div');
    this.host.className = 'sol-host';
    container.appendChild(this.host);
    const izazov = DNEVNI_MODOVI.find((m) => m === ctx.dnevni?.igra);
    if (izazov) this.open(izazov);
    else this.showMenu();
  }

  destroy() {
    this.closeScreen();
    this.host.remove();
  }

  private closeScreen() {
    this.close();
    this.close = () => {};
  }

  private showMenu = () => {
    this.closeScreen();
    this.ctx.onModeChange(null);
    this.close = showModeMenu(this.host, this.ctx, (mode) => this.open(mode));
  };

  private open(mode: ModeId) {
    this.closeScreen();
    // Izazov ne mijenja mod koji izbor nudi kao posljednji.
    if (this.ctx.dnevni?.igra !== mode) writeItem(lastModeKey(this.ctx.playerId), mode);
    this.ctx.onModeChange(mode);
    const table = isKlasicni(mode)
      ? new KlasicniTable(this.host, this.ctx, this.showMenu, mode)
      : new SpiderTable(this.host, this.ctx, this.showMenu, mode);
    this.close = () => table.destroy();
    table.start();
  }
}
