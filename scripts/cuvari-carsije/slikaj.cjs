/**
 * Slike i mjerenje scene Čuvara čaršije (za provjeru izgleda i broja crteža).
 *   npx vite --port 5199
 *   node scripts/cuvari-carsije/slikaj.cjs <folder> [mapa:doba:talas[:zum[:grafika[:sirina x visina]]] ...]
 * npr. node scripts/cuvari-carsije/slikaj.cjs /tmp/slike bascarsija:dan:6 obala:noc:30:2 ferhadija:sumrak:18:1:niska:1280x800
 * PORT=5202 za server na drugom portu; TORNJEVI=kazandzija,harmonikas da se postave samo ti (inače redom svih sedam).
 * Postavi 8 nadograđenih tornjeva, odigra 14 s talasa i ispiše broj crteža i trouglova u kadru.
 */
const { chromium } = require('playwright');
const [, , folder = '.', ...lista] = process.argv;
const { PORT = '5199', TORNJEVI = 'cevabdzija,nana,sebilj,golubar,suvenirnica,kazandzija,harmonikas' } = process.env;
const poslovi = lista.length ? lista : ['bascarsija:dan:6', 'bascarsija:noc:30', 'ferhadija:sumrak:18', 'obala:dan:6'];

(async () => {
  const b = await chromium.launch();
  await Promise.all(poslovi.map(async (posao) => {
    const [mapa, doba, talas, zum = '1', grafika = 'visoka', ekran = '390x844'] = posao.split(':');
    const [width, height] = ekran.split('x').map(Number);
    const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    p.on('pageerror', (e) => console.log('GRESKA', posao, e.message));
    p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|fallback|ERR_FAILED/i.test(m.text())) console.log(m.type(), posao, m.text().slice(0, 1500)); });
    await p.route(/vercel-scripts/, (r) => r.abort());
    await p.addInitScript((g) => {
      localStorage.setItem('cuvari-carsije.napredak.gost', JSON.stringify({ verzija: 1, medalje: { bascarsija: ['lako'], ferhadija: ['lako'], obala: ['lako'] }, najvisiTalas: {} }));
      localStorage.setItem('cuvari-carsije.grafika', g);
      localStorage.setItem('igrice.sound', 'off');
    }, grafika);
    await p.goto(`http://localhost:${PORT}/cuvari-carsije`);
    await p.waitForSelector('.cc-meni', { timeout: 60000 });
    await p.waitForTimeout(3000); // uvodna animacija launchera
    // mapa je u spisku svoje četvrti; ako nije u ovoj, otvori ostale redom
    await p.evaluate((m) => {
      const karta = () => document.querySelector(`[data-mapa="${m}"]`);
      for (const c of [...document.querySelectorAll('[data-tacka]')].map((t) => t.dataset.tacka)) if (!karta()) document.querySelector(`[data-tacka="${c}"]`).dispatchEvent(new MouseEvent('click'));
      karta().click();
    }, mapa);
    await p.evaluate(() => document.querySelector('[data-igraj]').click());
    await p.waitForFunction(() => window.ccPartija, null, { timeout: 90000 });
    await p.evaluate(async ({ talas, doba, zum, vrste }) => {
      const L = await import('/src/games/cuvari-carsije/logic/igra.ts');
      const P = window.ccPartija, st = P.st, m = P.o.mapa, S = m.slobodno;
      st.novac = 500000; st.zivoti = 9999; st.dostupni = [...vrste];
      const mjesta = [];
      for (let j = 0; j < S.visina; j++) for (let i = 0; i < S.sirina; i++) if (S.redovi[j][i] === '.') { const x = S.x0 + (i + .5) * S.korak, z = S.z0 + (j + .5) * S.korak; mjesta.push([x, z, Math.min(...m.putevi[0].tacke.map(([a, c]) => Math.hypot(a - x, c - z)))]); }
      mjesta.sort((a, c) => a[2] - c[2]);
      const grane = [[4, 2], [2, 4], [4, 1], [2, 4], [3, 2], [2, 4], [0, 0], [1, 1]], post = [];
      for (const [x, z] of mjesta) {
        const k = post.length; if (k >= 8) break;
        if (post.some(([a, c]) => Math.hypot(a - x, c - z) < 19)) continue;
        if (L.postaviToranj(st, vrste[k % vrste.length], x, z).ok) { post.push([x, z]); const t = st.tornjevi.at(-1); for (let g = 0; g < 2; g++) for (let q = 0; q < grane[k][g]; q++) L.nadogradi(st, t.id, g); }
      }
      st.talas = talas - 1; L.pustiTalas(st);
      P.scena.postaviDoba(doba, true);
      for (let i = 0; i < 60 * 14 && st.faza === 'talas'; i++) { L.korak(st); for (const e of st.protivnici) if (e.hp < e.maxHp * .45) e.hp = e.maxHp * .45; }
      if (zum > 1) { const c = P.scena.renderer.domElement.getBoundingClientRect(), q = st.protivnici[Math.floor(st.protivnici.length / 2)] ?? st.tornjevi[0], e = P.scena.naEkran(q.x, 0, q.z); P.scena.zumirajOko(zum, Math.min(c.width * .8, Math.max(c.width * .2, e.x)), Math.min(c.height * .8, Math.max(c.height * .2, e.y))); }
      // petlja igre stane; kadrovi idu ručno: 1,2 s samo stanje (bez crtanja), pa nekoliko pravih kadrova
      cancelAnimationFrame(P.raf); P.petlja = () => {};
      const R = P.scena.renderer, render = R.render.bind(R), k = [];
      R.info.autoReset = false;
      R.render = () => {};
      for (let i = 0; i < 75; i++) {
        if (i === 72) R.render = (...a) => { R.info.reset(); render(...a); k.push([R.info.render.calls, R.info.render.triangles]); };
        if (st.faza === 'talas') P.obradi(L.korak(st));
        P.tVis += 1 / 60; P.crtaj(1 / 60, 1 / 60);
      }
      P.osvjeziHud(); P.osvjeziZum(); P.pauza = true;
      window.mjere = { protivnika: st.protivnici.length, projektila: st.projektili.length, pozivi: Math.max(...k.map((x) => x[0])), trouglovi: Math.max(...k.map((x) => x[1])), teksture: R.info.memory.textures, programi: R.info.programs.length };
    }, { talas: +talas, doba, zum: +zum, vrste: TORNJEVI.split(',') });
    const o = await p.evaluate(() => window.mjere);
    console.log(posao, JSON.stringify(o));
    await p.screenshot({ path: `${folder}/${posao.replace(/:/g, '-')}.png` });
    await p.close();
  }));
  await b.close();
})();
