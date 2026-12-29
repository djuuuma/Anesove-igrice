/**
 * Svi protivnici postrojeni na putu, u pravoj veličini, za provjeru razlikuju li se na telefonu
 * (ekran 390 × 844). Igra se učita jednom po mapi, pa je i više snimaka gotovo za tridesetak sekundi.
 *   npx vite --port 5199        (drugi port: PORT=5201)
 *   node scripts/cuvari-carsije/postroj.cjs <folder> [mapa[:grafika[:dodaci]]] [doba[:zum[:vrsta]] ...]
 * npr. node scripts/cuvari-carsije/postroj.cjs /tmp/slike bascarsija dan noc dan:3:sef
 * `vrsta` = na koga se zumira; `dodaci` = šta svi nose, npr. oprema ili civil+termosica. Ispiše i koliko trouglova ima koji model (sa sjenkom).
 */
const { chromium } = require('playwright');
const [, , folder = '.', gdje = 'bascarsija', ...lista] = process.argv;
const [mapa, grafika = 'visoka', dodaci = ''] = gdje.split(':');
const PORT = process.env.PORT || 5199;
const snimci = lista.length ? lista : ['dan', 'sumrak', 'noc'];

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('GRESKA', e.message));
  await p.route(/vercel-scripts/, (r) => r.abort());
  await p.addInitScript((g) => {
    localStorage.setItem('cuvari-carsije.napredak.gost', JSON.stringify({ verzija: 1, medalje: Object.fromEntries(['bascarsija', 'ferhadija', 'obala', 'bezistan', 'vijecnica', 'drvenija'].map((m) => [m, ['lako']])), najvisiTalas: {} }));
    localStorage.setItem('cuvari-carsije.grafika', g);
    localStorage.setItem('igrice.sound', 'off');
  }, grafika);
  await p.goto(`http://localhost:${PORT}/cuvari-carsije`);
  await p.waitForSelector('.cc-meni', { timeout: 60000 });
  await p.waitForTimeout(2500); // uvodna animacija launchera
  await p.evaluate((m) => {
    // mapa može biti u drugoj četvrti (tačke ispod karte)
    const k = () => document.querySelector(`[data-mapa="${m}"]`);
    for (const c of [...document.querySelectorAll('[data-tacka]')].map((t) => t.dataset.tacka)) if (!k()) document.querySelector(`[data-tacka="${c}"]`).dispatchEvent(new MouseEvent('click'));
    k().click();
  }, mapa);
  await p.evaluate(() => document.querySelector('[data-igraj]').click());
  await p.waitForFunction(() => window.ccPartija, null, { timeout: 90000 });
  const mjere = await p.evaluate(async (dodaci) => {
    const L = await import('/src/games/cuvari-carsije/logic/igra.ts');
    const { stazeMape } = await import('/src/games/cuvari-carsije/logic/put.ts');
    const P = window.ccPartija, st = P.st, staza = stazeMape(P.o.mapa)[0];
    cancelAnimationFrame(P.raf); P.petlja = () => {};
    // redom od ulaza; broj = koliko mjesta zauzima
    const vrste = [['parking', 1], ['patrola:KS', 1], ['patrola:RS', 1], ['patrola:GR', 1], ['saobracajac', 1], ['sipa', 1], ['sipa:otkriven', 1], ['dezurni', 1], ['dron', 1], ['specijalci', 1.2], ['sef', 1.6], ['pauk', 2], ['marica', 2], ['helikopter', 2], ['komandir', 1.6], ['dzip', 1.6], ['veliki-pauk', 2.2], ['kolona', 1]];
    const od = staza.pocetak + 24, duzina = staza.kraj - 26 - od, ukupno = vrste.slice(0, -1).reduce((z, v) => z + v[1], 0);
    st.talas = 20;
    let u = 0;
    for (const [v, w] of vrste) {
      const [vrsta, sta] = v.split(':'), e = L.dodajProtivnika(st, vrsta, 0, od + (u * duzina) / ukupno, Object.fromEntries(dodaci.map((d) => [d, true])));
      if (sta === 'otkriven') e.otkriven = true; else if (sta) e.sluzba = sta;
      u += w;
    }
    window.snimi = (doba, zum, vrsta) => {
      const R = P.scena.renderer, render = R.render;
      P.scena.postaviDoba(doba, true);
      P.scena.postaviZum({ z: 1, x: 0, y: 0 });
      if (zum > 1) {
        const c = R.domElement.getBoundingClientRect(), q = st.protivnici.find((e) => e.vrsta === vrsta) ?? st.protivnici[8], e = P.scena.naEkran(q.x, 0, q.z);
        P.scena.zumirajOko(zum, e.x, e.y);
        const n = P.scena.naEkran(q.x, 5, q.z); P.scena.povuci(c.width / 2 - n.x, c.height / 2 - n.y);
      }
      R.info.autoReset = false; R.render = () => {};
      for (let i = 0; i < 30; i++) { if (i === 29) R.render = (...a) => { R.info.reset(); render.apply(R, a); }; P.tVis += 1 / 60; P.crtaj(1 / 60, 1 / 60); }
      R.render = render;
      return { pozivi: R.info.render.calls, trouglovi: R.info.render.triangles };
    };
    const tr = (g) => (g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0);
    return Object.fromEntries([...P.protivnici.likovi].map(([k, l]) => [k, tr(l.model.n) + tr(l.model.p) + l.model.sjenka / 3]));
  }, dodaci.split('+').filter(Boolean));
  console.log(JSON.stringify(mjere));
  for (const s of snimci) {
    const [doba, zum = '1', vrsta = ''] = s.split(':');
    const m = await p.evaluate(([d, z, v]) => window.snimi(d, z, v), [doba, +zum, vrsta]);
    console.log(s, JSON.stringify(m));
    await p.screenshot({ path: `${folder}/postroj-${mapa}-${grafika}${dodaci && `-${dodaci}`}-${s.replace(/:/g, '-')}.png`, clip: { x: 0, y: 116, width: 390, height: 574 } });
  }
  await b.close();
})();
