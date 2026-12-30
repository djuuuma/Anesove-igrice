/**
 * Najteži trenutak za crtanje: bot odigra talase, a scena se nacrta tamo gdje je na putu najviše trouglova.
 *   npx vite --port 5199
 *   node scripts/cuvari-carsije/guzva.cjs [mapa,mapa] [strategija,strategija] [od-do] [folder za slike]
 * npr. PORT=5201 node scripts/cuvari-carsije/guzva.cjs ferhadija,drvenija mjesavina,harmonikas 30-40 /tmp/slike
 * Strategija `tesko` je redoslijed koji na toj mapi dobije Teško (`RJESENJA_TESKO`).
 * DIJELOVI=1 ispiše i šta troši najviše trouglova (boja, obris i sjenka zajedno).
 * Igra se na Srednjem (talasi poslije 40. na Teškom) bez poraza (fildžani se dopune poslije svakog talasa), na 390 × 844 i s visokom grafikom.
 */
const { chromium } = require('playwright');
const [, , mape = 'bascarsija,ferhadija,obala,bezistan,vijecnica,drvenija', strategije = 'mjesavina,kazandzija,harmonikas', raspon = '30-40', folder = ''] = process.argv;
const { PORT = '5199', GRAFIKA = 'visoka', DIJELOVI } = process.env;

(async () => {
  const b = await chromium.launch();
  const [od, doT] = raspon.split('-').map(Number);
  for (const mapa of mape.split(',')) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: folder ? 2 : 1 });
    p.on('pageerror', (e) => console.log('GRESKA', mapa, e.message));
    await p.route(/vercel-scripts/, (r) => r.abort());
    await p.addInitScript((g) => {
      const m = ['bascarsija', 'ferhadija', 'obala', 'bezistan', 'vijecnica', 'drvenija'];
      localStorage.setItem('cuvari-carsije.napredak.gost', JSON.stringify({ verzija: 1, medalje: Object.fromEntries(m.map((x) => [x, ['lako']])), najvisiTalas: {} }));
      localStorage.setItem('cuvari-carsije.grafika', g);
      localStorage.setItem('igrice.sound', 'off');
    }, GRAFIKA);
    await p.goto(`http://localhost:${PORT}/cuvari-carsije`);
    await p.waitForSelector('.cc-meni', { timeout: 60000 });
    await p.waitForTimeout(3000); // uvodna animacija launchera
    await p.evaluate((m) => {
      const karta = () => document.querySelector(`[data-mapa="${m}"]`);
      for (const c of [...document.querySelectorAll('[data-tacka]')].map((t) => t.dataset.tacka)) if (!karta()) document.querySelector(`[data-tacka="${c}"]`).dispatchEvent(new MouseEvent('click'));
      karta().click(); document.querySelector('[data-igraj]').click();
    }, mapa);
    await p.waitForFunction(() => window.ccPartija, null, { timeout: 90000 });
    await p.evaluate(() => { const P = window.ccPartija; cancelAnimationFrame(P.raf); P.petlja = () => {}; });
    for (const s of strategije.split(',')) {
      const o = await p.evaluate(async ({ s, od, doT }) => {
        const put = '/src/games/cuvari-carsije/', L = await import(put + 'logic/igra.ts'), { Bot, STRATEGIJE, RJESENJA_TESKO } = await import(put + 'logic/bot.ts');
        const { dobaZaTalas } = await import(put + 'view/scena.ts'), { kljucModela } = await import(put + 'view/likovi.ts');
        const P = window.ccPartija, teret = new Map();
        const troug = (g) => (g ? (g.index ?? g.attributes.position).count / 3 : 0);
        for (const [k, l] of P.protivnici.likovi) teret.set(k, troug(l.model.n) + troug(l.model.p));
        /** Partija od početka; `naTaktu` vrati true kad treba stati. */
        const igraj = (kraj, naTaktu) => {
          const st = L.novaIgra(P.o.mapa, doT > 40 ? 'tesko' : 'srednje', { seed: 1 }), bot = new Bot(st, STRATEGIJE[s] ?? RJESENJA_TESKO[st.mapa.id]);
          while (st.faza === 'priprema' && st.talas < kraj) {
            st.zivoti = 9999;
            bot.kupuj(); L.pustiTalas(st);
            for (let t = 0; st.faza === 'talas' && t < 54000; t++) {
              if (naTaktu(st, t)) return st;
              L.korak(st);
              if (st.faza === 'poraz') { st.faza = 'talas'; st.zivoti = 9999; } // Ministrova kolona odnese sve
              if (t % 15 === 0) bot.dugmad();
              if (t % 180 === 0) bot.kupuj();
            }
          }
          return st;
        };
        const naj = { teret: 0, talas: 0, t: 0 };
        igraj(doT, (st, t) => {
          if (st.talas < od || t % 10) return false;
          const x = st.protivnici.reduce((z, p) => z + (teret.get(kljucModela(p)) ?? 0), 0);
          if (x > naj.teret) Object.assign(naj, { teret: x, talas: st.talas, t, broj: st.protivnici.length });
          return false;
        });
        // drugi put do istog trenutka (partija je uvijek ista), pa zadnjih 1,25 s ide kroz prikaz: i projektili i padovi
        const { mapa: _, ...stanje } = igraj(doT, (st, t) => st.talas === naj.talas && t >= naj.t - 75);
        for (const k of Object.keys(P.st)) if (k !== 'mapa') delete P.st[k];
        Object.assign(P.st, structuredClone(stanje));
        P.protivnici.ocisti(); P.parking.ocisti(); P.scena.postaviDoba(dobaZaTalas(naj.talas), true);
        const R = P.scena.renderer, render = R.render.bind(R), k = [];
        R.info.autoReset = false; R.render = () => {};
        for (let i = 0; i < 90; i++) {
          if (i >= 60 && i % 6 === 0) R.render = (...a) => { R.info.reset(); render(...a); k.push([R.info.render.calls, R.info.render.triangles, P.st.protivnici.length]); };
          if (P.st.faza === 'talas') P.obradi(L.korak(P.st));
          P.tVis += 1 / 60; P.crtaj(1 / 60, 1 / 60); R.render = () => {};
        }
        R.render = render; P.osvjeziHud(true); P.crtaj(1 / 60, 1 / 60);
        k.sort((x, y) => y[1] - x[1]);
        const dijelovi = [...P.gomila.stavke].map(([kljuc, x]) => [kljuc, x.n * x.mreze.reduce((z, m) => z + Math.min(m.geometry.drawRange.count, m.geometry.index.count) / 3, 0), x.n]).filter((x) => x[1]).sort((x, y) => y[1] - x[1]);
        return { talas: naj.talas, sekunda: Math.round(naj.t / 60), tornjeva: P.st.tornjevi.length, protivnika: k[0][2], pozivi: Math.max(...k.map((x) => x[0])), trouglovi: k[0][1], najviseProtivnika: naj.broj, dijelovi };
      }, { s, od, doT });
      const { dijelovi, ...mjere } = o;
      console.log(mapa.padEnd(11), s.padEnd(11), JSON.stringify(mjere));
      if (DIJELOVI) console.log(dijelovi.slice(0, 14).map(([kljuc, t, n]) => `  ${kljuc} ${n} × ${Math.round(t / n)} = ${Math.round(t)}`).join('\n'), '\n  ukupno', Math.round(dijelovi.reduce((z, x) => z + x[1], 0)));
      if (folder) await p.screenshot({ path: `${folder}/guzva-${mapa}-${s}.png` });
    }
    await p.close();
  }
  await b.close();
})();
