// Ko ne zna, ne zna: iz scripts/data/kviz.json pravi
//   - supabase/seed/kviz_questions.sql (upsert u public.kviz_questions; tabela dolazi u 0015_kviz.sql)
//   - docs/kviz-pregled.md (sva pitanja po kategorijama, za čitanje i ispravke)
// Pokretanje: node scripts/build_kviz.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const all = JSON.parse(readFileSync(join(root, 'scripts/data/kviz.json'), 'utf8'));

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;

// --- SQL seed ---
const rows = all.map(
  (p) =>
    `  (${q(p.id)}, ${q(p.kategorija)}, ${p.tezina}, ${q(p.pitanje)}, ${q(p.tacan)}, ${q(JSON.stringify(p.netacni))}::jsonb)`,
);
const ids = all.map((p) => q(p.id)).join(', ');
const sql = `-- GENERISANO: node scripts/build_kviz.mjs (ne mijenjaj ručno; uređuj scripts/data/kviz.json)
-- Pokreni u Supabase SQL editoru nakon 0015_kviz.sql. Može se pokretati ponovo (upsert).
-- Pitanja kojih više nema u JSON-u se isključuju (active = false), ne brišu.

insert into public.kviz_questions (id, kategorija, tezina, pitanje, tacan, netacni) values
${rows.join(',\n')}
on conflict (id) do update set
  kategorija = excluded.kategorija,
  tezina = excluded.tezina,
  pitanje = excluded.pitanje,
  tacan = excluded.tacan,
  netacni = excluded.netacni,
  active = true;

update public.kviz_questions set active = false where id not in (${ids});
`;
mkdirSync(join(root, 'supabase/seed'), { recursive: true });
writeFileSync(join(root, 'supabase/seed/kviz_questions.sql'), sql);

// --- Pregled ---
const TEZINA = { 1: 'lako', 2: 'srednje', 3: 'teško' };
const byKat = new Map();
for (const p of all) {
  if (!byKat.has(p.kategorija)) byKat.set(p.kategorija, []);
  byKat.get(p.kategorija).push(p);
}
const count = (l, t) => l.filter((p) => p.tezina === t).length;
let md = `# Ko ne zna, ne zna — pregled pitanja

GENERISANO iz \`scripts/data/kviz.json\` (\`node scripts/build_kviz.mjs\`). Ispravke radi u JSON-u.
Tačan odgovor je **podebljan** i uvijek prvi; u igri server miješa redoslijed odgovora.
Partija ima 10 pitanja: 4 laka, 4 srednja i 2 teška.

Ukupno: **${all.length}** pitanja (lako ${count(all, 1)}, srednje ${count(all, 2)}, teško ${count(all, 3)}).

| Kategorija | Lako | Srednje | Teško | Ukupno |
|---|---|---|---|---|
${[...byKat].map(([k, l]) => `| ${k} | ${count(l, 1)} | ${count(l, 2)} | ${count(l, 3)} | ${l.length} |`).join('\n')}
`;
for (const [kat, list] of byKat) {
  md += `\n## ${kat}\n\n| # | Težina | Pitanje | Odgovori |\n|---|---|---|---|\n`;
  for (const p of [...list].sort((a, b) => a.tezina - b.tezina || a.id.localeCompare(b.id))) {
    md += `| \`${p.id}\` | ${TEZINA[p.tezina]} | ${p.pitanje} | **${p.tacan}** · ${p.netacni.join(' · ')} |\n`;
  }
}
writeFileSync(join(root, 'docs/kviz-pregled.md'), md);

console.log(`${all.length} pitanja → supabase/seed/kviz_questions.sql, docs/kviz-pregled.md`);
