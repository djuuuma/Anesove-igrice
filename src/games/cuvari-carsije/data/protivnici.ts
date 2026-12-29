import type { VrstaProtivnika, VrstaStete } from '../logic/types';

/**
 * Protivnici (plan §5). KM i životi su iz plana; zdravlje, brzina i oklop su naštimani botom za
 * balans (`logic/bot.ts`, `logic/balans.test.ts`). Brzina je u m/s: vidljivi put je dug 250–430 m.
 */
export interface PodaciProtivnika {
  naziv: string;
  hp: number;
  brzina: number;
  /** Nagrada kad padne (dvostruka u punoj opremi). */
  km: number;
  /** Koliko života oduzme kad prođe; 'sve' je kraj partije. */
  zivoti: number | 'sve';
  /** Leti: gađaju ga samo tornjevi koji gađaju zrak. */
  leti?: boolean;
  /** Nevidljiv: gađaju ga samo tornjevi koji „vide“. */
  nevidljiv?: boolean;
  /** Svaki pogodak slabiji za toliko (ne manje od 0). */
  oklop?: number;
  /** Množilac štete po vrsti; 0 znači da ta vrsta ne djeluje. */
  steta?: Partial<Record<VrstaStete, number>>;
  /** Obnavlja zdravlje (HP u sekundi). */
  obnova?: number;
  /** Kad ga prvi put pogode, brzina se pomnoži ovim. */
  ubrzanjeNaPogodak?: number;
  /** Liječi druge protivnike u krugu. */
  lijeci?: { r: number; hpPoS: number };
  /** Usput izbacuje druge protivnike. */
  izbacuje?: { vrsta: VrstaProtivnika; svakih: number };
  /** Kad padne, iz njega izađu ovi. */
  naPadu?: { vrsta: VrstaProtivnika; broj: number }[];
  /** Omamljuje tornjeve u krugu. */
  omamljuje?: { r: number; svakih: number; trajanje: number };
  /**
   * Svakih toliko sekundi podigne najbliži toranj do `r` metara i odnese ga na parking. Odjednom najviše
   * `najvise`, i nikad više od pola tornjeva, da igraču uvijek ostane čime braniti.
   */
  odnosi?: { r: number; svakih: number; najvise: number };
  boss?: boolean;
}

/** Koliko KM košta da se odneseni toranj odmah vrati (na kraju talasa se vrati besplatno). */
export const CIJENA_PARKINGA = 150;

/** Dodatak „S termosicom“: koliki dio svog zdravlja obnovi u sekundi. */
export const OBNOVA_TERMOSICE = 0.05;

export const PROTIVNICI: Record<VrstaProtivnika, PodaciProtivnika> = {
  parking: { naziv: 'Parking kontrolor', hp: 1, brzina: 10, km: 2, zivoti: 1 },
  patrola: { naziv: 'Patrola', hp: 3, brzina: 9, km: 4, zivoti: 2 },
  saobracajac: { naziv: 'Saobraćajac', hp: 3, brzina: 9, km: 4, zivoti: 2, ubrzanjeNaPogodak: 1.5 },
  sipa: { naziv: 'SIPA u civilu', hp: 4, brzina: 11, km: 6, zivoti: 3, nevidljiv: true },
  dezurni: { naziv: 'Dežurni s termosicom', hp: 6, brzina: 8, km: 8, zivoti: 4, obnova: 1 },
  dron: { naziv: 'Policijski dron', hp: 1, brzina: 14, km: 1, zivoti: 1, leti: true },
  specijalci: { naziv: 'Specijalci', hp: 8, brzina: 7, km: 10, zivoti: 5, steta: { udarac: 0, voda: 2 } },
  sef: { naziv: 'Šef smjene', hp: 16, brzina: 7, km: 20, zivoti: 10, lijeci: { r: 12, hpPoS: 2 } },
  pauk: { naziv: 'Pauk', hp: 20, brzina: 5, km: 15, zivoti: 8, oklop: 1, naPadu: [{ vrsta: 'parking', broj: 2 }] },
  marica: { naziv: 'Marica', hp: 60, brzina: 6, km: 25, zivoti: 12, izbacuje: { vrsta: 'patrola', svakih: 4 } },
  helikopter: { naziv: 'Helikopter', hp: 90, brzina: 7, km: 30, zivoti: 15, leti: true },
  komandir: {
    naziv: 'Komandir s megafonom', hp: 160, brzina: 3, km: 150, zivoti: 50, boss: true,
    omamljuje: { r: 20, svakih: 8, trajanje: 2 },
  },
  kolona: {
    naziv: 'Ministrova kolona', hp: 900, brzina: 3, km: 500, zivoti: 'sve', boss: true,
    naPadu: [{ vrsta: 'dzip', broj: 2 }],
  },
  'veliki-pauk': {
    naziv: 'Veliki pauk', hp: 160, brzina: 3, km: 200, zivoti: 50, oklop: 1, boss: true,
    odnosi: { r: 45, svakih: 15, najvise: 3 }, naPadu: [{ vrsta: 'pauk', broj: 2 }],
  },
  /** Džip pratnje iz Ministrove kolone; iz svakog izađu 2 Specijalca. */
  dzip: { naziv: 'Džip pratnje', hp: 120, brzina: 6, km: 40, zivoti: 20, naPadu: [{ vrsta: 'specijalci', broj: 2 }] },
};
