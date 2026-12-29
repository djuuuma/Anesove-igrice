/**
 * Tabla 8×8 u dva 32-bitna broja: `lo` su redovi 0–3, `hi` redovi 4–7, a bit je `red * 8 + kolona`
 * (za `hi` minus 32). Boje se gube, ostaje samo popunjeno ili prazno.
 *
 * Koristi je generator komada (`generateTray`): za jednu trojku zna provjeriti na hiljade
 * postavljanja, a ovako je svako nekoliko računskih operacija umjesto kopije niza od 64 polja.
 * Mjesta se uvijek obilaze redom (red, pa kolona) i oblici redom iz `SHAPES`: od toga zavisi koji
 * komadi izađu iz istog seeda, pa se taj redoslijed ne smije mijenjati.
 */
import { SHAPES, type Shape } from './shapes';

export interface Bits {
  readonly lo: number;
  readonly hi: number;
}

const SIZE = 8;

/** Broj jedinica u bajtu. */
const ONES = new Uint8Array(256);
for (let i = 1; i < 256; i++) ONES[i] = ONES[i >> 1] + (i & 1);

const count = (x: number) => ONES[x & 255] + ONES[(x >>> 8) & 255] + ONES[(x >>> 16) & 255] + ONES[x >>> 24];

/** Kolona c u jednoj polovini table. */
const column = (c: number) => 0x01010101 << c;

/** Najniže popunjeno polje (0–63); tabla ne smije biti prazna. */
const first = (lo: number, hi: number) => (lo ? 31 - Math.clz32(lo & -lo) : 63 - Math.clz32(hi & -hi));

export function toBits(board: readonly number[]): Bits {
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < 32; i++) {
    if (board[i]) lo |= 1 << i;
    if (board[i + 32]) hi |= 1 << i;
  }
  return { lo, hi };
}

export const isEmpty = (b: Bits) => (b.lo | b.hi) === 0;

// ---------- Mjesta oblika (izračunato jednom) ----------

/** Sva mjesta svakog oblika, redom: [lo, hi, lo, hi, …]. */
const PLACES = SHAPES.map((s) => {
  const out: number[] = [];
  for (let r = 0; r <= SIZE - s.height; r++) {
    for (let c = 0; c <= SIZE - s.width; c++) {
      let lo = 0;
      let hi = 0;
      for (const [dr, dc] of s.cells) {
        const i = (r + dr) * SIZE + c + dc;
        if (i < 32) lo |= 1 << i;
        else hi |= 1 << (i - 32);
      }
      out.push(lo, hi);
    }
  }
  return Int32Array.from(out);
});

const INDEX = new Map(SHAPES.map((s, i) => [s.id, i]));
const placesOf = (shape: Shape) => PLACES[INDEX.get(shape.id)!];

/** Najviše polja u jednom komadu i najviše koliko ih komad doda u jedan red ili kolonu. */
const MAX_CELLS = Math.max(...SHAPES.map((s) => s.cells.length));
const MAX_SPAN = Math.max(...SHAPES.map((s) => Math.max(s.width, s.height)));

/** Za svako polje: mjesta svih oblika koja ga pokrivaju, kao [lo, hi, oblik, …]. */
const COVERING = Array.from({ length: SIZE * SIZE }, (_, i) => {
  const out: number[] = [];
  PLACES.forEach((p, s) => {
    for (let k = 0; k < p.length; k += 2) {
      if (i < 32 ? (p[k] >>> i) & 1 : (p[k + 1] >>> (i - 32)) & 1) out.push(p[k], p[k + 1], s);
    }
  });
  return Int32Array.from(out);
});

/** Za svaki oblik i polje: mjesto kojem je to polje prvo; [0, 0] ako takvog mjesta nema. */
const STARTING = PLACES.map((p) => {
  const out = new Int32Array(SIZE * SIZE * 2);
  for (let k = 0; k < p.length; k += 2) {
    const f = first(p[k], p[k + 1]);
    out[2 * f] = p[k];
    out[2 * f + 1] = p[k + 1];
  }
  return out;
});

// ---------- Postavljanje i brisanje linija ----------

// Rezultat zadnjeg `clearLines`. Promjenljive modula, da pretraga ne pravi objekte.
let outLo = 0;
let outHi = 0;
let outLines = 0;

/** Obriši pune redove i kolone; tabla i broj linija ostaju u `outLo`, `outHi` i `outLines`. */
function clearLines(lo: number, hi: number) {
  // Kolona je puna ako je popunjena u svih osam redova: redovi se „presavijaju“ jedan preko drugog.
  let cols = lo & hi;
  cols &= cols >>> 16;
  cols &= cols >>> 8;
  cols &= 255;
  let goneLo = Math.imul(cols, 0x01010101);
  let goneHi = goneLo;
  let lines = ONES[cols];
  for (let shift = 0; shift < 32; shift += 8) {
    if (((lo >>> shift) & 255) === 255) {
      goneLo |= 255 << shift;
      lines++;
    }
    if (((hi >>> shift) & 255) === 255) {
      goneHi |= 255 << shift;
      lines++;
    }
  }
  outLo = lo & ~goneLo;
  outHi = hi & ~goneHi;
  outLines = lines;
}

/** Da li oblik igdje može stati. */
export function fits(b: Bits, shape: Shape): boolean {
  return fitsAt(b.lo, b.hi, placesOf(shape));
}

function fitsAt(lo: number, hi: number, places: Int32Array): boolean {
  for (let k = 0; k < places.length; k += 2) if (!(places[k] & lo) && !(places[k + 1] & hi)) return true;
  return false;
}

/** Najviše linija koje oblik može obrisati jednim postavljanjem (0 = nijednu ili ne staje). */
export function maxLines(b: Bits, shape: Shape): number {
  const places = placesOf(shape);
  let best = 0;
  for (let k = 0; k < places.length; k += 2) {
    if (places[k] & b.lo || places[k + 1] & b.hi) continue;
    clearLines(b.lo | places[k], b.hi | places[k + 1]);
    if (outLines > best) best = outLines;
  }
  return best;
}

/** Table poslije svih postavljanja koja brišu najviše linija; prazno ako oblik ne staje. */
export function bestPlacements(b: Bits, shape: Shape): Bits[] {
  const places = placesOf(shape);
  let most = -1;
  let best: Bits[] = [];
  for (let k = 0; k < places.length; k += 2) {
    if (places[k] & b.lo || places[k + 1] & b.hi) continue;
    clearLines(b.lo | places[k], b.hi | places[k + 1]);
    if (outLines > most) {
      most = outLines;
      best = [];
    }
    if (outLines === most) best.push({ lo: outLo, hi: outHi });
  }
  return best;
}

/** Da li svi oblici mogu stati nekim redoslijedom (uz brisanje linija između). */
export function allFit(b: Bits, shapeIds: readonly string[]): boolean {
  return allFitAt(b.lo, b.hi, shapeIds.map((id) => INDEX.get(id)!));
}

function allFitAt(lo: number, hi: number, shapes: readonly number[]): boolean {
  if (shapes.length === 0) return true;
  if (shapes.length === 1) return fitsAt(lo, hi, PLACES[shapes[0]]);
  for (let i = 0; i < shapes.length; i++) {
    if (shapes.indexOf(shapes[i]) !== i) continue; // isti oblik u drugom redoslijedu ne donosi ništa novo
    const places = PLACES[shapes[i]];
    const rest = shapes.filter((_, j) => j !== i);
    for (let k = 0; k < places.length; k += 2) {
      if (places[k] & lo || places[k + 1] & hi) continue;
      clearLines(lo | places[k], hi | places[k + 1]);
      if (allFitAt(outLo, outHi, rest)) return true;
    }
  }
  return false;
}

// ---------- Čista tabla jednim komadom ----------

/** Rezultat zadnjeg `findClearing`: 1 = taj oblik može jednim postavljanjem očistiti tablu. */
const clearing = new Uint8Array(SHAPES.length);

/**
 * Nađi sve oblike koji jednim postavljanjem čiste tablu. Prvo popunjeno polje nestaje samo ako se
 * napuni njegov red ili kolona, pa komad mora pokriti sve što tu fali: gledaju se samo ta mjesta.
 * Tabla ne smije imati punu liniju (u partiji se takva odmah obriše).
 */
function findClearing(lo: number, hi: number) {
  clearing.fill(0);
  if (!(lo | hi)) return;
  const f = first(lo, hi);
  const row = 255 << (f & 24); // red unutar svoje polovine
  if (f < 32) tryCovering(lo, hi, row & ~lo, 0);
  else tryCovering(lo, hi, 0, row & ~hi);
  const col = column(f & 7);
  tryCovering(lo, hi, col & ~lo, col & ~hi);
}

/** Probaj sva mjesta koja pokrivaju polja koja fale (needLo, needHi). */
function tryCovering(lo: number, hi: number, needLo: number, needHi: number) {
  if (count(needLo) + count(needHi) > MAX_SPAN) return;
  const places = COVERING[first(needLo, needHi)];
  for (let k = 0; k < places.length; k += 3) {
    const pLo = places[k];
    const pHi = places[k + 1];
    if ((pLo & needLo) !== needLo || (pHi & needHi) !== needHi || pLo & lo || pHi & hi) continue;
    if (clearing[places[k + 2]]) continue;
    clearLines(lo | pLo, hi | pHi);
    if (!(outLo | outHi)) clearing[places[k + 2]] = 1;
  }
}

/** Da li oblik jednim postavljanjem može potpuno očistiti tablu. */
export function clearsBoard(b: Bits, shape: Shape): boolean {
  return clearsBoardAt(b.lo, b.hi, placesOf(shape));
}

function clearsBoardAt(lo: number, hi: number, places: Int32Array): boolean {
  if (!(lo | hi)) return false;
  for (let k = 0; k < places.length; k += 2) {
    if (places[k] & lo || places[k + 1] & hi) continue;
    clearLines(lo | places[k], hi | places[k + 1]);
    if (!(outLo | outHi)) return true;
  }
  return false;
}

/**
 * Brza provjera: svako popunjeno polje mora biti u redu ili koloni kojoj fali najviše MAX_SPAN
 * polja, inače ga jedan komad ne može obrisati.
 */
function mightClearWithOne(lo: number, hi: number): boolean {
  if (!(lo | hi)) return false;
  const min = SIZE - MAX_SPAN;
  let okLo = 0;
  let okHi = 0;
  for (let shift = 0; shift < 32; shift += 8) {
    if (ONES[(lo >>> shift) & 255] >= min) okLo |= 255 << shift;
    if (ONES[(hi >>> shift) & 255] >= min) okHi |= 255 << shift;
  }
  for (let c = 0; c < SIZE; c++) {
    const col = column(c);
    if (count(lo & col) + count(hi & col) < min) continue;
    okLo |= col;
    okHi |= col;
  }
  return !(lo & ~okLo) && !(hi & ~okHi);
}

/**
 * Nizovi od jednog ili dva oblika kojima se tabla može potpuno očistiti (tim redoslijedom), svaki
 * par najviše jednom.
 * @param limit najviše nađenih nizova
 * @param maxChecks najviše provjera drugog oblika. Granica je broj, a ne vrijeme, da rezultat ne
 *   zavisi od brzine uređaja.
 */
export function perfectClears(b: Bits, limit: number, maxChecks: number): Shape[][] {
  const found: Shape[][] = [];
  if (isEmpty(b)) return found;
  findClearing(b.lo, b.hi);
  SHAPES.forEach((s, i) => clearing[i] && found.push([s]));

  const n = SHAPES.length;
  const seen = new Uint8Array(n * n);
  let checks = 0;
  for (let i = 0; i < n; i++) {
    const places = PLACES[i];
    for (let k = 0; k < places.length; k += 2) {
      if (places[k] & b.lo || places[k + 1] & b.hi) continue;
      clearLines(b.lo | places[k], b.hi | places[k + 1]);
      if (!mightClearWithOne(outLo, outHi)) continue;
      findClearing(outLo, outHi);
      for (let j = 0; j < n; j++) {
        if (seen[i * n + j]) continue;
        if (++checks > maxChecks) return found;
        if (!clearing[j]) continue;
        seen[i * n + j] = 1;
        found.push([SHAPES[i], SHAPES[j]]);
        if (found.length >= limit) return found;
      }
    }
  }
  return found;
}

// ---------- Čista tabla popunjavanjem linija ----------

/**
 * Popuni tačno zadana polja s najviše `left` komada (bilo kojeg oblika). Prvo nepokriveno polje
 * mora biti prvo polje nekog komada.
 */
function tile(lo: number, hi: number, left: number, out: number[]): boolean {
  if (!(lo | hi)) return true;
  const n = count(lo) + count(hi);
  if (n > left * MAX_CELLS) return false;
  const f = first(lo, hi);
  for (let s = 0; s < SHAPES.length; s++) {
    const pLo = STARTING[s][2 * f];
    const pHi = STARTING[s][2 * f + 1];
    if (!(pLo | pHi) || pLo & ~lo || pHi & ~hi) continue;
    out.push(s);
    if (tile(lo & ~pLo, hi & ~pHi, left - 1, out)) return true;
    out.pop();
  }
  return false;
}

/** Svi redoslijedi niza (za ≤ 3 elementa). */
function permutations<T>(xs: readonly T[]): T[][] {
  if (xs.length <= 1) return [[...xs]];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));
}

/** Da li se oblici tim redoslijedom, na nekim mjestima, mogu postaviti tako da tabla bude čista. */
function clearsInOrder(lo: number, hi: number, order: readonly number[], from: number): boolean {
  const places = PLACES[order[from]];
  if (from === order.length - 1) return clearsBoardAt(lo, hi, places);
  for (let k = 0; k < places.length; k += 2) {
    if (places[k] & lo || places[k + 1] & hi) continue;
    clearLines(lo | places[k], hi | places[k + 1]);
    if (outLo | outHi && clearsInOrder(outLo, outHi, order, from + 1)) return true;
  }
  return false;
}

/**
 * „Sastavljeno“ rješenje s najviše `maxPieces` komada: biraju se redovi i kolone tako da je svako
 * popunjeno polje u nekom od njih, a prazna polja u njima se tačno popune komadima. Kad su sve te
 * linije pune, brišu se i tabla je čista. Rješenje se još provjeri pravim postavljanjem (linije se
 * brišu čim se napune, pa redoslijed može biti bitan). null ako ga nema.
 */
export function tiledSolution(b: Bits, maxPieces: number): Shape[] | null {
  if (isEmpty(b)) return null;
  const rows: number[] = [];
  for (let r = 0; r < SIZE; r++) if (((r < 4 ? b.lo : b.hi) >>> ((r & 3) * 8)) & 255) rows.push(r);
  // Svaki podskup redova; kolone su one koje trebaju za polja van tih redova
  for (let mask = 0; mask < 1 << rows.length; mask++) {
    let lo = 0;
    let hi = 0;
    rows.forEach((r, k) => {
      if (!(mask & (1 << k))) return;
      if (r < 4) lo |= 255 << (r * 8);
      else hi |= 255 << ((r - 4) * 8);
    });
    let cols = (b.lo & ~lo) | (b.hi & ~hi);
    cols |= cols >>> 16;
    cols |= cols >>> 8;
    cols = Math.imul(cols & 255, 0x01010101);
    const emptyLo = (lo | cols) & ~b.lo;
    const emptyHi = (hi | cols) & ~b.hi;
    if (!(emptyLo | emptyHi)) continue;
    const shapes: number[] = [];
    if (!tile(emptyLo, emptyHi, maxPieces, shapes)) continue;
    if (permutations(shapes).some((order) => clearsInOrder(b.lo, b.hi, order, 0))) return shapes.map((s) => SHAPES[s]);
  }
  return null;
}
