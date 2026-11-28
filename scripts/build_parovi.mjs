// Parovi: iz scripts/data/parovi.json pravi
//   - supabase/seed/parovi_sets.sql (upsert u public.parovi_sets; tabela dolazi u 0010_parovi.sql)
//   - docs/parovi-pregled.md (pregled svih kompleta za čitanje i ispravke)
// Pokretanje: node scripts/build_parovi.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sets = JSON.parse(readFileSync(join(root, 'scripts/data/parovi.json'), 'utf8'));

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;

// --- SQL seed ---
const rows = sets.map(
  (s) => `  (${q(s.id)}, ${q(s.tema)}, ${q(s.pitanje)}, ${q(JSON.stringify(s.parovi))}::jsonb)`,
);
const sql = `-- GENERISANO: node scripts/build_parovi.mjs (ne mijenjaj ručno; uređuj scripts/data/parovi.json)
-- Pokreni u Supabase SQL editoru nakon 0010_parovi.sql. Može se pokretati ponovo (upsert).

insert into public.parovi_sets (id, tema, pitanje, parovi) values
${rows.join(',\n')}
on conflict (id) do update set
  tema = excluded.tema,
  pitanje = excluded.pitanje,
  parovi = excluded.parovi;
`;
mkdirSync(join(root, 'supabase/seed'), { recursive: true });
writeFileSync(join(root, 'supabase/seed/parovi_sets.sql'), sql);

// --- Pregled ---
const byTema = new Map();
for (const s of sets) {
  if (!byTema.has(s.tema)) byTema.set(s.tema, []);
  byTema.get(s.tema).push(s);
}
let md = `# Parovi — pregled kompleta

GENERISANO iz \`scripts/data/parovi.json\` (\`node scripts/build_parovi.mjs\`). Ispravke radi u JSON-u.
U igri je desna kolona promiješana; ovdje je prikazana uz tačan par.

Ukupno: **${sets.length}** kompleta.

| Tema | Kompleta |
|---|---|
${[...byTema].map(([t, l]) => `| ${t} | ${l.length} |`).join('\n')}
`;
let n = 0;
for (const [tema, list] of byTema) {
  md += `\n## ${tema}\n`;
  for (const s of list) {
    n++;
    md += `\n### ${n}. ${s.pitanje} \`${s.id}\`\n\n| Lijevo | Desno |\n|---|---|\n`;
    md += s.parovi.map(([l, r]) => `| ${l} | ${r} |`).join('\n') + '\n';
  }
}
writeFileSync(join(root, 'docs/parovi-pregled.md'), md);

console.log(`${sets.length} kompleta → supabase/seed/parovi_sets.sql, docs/parovi-pregled.md`);
