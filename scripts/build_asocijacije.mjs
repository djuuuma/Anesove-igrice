// Asocijacije: iz scripts/data/asocijacije.json pravi
//   - supabase/seed/asocijacije_sets.sql (upsert u public.asocijacije_sets; tabela dolazi u 0013_asocijacije.sql)
//   - docs/asocijacije-pregled.md (pregled svih asocijacija za čitanje i ispravke)
// Pokretanje: node scripts/build_asocijacije.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sets = JSON.parse(readFileSync(join(root, 'scripts/data/asocijacije.json'), 'utf8'));

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
const SLOVA = ['A', 'B', 'C', 'D'];

// --- SQL seed ---
const rows = sets.map((s) => {
  const konacno = [s.konacno, ...s.prihvata];
  const kolone = s.kolone.map((k) => ({ polja: k.polja, rjesenje: [k.rjesenje, ...k.prihvata] }));
  return `  (${q(s.id)}, ${q(s.tema)}, ${q(JSON.stringify(konacno))}::jsonb, ${q(JSON.stringify(kolone))}::jsonb)`;
});
const sql = `-- GENERISANO: node scripts/build_asocijacije.mjs (ne mijenjaj ručno; uređuj scripts/data/asocijacije.json)
-- Pokreni u Supabase SQL editoru nakon 0013_asocijacije.sql. Može se pokretati ponovo (upsert).
-- konacno = [rješenje, ...prihvaćeni oblici]; kolone = [{polja: [4], rjesenje: [rješenje, ...oblici]} × 4]

insert into public.asocijacije_sets (id, tema, konacno, kolone) values
${rows.join(',\n')}
on conflict (id) do update set
  tema = excluded.tema,
  konacno = excluded.konacno,
  kolone = excluded.kolone;
`;
mkdirSync(join(root, 'supabase/seed'), { recursive: true });
writeFileSync(join(root, 'supabase/seed/asocijacije_sets.sql'), sql);

// --- Pregled ---
const byTema = new Map();
for (const s of sets) {
  if (!byTema.has(s.tema)) byTema.set(s.tema, []);
  byTema.get(s.tema).push(s);
}
const oblici = (l) => (l.length ? ` <sub>(${l.join(', ')})</sub>` : '');
let md = `# Asocijacije — pregled

GENERISANO iz \`scripts/data/asocijacije.json\` (\`node scripts/build_asocijacije.mjs\`). Ispravke radi u JSON-u.
Uz rješenja su sitnije napisani dodatno prihvaćeni oblici. Uz to se automatski prihvataju
pisanje bez kukica (c, s, z, dj, dz) i nastavci do 3 slova na osnovu riječi od 5+ slova
(npr. Sarajevo → Sarajevu, Kralj → Kralja).

Ukupno: **${sets.length}** asocijacija.

| Tema | Asocijacija |
|---|---|
${[...byTema].map(([t, l]) => `| ${t} | ${l.length} |`).join('\n')}
`;
let n = 0;
for (const [tema, list] of byTema) {
  md += `\n## ${tema}\n`;
  for (const s of list) {
    n++;
    md += `\n### ${n}. ${s.konacno.toUpperCase()} \`${s.id}\`${oblici(s.prihvata)}\n\n`;
    md += `| ${SLOVA.join(' | ')} |\n|---|---|---|---|\n`;
    for (let i = 0; i < 4; i++) md += `| ${s.kolone.map((k, c) => `${SLOVA[c]}${i + 1} ${k.polja[i]}`).join(' | ')} |\n`;
    md += `| ${s.kolone.map((k) => `**${k.rjesenje}**${oblici(k.prihvata)}`).join(' | ')} |\n`;
  }
}
writeFileSync(join(root, 'docs/asocijacije-pregled.md'), md);

console.log(`${sets.length} asocijacija → supabase/seed/asocijacije_sets.sql, docs/asocijacije-pregled.md`);
