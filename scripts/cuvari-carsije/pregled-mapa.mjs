// Čuvari čaršije: 3D pregled gotovih mapa (za oko, nije kod igre).
// Poziva ga scripts/build_cuvari_carsije_mape.mjs --pregled <izlaz.html>.
// Modeli, teksture i svjetla su iz odobrenog mockupa (mockup-3d-scene.js); dio „glavna mapa“
// zamijeni se kodom iz pregled-mapa-dio.js. three.js se učitava s CDN-a (treba internet).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PRAVILO = { 'dva-ulaza': 'dva ulaza, jedan izlaz', rijeka: 'put prelazi Miljacku', natkriveno: 'put prolazi ispod krova', racvanje: 'put se račva i opet spoji', tijesno: 'malo mjesta za majstore' };

export function napraviPregled(mape, outPath, root) {
  const scene0 = fs.readFileSync(path.join(here, 'mockup-3d-scene.js'), 'utf8');
  const cut = scene0.indexOf('  // ================= glavna mapa =================');
  if (cut < 0) throw new Error('mockup-3d-scene.js: nema oznake „glavna mapa“');
  // traka (ribbon) se okreće prema gore po svim normalama, ne samo po prvoj (kratak prvi dio je zna prevrnuti)
  const flipOld = 'if (g.attributes.normal.getY(0) < 0) {';
  if (!scene0.includes(flipOld)) throw new Error('mockup-3d-scene.js: nema provjere okretanja trake');
  const scene1 = scene0.replace(flipOld, 'let sy = 0; for (let k = 0; k < g.attributes.normal.count; k++) sy += g.attributes.normal.getY(k); if (sy < 0) {');
  const scene = scene1.slice(0, scene1.indexOf('  // ================= glavna mapa =================')) + fs.readFileSync(path.join(here, 'pregled-mapa-dio.js'), 'utf8');

  const fontDir = path.join(root, 'node_modules/@fontsource-variable/baloo-2');
  const css = fs.readFileSync(path.join(fontDir, 'index.css'), 'utf8');
  const fontCss = css.split('/*').filter((b) => /latin(-ext)?-wght-normal \*\//.test(b)).map((b) => '/*' + b).join('')
    .replace(/url\(\.\/files\/([^)]+)\)/g, (_, fn) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(fontDir, 'files', fn)).toString('base64')})`)
    .replace(/font-family: '[^']+'/g, "font-family: 'Baloo 2'");

  const card = (m) => {
    const v = m.vidljivo; const slob = m.slobodno.redovi.join('').split('').filter((c) => c === '.').length * m.slobodno.korak ** 2;
    const putevi = m.putevi.map((p) => `<li>${p.opis} <small>(${Math.round(p.jezgro[1] - p.jezgro[0])} m na ekranu${p.mostovi.length ? `, ${p.mostovi.length} mosta` : ''})</small></li>`).join('');
    return `<section class="card"><h2>${m.naziv}</h2><p class="sub">${m.pravila.map((p) => PRAVILO[p]).join(', ') || 'jedan put'} · ${Math.round(v.maxx - v.minx)} × ${Math.round(v.maxz - v.minz)} m · slobodno tlo ${Math.round(slob)} m²</p>
  <div class="mapbox" id="mapa-${m.id}"></div><ul class="routes">${putevi}</ul></section>`;
  };

  const html = `<!doctype html>
<html lang="bs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<title>Čuvari čaršije — mape</title>
<!--
  PREGLED MAPA (generisano: node scripts/build_cuvari_carsije_mape.mjs --pregled ...). Nije kod igre.
  Mape su stvarne ulice i zgrade iz OpenStreetMapa (© OpenStreetMap contributors, ODbL).
  three.js se učitava s CDN-a (treba internet). Hash: #sumrak, #noc, #tlo.
-->
<style>
${fontCss}
* { box-sizing: border-box; }
body { margin: 0; background: #17181b; color: #f2f2ef; font-family: 'Baloo 2', system-ui, sans-serif; line-height: 1.3; }
h1, h2, p { margin: 0; }
button { font: inherit; color: inherit; border: 0; cursor: pointer; }
.intro { text-align: center; padding: 24px 16px 6px; }
.intro h1 { font-size: 1.9rem; }
.intro p { margin: 6px auto 0; max-width: 860px; opacity: .8; }
.modes { display: flex; gap: 8px; justify-content: center; padding: 12px; flex-wrap: wrap; }
.modes button { min-height: 44px; padding: 0 16px; border-radius: 12px; background: #2c2e33; font-weight: 700; }
.modes button[aria-pressed=true] { background: linear-gradient(#d58e52, #a35b2b); color: #2b1407; }
.modes button.tlo[aria-pressed=true] { background: linear-gradient(#8fe39a, #3f9c4c); color: #0f2a12; }
.wrap { display: flex; flex-wrap: wrap; gap: 26px; justify-content: center; align-items: flex-start; padding: 10px 14px 30px; }
.card { width: 390px; background: linear-gradient(#3a2719, #24170f); border-radius: 22px; overflow: hidden; box-shadow: 0 14px 40px rgba(0,0,0,.5), inset 0 0 0 2px #b8743f; color: #f4e8d2; }
.card h2 { font-size: 1.35rem; padding: 12px 16px 0; }
.card .sub { padding: 0 16px 10px; font-size: .85rem; opacity: .85; }
.mapbox { position: relative; width: 390px; height: 566px; background: #3b3431; }
.mapbox canvas { display: block; width: 390px; height: 566px; }
.routes { margin: 0; padding: 10px 16px 14px 30px; font-size: .85rem; }
.routes small { opacity: .75; }
.foot { text-align: center; opacity: .55; font-size: .78rem; padding: 0 16px 30px; }
.err { color: #ffb3a8; text-align: center; padding: 20px; }
</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>
</head>
<body>
<div class="intro">
  <h1>Čuvari čaršije — mape</h1>
  <p>Stvarne ulice i zgrade iz OpenStreetMapa. Put protivnika ide stvarnim ulicama i počinje i završava van ekrana. Zgrade uz put su mjestimično prorijeđene da bude mjesta za tornjeve. „Slobodno tlo“ pokazuje gdje se smije postaviti toranj.</p>
</div>
<div class="modes" role="group" aria-label="Svjetlo i prikaz">
  <button data-mode="dan" aria-pressed="true">Dan</button>
  <button data-mode="sumrak" aria-pressed="false">Sumrak</button>
  <button data-mode="noc" aria-pressed="false">Noć</button>
  <button class="tlo" data-tlo aria-pressed="false">Slobodno tlo</button>
</div>
<div class="wrap">
${mape.map(card).join('\n')}
</div>
<p class="foot">Podaci o ulicama i zgradama © OpenStreetMap contributors (ODbL). Bogomolje su ovdje pojednostavljene; pravi modeli dolaze s prikazom igre.</p>
<script>window.__TD_DATA__ = { route: [[0, 0], [1, 0]], core: [0, 1], PW: 10, bounds: { minx: 0, maxx: 1, minz: 0, maxz: 1 }, buildings: [], streets: [], river: [], towers: [], lamps: [], trees: [] };
window.__MAPE__ = ${JSON.stringify(mape)};</script>
<script type="module">
${scene}
</script>
</body>
</html>
`;
  fs.writeFileSync(outPath, html);
  return html.length;
}
