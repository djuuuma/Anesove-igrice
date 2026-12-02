/** Polje na tabli: [red, kolona], od gornjeg lijevog ugla. */
export type Pos = readonly [row: number, col: number];
export type Side = 'up' | 'down' | 'left' | 'right';
/** Šina: blok se pomjera samo vodoravno (h) ili samo uspravno (v). */
export type Axis = 'h' | 'v';

/** Osam boja; svaka ima i svoj znak, pa se igra ne oslanja samo na boju. */
export const COLORS = ['crvena', 'narandzasta', 'zuta', 'zelena', 'tirkizna', 'plava', 'ljubicasta', 'bijela'] as const;
export type ColorId = (typeof COLORS)[number];

/** Uslov pod kojim se prepreka trajno otvara. */
export type Opens = { after: number } | { block: string };

/**
 * Nivo kako se piše u fajlu. Na mapi je veliko slovo blok, malo slovo prepreka, `.` pod, a `#`
 * polje van table.
 */
export interface RawLevel {
  id: string;
  map: string[];
  blocks: Record<string, { color: ColorId; axis?: Axis }>;
  /** `at` je prvo polje uz vrata; ostala idu desno (gore/dolje) ili prema dolje (lijevo/desno). */
  doors: { at: [number, number]; side: Side; len: number; colors: ColorId[] }[];
  /** Zid s brojem (`after`) ili kapija koju otvara izlazak bloka sa zvonom (`block`). */
  barriers?: Record<string, Opens>;
  /** Boja na podu: blok pušten na neko od ovih polja dobija njenu boju. */
  paint?: { color: ColorId; cells: [number, number][] } | null;
  timeSec: number;
  targetMoves: number;
}

export interface BlockDef {
  id: string;
  index: number;
  /** Polja oblika, pomjerena tako da je najmanji red i najmanja kolona 0. */
  shape: Pos[];
  /** Položaj oblika (gornji lijevi ugao njegovog okvira) na početku. */
  start: Pos;
  color: ColorId;
  axis: Axis | null;
}

export interface Door {
  index: number;
  side: Side;
  /** Polja poda uz vrata, redom. */
  cells: Pos[];
  /** Boje ukrug; prva je boja na početku. Jedna boja = vrata se ne mijenjaju. */
  colors: ColorId[];
}

export interface Barrier {
  id: string;
  cells: Pos[];
  opens: Opens;
}

/** Provjeren nivo, spreman za igru. */
export interface Level {
  id: string;
  rows: number;
  cols: number;
  /** `floor[r * cols + c]`: da li je polje dio table. */
  floor: boolean[];
  blocks: BlockDef[];
  doors: Door[];
  barriers: Barrier[];
  paint: { color: ColorId; cells: Pos[] } | null;
  timeSec: number;
  targetMoves: number;
  /**
   * Ima vrata koja mijenjaju boju ili boju na podu. Samo tada pogrešan potez može zatvoriti put
   * do rješenja.
   */
  dynamic: boolean;
}

/** Stanje partije; nizovi idu redom blokova i vrata iz nivoa. */
export interface State {
  /** Položaj oblika svakog bloka; `null` = blok je izašao. */
  pos: (Pos | null)[];
  colors: ColorId[];
  /** Koliko puta je blok izašao kroz svaka vrata (trenutna boja = colors[turn % broj boja]). */
  doorTurn: number[];
}

/**
 * Jedno prevlačenje. `move` pomjera blok na dostupno polje. `exit` ga pomjera na `from` i izvodi
 * kroz vrata; to je i dalje jedan potez.
 */
export type Move =
  | { t: 'move'; block: string; to: Pos }
  | { t: 'exit'; block: string; from: Pos; door: number };
