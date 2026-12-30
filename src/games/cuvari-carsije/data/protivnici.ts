import type { Dodaci, VrstaProtivnika, VrstaStete } from '../logic/types';

/**
 * Protivnici (plan §5). KM i životi su iz plana; zdravlje, brzina i oklop su naštimani botom za
 * balans (`logic/bot.ts`, `logic/balans.test.ts`). Brzina je u m/s: vidljivi put je dug 250–430 m.
 */
export interface PodaciProtivnika {
  naziv: string;
  /** Zdravlje ovog sloja prije `JACINA_SLOJEVA`; u igri vrijedi `zdravljeSloja`. */
  hp: number;
  brzina: number;
  /** Nagrada za ovaj sloj (`ukupno` računa i one ispod). */
  km: number;
  /** Koliko fildžana odnese kad prođe, sa svima koji su još u njemu; 'sve' je kraj partije. */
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
  /** Kad padne, iz njega izađu ovi (sljedeći sloj). */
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

/**
 * Protivnici su slojeviti (docs/plan-cuvari-carsije-slojevi.md): `hp` i `km` su samo za taj sloj, a kad padne, izađu
 * oni iz `naPadu`, i tako do Parking kontrolora ili Drona. Pravilo za pamćenje: jedan sloj = jedan fildžan = 2 KM.
 * `zivoti` je za cijelog protivnika, pa ispod smije biti samo neko ko odnese manje (`slojevi.test.ts`).
 */
export const PROTIVNICI: Record<VrstaProtivnika, PodaciProtivnika> = {
  parking: { naziv: 'Parking kontrolor', hp: 1, brzina: 10, km: 2, zivoti: 1 },
  patrola: { naziv: 'Patrola', hp: 2, brzina: 9, km: 2, zivoti: 2, naPadu: [{ vrsta: 'parking', broj: 1 }] },
  saobracajac: { naziv: 'Saobraćajac', hp: 2, brzina: 9, km: 2, zivoti: 3, ubrzanjeNaPogodak: 1.5, naPadu: [{ vrsta: 'patrola', broj: 1 }] },
  sipa: { naziv: 'SIPA u civilu', hp: 4, brzina: 11, km: 2, zivoti: 3, nevidljiv: true, naPadu: [{ vrsta: 'patrola', broj: 1 }] },
  dezurni: { naziv: 'Dežurni s termosicom', hp: 6, brzina: 8, km: 2, zivoti: 4, obnova: 1, naPadu: [{ vrsta: 'saobracajac', broj: 1 }] },
  dron: { naziv: 'Policijski dron', hp: 1, brzina: 14, km: 1, zivoti: 1, leti: true },
  specijalci: { naziv: 'Specijalci', hp: 10, brzina: 7, km: 2, zivoti: 5, steta: { udarac: 0, voda: 2 }, naPadu: [{ vrsta: 'dezurni', broj: 1 }] },
  sef: { naziv: 'Šef smjene', hp: 22, brzina: 7, km: 4, zivoti: 10, lijeci: { r: 12, hpPoS: 2 }, naPadu: [{ vrsta: 'dezurni', broj: 2 }] },
  pauk: { naziv: 'Pauk', hp: 20, brzina: 5, km: 7, zivoti: 8, oklop: 1, naPadu: [{ vrsta: 'saobracajac', broj: 2 }] },
  marica: { naziv: 'Marica', hp: 70, brzina: 6, km: 9, zivoti: 12, izbacuje: { vrsta: 'patrola', svakih: 4 }, naPadu: [{ vrsta: 'patrola', broj: 4 }] },
  helikopter: { naziv: 'Helikopter', hp: 75, brzina: 7, km: 10, zivoti: 15, leti: true, naPadu: [{ vrsta: 'specijalci', broj: 2 }] },
  komandir: {
    naziv: 'Komandir s megafonom', hp: 110, brzina: 3, km: 110, zivoti: 50, boss: true,
    omamljuje: { r: 20, svakih: 8, trajanje: 2 }, naPadu: [{ vrsta: 'sef', broj: 2 }],
  },
  kolona: {
    naziv: 'Ministrova kolona', hp: 900, brzina: 3, km: 500, zivoti: 'sve', boss: true,
    naPadu: [{ vrsta: 'dzip', broj: 2 }],
  },
  'veliki-pauk': {
    naziv: 'Veliki pauk', hp: 130, brzina: 3, km: 200, zivoti: 50, oklop: 1, boss: true,
    odnosi: { r: 45, svakih: 15, najvise: 3 }, naPadu: [{ vrsta: 'pauk', broj: 2 }],
  },
  /** Džip pratnje iz Ministrove kolone; iz svakog izađu 2 Specijalca. */
  dzip: { naziv: 'Džip pratnje', hp: 90, brzina: 6, km: 40, zivoti: 20, naPadu: [{ vrsta: 'specijalci', broj: 2 }] },
};

/** Koliko je igra teška: množi zdravlje svakog sloja (odluka vlasnika 2026-12-29). */
export const JACINA_SLOJEVA = 1.15;

/** Zdravlje jednog sloja; `mnozilac` je iz talasa (Slobodna igra). */
export const zdravljeSloja = (v: VrstaProtivnika, mnozilac = 1): number => Math.max(1, Math.round(PROTIVNICI[v].hp * JACINA_SLOJEVA * mnozilac));

export interface Sloj extends Dodaci { vrsta: VrstaProtivnika; broj: number }

/**
 * Sljedeći sloj: ko izađe kad protivnik padne. Puna oprema je sloj za sebe, a ispod je isti protivnik bez nje;
 * ostali dodaci prelaze do kraja lanca.
 */
export function ispod(vrsta: VrstaProtivnika, { oprema, ...ostalo }: Dodaci = {}): Sloj[] {
  return oprema ? [{ ...ostalo, vrsta, broj: 1 }] : (PROTIVNICI[vrsta].naPadu ?? []).map((x) => ({ ...ostalo, ...x }));
}

/** Ko sve izađe iz protivnika do kraja lanca, redom, s ukupnim brojem: Šef smjene → 2 Dežurna → 2 Saobraćajca → … */
export function lanac(vrsta: VrstaProtivnika, d: Dodaci = {}): Sloj[] {
  const r: Sloj[] = [];
  for (let [x] = ispod(vrsta, d), broj = 1; x; [x] = ispod(x.vrsta, x)) r.push({ ...x, broj: (broj *= x.broj) });
  return r;
}

/** Zdravlje i nagrada za cijelog protivnika, i kroz koliko slojeva se do kraja prolazi (bez onih koje usput izbacuje). */
export function ukupno(vrsta: VrstaProtivnika, d: Dodaci = {}): { hp: number; km: number; slojeva: number } {
  const z = { hp: zdravljeSloja(vrsta), km: nagrada(vrsta, d), slojeva: 1 };
  for (const x of ispod(vrsta, d)) {
    const y = ukupno(x.vrsta, x);
    z.hp += y.hp * x.broj; z.km += y.km * x.broj; z.slojeva = Math.max(z.slojeva, y.slojeva + 1);
  }
  return z;
}

/** KM kad padne ovaj sloj; oklop pune opreme vrijedi koliko i cijeli protivnik ispod njega. */
export const nagrada = (vrsta: VrstaProtivnika, d: Dodaci = {}): number => (d.oprema ? ukupno(vrsta).km : PROTIVNICI[vrsta].km);
