// Simulacija igre „Ne ljuti se“: računar igra hiljade partija pravilima iz mockups/ne-ljuti-se.html.
//   node scripts/ne-ljuti-se-simulacija.mjs table [klasicna|jezero|bjelasnica|cilim] [broj partija]
//   node scripts/ne-ljuti-se-simulacija.mjs moci [broj partija]
//   node scripts/ne-ljuti-se-simulacija.mjs vjestina [broj partija]
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../mockups/ne-ljuti-se.html', import.meta.url), 'utf8');
const pravila = html.match(/\/\*PRAVILA\*\/([\s\S]*?)\/\*KRAJ PRAVILA\*\//)[1];
const { TABLE, MOCI, poceti, partija, racunar } = new Function(`${pravila};return { TABLE, MOCI, poceti, partija, racunar }`)();
const PITANJA = ['figura', 'namjesti', 'gdje', 'koga'];
const jedan = (l) => l[Math.floor(Math.random() * l.length)];

/** Odigra jednu partiju; igrači iz `slucajni` biraju nasumice. */
function odigraj(tabla, opcije, slucajni = []) {
  const st = poceti(tabla, opcije);
  const prvi = jedan(st.igra);
  const tok = partija(st, prvi);
  const r = { bacanja: 0, vraceno: 0, udaraca: 0, moci: [], prvi, pobjednik: null };
  for (let odgovor, n = 0; ; n++) {
    const { value: e, done } = tok.next(odgovor);
    if (done) return r;
    if (n > 60000) throw new Error('partija se ne završava');
    odgovor = undefined;
    if (['baci', 'saka', 'okreni'].includes(e.t)) r.bacanja++;
    if (e.t === 'saka') r.udaraca++;
    if (e.t === 'vrati') r.vraceno++;
    if (e.t === 'kutija') r.moci.push([e.p, e.moc]);
    if (e.t === 'kraj') r.pobjednik = e.p;
    for (const q of st.igra) {
      const naTabli = st.f[q].filter((k) => k >= 0);
      if (new Set(naTabli).size !== naTabli.length) throw new Error(`dvije figure na istom polju: ${JSON.stringify(e)}`);
    }
    if (!PITANJA.includes(e.t)) continue;
    if (!slucajni.includes(e.p)) odgovor = racunar(st, e);
    else odgovor = e.t === 'namjesti' ? jedan([1, 2, 3, 4, 5, 6]) : e.opcije.length ? jedan(e.opcije) : 'saka';
  }
}

const prosjek = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
const posto = (l, f) => `${(prosjek(l, (x) => (f(x) ? 1 : 0)) * 100).toFixed(1)} %`;
const [vrsta = 'table', ...ostalo] = process.argv.slice(2);
const broj = Number(ostalo.find((x) => /^\d+$/.test(x)) ?? 2000);

if (vrsta === 'table') {
  const samo = ostalo.find((x) => TABLE[x]);
  for (const tabla of samo ? [samo] : Object.keys(TABLE))
    for (const [igraca, igra] of [[4, [0, 1, 2, 3]], [2, [1, 3]]])
      for (const cilj of [2, 4])
        for (const kutija of [0, 3, 6]) {
          const l = Array.from({ length: broj }, () => odigraj(tabla, { igra, cilj, kutija }));
          console.log([tabla, `${igraca} igrača`, cilj === 2 ? 'brza' : 'puna', `kutija do ${kutija}`, `bacanja ${prosjek(l, (r) => r.bacanja).toFixed(0)}`, `kutija ${prosjek(l, (r) => r.moci.length).toFixed(1)}`,
            `vraćeno ${prosjek(l, (r) => r.vraceno).toFixed(1)}`, `udaraca ${prosjek(l, (r) => r.udaraca).toFixed(1)}`, `prvi dobije ${posto(l, (r) => r.pobjednik === r.prvi)}`].join(' | '));
        }
}
if (vrsta === 'moci') {
  const l = Array.from({ length: broj }, () => odigraj('klasicna', { cilj: 2, kutija: 3 }));
  const sve = l.flatMap((r) => r.moci.map(([p, moc]) => ({ moc, dobio: r.pobjednik === p })));
  console.log('ko otvori bilo koju kutiju dobije', posto(sve, (x) => x.dobio));
  for (const m of MOCI) console.log(m.ime.padEnd(17), posto(sve.filter((x) => x.moc === m.id), (x) => x.dobio));
}
if (vrsta === 'vjestina')
  for (const kutija of [0, 3, 6])
    console.log(`kutija do ${kutija}: računar protiv trojice nasumičnih dobije`, posto(Array.from({ length: broj }, () => odigraj('klasicna', { cilj: 4, kutija }, [0, 1, 2])), (r) => r.pobjednik === 3));
