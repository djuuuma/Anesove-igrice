/**
 * Mjerenje i prečice za igru „Šalter“, samo za rad na igri (dev server). U konzoli na stranici /salter:
 *
 *   const m = await import('/scripts/salter-mjeri.js');
 *   m.skoci('neum', { otvorenih: 6, nabavka: 5 });   // otvori mjesto kao da je karijera dotle stigla
 *   await m.partija({ sekundi: 120 });               // robot igra i vrati najsporije kadrove
 *   m.vrh('sjednica');                               // sjednica, izbori, koalicija ili kraj
 *   m.kadar();                                       // cijena jednog mirnog kadra (ms), s grafičkom karticom
 *
 * Kadrovi se vrte ručno (`__salter.kadar`), a `readPixels` čeka grafičku karticu, pa broj važi i kad je
 * pregledač skriven. Na telefonu je sve oko 4–8 puta sporije.
 */
const MJESTA = ['vares', 'visoko', 'neum', 'trebinje', 'banja-luka', 'sarajevo'];
const SALTERI = ['pisarnica', 'maticni', 'prijemna', 'komunalni', 'katastar', 'urbanizam', 'nabavke', 'kabinet'];
const NABAVKA = [
  'gumeni-pecat', 'jastucic', 'drugi-printer', 'samomastilni', 'stolice', 'pecat-datum', 'uzmi-broj', 'pecat-obje-ruke',
  'klima', 'mesingani-pecat', 'skeniranje', 'hidraulicni-pecat', 'nova-zgrada', 'fondovi', 'e-uprava',
];

/** Upiše zapis i ponovo učita stranicu. `otvorenih` šaltera (1–8), prvih `nabavka` stvari, `km` u kasi. */
export function skoci(mjesto = 'vares', { otvorenih = 1, nabavka = 0, km = 0, zaposlenih = 10, zaradjeno = km, stele = 0, zeleni = false, mandat = 1, vrh = null, karijera = {} } = {}) {
  const prosla = MJESTA.slice(0, MJESTA.indexOf(mjesto));
  const pecati = Object.fromEntries(prosla.map((m) => [m, ['zeleni', 'plavi']]));
  if (zeleni) pecati[mjesto] = ['zeleni'];
  const zapis = {
    pocela: true, vrijeme: Date.now(), tajno: { sjeme: 7, doDogadjaja: 30_000, doTriVerzije: 40_000 },
    stanje: {
      mandat, vrh, mjesto, km, zaradjeno: Math.max(1, zaradjeno), pecata: 40, uputa: 5, nabavka: NABAVKA.slice(0, nabavka), uspjeh: zeleni ? ['zeleni'] : [],
      salteri: Object.fromEntries(SALTERI.map((id, i) => [id, { zaposleni: i < otvorenih ? zaposlenih : 0, sef: null }])),
      karijera: { pecati, stele, poznanici: zeleni ? [...prosla, mjesto] : prosla, ...karijera },
    },
  };
  const upisi = Storage.prototype.setItem;
  for (const k of Object.keys(localStorage)) if (k.startsWith('igrice.salter.v')) localStorage.removeItem(k);
  upisi.call(localStorage, 'igrice.salter.v1.gost', JSON.stringify(zapis));
  // Igra pri gašenju čuva svoje stanje, pa bi pregazila ovo.
  Storage.prototype.setItem = () => {};
  location.reload();
}

/** Vrh mandata: 'sjednica', 'izbori', 'koalicija' ili 'kraj'. `mandat` 2 ima fotelju i koaliciju. Bez faze: Sarajevo s ispunjenim ciljem. */
export function vrh(faza = null, { mandat = 1 } = {}) {
  skoci('sarajevo', {
    otvorenih: 8, nabavka: 12, zaposlenih: 60, zaradjeno: mandat > 1 ? 2e15 : 1e14, km: 1e9, stele: 36, zeleni: true, mandat,
    vrh: faza && { faza }, karijera: { saglasnost: faza === 'izbori' || faza === 'koalicija', ...(mandat > 1 && { prosli: [{}], koalicija: [{ lider: 'hdz', resor: 'katastar' }, { lider: 'sdp', resor: 'nabavke' }] }) },
  });
}

const cekajGpu = (gl) => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
const zaokruzi = (x) => Math.round(x * 10) / 10;

/** Prosjek jednog mirnog kadra (ms). */
export function kadar(koliko = 120) {
  const { scena, kadar: k } = window.__salter;
  const gl = scena.rn.getContext();
  for (let i = 0; i < 5; i++) k(1 / 60);
  cekajGpu(gl);
  const t = performance.now();
  for (let i = 0; i < koliko; i++) k(1 / 60);
  cekajGpu(gl);
  return { ms: Math.round(((performance.now() - t) / koliko) * 100) / 100, ...scena.statistika() };
}

/**
 * Robot igra: pečatira `pecata` puta u sekundi, kupuje, zapošljava, prihvata događaje i pravila.
 * Vraća najsporije kadrove i šta se tada desilo; `shaderi` > 0 znači da se program pravio usred igre.
 */
export async function partija({ sekundi = 60, pecata = 6, prag = 8, kupuje = true } = {}) {
  const { scena, jezgro: j, kadar: k } = window.__salter;
  const gl = scena.rn.getContext();
  let signali = [];
  const kraj = j.slusaj((s) => signali.push([s.tip, s.id ?? s.salter ?? s.mjesto, s.faza ?? s.sta].filter(Boolean).join(':')));
  const svi = [];
  const sPecatom = [];
  const spori = [];
  let programa = scena.rn.info.programs.length;
  let odPecata = 0;
  for (let n = 0; n < sekundi * 60; n++) {
    signali = [];
    const t = performance.now();
    const s = j.stanje;
    odPecata += pecata / 60;
    if (odPecata >= 1) {
      odPecata -= 1;
      j.izvrsi({ tip: 'pecat' });
    }
    if (s.tinta >= 1) j.izvrsi({ tip: 'tinta' });
    if (s.uputa < 5 && n % 60 === 0) j.izvrsi({ tip: 'uputa' });
    if (s.dogadjaj && n % 20 === 0) j.izvrsi({ tip: 'dogadjaj', izbor: s.dogadjaj.tacan });
    if (s.celnik >= 1) j.izvrsi({ tip: 'celnik' });
    if (n % 45 === 0) {
      const p = s.pravilo;
      if (p.visoko?.ponuda) j.izvrsi({ tip: 'pravilo', mjesto: 'visoko', izbor: 0 });
      p.trebinje?.ladice.forEach((l, i) => l.mnozilac === 4 && j.izvrsi({ tip: 'pravilo', mjesto: 'trebinje', izbor: i }));
      const v = p.sarajevo?.predmet;
      if (v && v.pecata >= v.treba) j.izvrsi({ tip: 'pravilo', mjesto: 'sarajevo', izbor: v.nivo === 'federacija' ? 0 : 1 });
    }
    if (kupuje && n % 30 === 0) {
      const i = j.izracun;
      const stvar = i.nabavka.find((x) => x.moze);
      if (stvar) j.izvrsi({ tip: 'kupi', id: stvar.id });
      const salter = [...SALTERI].reverse().find((id) => i.salteri[id].dostupan && i.salteri[id].x1.moze);
      if (salter) j.izvrsi({ tip: 'zaposli', salter, koliko: 'x1' });
    }
    k(1 / 60);
    cekajGpu(gl);
    const ms = performance.now() - t;
    svi.push(ms);
    if (signali.includes('pecat')) sPecatom.push(ms);
    const sada = scena.rn.info.programs.length;
    if (ms > prag || sada > programa) spori.push({ s: zaokruzi(n / 60), ms: zaokruzi(ms), shaderi: Math.max(0, sada - programa), sta: [...new Set(signali)].join(' ') });
    programa = sada;
    if (n % 120 === 0) await new Promise((r) => setTimeout(r));
  }
  kraj();
  const dio = (a, d) => zaokruzi([...a].sort((x, y) => x - y)[Math.floor(a.length * d)] ?? 0);
  return {
    kadrova: svi.length, medijan: dio(svi, 0.5), p95: dio(svi, 0.95), najgori: dio(svi, 0.9999), pecatMedijan: dio(sPecatom, 0.5), pecatP95: dio(sPecatom, 0.95),
    otvorenih: j.izracun.otvorenih, napredak: zaokruzi(j.izracun.napredak * 100), spori: spori.sort((a, b) => b.ms - a.ms).slice(0, 40),
  };
}
