/**
 * Zadaci (prošireni plan §7): kratke partije s jednim neobičnim pravilom. Ovdje su vrste pravila i ciljeva i ono
 * što iz njih slijedi; sami zadaci su u `data/zadaci.ts`, a pravila provodi `igra.ts`. Čista logika.
 */
import { talas } from '../data/talasi';
import type { Mapa, Put } from '../maps/types';
import type { Grupa, Stanje, Talas, VrstaStete, VrstaTornja } from './types';

/** Pravila koja zadatak mijenja; čega nema, važi kao u običnoj partiji. */
export interface PravilaZadatka {
  /** Protivnici idu istim putem s drugog kraja. */
  obrnuto?: true;
  /** Sljedeći talas krene čim iz prethodnog izađe posljednji, a ne kad padne. */
  bezPauze?: true;
  /** Na mapi smije biti najviše toliko tornjeva. */
  najviseTornjeva?: number;
  bezProdaje?: true;
  bezNadogradnji?: true;
  /** Od svake vrste tornja smije biti samo jedan. */
  poJedan?: true;
  mnozilacCijena?: number;
  mnozilacBrzine?: number;
}

/** Šta treba uz to da se prežive svi talasi: zaraditi toliko KM, ili toliki dio štete nanijeti jednom vrstom. */
export type CiljZadatka = { vrsta: 'zarada'; iznos: number } | { vrsta: 'steta'; tip: VrstaStete; dio: number };

export interface Zadatak {
  /** Jedinstven na mapi; s mapom ide u napredak i bazu, pa se ne mijenja. */
  id: string;
  mapa: string;
  naziv: string;
  /** Jedna rečenica: pravilo i šta treba uraditi. */
  opis: string;
  /** Talasi napisani za zadatak, ili `broj` talasa te četvrti počevši od talasa `od`. */
  talasi: readonly Grupa[][] | { od: number; broj: number };
  novac: number;
  zivoti: number;
  /** Tornjevi koje zadatak daje, i one koje igrač još nije otključao. */
  tornjevi: readonly VrstaTornja[];
  pravila: PravilaZadatka;
  cilj?: CiljZadatka;
}

const svoji = (t: Zadatak['talasi']): t is readonly Grupa[][] => Array.isArray(t);

export const brojTalasaZadatka = (z: Zadatak): number => (svoji(z.talasi) ? z.talasi.length : z.talasi.broj);

/** Talas broj n u ovoj partiji: iz zadatka ili iz spiska četvrti. */
export function talasPartije({ mapa, zadatak: z }: Pick<Stanje, 'mapa' | 'zadatak'>, n: number): Talas {
  if (!z) return talas(mapa.cetvrt, n);
  return svoji(z.talasi) ? { grupe: z.talasi[n - 1], hpMnozilac: 1 } : talas(mapa.cetvrt, z.talasi.od + n - 1);
}

/** Koliko je „kasno“: redni broj istog talasa u običnoj partiji (za doba dana). */
export const redniTalas = (z: Zadatak | undefined, n: number): number => (z && !svoji(z.talasi) ? z.talasi.od + n - 1 : n);

// ---------------- obrnut smjer ----------------

function obrniPut(p: Put): Put {
  let L = 0;
  for (let i = 1; i < p.tacke.length; i++) L += Math.hypot(p.tacke[i][0] - p.tacke[i - 1][0], p.tacke[i][1] - p.tacke[i - 1][1]);
  const dio = ([od, doo]: [number, number]): [number, number] => [L - doo, L - od];
  return {
    ...p, tacke: [...p.tacke].reverse(), jezgro: dio(p.jezgro), mostovi: p.mostovi.map(dio).reverse(),
    ...(p.natkriveno && { natkriveno: p.natkriveno.map(dio).reverse() }), ...(p.racva && { racva: dio(p.racva) }),
  };
}

const obrnute = new WeakMap<Mapa, Mapa>();
/** Ista mapa na kojoj svi putevi idu s drugog kraja. */
export function obrniMapu(m: Mapa): Mapa {
  let o = obrnute.get(m);
  if (!o) { o = { ...m, putevi: m.putevi.map(obrniPut) }; obrnute.set(m, o); }
  return o;
}

/** Mapa na kojoj se zadatak igra. */
export const mapaZadatka = (m: Mapa, z: Zadatak | undefined): Mapa => (z?.pravila.obrnuto ? obrniMapu(m) : m);

// ---------------- cilj ----------------

/** Dokle je igrač stigao s ciljem: `ima` od `treba` (KM, ili postotak štete); null kad je cilj samo preživjeti. */
export function stanjeCilja(st: Stanje): { ima: number; treba: number } | null {
  const c = st.zadatak?.cilj;
  if (!c) return null;
  if (c.vrsta === 'zarada') return { ima: st.zaradjeno + st.tornjevi.reduce((n, t) => n + t.kasa, 0), treba: c.iznos };
  const sve = Object.values(st.steta).reduce((a, b) => a + b, 0);
  return { ima: sve > 0 ? Math.floor((st.steta[c.tip] / sve) * 100 + 1e-9) : 0, treba: Math.round(c.dio * 100) };
}

export function ciljIspunjen(st: Stanje): boolean {
  const c = stanjeCilja(st);
  return !c || c.ima >= c.treba;
}
