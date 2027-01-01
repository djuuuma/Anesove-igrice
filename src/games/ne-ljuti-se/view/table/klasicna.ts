import type { Tabla } from '../../logic/table';
import { dvorista, krug, kuce, linija, startovi } from './crtez';

/** Četiri ugla u bojama strana i svijetli križ. Uglovi idu daleko izvan table, da popune i širok ekran. */
const UGLOVI = [[-2400, -900, 2700, 1400], [600, -900, 2700, 1400], [600, 800, 2700, 1400], [-2400, 800, 2700, 1400]] as const;

export const klasicna = (t: Tabla) =>
  UGLOVI.map(([x, y, w, h], s) => `<rect class="nlj-ugao nlj-p${s}" data-s="${s}" x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('')
  + '<path d="M300-900H600V500H3300V800H600V2200H300V800H-2400V500H300Z" fill="#f1eefa"/>'
  + dvorista(t, 60)
  + linija(t.put, 'stroke="#cdc5e4" stroke-width="20"')
  + t.put.map((m) => krug(m, 39, 'fill="#cdc5e4"') + krug(m, 31, 'fill="#fff"')).join('')
  + startovi(t, '<circle r="46" fill="var(--b)"/>')
  + kuce(t, (m) => krug(m, 38, 'fill="var(--b)"') + krug(m, 26, 'fill="var(--s)"'));
