/**
 * Svi protivnici postrojeni na putu, u pravoj veličini, za provjeru razlikuju li se na telefonu.
 *   npx vite --port 5199
 *   node scripts/cuvari-carsije/postroj.cjs <folder> [mapa:doba[:zum[:grafika]] ...]
 * Od izlaza prema ulazu: kolona, džip, komandir, helikopter, marica, pauk, šef, specijalci, dron, dežurni,
 * SIPA, saobraćajac, pet patrola, parking.
 */
const { chromium } = require('playwright');
const [, , folder = '.', ...lista] = process.argv;
const poslovi = lista.length ? lista : ['bascarsija:dan', 'bascarsija:noc'];

(async () => {
  const b = await chromium.launch();
  await Promise.all(poslovi.map(async (posao) => {
    const [mapa, doba, zum = '1', grafika = 'visoka'] = posao.split(':');
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    p.on('pageerror', (e) => console.log('GRESKA', posao, e.message));
    await p.addInitScript((g) => {
      localStorage.setItem('cuvari-carsije.napredak.gost', JSON.stringify({ verzija: 1, medalje: { bascarsija: ['lako'], ferhadija: ['lako'], obala: ['lako'] }, najvisiTalas: {} }));
      localStorage.setItem('cuvari-carsije.grafika', g);
      localStorage.setItem('igrice.sound', 'off');
    }, grafika);
    await p.goto('http://localhost:5199/cuvari-carsije');
    await p.waitForSelector('.cc-meni', { timeout: 60000 });
    await p.waitForTimeout(3000); // uvodna animacija launchera
    await p.evaluate((m) => document.querySelector(`[data-mapa="${m}"]`).click(), mapa);
    await p.evaluate(() => document.querySelector('[data-igraj]').click());
    await p.waitForFunction(() => window.ccPartija, null, { timeout: 90000 });
    const redom = await p.evaluate(async ({ doba, zum }) => {
      const L = await import('/src/games/cuvari-carsije/logic/igra.ts');
      const { stazeMape } = await import('/src/games/cuvari-carsije/logic/put.ts');
      const P = window.ccPartija, st = P.st, staza = stazeMape(P.o.mapa)[0];
      const vrste = ['parking', 'patrola:KS', 'patrola:FUP', 'patrola:RS', 'patrola:GR', 'patrola:BD', 'saobracajac', 'sipa', 'dezurni', 'dron', 'specijalci', 'sef', 'pauk', 'marica', 'helikopter', 'komandir', 'dzip', 'kolona'];
      const od = staza.pocetak + 24, duzina = staza.kraj - 24 - od;
      st.talas = 20;
      vrste.forEach((v, i) => {
        const [vrsta, sluzba] = v.split(':');
        const e = L.dodajProtivnika(st, vrsta, 0, od + (i * duzina) / (vrste.length - 1));
        if (sluzba) e.sluzba = sluzba;
      });
      P.scena.postaviDoba(doba, true);
      cancelAnimationFrame(P.raf); P.petlja = () => {};
      if (zum > 1) P.scena.zumirajOko(zum, 195, 380);
      const R = P.scena.renderer, render = R.render.bind(R);
      R.info.autoReset = false; R.render = () => {};
      for (let i = 0; i < 40; i++) { if (i === 38) R.render = (...a) => { R.info.reset(); render(...a); }; P.tVis += 1 / 60; P.crtaj(1 / 60, 1 / 60); }
      P.pauza = true;
      return { pozivi: R.info.render.calls, trouglovi: R.info.render.triangles };
    }, { doba, zum: +zum });
    console.log(posao, JSON.stringify(redom));
    await p.screenshot({ path: `${folder}/postroj-${posao.replace(/:/g, '-')}.png` });
    await p.close();
  }));
  await b.close();
})();
