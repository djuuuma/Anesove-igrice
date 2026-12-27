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
  trofej:
    '<path d="M7 3.5h10V10a5 5 0 0 1-10 0ZM12 15v5M8 20.5h8"/><path d="M7 5.5H3.5V7A3.5 3.5 0 0 0 7 10.5M17 5.5h3.5V7a3.5 3.5 0 0 1-3.5 3.5"/>',
  rekord: '<circle cx="12" cy="9" r="5.5"/><path d="m8.5 13.5-1.5 7 5-2.5 5 2.5-1.5-7"/>',
  postavke: '<path d="M3 7h9M18 7h3M3 17h3M12 17h9"/><circle cx="15" cy="7" r="2.7"/><circle cx="9" cy="17" r="2.7"/>',
  korisnik: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c.8-4 4-6 8-6s7.2 2 8 6"/>',
  lozinka: '<rect x="4.5" y="10.5" width="15" height="10" rx="3"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  prikazi:
    '<path d="M2.5 12C5 7.5 8.2 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.7 6.5-9.5 6.5S5 16.5 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  sakrij:
    '<path d="M2.5 12C5 7.5 8.2 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.7 6.5-9.5 6.5S5 16.5 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/><path d="m4 20.5 16-17"/>',
  savjet:
    '<path d="M9 17.5c0-2-3.5-3.6-3.5-8a6.5 6.5 0 0 1 13 0c0 4.4-3.5 6-3.5 8Z"/><path d="M9.5 21h5"/>',
  modovi: '<rect x="3" y="3.5" width="11" height="14" rx="3"/><path d="M17.5 7A3.5 3.5 0 0 1 21 10.5V17a3.5 3.5 0 0 1-3.5 3.5H12"/>',
  // --- značke (mockups/dostignuca-profil.html) ---
  prasak:
    '<path d="m12 2.5 2.1 4.6 4.6-2.1-1.6 4.8 4.4 2.2-4.4 2.2 1.6 4.8-4.6-2.1L12 21.5l-2.1-4.6-4.6 2.1 1.6-4.8L2.5 12l4.4-2.2-1.6-4.8 4.6 2.1Z"/>',
  kalendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  lanac: '<rect x="2.5" y="8.5" width="11" height="7" rx="3.5"/><rect x="10.5" y="8.5" width="11" height="7" rx="3.5"/>',
  tabla: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="m8 12 3 3 5-6"/>',
  plamen:
    '<path d="M12 21c-4 0-6.5-2.6-6.5-6 0-4 3.5-5.5 4-10 3 2 4.5 4 4.5 6.5 1-.8 1.6-2 1.8-3 1.7 1.6 2.7 3.8 2.7 6.5 0 3.4-2.5 6-6.5 6Z"/>',
  ljudi:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><circle cx="17" cy="9" r="2.7"/><path d="M17 14.5c2.4 0 4.2 1.6 4.6 4"/>',
  karte:
    '<rect x="3.5" y="5" width="10" height="14.5" rx="2.5" transform="rotate(-12 8.5 12)"/><rect x="10" y="4" width="10.5" height="15" rx="2.5"/>',
  munja: '<path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6Z"/>',
  pauk:
    '<circle cx="12" cy="13" r="3.5"/><path d="M12 9.5V3M8.7 11.5 3.5 8M15.3 11.5l5.2-3.5M8.7 14.5 3.5 18M15.3 14.5l5.2 3.5M9.5 16 7 21M14.5 16l2.5 5"/>',
  mapa: '<path d="M3.5 6.5 9 4l6 2.5 5.5-2.5v13.5L15 20l-6-2.5-5.5 2.5Z"/><path d="M9 4v13.5M15 6.5V20"/>',
  zvijezda: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
  stit: '<path d="M12 3 19.5 6v5.5c0 4.6-3 8-7.5 9.5-4.5-1.5-7.5-4.9-7.5-9.5V6Z"/>',
  talas:
    '<path d="M2.5 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 4 2M2.5 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 4 2"/>',
  igra:
    '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.5" r="1" fill="currentColor"/><circle cx="17.5" cy="13.5" r="1" fill="currentColor"/>',
  mjesec: '<path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10Z"/>',
  upitnik: '<path d="M9 8.5a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.2M12 17.5v.01"/>',
  olovka: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5Z"/><path d="m13.5 7 3 3"/>',
  sanke: '<path d="M3 17.5h14.5A3.5 3.5 0 0 0 21 14"/><path d="M5 14h11.5M7.5 14v3.5M14 14v3.5M5.5 14 4 9.5h9"/>',
  garaza: '<path d="M3 20.5V9.5L12 4l9 5.5v11"/><path d="M7 20.5V13h10v7.5M7 16.5h10"/>',
  pecat: '<path d="M9.8 12c0-2-2-2.7-2-5a4.2 4.2 0 0 1 8.4 0c0 2.3-2 3-2 5"/><rect x="4" y="12" width="16" height="4.8" rx="1.6"/><path d="M6 21h12"/>',
  // --- avatari ---
  fildzan:
    '<path d="M5 9h12v3.5a6 6 0 0 1-12 0Z"/><path d="M17 10.5h1.2a2.2 2.2 0 0 1 0 4.4H16.6M4 21h14M9 3.5c0 1.2 1 1.3 1 2.5M13 3.5c0 1.2 1 1.3 1 2.5"/>',
  dzezva:
    '<path d="M7.5 10h8l1.2 8.5a2 2 0 0 1-2 2.3H8.3a2 2 0 0 1-2-2.3Z"/><path d="M6 10h11.5M16.2 13l3.3-1.5V7.5"/><path d="M9 7c0-1 1-1.2 1-2.2M12.5 7c0-1 1-1.2 1-2.2"/>',
  sebilj: '<path d="M12 2.5v2.2M6.5 10a5.5 5.5 0 0 1 11 0Z"/><path d="M4.5 10h15M6.5 10v8M12 10v8M17.5 10v8M3.5 18h17v3h-17Z"/>',
  most: '<path d="M2.5 19.5h19M4 19.5C4 12 7.5 7 12 7s8 5 8 12.5"/><path d="M12 7V4.5M8 19.5v-3M16 19.5v-3"/>',
  golub:
    '<path d="M3.5 16c2.4-.6 3.8-4.3 7.5-5.4.9-3.2 3.6-4.8 6.2-3.7l2.8 1.2-2.4 1.2c.3 4.8-3.4 8.7-8.3 8.7Z"/><path d="M10 17.7 8.7 21M13.5 17.3l1 3.2"/>',
  tramvaj: '<rect x="5" y="5" width="14" height="13" rx="3"/><path d="M5 11h14M9 2.5h6M12 2.5V5M8 21l1.5-3M16 21l-1.5-3"/>',
  lopta:
    '<circle cx="12" cy="12" r="9"/><path d="m12 7.5 4 3-1.5 4.5h-5L8 10.5Z"/><path d="M12 7.5V3M16 10.5l4-1.5M14.5 15l2.5 3.5M9.5 15 7 18.5M8 10.5 4 9"/>',
  macka: '<path d="M5 20v-9l-1-7 5 3.5h6L20 4l-1 7v9Z"/><path d="M9.5 12.5v.5M14.5 12.5v.5M11 15.5h2"/>',
} as const;

export type IconName = keyof typeof SHAPES;

/** Da li je tekst ime ikonice iz seta (npr. avatar iz baze). */
export function isIconName(name: string): name is IconName {
  return Object.prototype.hasOwnProperty.call(SHAPES, name);
}

/** Samo oblici ikonice (bez <svg>), za crtanje unutar drugog SVG-a (značke). */
export function iconShapes(name: IconName): string {
  return SHAPES[name];
}

/** Ikonica kao SVG tekst. Samo ukras — naziv za čitač ekrana ide na dugme ili tekst pored nje. */
export function iconSvg(name: IconName): string {
  return `<svg class="icon" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHAPES[name]}</svg>`;
}
