/** Četiri težine po pet nivoa; svaka ima svoju boju ekrana i boju igračevih brojeva na bijelom. */
export interface Tezina {
  ime: string;
  boja: string;
  broj: string;
}

export const PO_TEZINI = 5;
export const TEZINE: readonly Tezina[] = [
  { ime: 'Lako', boja: '#1f7a57', broj: '#16764f' },
  { ime: 'Srednje', boja: '#2458b8', broj: '#2458b8' },
  { ime: 'Teško', boja: '#b0480f', broj: '#b0480f' },
  { ime: 'Majstorski', boja: '#33264f', broj: '#6b3fc9' },
];
export const tezinaNivoa = (nivo: number): Tezina => TEZINE[Math.floor((nivo - 1) / PO_TEZINI)];

export const STRELICA = '<svg viewBox="0 0 26 26" class="su-crta" aria-hidden="true"><path d="M16 5 8 13l8 8"/></svg>';
export const PAUZA = '<svg viewBox="0 0 26 26" class="su-crta" aria-hidden="true"><path d="M9.5 7v12M16.5 7v12"/></svg>';

const ZVIJEZDA = 'M12 1.5 15.2 8.3 22.6 9.2 17.1 14.3 18.6 21.6 12 18 5.4 21.6 6.9 14.3 1.4 9.2 8.8 8.300Z';
/** Tri zvjezdice, `n` punih (ukras; broj se kaže i tekstom). */
export const zvjezdiceSvg = (n: number) =>
  `<span class="su-zv" aria-hidden="true">${[1, 2, 3].map((k) => `<svg viewBox="0 0 24 23"${k <= n ? ' class="su-puna"' : ''}><path d="${ZVIJEZDA}"/></svg>`).join('')}</span>`;

export function satTekst(ms: number): string {
  const s = Math.floor(ms / 1000), dvije = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${dvije(m)}:${dvije(s % 60)}` : `${m}:${dvije(s % 60)}`;
}

export const mirno = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
