/** Ikonice samo ove igre (mreža 24×24, boja = currentColor, veličina = 1em). */
const SHAPES = {
  nivoi: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
  pauza: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3.4"/>',
  ponisti: '<path d="M8 4.5 3.5 9 8 13.5"/><path d="M3.5 9H14a6 6 0 0 1 0 11h-4"/>',
  nova: '<path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.5"/><path d="M20 3.5v5h-5"/>',
  sat: '<circle cx="12" cy="13" r="8"/><path d="M12 8.5V13l3 2M9.5 2.5h5"/>',
  kvaka: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  da: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  ne: '<path d="M6 12h12"/>',
  igraj: '<path d="M8 5.5v13l10-6.5Z" fill="currentColor"/>',
  savjet: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.7 10.7c.8.7 1.2 1.4 1.2 2.3h5c0-.9.4-1.6 1.2-2.3A6 6 0 0 0 12 3Z"/>',
  zvijezda: '<path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8Z" fill="currentColor"/>',
} as const;

export type BeIcon = keyof typeof SHAPES;

export const icon = (name: BeIcon, cls = '') =>
  `<svg class="be-icon ${cls}" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHAPES[name]}</svg>`;

/** Tri zvjezdice; prvih `n` je osvojeno. */
export const starRow = (n: number) => [0, 1, 2].map((i) => icon('zvijezda', i < n ? 'be-on' : 'be-off')).join('');
