// Sudoku: novi izbor od 20 nivoa.
//
//   node scripts/build_sudoku.mjs [--seed 1] [--sekundi 60] [--upisi]
//     Pravi table s jednim rješenjem, ocijeni ih rješavačem igre (logic/rjesavac.ts) i izabere 20 od
//     najlakše do najteže. Ispiše izbor; tek uz --upisi zamijeni src/games/sudoku/levels/nivoi.ts.
//     Rezultat zavisi od brzine računara, pa isti seed ne daje uvijek iste nivoe.
//
// OBJAVLJENI NIVOI SE NE MIJENJAJU: za njih važe upisani rezultati igrača.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (ime, inace) => { const i = process.argv.indexOf(ime); return i < 0 ? inace : Number(process.argv[i + 1]); };

/** Raspon ocjena za svaku težinu (po pet nivoa) i najteža dozvoljena tehnika. */
const TEZINE = [
  { ime: 'Lako', raspon: [38, 46], tehnike: ['kutija'] },
  { ime: 'Srednje', raspon: [50, 69], tehnike: ['red', 'jedini'] },
  { ime: 'Teško', raspon: [78, 146], tehnike: ['blok', 'par', 'skriveniPar', 'trojka'] },
  { ime: 'Majstorski', raspon: [155, 215], tehnike: ['xkrilo', 'ykrilo', 'sabljarka'] },
];

const server = await createServer({
  root, configFile: false, appType: 'custom', logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
try {
  const { nadjiRjesenja, rijesi } = await server.ssrLoadModule('/src/games/sudoku/logic/rjesavac.ts');
  const { Rng } = await server.ssrLoadModule('/src/lib/rng.ts');
  const rng = new Rng(arg('--seed', 1));
  const slucajan = (n) => rng.int(n);
  const izmijesaj = (niz) => { const x = [...niz]; for (let i = x.length - 1; i > 0; i--) { const j = slucajan(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; };

  const table = TEZINE.map(() => []), kraj = Date.now() + arg('--sekundi', 60) * 1000;
  while (Date.now() < kraj) {
    const [puna] = nadjiRjesenja(new Array(81).fill(0), 1, izmijesaj);
    const zadato = [...puna], cilj = 22 + slucajan(22);
    let ostalo = 81;
    // briši simetrično (polje i ono preko sredine) dok je rješenje jedino
    for (const i of izmijesaj(Array.from({ length: 41 }, (_, k) => k))) {
      if (ostalo <= cilj) break;
      const j = 80 - i;
      zadato[i] = zadato[j] = 0;
      if (nadjiRjesenja(zadato).length === 1) ostalo -= i === j ? 1 : 2;
      else { zadato[i] = puna[i]; zadato[j] = puna[j]; }
    }
    const r = rijesi(zadato);
    if (!r) continue;
    const t = TEZINE.findLastIndex((x) => x.tehnike.some((k) => r.tehnike[k]));
    table[t].push({ zadato: zadato.join(''), rjesenje: puna.join(''), ostalo, ...r });
  }

  console.log('Tabli po težini:', table.map((x) => x.length).join(', '));
  let prosla = 0;
  const izbor = TEZINE.flatMap(({ ime, raspon: [od, doo] }, t) => Array.from({ length: 5 }, (_, j) => {
    const cilj = od + ((doo - od) * j) / 4;
    // od težih ostavi dovoljno za ostatak grupe; iste ocjene se broje jednom
    const tezi = [...new Map(table[t].filter((x) => x.ocjena > prosla).map((x) => [x.ocjena, x])).values()].sort((a, b) => a.ocjena - b.ocjena);
    const [najbliza] = tezi.slice(0, tezi.length - (4 - j)).sort((a, b) => Math.abs(a.ocjena - cilj) - Math.abs(b.ocjena - cilj));
    if (!najbliza) throw new Error(`Nema dovoljno tabli: ${ime}. Probaj više sekundi.`);
    prosla = najbliza.ocjena;
    return najbliza;
  }));
  izbor.forEach((x, k) => console.log(k + 1, TEZINE[Math.floor(k / 5)].ime, 'zadatih', x.ostalo, 'ocjena', x.ocjena, JSON.stringify(x.tehnike)));

  if (process.argv.includes('--upisi')) {
    const put = join(root, 'src/games/sudoku/levels/nivoi.ts'), staro = readFileSync(put, 'utf8');
    const redovi = izbor.map((x, k) => `${k % 5 ? '' : `  // ${TEZINE[k / 5].ime}\n`}  ['${x.zadato}', '${x.rjesenje}'],\n`).join('');
    const novo = staro.replace(/(= \[\n)[\s\S]*?(\n?\];)/, (_, a) => `${a}${redovi}];`);
    if (novo === staro) throw new Error('nivoi.ts nema očekivani oblik.');
    writeFileSync(put, novo);
    console.log('Upisano u src/games/sudoku/levels/nivoi.ts; pokreni testove.');
  }
} finally {
  await server.close();
}
