import { COLORS, type Barrier, type BlockDef, type ColorId, type Door, type Level, type Pos, type RawLevel, type Side } from './types';

export const MAX_ROWS = 10;
export const MAX_COLS = 8;
export const MAX_BLOCK_CELLS = 6;

export class LevelError extends Error {
  constructor(id: string, message: string) {
    super(`Nivo ${id}: ${message}`);
    this.name = 'LevelError';
  }
}

/** Smjer prema van za svaka vrata. */
export const OUT: Record<Side, Pos> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
const STEPS: Pos[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const isColor = (c: unknown): c is ColorId => (COLORS as readonly unknown[]).includes(c);
const isInt = (n: unknown, lo: number, hi: number) => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;

/** Da li su polja spojena preko stranica (ne dijagonalno). */
function connected(cells: Pos[]): boolean {
  const left = new Set(cells.map(([r, c]) => `${r},${c}`)), stack = [cells[0]];
  left.delete(`${cells[0][0]},${cells[0][1]}`);
  while (stack.length) {
    const [r, c] = stack.pop()!;
    for (const [dr, dc] of STEPS) if (left.delete(`${r + dr},${c + dc}`)) stack.push([r + dr, c + dc]);
  }
  return left.size === 0;
}

/** Provjeri sirovi zapis i napravi nivo; svaka greška baca `LevelError` s opisom. */
export function parseLevel(raw: RawLevel): Level {
  const id = typeof raw?.id === 'string' ? raw.id : '?';
  const fail = (msg: string): never => { throw new LevelError(id, msg); };
  if (!/^[a-z0-9-]{1,24}$/.test(id)) fail('neispravan id');

  const map = raw.map;
  if (!Array.isArray(map) || !isInt(map.length, 1, MAX_ROWS)) fail(`mapa mora imati 1–${MAX_ROWS} redova`);
  const rows = map.length, cols = map[0]?.length ?? 0;
  if (!isInt(cols, 1, MAX_COLS)) fail(`mapa mora imati 1–${MAX_COLS} kolona`);
  if (map.some((row) => typeof row !== 'string' || row.length !== cols)) fail('svi redovi mape moraju biti iste dužine');

  const floor: boolean[] = [], letters = new Map<string, Pos[]>();
  map.forEach((row, r) => [...row].forEach((ch, c) => {
    if (!/[.#A-Za-z]/.test(ch)) fail(`nepoznat znak "${ch}" u redu ${r}`);
    floor.push(ch !== '#');
    if (/[A-Za-z]/.test(ch)) letters.set(ch, [...(letters.get(ch) ?? []), [r, c]]);
  }));
  const isFloor = (r: number, c: number) => r >= 0 && c >= 0 && r < rows && c < cols && floor[r * cols + c];

  // blokovi
  const rawBlocks = raw.blocks ?? {};
  const blocks: BlockDef[] = [];
  for (const [ch, cells] of letters) {
    if (ch !== ch.toUpperCase()) continue;
    const def = rawBlocks[ch];
    if (!def) fail(`blok ${ch} nema opis`);
    if (!isColor(def.color)) fail(`blok ${ch} ima nepoznatu boju`);
    if (def.axis !== undefined && def.axis !== 'h' && def.axis !== 'v') fail(`blok ${ch} ima neispravnu šinu`);
    if (cells.length > MAX_BLOCK_CELLS) fail(`blok ${ch} ima više od ${MAX_BLOCK_CELLS} polja`);
    if (!connected(cells)) fail(`polja bloka ${ch} nisu spojena`);
    const r0 = Math.min(...cells.map((p) => p[0])), c0 = Math.min(...cells.map((p) => p[1]));
    blocks.push({ id: ch, index: 0, shape: cells.map(([r, c]) => [r - r0, c - c0] as Pos), start: [r0, c0], color: def.color, axis: def.axis ?? null });
  }
  for (const ch of Object.keys(rawBlocks)) if (!letters.has(ch) || ch !== ch.toUpperCase()) fail(`blok ${ch} nije na mapi`);
  if (!blocks.length) fail('nivo nema nijedan blok');
  blocks.sort((a, b) => (a.id < b.id ? -1 : 1)).forEach((b, i) => { b.index = i; });

  // prepreke
  const rawBarriers = raw.barriers ?? {};
  const barriers: Barrier[] = [];
  for (const [ch, cells] of letters) {
    if (ch !== ch.toLowerCase()) continue;
    const opens = rawBarriers[ch];
    if (!opens) fail(`prepreka ${ch} nema uslov`);
    if ('after' in opens) {
      if (!isInt(opens.after, 1, blocks.length - 1)) fail(`prepreka ${ch}: broj mora biti od 1 do ${blocks.length - 1}`);
    } else if (!('block' in opens) || !blocks.some((b) => b.id === opens.block)) fail(`prepreka ${ch} čeka nepostojeći blok`);
    if (!connected(cells)) fail(`polja prepreke ${ch} nisu spojena`);
    barriers.push({ id: ch, cells, opens });
  }
  for (const ch of Object.keys(rawBarriers)) if (!letters.has(ch) || ch !== ch.toLowerCase()) fail(`prepreka ${ch} nije na mapi`);
  barriers.sort((a, b) => (a.id < b.id ? -1 : 1));
  const bells = barriers.flatMap((b) => ('block' in b.opens ? [b.opens.block] : []));
  if (new Set(bells).size !== bells.length) fail('jedan blok sa zvonom otvara samo jednu kapiju');

  // boja na podu
  let paint: Level['paint'] = null;
  if (raw.paint) {
    const { color, cells } = raw.paint;
    if (!isColor(color)) fail('boja na podu je nepoznata');
    if (!Array.isArray(cells) || !cells.length) fail('boja na podu nema polja');
    for (const [r, c] of cells) {
      if (!isFloor(r, c)) fail(`boja na podu [${r},${c}] nije na podu`);
      if (map[r][c] !== '.') fail(`boja na podu [${r},${c}] je ispod bloka ili prepreke`);
    }
    if (new Set(cells.map((p) => `${p[0]},${p[1]}`)).size !== cells.length) fail('boja na podu ima duplo polje');
    paint = { color, cells: cells.map(([r, c]) => [r, c] as Pos) };
  }

  // vrata
  const doors: Door[] = [];
  const taken = new Set<string>();
  (raw.doors ?? []).forEach((d, i) => {
    const at = `vrata ${i}`;
    if (!(d.side in OUT)) fail(`${at}: neispravna strana`);
    if (!isInt(d.len, 1, Math.max(rows, cols))) fail(`${at}: neispravna dužina`);
    if (!Array.isArray(d.colors) || !d.colors.length || !d.colors.every(isColor)) fail(`${at}: neispravne boje`);
    if (new Set(d.colors).size !== d.colors.length) fail(`${at}: boja se ponavlja`);
    const along: Pos = d.side === 'up' || d.side === 'down' ? [0, 1] : [1, 0], [or, oc] = OUT[d.side];
    const cells: Pos[] = [];
    for (let k = 0; k < d.len; k++) {
      const r = d.at[0] + along[0] * k, c = d.at[1] + along[1] * k;
      if (!isFloor(r, c)) fail(`${at}: polje [${r},${c}] nije na podu`);
      if (isFloor(r + or, c + oc)) fail(`${at}: polje [${r},${c}] nije na ivici table`);
      const key = `${r},${c},${d.side}`;
      if (taken.has(key)) fail(`${at}: preklapa druga vrata`);
      taken.add(key);
      cells.push([r, c]);
    }
    doors.push({ index: i, side: d.side, cells, colors: [...d.colors] });
  });
  if (!doors.length) fail('nivo nema vrata');

  // svaki blok mora imati vrata svoje boje, odmah ili nakon bojenja
  const doorColors = new Set(doors.flatMap((d) => d.colors));
  for (const b of blocks) if (!doorColors.has(b.color) && !(paint && doorColors.has(paint.color))) fail(`blok ${b.id} nema vrata svoje boje`);
  if (!isInt(raw.timeSec, 15, 900)) fail('vrijeme mora biti 15–900 sekundi');
  if (!isInt(raw.targetMoves, 1, 500)) fail('ciljni broj poteza mora biti 1–500');

  return {
    id, rows, cols, floor, blocks, doors, barriers, paint,
    timeSec: raw.timeSec, targetMoves: raw.targetMoves,
    dynamic: !!paint || doors.some((d) => d.colors.length > 1),
  };
}

/** Isti zapis uvijek daje isti tekst, bez obzira na redoslijed ključeva. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

/**
 * Otisak cijelog nivoa (FNV-1a, 32 bita). Mijenja se s bilo kojom izmjenom, i vremena i cilja,
 * pa test otkrije i slučajnu promjenu objavljenog nivoa. Služi i za čuvanje započetog nivoa.
 */
export function levelHash(raw: RawLevel): string {
  let h = 0x811c9dc5;
  for (const ch of stable(raw)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
