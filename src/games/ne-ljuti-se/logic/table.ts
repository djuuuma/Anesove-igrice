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
  /** S koje strane imena stoje sličice moći koje čekaju. */
  uz: readonly ('ispod' | 'iznad' | 'lijevo' | 'desno')[];
  /** Strane čije je ime u dva reda, jer je tu usko. */
  usko?: readonly Strana[];
  /** Jedna rečenica o posebnom polju. */
  opis: string;
  /** Ko stane na to polje, odveze se još toliko polja dalje. */
  prevoz?: { kako: 'camac' | 'led'; polja: Readonly<Record<number, number>> };
  /** Polja na kojima figuru niko ne može vratiti. */
  sigurna?: readonly number[];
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
const kvadrat = (x: number, y: number, dx: number, dy: number) => cetiri((i) => [x + (i % 2) * dx, y + (i >> 1) * dy]);
/** Posebna polja su na istom mjestu za svaku stranu, pa nikome nisu bliža. */
const uzSvakiStart = (...polja: number[]) => STRANE.flatMap((s) => polja.map((p) => s * 10 + p));
const KUCA_KRST = [cetiri((i) => [1 + i * 0.84, 6]), cetiri((i) => [4, 1 + i]), cetiri((i) => [7 - i * 0.84, 6]), cetiri((i) => [4, 11 - i])];

export const KLASICNA: Tabla = {
  id: 'klasicna',
  ime: 'Klasična',
  put: staza(0, 5, 'RRRUUUUURRDDDDDRRRDDLLLDDDDDLLUUUUULLLUU'),
  kuca: KUCA_KRST,
  dom: [kvadrat(0.45, 2, 1.1, 1.25), kvadrat(6.45, 2, 1.1, 1.25), kvadrat(6.45, 9.35, 1.1, 1.25), kvadrat(0.45, 9.35, 1.1, 1.25)],
  natpis: [[1, 0.1], [7, 0.1], [7, 11.95], [1, 11.95]],
  uz: ['ispod', 'ispod', 'iznad', 'iznad'],
  opis: 'Krst kakav svi znaju, bez dodataka.',
};

/** Put ide oko vode, a kuće su molovi. */
export const JEZERO: Tabla = {
  id: 'jezero',
  ime: 'Jezero',
  put: staza(0, 6, 'UUUUUURRRRRRRRDDDDDDDDDDDDLLLLLLLLUUUUUU'),
  kuca: [cetiri((i) => [1 + i * 0.92, 7]), cetiri((i) => [3, 1 + i * 0.95]), cetiri((i) => [7 - i * 0.92, 5]), cetiri((i) => [5, 11 - i * 0.95])],
  dom: [kvadrat(0.98, 4.25, 1.04, 1.15), kvadrat(4.4, 2.15, 1.1, 1.15), kvadrat(6, 7.3, 1.04, 1.15), kvadrat(2.75, 9.25, 1.1, 1.15)],
  natpis: [[1.5, 6.14], [4.95, 4.1], [6.52, 5.88], [3.3, 11.13]],
  uz: ['desno', 'desno', 'lijevo', 'lijevo'],
  opis: 'Čamac te preveze 6 polja dalje.',
  prevoz: { kako: 'camac', polja: Object.fromEntries(uzSvakiStart(2).map((p) => [p, 6])) },
};

/** Iks: četiri kraka prema uglovima ekrana, a put ide niz jednu stranu kraka i uz drugu. */
function iks(): Pick<Tabla, 'put' | 'kuca'> {
  const a = Math.PI / 5, S = Math.sin(a), C = Math.cos(a), duzina = 5.35;
  const krak = [[-S, -C], [S, -C], [S, C], [-S, C]] as const, unutra: Mjesto[] = [[4, 6 - 1 / S], [4 + 1 / C, 6], [4, 6 + 1 / S], [4 - 1 / C, 6]];
  /** Tačka na kraku, `r` od sredine i `n` u stranu. */
  const tacka = (s: number, r: number, n: number): Mjesto => [4 + krak[s]![0] * r - krak[s]![1] * n, 6 + krak[s]![1] * r + krak[s]![0] * n];
  const izmedju = (p: Mjesto, q: Mjesto, t: number): Mjesto => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  return {
    put: STRANE.flatMap((s) => {
      const dalje = (s + 1) % 4, u = unutra[s]!;
      return [...cetiri((i) => izmedju(tacka(s, duzina, 1), u, i / 4)), ...[0, 1, 2, 3, 4].map((i) => izmedju(u, tacka(dalje, duzina, -1), i / 4)), tacka(dalje, duzina, 0)];
    }),
    kuca: STRANE.map((s) => cetiri((i) => tacka(s, duzina - 0.98 * (i + 1), 0))),
  };
}
export const BJELASNICA: Tabla = {
  id: 'bjelasnica',
  ime: 'Bjelašnica',
  ...iks(),
  dom: [cetiri((i) => [2.55 + i * 0.97, 0.55]), kvadrat(6.98, 5.7, 1, 1.15), cetiri((i) => [2.55 + i * 0.97, 11.75]), kvadrat(0.02, 5.7, 1, 1.15)],
  natpis: [[4, 1.62], [7.88, 7.86], [4, 10.02], [0.12, 7.86]],
  uz: ['ispod', 'ispod', 'iznad', 'ispod'],
  usko: [1, 3],
  opis: 'Ko stane na led, klizne do prvog suhog polja.',
  prevoz: { kako: 'led', polja: Object.fromEntries(STRANE.flatMap((s) => [[s * 10 + 5, 2], [s * 10 + 6, 1]])) },
};

/** Stepenasti romb od tkanih polja. */
export const CILIM: Tabla = {
  id: 'cilim',
  ime: 'Ćilim',
  put: staza(0, 5, 'RURUURUURRDDRDDRDRDDLDLDDLDDLLUULUULULUU'),
  kuca: KUCA_KRST,
  dom: [kvadrat(0.04, 1.72, 1, 1.15), kvadrat(6.96, 1.72, 1, 1.15), kvadrat(6.96, 9.6, 1, 1.15), kvadrat(0.04, 9.6, 1, 1.15)],
  natpis: [[0.95, -0.02], [7.05, -0.02], [7.05, 11.95], [0.95, 11.95]],
  uz: ['ispod', 'ispod', 'iznad', 'iznad'],
  opis: 'Na šari te niko ne može vratiti.',
  sigurna: uzSvakiStart(5),
};

export const TABLE: readonly Tabla[] = [KLASICNA, JEZERO, BJELASNICA, CILIM];
export const tablaPo = (id: string): Tabla | undefined => TABLE.find((t) => t.id === id);

/** Gdje figura stoji: `korak` -1 je kod kuće (tada važi njeno mjesto `figura`). */
export function mjesto(tabla: Tabla, strana: Strana, figura: number, korak: number): Mjesto {
  if (korak < 0) return tabla.dom[strana]![figura]!;
  return korak < BROJ_POLJA ? tabla.put[(strana * 10 + korak) % BROJ_POLJA]! : tabla.kuca[strana]![korak - BROJ_POLJA]!;
}
