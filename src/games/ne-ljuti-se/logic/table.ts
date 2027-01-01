/**
 * Table kao podaci. Svaka ima 40 polja i 10 polja između dva starta, pa su pravila svuda ista; mijenja se
 * samo gdje je koje polje. Mjere su u poljima: kolona 0–8, red 0–12 (sredina polja je cijeli broj).
 */
export type Mjesto = readonly [kolona: number, red: number];

/** Strane idu redom kojim se igra: 0 gore lijevo (plava), 1 gore desno (žuta), 2 dole desno (zelena), 3 dole lijevo (crvena). */
export type Strana = 0 | 1 | 2 | 3;
export const STRANE: readonly Strana[] = [0, 1, 2, 3];

export const BROJ_POLJA = 40;
export const FIGURA = 4;
/** Zadnji korak: četvrto mjesto u kući. Koraci 0–39 su na putu, 40–43 u kući. */
export const ZADNJI = BROJ_POLJA + FIGURA - 1;

export interface Tabla {
  /** Čuva se u započetoj partiji, pa se ne mijenja. */
  id: string;
  ime: string;
  /** 40 polja puta; start strane `p` je polje `p * 10`. */
  put: readonly Mjesto[];
  /** Četiri mjesta u kući, od ulaza prema sredini. */
  kuca: readonly (readonly Mjesto[])[];
  /** Gdje figure čekaju prije starta. */
  dom: readonly (readonly Mjesto[])[];
  /** Sredina pločice s imenom. */
  natpis: readonly Mjesto[];
}

const SMJER = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] } as const;
/** Put zapisan koracima: R desno, L lijevo, U gore, D dole. */
function staza(x: number, y: number, koraci: string): Mjesto[] {
  return [...koraci].map((k) => {
    const mjesto: Mjesto = [x, y], [dx, dy] = SMJER[k as keyof typeof SMJER];
    x += dx;
    y += dy;
    return mjesto;
  });
}
const cetiri = (f: (i: number) => Mjesto): Mjesto[] => [0, 1, 2, 3].map(f);
const kvadrat = (x: number, y: number) => cetiri((i) => [x + (i % 2) * 1.1, y + (i >> 1) * 1.25]);

export const KLASICNA: Tabla = {
  id: 'klasicna',
  ime: 'Klasična',
  put: staza(0, 5, 'RRRUUUUURRDDDDDRRRDDLLLDDDDDLLUUUUULLLUU'),
  kuca: [cetiri((i) => [1 + i * 0.84, 6]), cetiri((i) => [4, 1 + i]), cetiri((i) => [7 - i * 0.84, 6]), cetiri((i) => [4, 11 - i])],
  dom: [kvadrat(0.45, 2), kvadrat(6.45, 2), kvadrat(6.45, 9.35), kvadrat(0.45, 9.35)],
  natpis: [[1, 0.1], [7, 0.1], [7, 11.95], [1, 11.95]],
};

export const TABLE: readonly Tabla[] = [KLASICNA];
export const tablaPo = (id: string): Tabla | undefined => TABLE.find((t) => t.id === id);

/** Gdje figura stoji: `korak` -1 je kod kuće (tada važi njeno mjesto `figura`). */
export function mjesto(tabla: Tabla, strana: Strana, figura: number, korak: number): Mjesto {
  if (korak < 0) return tabla.dom[strana]![figura]!;
  return korak < BROJ_POLJA ? tabla.put[(strana * 10 + korak) % BROJ_POLJA]! : tabla.kuca[strana]![korak - BROJ_POLJA]!;
}
