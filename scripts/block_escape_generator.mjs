// Block Escape: generator nivoa (koristi ga scripts/build_block_escape.mjs --generate <svijet>).
// Pravi nasumične table po planu svakog mjesta u svijetu, provjerava ih pravim solverom i za
// svako mjesto bira tablu čija je težina najbliža željenoj. Seed je stalan, pa ista verzija
// pravila uvijek daje iste nivoe.

const COLORS = ['crvena', 'narandzasta', 'zuta', 'zelena', 'tirkizna', 'plava', 'ljubicasta'];
const SHAPES = [
  [[0, 0], [0, 1]], [[0, 0], [1, 0]],
  [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [1, 0], [1, 1]], [[0, 1], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 0]], [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [1, 0], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [0, 1], [0, 2], [1, 0]], [[0, 0], [0, 1], [0, 2], [1, 1]], [[0, 1], [1, 0], [1, 1], [2, 1]],
  [[0, 0]],
];
const lerp = (a, b, t) => Math.round(a + (b - a) * t);
/** Najviše blokova po svijetu (tabela u §4 plana). */
const MAX_BLOCKS = { 1: 9, 2: 12, 3: 14, 4: 8, 5: 12 };

/**
 * Plan svakog mjesta u svijetu: veličina table, broj blokova, prepreke i željena težina
 * (`extra` = koliko poteza više od broja blokova). `null` = ručni nivo.
 */
export function worldSlots(world) {
  const slots = [];
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    let s;
    if (world === 1) s = { size: i < 4 ? [4, 5] : i < 9 ? [5, 6] : i < 14 ? [6, 6] : [6, 7], blocks: lerp(3, 9, t), extra: lerp(2, 20, t) };
    if (world === 2) s = { size: i < 7 ? [5, 6] : i < 14 ? [6, 7] : [6, 8], blocks: lerp(5, 12, t), extra: lerp(4, 20, t), axis: true };
    if (world === 3) s = { size: i < 7 ? [6, 7] : i < 14 ? [7, 8] : [7, 9], blocks: lerp(7, 11, t), extra: lerp(4, 18, t), wall: i < 7 || i % 3 === 0, bell: i >= 7 };
    if (world === 4) s = { size: i < 7 ? [5, 6] : i < 14 ? [6, 7] : [7, 8], blocks: lerp(4, 8, t), extra: lerp(3, 14, t), cycle: true };
    if (world === 5) {
      const all = i >= 15;
      s = { size: all ? (i < 18 ? [7, 9] : [8, 10]) : i < 7 ? [5, 6] : [6, 8], blocks: all ? lerp(9, 11, (i - 15) / 4) : lerp(4, 9, i / 14), extra: lerp(4, 20, t), paint: true, axis: all, wall: all && i % 2 === 1, bell: all && i % 2 === 0 };
    }
    slots.push({ ...s, maxBlocks: MAX_BLOCKS[world], id: `k${world}-${String(i + 1).padStart(2, '0')}` });
  }
  return slots;
}

export function candidate(rng, spec) {
  const [cols, rows] = spec.size;
  const g = Array.from({ length: rows }, () => Array(cols).fill('.'));
  for (let k = rng.int(3); k > 0; k--) { // nepravilan oblik: par usjeka na vrhu ili dnu
    const r = rng.int(2) ? 0 : rows - 1, c = rng.int(cols), w = 1 + rng.int(2);
    for (let d = 0; d < w && c + d < cols; d++) g[r][c + d] = '#';
  }
  const isFree = (r, c) => g[r]?.[c] === '.';
  const want = Math.min(spec.maxBlocks ?? 99, Math.max(2, spec.blocks + rng.int(3) - 1)), blocks = {}, ids = 'ABCDEFGHIJKLMNOP';
  let n = 0;
  for (let t = 0; t < 700 && n < want; t++) {
    const sh = SHAPES[rng.int(SHAPES.length - (rng.int(4) ? 1 : 0))], r = rng.int(rows), c = rng.int(cols);
    if (!sh.every(([a, b]) => isFree(r + a, c + b))) continue;
    sh.forEach(([a, b]) => { g[r + a][c + b] = ids[n]; });
    blocks[ids[n]] = { cells: sh.map(([a, b]) => [r + a, c + b]) };
    n++;
  }
  if (n < Math.max(2, spec.blocks - 1)) return null;
  const nColors = Math.min(n, 3 + rng.int(4)), palette = [...COLORS].sort(() => rng.next() - 0.5).slice(0, nColors);
  const keys = Object.keys(blocks);
  keys.forEach((id, i) => { blocks[id].color = i < nColors ? palette[i] : palette[rng.int(nColors)]; });
  if (spec.axis) for (const id of keys.filter(() => rng.int(10) < 4).slice(0, 4)) blocks[id].axis = rng.int(2) ? 'h' : 'v';
  if (spec.paint) for (const id of keys.slice(-1 - rng.int(2))) { blocks[id].color = 'bijela'; delete blocks[id].axis; }

  const barriers = {};
  const freeCells = () => g.flatMap((row, r) => row.flatMap((ch, c) => (ch === '.' ? [[r, c]] : [])));
  const region = (letter, size) => {
    for (let t = 0; t < 200; t++) {
      const cells = freeCells();
      if (!cells.length) return false;
      const [r, c] = cells[rng.int(cells.length)];
      const sh = size === 1 ? [[0, 0]] : size === 2 ? (rng.int(2) ? [[0, 0], [0, 1]] : [[0, 0], [1, 0]]) : [[0, 0], [0, 1], [1, 0], [1, 1]];
      if (!sh.every(([a, b]) => isFree(r + a, c + b))) continue;
      sh.forEach(([a, b]) => { g[r + a][c + b] = letter; });
      return true;
    }
    return false;
  };
  if (spec.wall && region('x', 1 + rng.int(2) + (rng.int(3) ? 0 : 2))) barriers.x = { after: 1 + rng.int(Math.min(4, n - 1)) };
  if (spec.bell && region('y', 1 + rng.int(2))) barriers.y = { block: keys[rng.int(n)] };

  const doors = [], used = new Set();
  const edge = (side, r, c) => {
    const [dr, dc] = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[side];
    return g[r]?.[c] !== undefined && g[r][c] !== '#' && (g[r + dr]?.[c + dc] === undefined || g[r + dr][c + dc] === '#');
  };
  const addDoor = (colors, list, sides, anchor = null) => {
    for (let t = 0; t < 40; t++) {
      const side = sides[rng.int(sides.length)], vert = side === 'up' || side === 'down';
      const len = Math.max(...list.map((b) => { const xs = b.cells.map((p) => p[vert ? 1 : 0]); return Math.max(...xs) - Math.min(...xs) + 1; }));
      const span = vert ? cols : rows;
      let start = rng.int(span - len + 1);
      if (anchor) { // vrata u liniji šine
        const xs = anchor.cells.map((p) => p[vert ? 1 : 0]), lo = Math.max(0, Math.max(...xs) - len + 1), hi = Math.min(Math.min(...xs), span - len);
        if (lo > hi) return false;
        start = lo + rng.int(hi - lo + 1);
      }
      const line = side === 'up' ? 0 : side === 'down' ? rows - 1 : side === 'left' ? 0 : cols - 1;
      const cells = Array.from({ length: len }, (_, k) => (vert ? [line, start + k] : [start + k, line]));
      if (!cells.every(([r, c]) => edge(side, r, c) && !used.has(`${side}${r},${c}`))) continue;
      cells.forEach(([r, c]) => used.add(`${side}${r},${c}`));
      doors.push({ at: cells[0], side, len, colors });
      return true;
    }
    return false;
  };
  const doorColors = palette.filter((c) => keys.some((id) => blocks[id].color === c));
  for (const color of doorColors) {
    const bs = keys.filter((id) => blocks[id].color === color).map((id) => blocks[id]);
    const hs = bs.filter((b) => b.axis === 'h'), vs = bs.filter((b) => b.axis === 'v'), free = bs.filter((b) => !b.axis);
    for (const b of hs) if (!addDoor([color], [b, ...(b === hs[0] ? free : [])], ['left', 'right'], b)) return null;
    for (const b of vs) if (!addDoor([color], [b, ...(hs.length || b !== vs[0] ? [] : free)], ['up', 'down'], b)) return null;
    if (!hs.length && !vs.length && !addDoor([color], bs, ['up', 'down', 'left', 'right'])) return null;
  }
  if (spec.cycle && doors.length) {
    const many = doors.filter(() => rng.int(2)).slice(0, 2);
    if (!many.length) many.push(doors[rng.int(doors.length)]);
    for (const d of many) {
      const others = doorColors.filter((c) => !d.colors.includes(c));
      if (!others.length) continue;
      d.colors.push(others[rng.int(others.length)]);
      if (rng.int(3) === 0 && others.length > 1) d.colors.push(others.find((c) => !d.colors.includes(c)));
      if (rng.int(2)) d.colors.reverse();
    }
  }
  let paint = null;
  if (spec.paint) {
    const cells = freeCells();
    if (!cells.length || !doorColors.length) return null;
    const [r, c] = cells[rng.int(cells.length)], p = [[r, c]];
    if (isFree(r, c + 1) && rng.int(2)) p.push([r, c + 1]);
    paint = { color: doorColors[rng.int(doorColors.length)], cells: p };
  }
  const raw = {
    id: spec.id, map: g.map((row) => row.join('')),
    blocks: Object.fromEntries(keys.map((id) => [id, blocks[id].axis ? { color: blocks[id].color, axis: blocks[id].axis } : { color: blocks[id].color }])),
    doors, timeSec: 60, targetMoves: 5,
  };
  if (Object.keys(barriers).length) raw.barriers = barriers;
  if (paint) raw.paint = paint;
  return raw;
}

/** Isti nivo bez prepreke koju mjesto uvodi; ako se tako rješava isto, prepreka je samo ukras. */
export function without(raw, spec) {
  const r = structuredClone(raw);
  if (spec.axis && !spec.paint) for (const b of Object.values(r.blocks)) delete b.axis;
  if ((spec.wall || spec.bell) && !spec.paint) { r.map = r.map.map((row) => row.replace(/[a-z]/g, '.')); delete r.barriers; }
  if (spec.cycle) r.doors = r.doors.map((d) => ({ ...d, colors: [d.colors[0]] }));
  return r;
}

/** Vrijeme i cilj po formuli iz plana (§5), iz dužine nađenog rješenja. */
export const targets = (len) => ({ timeSec: Math.min(900, Math.max(30, Math.ceil((20 + 6 * len) / 15) * 15)), targetMoves: Math.ceil(1.25 * len) });

/** Za svako mjesto u svijetu nađi najbolju tablu. `api` = { parseLevel, solve, Rng }. */
export function generateWorld(world, api, { budgetMs = 25_000, skip = new Set(), log = console.log } = {}) {
  const out = [], seenMaps = new Set();
  for (const [slotIndex, spec] of worldSlots(world).entries()) {
    if (skip.has(spec.id)) continue;
    // nizak limit: beznadežne table brzo ispadnu; dobri nivoi trebaju mnogo manje stanja
    const max = spec.cycle || spec.paint ? 120_000 : 60_000;
    const rng = new api.Rng(world * 7919 + slotIndex * 104_729 + 17), t0 = Date.now();
    let best = null, tried = 0;
    // ako u prvom roku nema nijednog nivoa, traži još do tri puta toliko
    while ((Date.now() - t0 < budgetMs || (!best && Date.now() - t0 < budgetMs * 4)) && tried < 6000) {
      const raw = candidate(rng, spec);
      if (!raw || seenMaps.has(raw.map.join('/'))) continue;
      let level;
      try { level = api.parseLevel(raw); } catch { continue; }
      tried++;
      const r = api.solve(level, { maxStates: max });
      if (r.status !== 'solved') continue;
      const extra = r.moves.length - level.blocks.length;
      if (extra < Math.min(2, spec.extra)) continue;
      const miss = Math.abs(extra - spec.extra);
      if (best && miss >= best.miss) continue;
      // provjera ima smisla samo kad `without` stvarno ukloni prepreku (ne za mješovite nivoe s bojom na podu)
      if (!spec.paint && (spec.axis || spec.wall || spec.bell || spec.cycle)) {
        try {
          const w = api.solve(api.parseLevel(without(raw, spec)), { maxStates: max });
          if (w.status === 'solved' && w.moves.length >= r.moves.length) continue;
        } catch { /* bez prepreke nivo nije ispravan, pa je prepreka važna */ }
      }
      best = { raw, len: r.moves.length, states: r.states, miss };
      if (miss === 0 && Date.now() - t0 > budgetMs / 3) break;
    }
    if (!best) throw new Error(`${spec.id}: nije nađen nivo (probano ${tried})`);
    seenMaps.add(best.raw.map.join('/'));
    Object.assign(best.raw, targets(best.len));
    log(`${spec.id}  ${spec.size.join('×')}  blokova ${Object.keys(best.raw.blocks).length}  rješenje ${best.len} (željeno +${spec.extra}, razlika ${best.miss})  probano ${tried}`);
    out.push(best.raw);
  }
  return out;
}
