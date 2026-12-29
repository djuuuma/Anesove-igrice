/**
 * Zapis mape Čuvara čaršije. Mape pravi `node scripts/build_cuvari_carsije_mape.mjs` iz stvarnih
 * ulica (OpenStreetMap); ne mijenjaju se ručno.
 *
 * Koordinate su u metrima, u ravni tla: x udesno, z prema igraču (dolje na ekranu).
 * Vidljivi dio mape je pravougaonik `vidljivo`; putevi počinju i završavaju van njega.
 */

import type { Cetvrt } from './cetvrti';

/** Tačka u ravni tla [x, z] (m). */
export type Tacka = [number, number];

/**
 * Posebno pravilo mape; mapa ih može imati više (prošireni plan §3). Dio puta na koji se pravilo
 * odnosi stoji uz `Put`, kao `mostovi`, pa isto pravilo mogu koristiti i druge mape.
 */
export type PraviloMape = 'dva-ulaza' | 'rijeka' | 'natkriveno' | 'racvanje' | 'tijesno';

export interface Put {
  opis: string;
  /** Zaglađena linija puta, tačke otprilike svaka 4 m. */
  tacke: Tacka[];
  /** Vidljivi dio puta, kao udaljenost od početka [od, do] (m). */
  jezgro: [number, number];
  /** Dijelovi puta na mostu, kao udaljenost od početka [od, do] (m). */
  mostovi: [number, number][];
  /** Dijelovi puta ispod krova [od, do] (m), pravilo „Natkriveno“. */
  natkriveno?: [number, number][];
  /** Krak račve [od, do] (m): dio koji ovaj put ne dijeli s drugim, pravilo „Račvanje“. */
  racva?: [number, number];
}

export interface Zgrada {
  /** Obris zgrade (bez ponovljene prve tačke). */
  p: Tacka[];
  /** Visina zidova (m). */
  h: number;
  spratova: number;
  /** Četvorovodni krov za skoro pravougaone zgrade: [cx, cz, ux, uz, pola dužine, pola širine]. */
  krov: [number, number, number, number, number, number] | null;
  /** Bogomolja ili druga posebna zgrada (crta se posebno). */
  vrsta?: string;
}

export interface Ulica {
  p: Tacka[];
  /** Širina (m). */
  w: number;
  most?: true;
}

export interface Znamenitost {
  k: string;
  naziv: string;
  x: number;
  z: number;
  /** Poluprečnik zauzetog tla (0 = to je zgrada iz `zgrade`). */
  r: number;
}

/** Slobodno tlo za tornjeve: mreža preko vidljivog dijela, '.' slobodno, '#' zauzeto. */
export interface SlobodnoTlo {
  korak: number;
  x0: number;
  z0: number;
  sirina: number;
  visina: number;
  redovi: string[];
}

export interface Mapa {
  id: string;
  naziv: string;
  cetvrt: Cetvrt;
  pravila: PraviloMape[];
  /** Navod izvora podataka (ODbL); prikazuje se u igri. */
  izvor: string;
  sirinaPuta: number;
  sirinaRijeke: number;
  /** Jedinični smjer sjevera u ravni mape [x, z] (mapa je okrenuta da stane na uspravan ekran). */
  sjever: Tacka;
  vidljivo: { minx: number; maxx: number; minz: number; maxz: number };
  putevi: Put[];
  znamenitosti: Znamenitost[];
  zgrade: Zgrada[];
  ulice: Ulica[];
  /** Linije toka rijeke (sredina korita). */
  rijeka: Tacka[][];
  /** Drveće [x, z, veličina]. */
  drvece: [number, number, number][];
  /** Fenjeri uz put [x, z]. */
  fenjeri: Tacka[];
  slobodno: SlobodnoTlo;
}

/**
 * Red u popisu mapa (`popis.ts`): ono što trebaju meni, napredak i Priručnik. Sama mapa je poseban
 * paket koji se učita tek kad zatreba, pa igra ne postaje sporija sa svakom novom mapom.
 */
export interface OpisMape extends Pick<Mapa, 'id' | 'naziv' | 'cetvrt' | 'pravila'> {
  ucitaj(): Promise<{ MAPA: Mapa }>;
}
