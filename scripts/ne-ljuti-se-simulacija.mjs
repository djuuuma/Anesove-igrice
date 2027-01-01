// Simulacija igre „Ne ljuti se“: tri lika i jedan neutralan igraju hiljade partija pravilima iz same igre.
//   node scripts/ne-ljuti-se-simulacija.mjs table [id table] [broj partija]   trajanje, kutije, ko počne i ko dobije
//   node scripts/ne-ljuti-se-simulacija.mjs moci [broj partija]               ko otvori kutiju s tom moći, koliko često dobije
//   node scripts/ne-ljuti-se-simulacija.mjs vjestina [broj partija]           računar protiv trojice koji biraju nasumice
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const ucitaj = (sta) => server.ssrLoadModule(`/src/games/ne-ljuti-se/logic/${sta}.ts`);
const { TABLE } = await ucitaj('table'), { MOCI } = await ucitaj('moci'), { novaPartija } = await ucitaj('stanje'), { partija, jePitanje } = await ucitaj('pravila'), { odluci, NARAVI } = await ucitaj('racunar');

const seed = () => Math.floor(Math.random() * 2 ** 31), jedan = (l) => l[Math.floor(Math.random() * l.length)];
const nasumice = (p) => (p.vrsta === 'biraj' ? (p.figure.length ? jedan(p.figure) : 'udari') : p.vrsta === 'gdje' ? jedan(p.polja) : p.vrsta === 'koga' ? Math.floor(Math.random() * p.mete.length) : 1 + Math.floor(Math.random() * 6));

/** Odigra jednu partiju; strane iz `slucajni` biraju nasumice, a uz `isti` svi igraju kao četvrti, neutralni. */
function odigraj(opcije, slucajni = [], isti = false) {
  const st = novaPartija({ tabla: 'klasicna', igraju: [0, 1, 2, 3], cilj: 2, kutija: 3, seed: seed(), ...opcije }), tok = partija(st);
  const r = { bacanja: 0, vraceno: 0, udaraca: 0, moci: [], prvi: st.prvi, pobjednik: null };
  for (let odgovor, n = 0; ; n++) {
    const { value: d, done } = tok.next(odgovor);
    if (done) return r;
    if (n > 60000) throw new Error('partija se ne završava');
    if (d.vrsta === 'palo') { r.bacanja++; if (d.kako === 'udarac') r.udaraca++; }
    if (d.vrsta === 'vracena') r.vraceno++;
    if (d.vrsta === 'kutija') r.moci.push([d.strana, d.moc]);
    if (d.vrsta === 'kraj') r.pobjednik = d.strana;
    odgovor = jePitanje(d) ? (slucajni.includes(d.strana) ? nasumice(d) : odluci(st, d, NARAVI[isti ? 3 : d.strana])) : undefined;
  }
}

const prosjek = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
const posto = (l, f) => `${(prosjek(l, (x) => (f(x) ? 1 : 0)) * 100).toFixed(1)} %`;
const [vrsta = 'table', ...ostalo] = process.argv.slice(2);
const broj = Number(ostalo.find((x) => /^\d+$/.test(x)) ?? 2000);
const mnogo = (...a) => Array.from({ length: broj }, () => odigraj(...a));

if (vrsta === 'table') {
  const samo = TABLE.filter((t) => ostalo.includes(t.id));
  for (const { id } of samo.length ? samo : TABLE)
    for (const igraju of [[0, 1, 2, 3], [1, 3]])
      for (const cilj of [2, 4])
        for (const kutija of [0, 3, 6]) {
          const l = mnogo({ tabla: id, igraju, cilj, kutija });
          console.log([id, `${igraju.length} igrača`, cilj === 2 ? 'brza' : 'puna', `kutija do ${kutija}`, `bacanja ${prosjek(l, (r) => r.bacanja).toFixed(0)}`, `kutija ${prosjek(l, (r) => r.moci.length).toFixed(1)}`,
            `vraćeno ${prosjek(l, (r) => r.vraceno).toFixed(1)}`, `udaraca ${prosjek(l, (r) => r.udaraca).toFixed(1)}`, `prvi dobije ${posto(l, (r) => r.pobjednik === r.prvi)}`, `po stranama ${igraju.map((s) => posto(l, (r) => r.pobjednik === s)).join(' ')}`].join(' | '));
        }
}
if (vrsta === 'moci') {
  const sve = mnogo({}, [], true).flatMap((r) => r.moci.map(([s, moc]) => ({ moc, dobio: r.pobjednik === s })));
  console.log('ko otvori bilo koju kutiju dobije', posto(sve, (x) => x.dobio));
  for (const m of MOCI) console.log(m.ime.padEnd(17), posto(sve.filter((x) => x.moc === m.id), (x) => x.dobio));
}
if (vrsta === 'vjestina')
  for (const kutija of [0, 3, 6])
    console.log(`kutija do ${kutija}: računar protiv trojice nasumičnih dobije`, posto(mnogo({ cilj: 4, kutija }, [0, 1, 2]), (r) => r.pobjednik === 3));
await server.close();
