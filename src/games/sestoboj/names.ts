import type { IconName } from '../../lib/icons';

/**
 * SVA IMENA IGRE NA JEDNOM MJESTU.
 *
 * Promijeni ime ovdje i ono se promijeni svugdje u aplikaciji (kartica na početnom ekranu,
 * naslov, lobby, tabla s rezultatom, kraj partije…).
 *
 * Ne mijenjaj ključeve (rijec, broj, sifra…) — na njih je vezana baza. Mijenjaj samo tekst
 * desno od dvotačke. Adresa igre (/sestoboj) se namjerno ne mijenja s imenom.
 */
export const NAMES = {
  /** Ime cijele igre. */
  game: 'Slagalica',
  /** Kratki opis na kartici početnog ekrana i u uvodu igre (\u00a0 = „6 igrača“ ostaje u istom redu). */
  tagline: 'Šest igara: dvoboj 1 na 1 ili grupa do 6\u00a0igrača.',

  /** Imena mini-igara. Redoslijed igranja je u MINI_GAME_ORDER ispod. */
  miniGames: {
    rijec: 'Slagalica',
    broj: 'Moj broj',
    sifra: 'Skocko',
    parovi: 'Parovi',
    kviz: 'Ko ne zna, ne zna',
    asocijacije: 'Asocijacije',
  },

  /** Modovi s odvojenim rekordom i statistikom (logic/modovi.ts). */
  modes: {
    dvoboj: 'Dvoboj',
    grupa: 'Grupa',
  },
} as const;

export type MiniGameId = keyof typeof NAMES.miniGames;

/** Redoslijed mini-igara u punoj partiji. */
export const MINI_GAME_ORDER: readonly MiniGameId[] = [
  'rijec',
  'broj',
  'sifra',
  'parovi',
  'kviz',
  'asocijacije',
];

/** Mini-igre koje su već napravljene (ostale se prikazuju kao „uskoro“). */
export const READY_MINI_GAMES: ReadonlySet<MiniGameId> = new Set<MiniGameId>(['rijec', 'broj', 'sifra', 'parovi', 'kviz', 'asocijacije']);

export function miniGameName(id: string): string {
  return (NAMES.miniGames as Record<string, string>)[id] ?? id;
}

/** Kratko pravilo i ikonica mini-igre — prikazuju se na „zavjesi“ prije svake igre. */
export const MINI_GAME_INTRO: Record<MiniGameId, { icon: IconName; rule: string }> = {
  rijec: { icon: 'rijec', rule: 'Složi najdužu riječ od 12 slova' },
  broj: { icon: 'broj', rule: 'Dođi što bliže ciljnom broju' },
  sifra: { icon: 'sifra', rule: 'Pogodi tajnu kombinaciju znakova' },
  parovi: { icon: 'parovi', rule: 'Spoji pojmove koji idu zajedno' },
  kviz: { icon: 'kviz', rule: 'Odgovori na pitanja prije protivnika' },
  asocijacije: { icon: 'asocijacije', rule: 'Otkrij konačno rješenje asocijacije' },
};

export function miniGameIntro(id: string): { icon: IconName; rule: string } {
  return (MINI_GAME_INTRO as Record<string, { icon: IconName; rule: string }>)[id] ?? { icon: 'rezerva', rule: '' };
}
