/**
 * Mini-igra „Slagalica“ (ključ `rijec`): od 12 ponuđenih slova složi najdužu riječ.
 *
 * Pravila (ista su i u bazi, migracija 0007_slagalica.sql — drži ih usklađenim!):
 * - abeceda ima 30 slova; dž, lj i nj su JEDNA pločica i broje se kao jedno slovo,
 * - svaka pločica se koristi najviše jednom, dužina riječi = broj iskorištenih pločica,
 * - igrač smije osnovni oblik ili bilo koji oblik riječi (kuća, kuće, kući…), a računar
 *   daje samo potvrđeni osnovni oblik (rječnik: scripts/data/slagalica-rijeci.txt),
 * - igrač serveru šalje samo indekse pločica ({idx}); riječ sastavlja server iz slova runde.
 *
 * Bodovi: broj slova + 6 za dužu riječ od protivnika + bonus prema računaru
 * (3 = iste dužine kao računar, 6 = duža od računara). Kod iste dužine pobjeđuje domaćin.
 * Gubitnik dobija samo broj slova svoje ispravne riječi. Neispravna riječ = 0.
 */

export const ALPHABET = [
  'a', 'b', 'c', 'č', 'ć', 'd', 'dž', 'đ', 'e', 'f', 'g', 'h', 'i', 'j', 'k',
  'l', 'lj', 'm', 'n', 'nj', 'o', 'p', 'r', 's', 'š', 't', 'u', 'v', 'z', 'ž',
] as const;
export type Tile = (typeof ALPHABET)[number];

export const TILE_COUNT = 12;
export const MIN_WORD = 3;
export const VOWELS: ReadonlySet<string> = new Set(['a', 'e', 'i', 'o', 'u']);
const TILE_SET: ReadonlySet<string> = new Set(ALPHABET);
const DIGRAPHS = ['dž', 'lj', 'nj'];

export function isTile(x: unknown): x is Tile {
  return typeof x === 'string' && TILE_SET.has(x);
}

/** Prikaz pločice: velika slova, dvoznak „DŽ“, „LJ“, „NJ“. */
export function tileLabel(t: string): string {
  return t.toLocaleUpperCase('bs');
}

/** Normalizuj unos: mala slova, bez razmaka. */
export function normalizeWord(raw: string): string {
  return raw.normalize('NFC').trim().toLocaleLowerCase('bs').replace(/\s+/g, '');
}

/** Rastavi riječ na pločice; dž, lj, nj se uzimaju kao jedna pločica. */
export function splitTiles(word: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < word.length; ) {
    const two = word.slice(i, i + 2);
    if (DIGRAPHS.includes(two)) {
      out.push(two);
      i += 2;
    } else {
      out.push(word[i]);
      i += 1;
    }
  }
  return out;
}

/**
 * Riječ od izabranih pločica (indeksi 0..11, svaki najviše jednom).
 * null ako je izbor neispravan (prazan, duplikat, van opsega, manje od 3 pločice).
 */
export function wordFromIdx(letters: readonly string[], idx: readonly number[]): string | null {
  if (idx.length < MIN_WORD || idx.length > letters.length) return null;
  const used = new Set<number>();
  let word = '';
  for (const i of idx) {
    if (!Number.isInteger(i) || i < 0 || i >= letters.length || used.has(i)) return null;
    used.add(i);
    word += letters[i];
  }
  return word;
}

/**
 * Može li se riječ složiti od ponuđenih slova? Vraća indekse pločica ili null.
 * Pokušava i dvoznak kao jednu pločicu i kao dva slova (npr. „nadživjeti“ = d + ž).
 */
export function findTiles(letters: readonly string[], word: string): number[] | null {
  const free = letters.map(() => true);
  const take = (t: string): number => {
    for (let i = 0; i < letters.length; i++) {
      if (free[i] && letters[i] === t) {
        free[i] = false;
        return i;
      }
    }
    return -1;
  };
  const go = (pos: number, acc: number[]): number[] | null => {
    if (pos === word.length) return acc;
    const two = word.slice(pos, pos + 2);
    if (DIGRAPHS.includes(two)) {
      const i = take(two);
      if (i >= 0) {
        const r = go(pos + 2, [...acc, i]);
        if (r) return r;
        free[i] = true;
      }
    }
    const i = take(word[pos]);
    if (i >= 0) {
      const r = go(pos + 1, [...acc, i]);
      if (r) return r;
      free[i] = true;
    }
    return null;
  };
  return go(0, []);
}

// ---------------------------------------------------------------------------
// Bodovanje (isto kao u _duel_resolve za 'rijec')
// ---------------------------------------------------------------------------

export const LONGER_BONUS = 6;
export const COMPUTER_EQUAL_BONUS = 3;
export const COMPUTER_BEAT_BONUS = 6;

export interface RijecScore {
  p1: number;
  p2: number;
  /** Ko je pobijedio rundu (null = niko nema ispravnu riječ). */
  winner: 'p1' | 'p2' | null;
  /** Bonus pobjednika prema računaru: 0, 3 ili 6. */
  computerBonus: number;
}

/**
 * @param p1Len dužina ispravne riječi igrača 1 (u pločicama), null = nema / neispravna
 * @param p2Len isto za igrača 2
 * @param computerLen dužina riječi računara
 * @param hostIsP1 domaćin runde pobjeđuje kod iste dužine
 */
export function scoreRijec(
  p1Len: number | null,
  p2Len: number | null,
  computerLen: number,
  hostIsP1: boolean,
): RijecScore {
  if (p1Len === null && p2Len === null) return { p1: 0, p2: 0, winner: null, computerBonus: 0 };
  let winner: 'p1' | 'p2';
  if (p2Len === null) winner = 'p1';
  else if (p1Len === null) winner = 'p2';
  else if (p1Len !== p2Len) winner = p1Len > p2Len ? 'p1' : 'p2';
  else winner = hostIsP1 ? 'p1' : 'p2';

  const winLen = (winner === 'p1' ? p1Len : p2Len) as number;
  const computerBonus =
    winLen > computerLen ? COMPUTER_BEAT_BONUS : winLen === computerLen ? COMPUTER_EQUAL_BONUS : 0;
  const win = winLen + LONGER_BONUS + computerBonus;
  return {
    p1: winner === 'p1' ? win : (p1Len ?? 0),
    p2: winner === 'p2' ? win : (p2Len ?? 0),
    winner,
    computerBonus,
  };
}

/** Bonusi pobjednika po redu prikaza: [iznos, natpis]. Gubitnik nema bonusa. */
export function rijecBonuses(
  p1Len: number | null,
  p2Len: number | null,
  computerLen: number,
  hostIsP1: boolean,
  side: 'p1' | 'p2',
): [number, string][] {
  const { winner, computerBonus } = scoreRijec(p1Len, p2Len, computerLen, hostIsP1);
  if (winner !== side) return [];
  // Iste dužine: +6 dobija domaćin, a ne duža riječ.
  const out: [number, string][] = [[LONGER_BONUS, p1Len === p2Len ? 'domaćin' : 'duža riječ']];
  if (computerBonus > 0) {
    out.push([computerBonus, computerBonus === COMPUTER_BEAT_BONUS ? 'bolje od računara' : 'kao računar']);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Računar i generisanje slova — referentna implementacija za SQL (_slagalica_*).
// Server je sudija; ovo služi testovima i kao opis algoritma.
// ---------------------------------------------------------------------------

/** Koliko slova računar „odbije“ od najduže moguće riječi: [kraće za, težina]. */
export const COMPUTER_DROP_WEIGHTS: readonly (readonly [number, number])[] = [
  [0, 45],
  [1, 35],
  [2, 20],
];
/** Računar nikad ne daje riječ kraću od ovoga (osim ako ni duže nema). */
export const COMPUTER_MIN_LEN = 5;

/** Ciljna dužina riječi računara; `r` je nasumičan broj iz [0, 1). */
export function computerTargetLen(bestLen: number, r: number): number {
  const total = COMPUTER_DROP_WEIGHTS.reduce((s, [, w]) => s + w, 0);
  let x = r * total;
  let drop = 0;
  for (const [d, w] of COMPUTER_DROP_WEIGHTS) {
    drop = d;
    if (x < w) break;
    x -= w;
  }
  return Math.max(Math.min(bestLen, COMPUTER_MIN_LEN), bestLen - drop);
}

/** Broj samoglasnika u kompletu: [broj, težina]. */
export const VOWEL_COUNT_WEIGHTS: readonly (readonly [number, number])[] = [
  [4, 25],
  [5, 50],
  [6, 25],
];
/** Učestalost pločica (‰) iz osnovnih oblika — scripts/data/slagalica-tezine.json. */
export const TILE_WEIGHTS: Readonly<Record<Tile, number>> = {
  a: 130.6, b: 14.2, c: 13.5, č: 14.3, ć: 4.7, d: 23.9, dž: 0.9, đ: 2.3, e: 69.3, f: 3.7,
  g: 14.0, h: 5.2, i: 115.2, j: 21.6, k: 34.9, l: 28.3, lj: 9.5, m: 21.1, n: 55.2, nj: 12.7,
  o: 73.3, p: 48.8, r: 69.3, s: 40.0, š: 11.1, t: 73.9, u: 29.5, v: 34.1, z: 19.4, ž: 5.5,
};
/** Isto slovo najviše ovoliko puta; rijetko slovo (težina < RARE_WEIGHT) najviše jednom. */
export const MAX_SAME_TILE = 2;
export const RARE_WEIGHT = 10;
/** Komplet je dobar ako računar može složiti bar ovoliko slova; inače se izvlači ponovo. */
export const MIN_BEST_LEN = 7;
export const MAX_REROLLS = 20;

function weighted<T>(items: readonly (readonly [T, number])[], rand: () => number): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let x = rand() * total;
  for (const [v, w] of items) {
    if (x < w) return v;
    x -= w;
  }
  return items[items.length - 1][0];
}

/** Može li pločica još u komplet (ograničenje ponavljanja)? */
export function tileAllowed(rack: readonly string[], t: Tile): boolean {
  const n = rack.filter((x) => x === t).length;
  return n < (TILE_WEIGHTS[t] < RARE_WEIGHT ? 1 : MAX_SAME_TILE);
}

/** Jedan komplet od 12 pločica (bez provjere kvaliteta), izmiješan. */
export function drawLetters(rand: () => number): Tile[] {
  const vowelCount = weighted(VOWEL_COUNT_WEIGHTS, rand);
  const rack: Tile[] = [];
  const add = (pool: Tile[], k: number) => {
    for (let n = 0; n < k; ) {
      const options = pool.filter((t) => tileAllowed(rack, t)).map((t) => [t, TILE_WEIGHTS[t]] as const);
      rack.push(weighted(options, rand));
      n++;
    }
  };
  add(ALPHABET.filter((t) => VOWELS.has(t)), vowelCount);
  add(ALPHABET.filter((t) => !VOWELS.has(t)), TILE_COUNT - vowelCount);
  for (let i = rack.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rack[i], rack[j]] = [rack[j], rack[i]];
  }
  return rack;
}
