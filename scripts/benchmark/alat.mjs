// Zajedničke sitnice za benchmark (docs/plan-100x.md).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..');
/** Alati koji nisu paketi projekta (PGlite) instaliraju se ovdje, van package.json. */
export const ALATI = join(REPO, 'node_modules/.cache/benchmark');

export const dio = (niz, p) => {
  const a = [...niz].sort((x, y) => x - y);
  return a[Math.floor((a.length - 1) * p)];
};
export const zbir = (niz) => niz.reduce((a, b) => a + b, 0);

/** Izmjeri jedan poziv: [milisekunde, rezultat]. */
export const mjeri = (f) => {
  const t = performance.now();
  const r = f();
  return [performance.now() - t, r];
};
export const mjeriCekaj = async (f) => {
  const t = performance.now();
  const r = await f();
  return [performance.now() - t, r];
};

/** Kratak otisak (FNV-1a): optimizacija mora dati isti rezultat, a ne samo brži. */
export const otisak = (tekst) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < tekst.length; i++) h = Math.imul(h ^ tekst.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
};

/** Rezultat dijela ide u fajl iz IZLAZ (čita ga pokreni.mjs), a bez njega na ekran. */
export const predaj = (r) => {
  if (process.env.IZLAZ) writeFileSync(process.env.IZLAZ, JSON.stringify(r));
  else console.log(JSON.stringify(r, null, 2));
};

/** TypeScript igre bez builda (isti način kao scripts/build_sudoku.mjs). */
export async function ucitavac() {
  const { createServer } = await import('vite');
  const server = await createServer({
    root: REPO, configFile: false, appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
  });
  return { ucitaj: (p) => server.ssrLoadModule(`/src/${p}`), zatvori: () => server.close() };
}
