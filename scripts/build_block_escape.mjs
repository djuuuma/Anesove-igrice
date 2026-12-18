// Block Escape: nivoi.
//
//   node scripts/build_block_escape.mjs
//     Provjerava zapis svakog nivoa (pravi i probni), nađe rješenje i upiše ga u
//     src/games/block-escape/levels/rjesenja.ts (testovi i dugme „Savjet“). Nivo bez rješenja,
//     s dostignutom granicom stanja ili s ciljem manjim od rješenja ruši skriptu.
//
//   node scripts/build_block_escape.mjs --generate <1-5> [--budget 25]
//     Generator: za svako negenerisano mjesto u svijetu nađe tablu (scripts/block_escape_generator.mjs)
//     i upiše src/games/block-escape/levels/svijet<N>.ts. Ručni nivoi (levels/rucni.ts) ostaju.
//     Poslije toga ponovo pokreni provjeru bez argumenata.
//
// Pravila igre su u TypeScriptu; Vite ih učitava bez posebnog paketa.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { generateWorld } from './block_escape_generator.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i < 0 ? fallback : process.argv[i + 1]; };
const maxStates = Number(arg('--max', 2_000_000));
const generate = arg('--generate', null);
const levelsDir = join(root, 'src/games/block-escape/levels');

const q = (s) => `'${s}'`;
/** Nivo kao čitljiv TypeScript (mapa red po red). */
function levelSource(r) {
  const blocks = Object.entries(r.blocks).map(([k, v]) => `${k}: { color: ${q(v.color)}${v.axis ? `, axis: ${q(v.axis)}` : ''} }`).join(', ');
  const doors = r.doors.map((d) => `      { at: [${d.at.join(', ')}], side: ${q(d.side)}, len: ${d.len}, colors: [${d.colors.map(q).join(', ')}] },`).join('\n');
  let s = `  {\n    id: ${q(r.id)},\n    map: [\n${r.map.map((row) => `      ${q(row)},`).join('\n')}\n    ],\n    blocks: { ${blocks} },\n    doors: [\n${doors}\n    ],\n`;
  if (r.barriers) s += `    barriers: { ${Object.entries(r.barriers).map(([k, v]) => `${k}: ${'after' in v ? `{ after: ${v.after} }` : `{ block: ${q(v.block)} }`}`).join(', ')} },\n`;
  if (r.paint) s += `    paint: { color: ${q(r.paint.color)}, cells: [${r.paint.cells.map((c) => `[${c.join(', ')}]`).join(', ')}] },\n`;
  return s + `    timeSec: ${r.timeSec},\n    targetMoves: ${r.targetMoves},\n  },\n`;
}

const server = await createServer({
  root, configFile: false, appType: 'custom', logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
let failed = 0;
try {
  const { parseLevel, levelHash } = await server.ssrLoadModule('/src/games/block-escape/logic/level.ts');
  const { solve } = await server.ssrLoadModule('/src/games/block-escape/logic/solver.ts');

  if (generate) {
    const world = Number(generate);
    if (![1, 2, 3, 4, 5].includes(world)) throw new Error('--generate traži broj svijeta 1–5');
    const { Rng } = await server.ssrLoadModule('/src/lib/rng.ts');
    const { RUCNI } = await server.ssrLoadModule('/src/games/block-escape/levels/rucni.ts');
    const levels = generateWorld(world, { parseLevel, solve, Rng }, { budgetMs: Number(arg('--budget', 25)) * 1000, skip: new Set(RUCNI.map((l) => l.id)) });
    writeFileSync(join(levelsDir, `svijet${world}.ts`), `// GENERISANO: node scripts/build_block_escape.mjs --generate ${world} (ne mijenjaj ručno; ručni nivoi su u rucni.ts)
import type { RawLevel } from '../logic/types';

export const SVIJET${world}: RawLevel[] = [
${levels.map(levelSource).join('')}];
`);
    console.log(`Upisano ${levels.length} nivoa u levels/svijet${world}.ts`);
  } else {
    const { ALL_LEVELS } = await server.ssrLoadModule('/src/games/block-escape/levels/index.ts');
    const out = {};
    console.log('nivo                tabla  blokova  rješenje  cilj  vrijeme  stanja     ms  pretraga');
    for (const raw of ALL_LEVELS) {
      const t0 = Date.now(), level = parseLevel(raw), r = solve(level, { maxStates });
      const ms = Date.now() - t0, len = r.moves.length;
      console.log([raw.id.padEnd(18), `${level.cols}×${level.rows}`.padStart(5), String(level.blocks.length).padStart(8),
        (r.status === 'solved' ? String(len) : r.status).padStart(9), String(raw.targetMoves).padStart(5), `${raw.timeSec}s`.padStart(8),
        String(r.states).padStart(7), String(ms).padStart(6), level.dynamic ? 'po događajima' : 'brza'].join('  '));
      if (r.status !== 'solved') { failed++; continue; }
      if (len > raw.targetMoves) { console.error(`  ${raw.id}: cilj ${raw.targetMoves} je manji od nađenog rješenja (${len})`); failed++; }
      out[raw.id] = { hash: levelHash(raw), moves: r.moves };
    }
    if (failed) throw new Error(`${failed} nivo(a) nije prošlo provjeru; rjesenja.ts nije promijenjen`);
    writeFileSync(join(levelsDir, 'rjesenja.ts'), `// GENERISANO: node scripts/build_block_escape.mjs (ne mijenjaj ručno)
// Provjerena rješenja nivoa. Čitaju ih testovi i savjet (GameView ih učitava tek na prvi „Savjet“).
import type { Move } from '../logic/types';

export const RJESENJA: Record<string, { hash: string; moves: Move[] }> = ${JSON.stringify(out)};
`);
    console.log(`\nUpisano ${Object.keys(out).length} rješenja u src/games/block-escape/levels/rjesenja.ts`);
  }
} finally {
  await server.close();
}
if (failed) process.exit(1);
