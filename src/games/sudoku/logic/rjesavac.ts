/**
 * Rješavač koji radi kao čovjek: uvijek najlakši mogući korak. Iz njega dolaze ocjena težine nivoa
 * (zbir cijena svih koraka) i objašnjenja dugmeta „Savjet“ (`savjet.ts`).
 */
import { JEDINICE, POLJA, SUSJEDI, SVI_BROJEVI, VIDI, bit, brojBita, brojeviIz, jediniceOd, kolona, red } from './tabla';

const OD_POLJA = POLJA.map(jediniceOd);

/** Cijena jednog koraka. Promjena mijenja ocjene nivoa. */
export const CIJENA = {
  kutija: 1,
  red: 1.6,
  jedini: 2.3,
  blok: 5,
  par: 7,
  skriveniPar: 9,
  trojka: 11,
  xkrilo: 16,
  ykrilo: 18,
  sabljarka: 22,
} as const;
export type Tehnika = keyof typeof CIJENA;

/** Korak koji upisuje broj. `jedinica` je red, kolona ili kutija u kojoj broj ima samo jedno mjesto. */
export interface Upis {
  vrsta: 'upis';
  tehnika: 'kutija' | 'red' | 'jedini';
  polje: number;
  broj: number;
  jedinica: number | null;
}

/** Korak koji samo isključi neke brojeve. */
export interface Brisanje {
  vrsta: 'brisanje';
  tehnika: Exclude<Tehnika, Upis['tehnika']>;
  /** Polja iz kojih se zaključak vidi. */
  razlog: number[];
  /** Brojevi o kojima je riječ. */
  brojevi: number[];
  /** Jedinica u kojoj je obrazac, i ona iz koje se briše (blok). */
  jedinica: number | null;
  drugaJedinica: number | null;
  /** Maska obrisanih brojeva po polju. */
  obrisano: ReadonlyMap<number, number>;
}
export type Korak = Upis | Brisanje;

/** Tabla i brojevi koji u praznim poljima još mogu stajati (0 za popunjeno polje). */
export interface Stanje {
  polja: number[];
  moguci: number[];
}

export function novoStanje(polja: readonly number[]): Stanje {
  const moguci = POLJA.map((i) => (polja[i] ? 0 : SUSJEDI[i].reduce((m, j) => (polja[j] ? m & ~bit(polja[j]) : m), SVI_BROJEVI)));
  return { polja: [...polja], moguci };
}

function izbori<T>(iz: readonly T[], n: number, od = 0): T[][] {
  if (n === 0) return [[]];
  return iz.slice(od).flatMap((v, k) => izbori(iz, n - 1, od + k + 1).map((ostali) => [v, ...ostali]));
}

function prviUpis({ moguci }: Stanje): Upis | null {
  for (const [tehnika, od, kraj] of [['kutija', 18, 27], ['red', 0, 18]] as const) {
    for (let u = od; u < kraj; u++) {
      for (let d = 1; d <= 9; d++) {
        const mjesta = JEDINICE[u].filter((i) => moguci[i] & bit(d));
        if (mjesta.length === 1) return { vrsta: 'upis', tehnika, polje: mjesta[0], broj: d, jedinica: u };
      }
    }
  }
  const polje = moguci.findIndex((m) => m !== 0 && (m & (m - 1)) === 0);
  return polje < 0 ? null : { vrsta: 'upis', tehnika: 'jedini', polje, broj: brojeviIz(moguci[polje])[0], jedinica: null };
}

/** Šta bi se obrisalo iz `polja`; null kad nema ničega (tada korak ne postoji). */
function brisi(moguci: readonly number[], polja: Iterable<number>, maska: number): Map<number, number> | null {
  const obrisano = new Map<number, number>();
  for (const i of polja) if (moguci[i] & maska) obrisano.set(i, moguci[i] & maska);
  return obrisano.size ? obrisano : null;
}

const korak = (
  tehnika: Brisanje['tehnika'],
  razlog: number[],
  brojevi: number[],
  obrisano: Map<number, number>,
  jedinica: number | null = null,
  drugaJedinica: number | null = null,
): Brisanje => ({ vrsta: 'brisanje', tehnika, razlog, brojevi, jedinica, drugaJedinica, obrisano });

/** Broj koji je u jednoj jedinici ograničen na presjek s drugom ne može biti u ostatku druge. */
function blok({ moguci }: Stanje): Brisanje | null {
  for (let u = 0; u < 27; u++) {
    for (let d = 1; d <= 9; d++) {
      const mjesta = JEDINICE[u].filter((i) => moguci[i] & bit(d));
      if (mjesta.length < 2 || mjesta.length > 3) continue;
      for (let v = 0; v < 27; v++) {
        if (v === u || !mjesta.every((i) => JEDINICE[v].includes(i))) continue;
        const obrisano = brisi(moguci, JEDINICE[v].filter((i) => !mjesta.includes(i)), bit(d));
        if (obrisano) return korak('blok', mjesta, [d], obrisano, u, v);
      }
    }
  }
  return null;
}

/** n polja jedne jedinice koja zajedno imaju samo n brojeva. */
function goli({ moguci }: Stanje, u: number, n: 2 | 3): Brisanje | null {
  const kandidati = JEDINICE[u].filter((i) => moguci[i] && brojBita(moguci[i]) <= n);
  for (const grupa of izbori(kandidati, n)) {
    const maska = grupa.reduce((m, i) => m | moguci[i], 0);
    if (brojBita(maska) !== n) continue;
    const obrisano = brisi(moguci, JEDINICE[u].filter((i) => !grupa.includes(i)), maska);
    if (obrisano) return korak(n === 2 ? 'par' : 'trojka', grupa, brojeviIz(maska), obrisano, u);
  }
  return null;
}

/** Dva broja koja u jedinici mogu samo na ista dva polja. */
function skriveniPar({ moguci }: Stanje, u: number): Brisanje | null {
  const dvojni = [1, 2, 3, 4, 5, 6, 7, 8, 9]
    .map((d) => ({ d, mjesta: JEDINICE[u].filter((i) => moguci[i] & bit(d)) }))
    .filter((x) => x.mjesta.length === 2);
  for (const [a, b] of izbori(dvojni, 2)) {
    if (a.mjesta[0] !== b.mjesta[0] || a.mjesta[1] !== b.mjesta[1]) continue;
    const obrisano = brisi(moguci, a.mjesta, SVI_BROJEVI & ~(bit(a.d) | bit(b.d)));
    if (obrisano) return korak('skriveniPar', a.mjesta, [a.d, b.d], obrisano, u);
  }
  return null;
}

/** X-krilo (n = 2) i sabljarka (n = 3): broj u n redova može samo u istih n kolona, ili obrnuto. */
function riba({ moguci }: Stanje, n: 2 | 3): Brisanje | null {
  for (let d = 1; d <= 9; d++) {
    for (const [prva, preko, pocetak] of [[0, kolona, 9], [9, red, 0]] as const) {
      const linije = JEDINICE.slice(prva, prva + 9)
        .map((l) => l.filter((i) => moguci[i] & bit(d)))
        .filter((l) => l.length > 1 && l.length <= n);
      for (const grupa of izbori(linije, n)) {
        const razlog = grupa.flat(), okomite = new Set(razlog.map(preko));
        if (okomite.size !== n) continue;
        const obrisano = brisi(moguci, POLJA.filter((i) => okomite.has(preko(i)) && !razlog.includes(i)), bit(d));
        if (obrisano) return korak(n === 2 ? 'xkrilo' : 'sabljarka', razlog, [d], obrisano, prva, pocetak);
      }
    }
  }
  return null;
}

/** XY-krilo: tri polja s po dva broja; broj z je sigurno u jednom od krila. */
function ykrilo({ moguci }: Stanje): Brisanje | null {
  const dvojna = POLJA.filter((i) => brojBita(moguci[i]) === 2);
  for (const sredina of dvojna) {
    const krila = dvojna.filter((j) => VIDI[sredina][j] && brojBita(moguci[j] & moguci[sredina]) === 1);
    for (const [q, r] of izbori(krila, 2)) {
      const z = moguci[q] & moguci[r] & ~moguci[sredina];
      if (!z || (moguci[q] & moguci[sredina]) === (moguci[r] & moguci[sredina])) continue;
      const obrisano = brisi(moguci, POLJA.filter((i) => VIDI[i][q] && VIDI[i][r] && i !== sredina), z);
      if (obrisano) return korak('ykrilo', [sredina, q, r], brojeviIz(z), obrisano);
    }
  }
  return null;
}

function poJedinicama(f: (u: number) => Brisanje | null): Brisanje | null {
  for (let u = 0; u < 27; u++) {
    const k = f(u);
    if (k) return k;
  }
  return null;
}

/** Najlakši sljedeći korak; null kad je tabla puna ili ove tehnike nisu dovoljne. */
export function sljedeciKorak(s: Stanje): Korak | null {
  return (
    prviUpis(s) ??
    blok(s) ??
    poJedinicama((u) => goli(s, u, 2) ?? skriveniPar(s, u)) ??
    poJedinicama((u) => goli(s, u, 3)) ??
    riba(s, 2) ??
    ykrilo(s) ??
    riba(s, 3)
  );
}

export function primijeni(s: Stanje, k: Korak): Stanje {
  const polja = [...s.polja], moguci = [...s.moguci];
  if (k.vrsta === 'upis') {
    polja[k.polje] = k.broj;
    moguci[k.polje] = 0;
    for (const j of SUSJEDI[k.polje]) moguci[j] &= ~bit(k.broj);
  } else {
    for (const [i, maska] of k.obrisano) moguci[i] &= ~maska;
  }
  return { polja, moguci };
}

export interface Rjesenje {
  polja: number[];
  ocjena: number;
  tehnike: Partial<Record<Tehnika, number>>;
}

/** Riješi tablu samo logikom; null ako bi trebalo pogađati. */
export function rijesi(zadato: readonly number[]): Rjesenje | null {
  let s = novoStanje(zadato), ocjena = 0;
  const tehnike: Rjesenje['tehnike'] = {};
  while (s.polja.includes(0)) {
    const k = sljedeciKorak(s);
    if (!k) return null;
    tehnike[k.tehnika] = (tehnike[k.tehnika] ?? 0) + 1;
    ocjena += CIJENA[k.tehnika];
    s = primijeni(s, k);
  }
  return { polja: s.polja, ocjena: Math.round(ocjena * 10) / 10, tehnike };
}

/** Rješenja grubom pretragom, najviše `najvise` (2 je dovoljno za provjeru da je jedino). */
export function nadjiRjesenja(zadato: readonly number[], najvise = 2, izmijesaj: (d: number[]) => number[] = (d) => d): number[][] {
  const polja = [...zadato], nadjeno: number[][] = [];
  const zauzeto = new Int32Array(27); // maska brojeva po jedinici
  const prebaci = (i: number, d: number) => { for (const u of OD_POLJA[i]) zauzeto[u] ^= bit(d); };
  const slobodno = (i: number) => {
    const [r, k, b] = OD_POLJA[i];
    return SVI_BROJEVI & ~(zauzeto[r] | zauzeto[k] | zauzeto[b]);
  };
  for (const i of POLJA) {
    if (!polja[i]) continue;
    if (!(slobodno(i) & bit(polja[i]))) return []; // zadati brojevi se sudaraju
    prebaci(i, polja[i]);
  }
  const trazi = (): boolean => {
    // polje s najmanje mogućnosti
    let najbolje = -1, maska = 0, najmanje = 10;
    for (let i = 0; i < 81 && najmanje > 1; i++) {
      if (polja[i]) continue;
      const m = slobodno(i), n = brojBita(m);
      if (n < najmanje) { najmanje = n; najbolje = i; maska = m; }
    }
    if (najbolje < 0) { nadjeno.push([...polja]); return nadjeno.length >= najvise; }
    if (!maska) return false;
    for (const d of izmijesaj(brojeviIz(maska))) {
      polja[najbolje] = d;
      prebaci(najbolje, d);
      if (trazi()) return true;
      polja[najbolje] = 0;
      prebaci(najbolje, d);
    }
    return false;
  };
  trazi();
  return nadjeno;
}
