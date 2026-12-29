// Klikeri: novi izbor od 40 izazova (četiri dvorišta po deset).
//
//   node scripts/build_klikeri.mjs [--seed 1] [--sekundi 50] [--dvoriste skola] [--upisi]
//     Slaže nivoe iz šablona, a svaki odigraju dva igrača kroz fiziku igre. „Običan“ zamisli desetak udaraca, uzme
//     najbolji i izvede ga nepreciznom rukom (±1,4°, ±6 % snage): po njemu je par (uspije mu bar u trećini pokušaja)
//     i ukupan broj udaraca (dovoljan mu je bar u dvije trećine). „Vješt“ pretraži sve uglove i ruka mu je mirna: on
//     dokazuje da su tri zvjezdice dostižne. Nivo koji riješi i nasumično gađanje se odbacuje.
//     Ispiše izbor; tek uz --upisi zapiše src/games/klikeri/levels/izazovi.ts i rjesenja.ts (rješenja su za test).
//     Bez --dvoriste radi sva četiri odjednom, svako u svom procesu.
//
// OBJAVLJENI NIVOI SE NE MIJENJAJU: za njih važe upisane zvjezdice igrača.

import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (ime, inace) => { const i = process.argv.indexOf(ime); return i < 0 ? inace : process.argv[i + 1]; };
const DVORISTA = ['skola', 'garaze', 'park', 'carsija'], PO = 10;
const samo = arg('--dvoriste', null);

/** Deset ravnomjerno po težini, ali da se isti raspored i isti dodatak dvorišta što manje ponavljaju. */
function izaberi(dobri) {
  dobri.sort((a, b) => a.tezina - b.tezina);
  const izbor = [], uzeto = {};
  for (let i = 0; i < PO; i++) {
    const cilj = (i / (PO - 1)) * (dobri.length - 1), kazna = (d) => (uzeto[d.sablon] ?? 0) * 0.07 + (uzeto['s' + d.sklop] ?? 0) * 0.12 + (izbor.at(-1)?.sablon === d.sablon ? 0.1 : 0);
    const n = dobri.map((d, j) => [Math.abs(j - cilj) + kazna(d) * dobri.length, d]).filter(([, d]) => !izbor.includes(d)).sort((a, b) => a[0] - b[0])[0]?.[1];
    if (!n) break;
    izbor.push(n);
    for (const k of [n.sablon, 's' + n.sklop]) uzeto[k] = (uzeto[k] ?? 0) + 1;
  }
  return izbor.sort((a, b) => a.tezina - b.tezina);
}

if (!samo) {
  // garaže i park daju malo dobrih nivoa, pa dobiju više vremena; radi ih onoliko odjednom koliko ima jezgri
  const sekundi = Number(arg('--sekundi', '50')), seed = Number(arg('--seed', '1'));
  const poslovi = [['garaze', 0, 0.5], ['garaze', 1, 0.5], ['park', 0, 0.5], ['park', 1, 0.5], ['garaze', 2, 0.45], ['park', 2, 0.45], ['skola', 0, 0.2], ['carsija', 0, 0.3]];
  const dobri = Object.fromEntries(DVORISTA.map((d) => [d, []])), isprobano = {};
  const radi = async () => {
    for (let p = poslovi.shift(); p; p = poslovi.shift()) {
      const [d, i, udio] = p, o = await new Promise((ok, ne) => {
        const dijete = spawn(process.execPath, [fileURLToPath(import.meta.url), '--dvoriste', d, '--seed', String(seed * 10 + i), '--sekundi', String(sekundi * udio)], { cwd: root });
        let van = '';
        dijete.stdout.on('data', (x) => (van += x)); dijete.stderr.pipe(process.stderr);
        dijete.on('close', (k) => (k ? ne(new Error(`${d}: izlaz ${k}`)) : ok(JSON.parse(van))));
      });
      dobri[d].push(...o.dobri); isprobano[d] = (isprobano[d] ?? 0) + o.isprobano;
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, radi));
  const nivoi = DVORISTA.flatMap((d) => {
    const izbor = izaberi(dobri[d]);
    console.log(`${d}: isprobano ${isprobano[d]}, dobrih ${dobri[d].length}\n${izbor.map((n) => `  ${n.sablon.padEnd(9)} sklop ${n.sklop}  par ${n.nivo.par}  običan ${(n.obican * 100).toFixed(0)}% → ${(n.prolaz * 100).toFixed(0)}%  vješt ${(n.vjest * 100).toFixed(0)}%  nasumce ${(n.nasumce * 100).toFixed(0)}%  klikera ${n.nivo.klikeri.length}${n.nivo.crni ? ' + ' + n.nivo.crni.length + ' crna' : ''}`).join('\n')}`);
    return izbor;
  });
  if (nivoi.length !== 40) { console.error(`Ima ih ${nivoi.length}, treba 40: povećaj --sekundi.`); process.exit(1); }
  if (process.argv.includes('--upisi')) {
    const izvor = (n) => `  ${JSON.stringify(n.nivo).replace(/"(\w+)":/g, '$1: ').replace(/"/g, "'").replace(/,/g, ', ').replace(/^\{/, '{ ').replace(/\}$/, ' }')},`;
    const kraj = (niz) => DVORISTA.map((d, i) => `  // ${d}\n${niz.slice(i * PO, (i + 1) * PO).join('\n')}`).join('\n');
    writeFileSync(join(root, 'src/games/klikeri/levels/izazovi.ts'), `import type { Nivo } from '../logic/izazov';

/**
 * 40 izazova, po deset u dvorištu. Napravila ih je skripta scripts/build_klikeri.mjs.
 * Objavljeni nivoi se ne mijenjaju: za njih važe upisane zvjezdice.
 */
export const IZAZOVI: readonly Nivo[] = [
${kraj(nivoi.map(izvor))}
];
`);
    writeFileSync(join(root, 'src/games/klikeri/levels/rjesenja.ts'), `/** Zapisano rješenje svakog izazova za par udaraca: [dx, dy, jačina]. Samo za test, ne ulazi u aplikaciju. */
export const RJESENJA: readonly (readonly (readonly [number, number, number])[])[] = [
${kraj(nivoi.map((n) => `  ${JSON.stringify(n.rjesenje).replace(/,/g, ', ')},`))}
];
`);
    console.log('Upisano.');
  }
  process.exit(0);
}

const server = await createServer({
  root, configFile: false, appType: 'custom', logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
const { doKraja } = await server.ssrLoadModule('/src/games/klikeri/logic/fizika.ts');
const { noviIzazov, tijelaIzazova, udariIzazov, zavrsiUdaracIzazova } = await server.ssrLoadModule('/src/games/klikeri/logic/izazov.ts');
const { Rng } = await server.ssrLoadModule('/src/lib/rng.ts');
const rng = new Rng(Number(arg('--seed', '1')) * 1000 + DVORISTA.indexOf(samo));
const od = (a, b) => a + rng.next() * (b - a), cio = (a, b) => Math.round(od(a, b)), jedan = (niz) => niz[rng.int(niz.length)];

// ---------- šabloni ----------
const polar = (k, ugao, d) => [Math.round(k[0] + Math.cos(ugao) * d), Math.round(k[1] + Math.sin(ugao) * d)];
const red = (k, n, ugao, razmak, pomak = 0) => Array.from({ length: n }, (_, i) => polar([k[0] + Math.cos(ugao + Math.PI / 2) * pomak, k[1] + Math.sin(ugao + Math.PI / 2) * pomak], ugao, (i - (n - 1) / 2) * razmak));
const prsten = (k, n, d, a0 = -Math.PI / 2) => Array.from({ length: n }, (_, i) => polar(k, a0 + (i / n) * Math.PI * 2, d));
const krugovi = () => [195, cio(150, 185), cio(92, 140)];
const RASPOREDI = {
  jedan: (k) => [polar(k, od(0, 6.28), od(0, k[2] * 0.55))],
  par: (k) => red(k, 2, od(0, 3.14), od(36, k[2] * 1.1)),
  red: (k) => red(k, cio(3, 4), jedan([0, 0.5, -0.5, 1.57]), od(35, 48), od(-20, 20)),
  trougao: (k) => prsten(k, 3, od(22, k[2] * 0.6), jedan([-Math.PI / 2, Math.PI / 2])),
  romb: (k) => prsten(k, 4, od(28, k[2] * 0.65), jedan([0, Math.PI / 4])),
  krug: (k) => prsten(k, cio(5, 6), od(40, k[2] * 0.62)),
  slovoV: (k) => [polar(k, Math.PI / 2, 10), ...[1, 2].flatMap((i) => [[k[0] - 27 * i, k[1] + 10 - 26 * i], [k[0] + 27 * i, k[1] + 10 - 26 * i]].map((q) => q.map(Math.round)))],
};
const BROJEVI = { jedan: 1, par: 2, red: 4, trougao: 3, romb: 4, krug: 6, slovoV: 5 };
const zidCrta = (x1, y1, x2, y2, r = 7) => [Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2), r];

/** `t` je 0–1: koliko je daleko u dvorištu (teže). */
function slozi(t) {
  const krug = krugovi(), moj = [cio(80, 310), 474];
  if (rng.next() < 0.5) moj[0] = 195;
  const dozvoljeni = Object.keys(RASPOREDI).filter((s) => BROJEVI[s] <= 1.5 + t * 6 && BROJEVI[s] >= 0.5 + t * 2);
  const sablon = jedan(dozvoljeni), n = { dvoriste: samo, krug, moj, klikeri: RASPOREDI[sablon](krug), par: 1 };
  const [kx, ky, kr] = krug;
  let sklop = 0;
  const biraj = (niz) => niz[(sklop = rng.int(niz.length))]();
  if (rng.next() < (samo === 'skola' ? t * 0.8 - 0.1 : t * 0.45)) n.crni = rng.next() < 0.6 ? [[kx, ky]] : red(krug, 2, 0, od(60, kr));
  if (samo === 'garaze') {
    const dno = ky + kr;
    const s = jedan([-1, 1]), strana = (k) => zidCrta(kx + k * (kr + 26), ky - kr * 0.8, kx + k * (kr + 26), dno + 30), krov = zidCrta(kx - kr * od(0.5, 0.8), ky - kr - 22, kx + kr * od(0.5, 0.8), ky - kr - 22);
    n.zidovi = biraj([
      () => [strana(s)],
      () => [strana(-1), strana(1)],
      () => [krov],
      () => [krov, strana(s)],
      // prepreka ispred kruga, i zid sa strane od kojeg se može obići
      () => { const x = moj[0] + od(-30, 30), d = od(28, 52); return [zidCrta(x - d, dno + 48, x + d, dno + 48)]; },
      () => { const x = (moj[0] + kx) / 2, d = od(30, 60); return [zidCrta(x - d, dno + 50, x + d, dno + 50), strana(s)]; },
      // kosi zid uz krug
      () => [zidCrta(kx + s * (kr + 30), ky + kr * 0.1, kx + s * kr * 0.55, dno + 34)],
      () => [zidCrta(kx + s * (kr + 30), ky - kr * 0.1, kx + s * kr * 0.55, ky - kr - 34)],
      // zid kroz krug
      () => [zidCrta(kx + s * od(12, 34), ky + kr * od(0.05, 0.4), kx + s * od(12, 34), ky - kr * od(0.5, 0.8), 6)],
      () => [zidCrta(kx - kr * 0.4, ky + od(-10, 24), kx + kr * 0.4, ky + od(-10, 24), 6)],
    ]);
  }
  if (samo === 'park') {
    const p = (x, y, r) => [Math.round(x), Math.round(y), Math.round(r)], dno = ky + kr;
    n.trava = biraj([
      () => [p(kx, dno + 58, od(34, 50)), p(kx + jedan([-1, 1]) * od(40, 58), dno + 64, od(26, 38))],
      () => { const s = jedan([-1, 1]); return [p(kx + s * kr * 0.75, ky, od(40, 60)), p(kx + s * kr * 0.8, ky + 50, od(30, 44))]; },
      () => [p(kx, ky, od(34, kr * 0.5))],
      () => [p(kx - kr * 0.9, ky, od(34, 50)), p(kx + kr * 0.9, ky, od(34, 50))],
      () => [p(kx + od(-40, 40), ky - kr, od(46, 66)), p(kx + od(-90, 90), ky - kr + 6, od(34, 50))],
    ]);
  }
  if (samo === 'carsija') {
    const s = jedan([-1, 1]);
    n.nagib = biraj([() => [s * cio(110, 230), 0], () => [s * cio(90, 170), cio(60, 130)], () => [0, cio(120, 220)], () => [s * cio(110, 200), -cio(60, 120)]]);
    if (t > 0.5 && rng.next() < 0.4) n.zidovi = [zidCrta(kx - s * (kr + 26), ky - kr * 0.7, kx - s * (kr + 26), ky + kr * 0.7)];
  }
  return { sablon, sklop, nivo: n };
}

// ---------- je li raspored uopšte moguć ----------
function ispravan({ krug, moj, klikeri, crni = [], zidovi = [] }) {
  const svi = [...klikeri, ...crni], [kx, ky, kr] = krug;
  if (kx - kr < 12 || kx + kr > 378 || ky - kr < 8) return false;
  if (svi.some(([x, y]) => Math.hypot(x - kx, y - ky) > kr - 20)) return false;
  for (let i = 0; i < svi.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(svi[i][0] - svi[j][0], svi[i][1] - svi[j][1]) < 33.5) return false;
  for (const [x1, y1, x2, y2, r] of zidovi) {
    if (Math.min(x1, x2) < 10 || Math.max(x1, x2) > 380) return false;
    for (const [x, y, q] of [...svi.map((m) => [...m, 16]), [...moj, 18.5]]) {
      const L = (x2 - x1) ** 2 + (y2 - y1) ** 2, t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / L));
      if (Math.hypot(x - x1 - (x2 - x1) * t, y - y1 - (y2 - y1) * t) < q + r + 4) return false;
    }
  }
  return true;
}

// ---------- igrači ----------
const kopija = (s) => ({ ...s, klikeri: s.klikeri.map((m) => ({ ...m })), crni: s.crni.map((m) => ({ ...m })), moj: { ...s.moj } });
const udarac = (ugao, jacina) => ({ dx: +Math.cos(ugao).toFixed(4), dy: +Math.sin(ugao).toFixed(4), jacina: +jacina.toFixed(3) });
function odigraj(s, u) { udariIzazov(s, u); doKraja(tijelaIzazova(s), s.nivo); return zavrsiUdaracIzazova(s).length; }
/** Ocjena udarca: izbijeni − crni; ostavljeni blizu ivice vrijede malo. */
function ocijeni(s, u) {
  const k = kopija(s), n = odigraj(k, u);
  if (k.kraj === 'crni') return -3;
  let blizu = 0;
  for (const m of k.klikeri) if (!m.van) blizu += Math.hypot(m.x - k.nivo.krug[0], m.y - k.nivo.krug[1]) / k.nivo.krug[2];
  return n + 0.12 * blizu / Math.max(1, k.klikeri.length) + (k.kraj === 'uspjeh' ? 0.5 : 0);
}
const UGLOVA = 75, KORAK_UGLA = 0.034, SNAGE = [0.45, 0.62, 0.8, 1];
function najbolji(s) {
  const o = [];
  for (let i = 0; i < UGLOVA; i++) for (const j of SNAGE) { const a = -Math.PI / 2 + (i - (UGLOVA - 1) / 2) * KORAK_UGLA; o.push([ocijeni(s, udarac(a, j)), a, j]); }
  o.sort((a, b) => b[0] - a[0]);
  // od šest najboljih uzmi onaj koji najbolje podnosi nepreciznu ruku
  let naj = null;
  for (const [, a, j] of o.slice(0, 6)) for (const da of [-0.012, 0, 0.012]) {
    let v = 0;
    for (const db of [-0.01, 0, 0.01]) for (const dj of [-0.03, 0.02]) v += ocijeni(s, udarac(a + da + db, Math.min(1, j + dj)));
    if (!naj || v > naj[0]) naj = [v, a + da, j];
  }
  return naj;
}
const RUKA = 0.012, POKUSAJA = 24;
/** Najbolji od desetak zamišljenih udaraca u nasumične klikere (šire kad zid, trava ili nizbrdica skreću), pa neprecizna ruka. */
function obican(nivo) {
  const s = noviIzazov({ ...nivo, par: 6 }), sirina = samo === 'skola' ? 0.8 : 1.5, zamisli = samo === 'garaze' ? 20 : 12;
  while (!s.kraj) {
    const cilj = s.klikeri.filter((k) => !k.van);
    let naj = null;
    for (let i = 0; i < zamisli; i++) {
      const m = jedan(cilj), dx = m.x - s.moj.x, dy = m.y - s.moj.y, a = samo === 'garaze' && i % 2 ? od(-2.7, -0.44) : Math.atan2(dy, dx) + Math.asin(Math.min(1, 34.5 / Math.hypot(dx, dy))) * od(-sirina, sirina), j = od(0.4, 1), v = ocijeni(s, udarac(a, j));
      if (!naj || v > naj[0]) naj = [v, a, j];
    }
    odigraj(s, udarac(naj[1] + od(-0.025, 0.025), Math.min(1, naj[2] + od(-0.06, 0.06))));
  }
  return s.kraj === 'uspjeh' ? s.udaraca : 99;
}
/** Vješt igrač u najviše `par` udaraca: udio uspjeha i jedno rješenje. */
function vjest(nivo) {
  const prvi = najbolji(noviIzazov(nivo));
  let uspjeha = 0, rjesenje = null;
  for (let p = 0; p < 5; p++) {
    const s = noviIzazov(nivo), udarci = [];
    while (!s.kraj && s.udaraca < nivo.par) {
      const [, a, j] = s.udaraca ? najbolji(s) : prvi, u = udarac(a + od(-RUKA, RUKA), Math.min(1, j + od(-0.03, 0.03)));
      udarci.push([u.dx, u.dy, u.jacina]); odigraj(s, u);
    }
    if (s.kraj === 'uspjeh') { uspjeha++; rjesenje ??= udarci; }
  }
  return { vjest: uspjeha / 5, rjesenje };
}
/** Gađa pravo u nasumičan kliker nasumičnom snagom. */
function nasumce(nivo) {
  let u = 0;
  for (let p = 0; p < 60; p++) {
    const s = noviIzazov(nivo);
    while (!s.kraj && s.udaraca < nivo.par) { const m = jedan(s.klikeri.filter((k) => !k.van)); odigraj(s, udarac(Math.atan2(m.y - s.moj.y, m.x - s.moj.x) + od(-0.06, 0.06), od(0.4, 1))); }
    if (s.kraj === 'uspjeh') u++;
  }
  return u / 60;
}

const dobri = [], kraj = Date.now() + Number(arg('--sekundi', '50')) * 1000;
let isprobano = 0;
while (Date.now() < kraj) {
  const t = rng.next(), { sablon, sklop, nivo } = slozi(t);
  if (!ispravan(nivo)) continue;
  isprobano++;
  const brojevi = [];
  for (let i = 0; i < POKUSAJA && !(i === 6 && brojevi.every((x) => x > 6)); i++) brojevi.push(obican(nivo));
  const udio = (n, niz = brojevi) => niz.filter((x) => x <= n).length / niz.length;
  const par = [1, 2, 3, 4, 5].find((n) => udio(n) >= 1 / 3);
  if (!par || udio(par + 2) < 0.67) continue;
  nivo.par = par;
  const sreca = nasumce(nivo);
  if (sreca > (samo === 'skola' ? 0.6 : 0.3)) continue;
  const v = { ...vjest(nivo), obican: udio(par), prolaz: udio(par + 2) };
  if (v.vjest < 0.6) continue;
  // dodatak dvorišta mora nešto značiti: bez njega isto rješenje ne prođe, ili je nivo običnom igraču osjetno lakši
  if (samo !== 'skola') {
    const prazan = { ...nivo, zidovi: undefined, trava: undefined, nagib: undefined }, bez = noviIzazov(prazan);
    for (const [dx, dy, jacina] of v.rjesenje) if (!bez.kraj) odigraj(bez, { dx, dy, jacina });
    if (bez.kraj === 'uspjeh' && udio(par, Array.from({ length: POKUSAJA }, () => obican(prazan))) < v.obican + 0.2) continue;
  }
  const tezina = par * 0.7 + (1 - v.obican) * 2 + (1 - v.prolaz) * 3 + (0.6 - sreca) + (nivo.crni ? 0.4 : 0);
  dobri.push({ sablon, sklop, nivo, ...v, nasumce: sreca, tezina });
}
console.log(JSON.stringify({ isprobano, dobri }));
await server.close();
