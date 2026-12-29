// Vodovod: proba za plan (docs/plan-vodovod.md). Pravi table s tačno jednim rješenjem; napravila je nivoe u
// mockups/vodovod.html. Igra još ne postoji, pa ovo ništa ne upisuje u src/.
//
//   node scripts/build_vodovod.mjs            pet nivoa iz prijedloga
//   node scripts/build_vodovod.mjs --proba    osam postavki po 20 tabli: jedno rješenje, bez pogađanja, broj poteza
//
// Tabla je razapinjuće stablo na mreži. Bitovi pločice: 1 gore, 2 desno, 4 dolje, 8 lijevo.
export const D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const okreni = (m, k) => { for (let i = 0; i < (k & 3); i++) m = ((m << 1) & 15) | (m >> 3); return m; };
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const orj = (m) => [...new Set([0, 1, 2, 3].map((k) => okreni(m, k)))];
const sus = (c, r, i, d) => { const x = (i % c) + D[d][0], y = Math.floor(i / c) + D[d][1]; return x < 0 || y < 0 || x >= c || y >= r ? -1 : y * c + x; };
export function brojRjesenja(n, max = 2, granica = 200000) { const { c, r, m, iz, zak = [] } = n, N = c * r; let naslo = 0, cv = 0;
  const dom = m.map((x, i) => (x ? (zak.includes(i) ? [x] : orj(x)) : [0]));
  const suzi = (dm) => { let prom = true; while (prom) { prom = false; for (let i = 0; i < N; i++) for (let d = 0; d < 4; d++) { const j = sus(c, r, i, d); let moze = 0; if (j < 0) moze = 1; else for (const x of dm[j]) moze |= x >> ((d + 2) & 3) & 1 ? 2 : 1; const f = dm[i].filter((x) => moze & (x >> d & 1 ? 2 : 1)); if (!f.length) return false; if (f.length < dm[i].length) { dm[i] = f; prom = true; } } } return true; };
  const dobro = (dm) => { const boja = Array(N).fill(-1); for (const [s, t] of iz) { const q = [s]; if (boja[s] >= 0) return false; boja[s] = t; while (q.length) { const i = q.pop(); for (let d = 0; d < 4; d++) if (dm[i][0] >> d & 1) { const j = sus(c, r, i, d); if (boja[j] < 0) { boja[j] = t; q.push(j); } else if (boja[j] !== t) return false; } } }
    for (let i = 0; i < N; i++) if (m[i] && boja[i] < 0) return false; if (n.list) for (const [i, t] of n.list) if (boja[i] !== t) return false; return true; };
  const idi = (dm) => { if (++cv > granica) { naslo = max; return; } if (naslo >= max || !suzi(dm)) return; let naj = -1; for (let i = 0; i < N; i++) if (dm[i].length > 1 && (naj < 0 || dm[i].length < dm[naj].length)) naj = i; if (naj < 0) { if (dobro(dm)) naslo++; return; } for (const x of dm[naj]) { const k = dm.map((y) => y); k[naj] = [x]; idi(k); if (naslo >= max) return; } };
  idi(dom); return [naslo, cv]; }
export function napravi({ c, r, kuce = 0, dva = false, zak = 0, seme }) { const R = rng(seme), N = c * r;
  for (let pok = 0; pok < 4000; pok++) { const m = Array(N).fill(0), kuca = new Set(); let g = 0; while (kuca.size < kuce && g++ < 200) { const i = Math.floor(R() * N); if ([0, 1, 2, 3].some((d) => kuca.has(sus(c, r, i, d)))) continue; kuca.add(i); }
    const start = [...Array(N).keys()].find((i) => !kuca.has(i)), un = new Set([start]), rub = [start]; // rastući + dubinski, da ima i dugih grana
    while (rub.length) { const k = R() < 0.62 ? rub.length - 1 : Math.floor(R() * rub.length), i = rub[k]; const st = [0, 1, 2, 3].filter((d) => { const j = sus(c, r, i, d); return j >= 0 && !kuca.has(j) && !un.has(j); }); const deg = [0, 1, 2, 3].filter((d) => m[i] >> d & 1).length; if (!st.length || deg >= 3) { rub.splice(k, 1); continue; } const d = st[Math.floor(R() * st.length)], j = sus(c, r, i, d); m[i] |= 1 << d; m[j] |= 1 << ((d + 2) & 3); un.add(j); rub.push(j); }
    if (un.size !== N - kuca.size) continue; const st = (i) => [0, 1, 2, 3].filter((d) => m[i] >> d & 1).length; let iz, list = null;
    const skup = (s) => { const v = new Set([s]), q = [s]; while (q.length) { const i = q.pop(); for (let d = 0; d < 4; d++) if (m[i] >> d & 1) { const j = sus(c, r, i, d); if (!v.has(j)) { v.add(j); q.push(j); } } } return v; };
    if (dva) { let ok = false; for (let g2 = 0; g2 < 60 && !ok; g2++) { const i = Math.floor(R() * N), d = Math.floor(R() * 4); if (!(m[i] >> d & 1)) continue; const j = sus(c, r, i, d); m[i] ^= 1 << d; m[j] ^= 1 << ((d + 2) & 3); const a = skup(i), b = skup(j); if (Math.min(a.size, b.size) >= (N - kuca.size) * 0.36 && m[i] && m[j]) { const uz = (s) => { const l = [...s].filter((x) => st(x) >= 2); return l[Math.floor(R() * l.length)]; }; const [mali, vel] = a.size < b.size ? [a, b] : [b, a]; const s1 = uz(vel), s2 = uz(mali); if (s1 === undefined || s2 === undefined) break; iz = [[s1, 0], [s2, 1]]; list = [...Array(N).keys()].filter((x) => m[x] && st(x) === 1).map((x) => [x, mali.has(x) ? 1 : 0]); ok = true; } else { m[i] ^= 1 << d; m[j] ^= 1 << ((d + 2) & 3); } } if (!ok) continue; }
    else { const l = [...Array(N).keys()].filter((i) => st(i) >= 2); iz = [[l[Math.floor(R() * l.length)], 0]]; }
    const n = { c, r, m, iz, list, zak: [] }; const [b, cv] = brojRjesenja(n); if (b !== 1) continue; const slob = [...Array(N).keys()].filter((i) => m[i] && ![5, 10].includes(m[i]) && !iz.some((x) => x[0] === i)); while (n.zak.length < zak) { const i = slob[Math.floor(R() * slob.length)]; if (!n.zak.includes(i)) n.zak.push(i); }
    n.rot = m.map((x, i) => { if (!x || n.zak.includes(i)) return 0; const k = R() < 0.12 ? 0 : 1 + Math.floor(R() * 3); return k; }); n.min = m.filter((x, i) => x && okreni(x, n.rot[i]) !== x).length; n.cv = cv; n.pok = pok; n.listova = m.filter((x) => x && [1, 2, 4, 8].includes(x)).length; return n; } return null; }
if (process.argv.includes('--proba')) {
  const G = [['Kovači', { c: 4, r: 5, kuce: 1 }], ['Bistrik', { c: 5, r: 6, kuce: 2 }], ['Vratnik', { c: 5, r: 7, kuce: 2, zak: 4 }], ['Ilidža', { c: 5, r: 7, kuce: 2, dva: true }], ['Ilidža, velika', { c: 6, r: 8, kuce: 3, dva: true }], ['Mejtaš', { c: 6, r: 8, kuce: 3 }], ['Trebević', { c: 7, r: 9, kuce: 4, zak: 5 }], ['Trebević, topla voda', { c: 7, r: 9, kuce: 4, zak: 5, dva: true }]];
  for (const [ime, o] of G) {
    const l = Array.from({ length: 20 }, (_, i) => napravi({ ...o, seme: (i + 1) * 7919 })).filter(Boolean), p = l.map((x) => x.min);
    console.log(`${ime} ${o.c}×${o.r}: nađeno ${l.length} od 20, bez pogađanja ${l.filter((x) => x.cv === 1).length}, poteza ${Math.min(...p)}–${Math.max(...p)}`);
  }
} else if (process.argv[1].endsWith('build_vodovod.mjs')) { const sp = [['Kovači', { c: 4, r: 5, kuce: 1, seme: 11 }], ['Bistrik', { c: 5, r: 7, kuce: 2, seme: 5 }], ['Vratnik', { c: 5, r: 7, kuce: 2, zak: 4, seme: 23 }], ['Mejtaš', { c: 6, r: 8, kuce: 3, seme: 8 }], ['Ilidža', { c: 5, r: 7, kuce: 2, dva: true, seme: 41 }]];
  for (const [ime, o] of sp) { const t = Date.now(), n = napravi(o); if (!n) { console.log(ime, 'nema'); continue; } console.error(ime, 'česmi', n.listova, 'najmanje', n.min, 'čvorova', n.cv, 'pokušaja', n.pok, Date.now() - t, 'ms');
    console.log(`  { ime: '${ime}', c: ${n.c}, m: '${n.m.map((x) => x.toString(16)).join('')}', rot: '${n.rot.join('')}', iz: ${JSON.stringify(n.iz)}${n.zak.length ? ', zak: ' + JSON.stringify(n.zak) : ''}${n.list ? ', topla: ' + JSON.stringify(n.list.filter((x) => x[1]).map((x) => x[0])) : ''} },`); } }
