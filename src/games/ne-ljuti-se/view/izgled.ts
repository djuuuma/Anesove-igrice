/** Ono što dijele svi crteži. Boje strana su u `ne-ljuti-se.css` (`.nlj-p0`–`.nlj-p3`: --b boja, --t tamna, --s svijetla, --n natpis). */
export const INK = '#1d1a2f';
export const mirno = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Jednobojna sličica za dugmad. */
export const ikona = (d: string) => `<svg viewBox="0 0 24 24" class="nlj-ikona" aria-hidden="true"><path d="${d}"/></svg>`;
export const MENI = ikona('M5 7h14M5 12h14M5 17h14');
/** Mjesto za stolom se može promijeniti. */
export const ZAMIJENI = ikona('M7 7h11M14.5 3.500 18 7l-3.500 3.500M17 17H6M9.500 13.500 6 17l3.500 3.500');
export const SAKA = `<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M5 9.500A2 2 0 0 1 9 9V7a2 2 0 0 1 4 0 2 2 0 0 1 4 .4V8a2 2 0 0 1 3.600 1.200V14a7 7 0 0 1-7 7H11a6 6 0 0 1-6-6Z"/><path d="M9 9v4M13 7.500v5M17 8.500v4" stroke="${INK}" stroke-width="1.500" fill="none" stroke-linecap="round"/></svg>`;
