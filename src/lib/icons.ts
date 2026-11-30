/**
 * Zajednički set ikonica (umjesto emojija). Prijedlog i izgled: mockups/ikonice.html.
 *
 * Mreža 24×24, linija 2.2, zaobljeni krajevi. Boja = currentColor, veličina = 1em, pa se
 * ikonica podešava običnim CSS-om (`color`, `font-size`).
 */
const SHAPES = {
  kruna: '<path d="M4 17 2.8 7.5 8 11.5 12 5l4 6.5 5.2-4L20 17Z" fill="currentColor"/><path d="M5 20.5h14"/>',
  rijec: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m8 16.5 4-9.5 4 9.5M9.5 13.5h5"/>',
  broj: '<path d="M7 3.5v7M3.5 7h7M14 7h6.5M4.5 14.5l5 5M9.5 14.5l-5 5M14 17h6.5"/><path d="M17.25 13.6v.01M17.25 20.4v.01"/>',
  sifra:
    '<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M3 12h18"/><g fill="currentColor" stroke="none"><circle cx="7.5" cy="8" r="1.6"/><circle cx="12" cy="8" r="1.6"/><circle cx="16.5" cy="8" r="1.6"/><circle cx="7.5" cy="16" r="1.6"/></g>',
  parovi:
    '<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="m7 7.7 10 8.6M17 7.7 7 16.3"/>',
  kviz: '<path d="M6 3.5h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-5l-4.5 3.5v-3.5H6a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3Z"/><path d="M9.8 8.3a2.3 2.3 0 1 1 3.5 2c-.9.5-1.3.9-1.3 1.5M12 14.4v.01"/>',
  asocijacije:
    '<rect x="3" y="3" width="6" height="6" rx="1.8"/><rect x="15" y="3" width="6" height="6" rx="1.8"/><rect x="3" y="15" width="6" height="6" rx="1.8"/><rect x="15" y="15" width="6" height="6" rx="1.8"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
  rezerva: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  izmijesaj:
    '<path d="M3 7h3.5c5.5 0 5.5 10 11 10H21M3 17h3.5c1.8 0 3-1 4-2.5M13.5 9.5c1-1.5 2.2-2.5 4-2.5H21"/><path d="m18 4 3 3-3 3M18 14l3 3-3 3"/>',
  obrisi: '<path d="M8.5 5H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8.5L2.5 12Z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/>',
  nova: '<path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.5"/><path d="M20 3.5v5h-5"/>',
  ponisti: '<path d="M8 4.5 3.5 9 8 13.5"/><path d="M3.5 9H14a6 6 0 0 1 0 11h-4"/>',
} as const;

export type IconName = keyof typeof SHAPES;

/** Ikonica kao SVG tekst. Samo ukras — naziv za čitač ekrana ide na dugme ili tekst pored nje. */
export function iconSvg(name: IconName): string {
  return `<svg class="icon" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHAPES[name]}</svg>`;
}
