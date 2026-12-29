// Čuvari čaršije: mape iz stvarnih ulica (OpenStreetMap).
//
//   node scripts/build_cuvari_carsije_mape.mjs
//     Iz sačuvanih OSM podataka (scripts/data/cuvari-carsije/<id>-osm.json) i zadanih tačaka
//     (scripts/data/cuvari-carsije/mape.json) napravi mape u src/games/cuvari-carsije/maps/<id>.ts
//     i njihov popis za meni (maps/popis.ts, istim redom kao u mape.json).
//     Mapa koja ne prođe provjere ruši skriptu i ne upisuje se.
//
//   node scripts/build_cuvari_carsije_mape.mjs --preuzmi [id]
//     Prvo ponovo preuzme OSM podatke (Overpass API) za sve mape ili samo za jednu.
//
//   node scripts/build_cuvari_carsije_mape.mjs --pregled mockups/cuvari-carsije-mape.html
//     Uz mape napravi i 3D pregled svih mapa (three.js s CDN-a, za pregled u pregledniku).
//
// Mape se ne mijenjaju ručno. Podaci: © OpenStreetMap contributors (ODbL).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'scripts/data/cuvari-carsije');
const outDir = path.join(root, 'src/games/cuvari-carsije/maps');
const arg = (name) => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const CONFIG = JSON.parse(fs.readFileSync(path.join(dataDir, 'mape.json'), 'utf8')).mape;

// ---------- pravila mapa (iste provjere su i u maps.test.ts) ----------
export const PW = 10; // širina puta (m)
const RIJEKA_W = 24; // širina Miljacke (m)
const MAX_VIDLJIVO = [130, 175]; // najveći vidljivi dio (m), bilo kako okrenut
const KORAK = 2; // mreža slobodnog tla (m)
const TORANJ_R = 6; // poluprečnik tornja (m)
const MIN_MJESTA = 14; // najmanje mjesta za toranj uz put
const DZEP_KORAK = 22; // razmak trgova za tornjeve uz put (m)
const ZAOBLJENJE = 7; // poluprečnik luka na uglovima puta (m)
const KORAK_PUTA = 2; // razmak tačaka puta (m)

// ---------- preuzimanje ----------
const EP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
function upit([s, w, n, e]) {
  const b = `${s},${w},${n},${e}`;
  return `[out:json][timeout:120];
(
  way["highway"](${b});
  way["building"](${b});
  way["waterway"="river"](${b});
  way["natural"="water"](${b});
  relation["natural"="water"](${b});
  way["railway"="tram"](${b});
  nwr["historic"](${b});
  nwr["memorial"](${b});
  nwr["amenity"~"place_of_worship|fountain|grave_yard"](${b});
  nwr["landuse"~"cemetery|grass"](${b});
  nwr["leisure"="park"](${b});
  node["natural"="tree"](${b});
);
out geom tags;`;
}
async function preuzmi(m) {
  let wait = 2000;
  for (let round = 0; round < 4; round++) for (const ep of EP) {
    try {
      const r = await fetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(upit(m.bbox)), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'cuvari-carsije-mape/1.0' } });
      const t = await r.text();
      if (r.ok && t.trim().startsWith('{')) { fs.writeFileSync(path.join(dataDir, `${m.id}-osm.json`), t); console.log(`${m.id}: preuzeto ${Math.round(t.length / 1024)} KB`); return; }
      console.log(`${m.id}: ${ep} → ${r.status}`);
    } catch (err) { console.log(`${m.id}: ${ep} → ${err.message}`); }
    await new Promise((res) => setTimeout(res, wait)); wait = Math.min(wait * 2, 20000);
  }
  throw new Error(`${m.id}: OSM podaci nisu preuzeti`);
}

// ---------- geometrija ----------
const f2 = (n) => Math.round(n * 100) / 100;
const hsh = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
const segD = (px, py, [x1, y1], [x2, y2]) => { const vx = x2 - x1, vy = y2 - y1; const l2 = vx * vx + vy * vy || 1; let u = ((px - x1) * vx + (py - y1) * vy) / l2; u = Math.max(0, Math.min(1, u)); return Math.hypot(px - (x1 + u * vx), py - (y1 + u * vy)); };
const lineD = (x, z, pts) => { let m = 1e9; for (let i = 1; i < pts.length; i++) m = Math.min(m, segD(x, z, pts[i - 1], pts[i])); return m; };
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; } return a / 2; };
const cumLen = (pts) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; };
function obb(p) {
  let best = null;
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; const l = Math.hypot(x2 - x1, z2 - z1); if (l < 0.5) continue;
    const ux = (x2 - x1) / l, uz = (z2 - z1) / l, vx = -uz, vz = ux;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, z] of p) { const a = x * ux + z * uz, b = x * vx + z * vz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const ar = (a1 - a0) * (b1 - b0);
    if (!best || ar < best.ar) best = { ar, ux, uz, a0, a1, b0, b1 };
  }
  let { ux, uz, a0, a1, b0, b1 } = best; let ha = (a1 - a0) / 2, hb = (b1 - b0) / 2;
  const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2; const cx = ca * ux + cb * -uz, cz = ca * uz + cb * ux;
  if (hb > ha) { [ha, hb] = [hb, ha]; [ux, uz] = [-uz, ux]; }
  return { ar: best.ar, r: [f2(cx), f2(cz), f2(ux), f2(uz), f2(ha), f2(hb)] };
}
/** Uglovi izlomljene linije zamijene se kružnim lukom poluprečnika r (manjim ako su dijelovi kratki). */
function zaobli(Q, r) {
  const out = [Q[0]];
  for (let i = 1; i + 1 < Q.length; i++) {
    const [ax, az] = Q[i - 1], [bx, bz] = Q[i], [cx, cz] = Q[i + 1];
    const l1 = Math.hypot(ax - bx, az - bz), l2 = Math.hypot(cx - bx, cz - bz);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    const u1 = [(ax - bx) / l1, (az - bz) / l1], u2 = [(cx - bx) / l2, (cz - bz) / l2];
    const th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))); // unutrašnji ugao
    if (th > Math.PI - 0.03) { out.push(Q[i]); continue; }
    const t = Math.min(r / Math.tan(th / 2), l1 / 2, l2 / 2), rr = t * Math.tan(th / 2);
    const bl = Math.hypot(u1[0] + u2[0], u1[1] + u2[1]) || 1, bis = [(u1[0] + u2[0]) / bl, (u1[1] + u2[1]) / bl], dc = rr / Math.sin(th / 2);
    const C = [bx + bis[0] * dc, bz + bis[1] * dc], T1 = [bx + u1[0] * t, bz + u1[1] * t], T2 = [bx + u2[0] * t, bz + u2[1] * t];
    const a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]); let da = Math.atan2(T2[1] - C[1], T2[0] - C[0]) - a1;
    while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const n = Math.max(2, Math.ceil(Math.abs(da) * rr));
    for (let k = 0; k <= n; k++) out.push([C[0] + rr * Math.cos(a1 + (da * k) / n), C[1] + rr * Math.sin(a1 + (da * k) / n)]);
  }
  out.push(Q[Q.length - 1]);
  return out;
}
/** Tačke duž linije na jednakom razmaku (posljednja je kraj linije). */
function ravnomjerno(pts, step) {
  const c = cumLen(pts), L = c[c.length - 1], n = Math.max(1, Math.round(L / step)), out = [];
  let i = 1;
  for (let k = 0; k <= n; k++) {
    const s = (L * k) / n; while (i < pts.length - 1 && c[i] < s) i++;
    const sl = c[i] - c[i - 1] || 1, u = Math.max(0, Math.min(1, (s - c[i - 1]) / sl));
    out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]);
  }
  return out;
}
function dijkstra(adj, s, t) {
  const dist = new Map([[s, 0]]), prev = new Map(), done = new Set(), h = [[0, s]];
  const push = (it) => { h.push(it); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
  while (h.length) { const [dd, u] = pop(); if (done.has(u)) continue; done.add(u); if (u === t) break; for (const [v, w] of adj.get(u) || []) { const nd = dd + w; if (nd < (dist.get(v) ?? 1e18)) { dist.set(v, nd); prev.set(v, u); push([nd, v]); } } }
  if (s !== t && !prev.has(t)) throw new Error('nema puta između zadanih tačaka');
  const p = [t]; while (p[0] !== s) p.unshift(prev.get(p[0])); return p;
}
const RATNO = /199[2-6]|opsad|siege|masakr|massacre|genocid|šehid|sehid|zločin|zlocin|ubijen|killed|granat|shelling|markale/i;
const jeRatniSpomenik = (t) => /sarajevo_rose|war_memorial/i.test(t.memorial || '') || RATNO.test([t.name, t['name:en'], t.inscription, t.description].filter(Boolean).join(' ')) || (/cemetery|grave_yard/.test(t.landuse || t.amenity || '') && /šehid/i.test(t.name || ''));
const centarOf = (e) => e.lat != null ? e : e.center ? e.center : e.bounds ? { lat: (e.bounds.minlat + e.bounds.maxlat) / 2, lon: (e.bounds.minlon + e.bounds.maxlon) / 2 } : null;

// ---------- jedna mapa ----------
function napravi(m) {
  const d = JSON.parse(fs.readFileSync(path.join(dataDir, `${m.id}-osm.json`), 'utf8'));
  const [lat0, lon0] = m.centar;
  const kx = Math.cos((lat0 * Math.PI) / 180) * 111320, ky = 110540;
  const L = (p) => [(p.lon - lon0) * kx, (p.lat - lat0) * ky]; // x istok, y sjever
  const key = (p) => p.lat.toFixed(7) + ',' + p.lon.toFixed(7);

  // mreža ulica (stepenice ne, staze skuplje)
  const nodes = new Map(), adj = new Map();
  const ways = [], blds = [], rivers = [], groblja = [], spomenici = [], znam = [];
  for (const e of d.elements) {
    const t = e.tags || {}, g = e.geometry;
    if (t.memorial || t.historic === 'memorial' || /cemetery|grave_yard/.test(t.landuse || t.amenity || '')) {
      const c = centarOf(e); if (c && jeRatniSpomenik(t)) spomenici.push({ p: L(c), ime: t.name || t.memorial || 'spomenik' });
      if (/cemetery|grave_yard/.test(t.landuse || t.amenity || '') && g && g.length > 2) groblja.push(g.map(L));
    }
    for (const z of m.znamenitosti || []) if (t.name === z.ime && !t.highway) { const c = centarOf(e); if (c) znam.push({ ...z, p: L(c) }); }
    if (!g) continue;
    if (t.building) { blds.push({ p: g.map(L), lv: +t['building:levels'] || 0, h: parseFloat(t.height) || 0, vrsta: ['mosque', 'church', 'cathedral', 'chapel', 'synagogue'].includes(t.building) ? t.building : t.amenity === 'place_of_worship' ? 'worship' : null }); continue; }
    if (t.waterway === 'river') { rivers.push(g.map(L)); continue; }
    if (!t.highway || t.highway === 'steps' || t.highway === 'construction' || t.highway === 'proposed') continue;
    ways.push({ p: g.map(L), hw: t.highway, most: !!t.bridge && t.bridge !== 'no' });
    const k = { footway: 1.6, path: 1.8, cycleway: 1.6, service: 1.3, track: 2 }[t.highway] || 1;
    for (let i = 0; i < g.length; i++) {
      const id = key(g[i]); nodes.set(id, L(g[i]));
      if (i) { const a = key(g[i - 1]); const [x1, y1] = nodes.get(a), [x2, y2] = nodes.get(id); const w = Math.hypot(x2 - x1, y2 - y1) * k; (adj.get(a) || adj.set(a, []).get(a)).push([id, w]); (adj.get(id) || adj.set(id, []).get(id)).push([a, w]); }
    }
  }
  const nearestNode = ([x, y]) => { let b, bd = 1e9; for (const [k, [nx, ny]] of nodes) { if (!adj.has(k)) continue; const dd = Math.hypot(nx - x, ny - y); if (dd < bd) { bd = dd; b = k; } } if (bd > 25) throw new Error(`${m.id}: tačka [${x}, ${y}] je ${Math.round(bd)} m od najbliže ulice`); return b; };

  // putevi: najkraći put kroz zadane tačke, zaglađen, s jezgrom (vidljivi dio)
  const putevi = m.putevi.map((pc) => {
    let route = [];
    for (let i = 0; i + 1 < pc.tacke.length; i++) { const seg = dijkstra(adj, nearestNode(pc.tacke[i]), nearestNode(pc.tacke[i + 1])); route.push(...(i ? seg.slice(1) : seg)); }
    // bez šiljaka: kad zadana tačka padne na sporednu ulicu, put ode do nje i vrati se istim putem
    for (let changed = true; changed;) { changed = false; for (let i = 1; i + 1 < route.length; i++) if (route[i - 1] === route[i + 1]) { route.splice(i, 2); changed = true; break; } }
    route = route.map((k) => nodes.get(k));
    // pojednostavi (Douglas–Peucker, 1.5 m): sitni cik-cak između susjednih OSM linija nestane, uglovi ostanu
    const rdp = (pts, eps) => { if (pts.length < 3) return pts; let bi = 0, bd = 0; for (let i = 1; i < pts.length - 1; i++) { const dd = segD(pts[i][0], pts[i][1], pts[0], pts[pts.length - 1]); if (dd > bd) { bd = dd; bi = i; } } return bd <= eps ? [pts[0], pts[pts.length - 1]] : [...rdp(pts.slice(0, bi + 1), eps).slice(0, -1), ...rdp(pts.slice(bi), eps)]; };
    // pa zaobli uglove lukom (poluprečnik ZAOBLJENJE, manji samo kad su dijelovi kratki) i
    // razmjesti tačke ravnomjerno svaka KORAK_PUTA m: ivice puta se ne prelamaju, prikaz je čist
    const dense = ravnomjerno(zaobli(rdp(route, 1.5), ZAOBLJENJE), KORAK_PUTA);
    const near = (wp) => { let bi = 0, bd = 1e9; dense.forEach(([x, y], i) => { const dd = Math.hypot(x - wp[0], y - wp[1]); if (dd < bd) { bd = dd; bi = i; } }); return bi; };
    return { pts: dense, i0: near(pc.tacke[1]), i1: near(pc.tacke[pc.tacke.length - 2]), opis: pc.opis };
  });

  // okretanje za uspravan ekran: vidljivi dijelovi što krupnije, početak gore
  const ASP = 390 / 566;
  const cores = putevi.map((p) => p.pts.slice(p.i0, p.i1 + 1));
  let best = null;
  for (let a = 0; a < 360; a += 2) {
    const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    const T = ([x, y]) => [x * c - y * s, -(x * s + y * c)];
    const all = cores.flat().map(T);
    const startZ = cores.reduce((acc, p) => acc + T(p[0])[1], 0) / cores.length, endZ = cores.reduce((acc, p) => acc + T(p[p.length - 1])[1], 0) / cores.length;
    if (startZ > endZ + 1) continue;
    const xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
    const w = Math.max(...xs) - Math.min(...xs) + 24, h = Math.max(...zs) - Math.min(...zs) + 24;
    const sc = Math.min(ASP / w, 1 / h);
    if (!best || sc > best.sc + 1e-9) best = { a, c, s, sc, cx: (Math.max(...xs) + Math.min(...xs)) / 2, cz: (Math.max(...zs) + Math.min(...zs)) / 2 };
  }
  const G = ([x, y]) => [x * best.c - y * best.s - best.cx, -(x * best.s + y * best.c) - best.cz];
  const P = putevi.map((p) => ({ ...p, pts: p.pts.map(G) }));
  const allPath = P.map((p) => p.pts);
  const pathD = (x, z) => Math.min(...allPath.map((pts) => lineD(x, z, pts)));
  const corePts = P.flatMap((p) => p.pts.slice(p.i0, p.i1 + 1));
  const V = { minx: Math.min(...corePts.map((p) => p[0])) - 4, maxx: Math.max(...corePts.map((p) => p[0])) + 4, minz: Math.min(...corePts.map((p) => p[1])) - 4, maxz: Math.max(...corePts.map((p) => p[1])) + 4 };
  const inV = (x, z, mg = 0) => x > V.minx - mg && x < V.maxx + mg && z > V.minz - mg && z < V.maxz + mg;

  // rijeka i mostovi
  const rijeka = rivers.map((r) => r.map(G)).filter((r) => r.some(([x, z]) => inV(x, z, 120)));
  const rijekaD = (x, z) => rijeka.length ? Math.min(...rijeka.map((r) => lineD(x, z, r))) : 1e9;
  const mostWays = ways.filter((w) => w.most).map((w) => w.p.map(G));
  const putevi2 = P.map((p) => {
    const c = cumLen(p.pts);
    const mostovi = []; let od = null;
    p.pts.forEach(([x, z], i) => {
      const naVodi = rijekaD(x, z) < RIJEKA_W / 2 + 1;
      if (naVodi && od === null) od = c[i];
      if ((!naVodi || i === p.pts.length - 1) && od !== null) { mostovi.push([f2(od), f2(c[i])]); od = null; }
    });
    return { tacke: p.pts.map(([x, z]) => [f2(x), f2(z)]), jezgro: [f2(c[p.i0]), f2(c[p.i1])], mostovi, opis: p.opis, duzina: c[c.length - 1] };
  });

  // znamenitosti (stvarno mjesto; Sebilj se pomjeri s puta ako treba)
  const znamenitosti = [];
  for (const z of m.znamenitosti || []) {
    const hit = znam.find((q) => q.k === z.k && q.ime === z.ime);
    if (!hit) throw new Error(`${m.id}: znamenitost „${z.ime}“ nije nađena u OSM podacima`);
    let [x, zz] = G(hit.p);
    for (let i = 0; i < 60 && z.r > 0 && pathD(x, zz) < PW / 2 + z.r + 0.6; i++) {
      let bi = null, bd = 1e9; for (const pts of allPath) for (let j = 1; j < pts.length; j++) { const dd = segD(x, zz, pts[j - 1], pts[j]); if (dd < bd) { bd = dd; bi = [pts[j - 1], pts[j]]; } }
      const [[ax, az], [bx, bz]] = bi; const l = Math.hypot(bx - ax, bz - az) || 1; let nx = -(bz - az) / l, nz = (bx - ax) / l; if ((x - ax) * nx + (zz - az) * nz < 0) { nx = -nx; nz = -nz; }
      x += nx * 0.6; zz += nz * 0.6;
    }
    znamenitosti.push({ k: z.k, naziv: z.ime, x: f2(x), z: f2(zz), r: z.r });
  }

  // trgovi za tornjeve: svakih DZEP_KORAK m vidljivog puta, naizmjenično lijevo i desno, sklone se
  // manje zgrade oko tačke uz put (plan §7: zgrade uz put se prorijede). Ne na rijeci ni na drugom putu.
  const dzepovi = [];
  const DZEP_OFF = PW / 2 + TORANJ_R + 1;
  for (const p of P) {
    const c = cumLen(p.pts);
    for (let s = c[p.i0] + 10, i = 0; s < c[p.i1] - 4; s += DZEP_KORAK, i++) {
      let k = 1; while (k < p.pts.length - 1 && c[k] < s) k++;
      const [x1, z1] = p.pts[k - 1], [x2, z2] = p.pts[k]; const sl = Math.hypot(x2 - x1, z2 - z1) || 1;
      for (const side of i % 2 ? [1, -1] : [-1, 1]) {
        const x = x1 - ((z2 - z1) / sl) * DZEP_OFF * side, z = z1 + ((x2 - x1) / sl) * DZEP_OFF * side;
        if (rijekaD(x, z) < RIJEKA_W / 2 + TORANJ_R || pathD(x, z) < DZEP_OFF - 0.5 || !inV(x, z) || dzepovi.some(([a, b]) => Math.hypot(a - x, b - z) < TORANJ_R * 2.2)) continue;
        dzepovi.push([x, z]); break;
      }
    }
  }
  const polyD = (x, z, p) => (inPoly(x, z, p) ? 0 : Math.min(...p.map((q, i) => segD(x, z, p[(i + p.length - 1) % p.length], q))));

  // zgrade: sve oko vidljivog dijela, osim onih na putu, rijeci, trgovima i znamenitostima s poluprečnikom
  const zgrade = [];
  // dodiruje li obris put (ivice svaki metar, i put unutar obrisa)
  const blizuPuta = (q) => allPath.some((pts) => pts.some(([x, z]) => inPoly(x, z, q))) || q.some((a, i) => { const b = q[(i + 1) % q.length]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let k = 0; k <= n; k++) if (pathD(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n) < PW / 2 + 0.8) return true; return false; });
  // bogomolje se ne uklanjaju: ako put (širi od stvarne ulice) zahvati obris, zgrada se malo pomjeri
  // od puta i smanji koliko treba (najveća veličina koja stane, pa najmanji pomak)
  const bogomolje = new Map();
  for (const b of blds) {
    if (!b.vrsta) continue;
    const p = b.p.map(G); if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop();
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
    if (p.length < 3 || !inV(cx, cz, 75)) continue;
    if (!blizuPuta(p)) { bogomolje.set(b, p); continue; }
    const pomaci = []; for (let dz = -8; dz <= 8; dz += 2) for (let dx = -8; dx <= 8; dx += 2) pomaci.push([dx, dz]);
    pomaci.sort((a, c) => Math.hypot(...a) - Math.hypot(...c));
    let fit = null;
    for (let f = 1; f >= 0.4 && !fit; f -= 0.04) for (const [dx, dz] of pomaci) { const q = p.map(([x, z]) => [cx + dx + (x - cx) * f, cz + dz + (z - cz) * f]); if (!blizuPuta(q)) { fit = q; break; } }
    if (fit) bogomolje.set(b, fit);
  }
  const bogP = [...bogomolje.values()];
  for (const b of blds) {
    let p = b.p.map(G); if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop();
    if (p.length < 3) continue;
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
    if (!inV(cx, cz, 75)) continue;
    if (b.vrsta) {
      if (!bogomolje.has(b)) continue;
      p = bogomolje.get(b);
    } else {
      if (pathD(cx, cz) < PW / 2 + 2.5 || p.some(([x, z]) => pathD(x, z) < PW / 2 + 0.8)) continue;
      if (allPath.some((pts) => pts.some(([x, z]) => inPoly(x, z, p)))) continue;
      if (bogP.some((q) => p.some(([x, z]) => inPoly(x, z, q)) || q.some(([x, z]) => inPoly(x, z, p)))) continue;
    }
    if (p.some(([x, z]) => rijekaD(x, z) < RIJEKA_W / 2)) continue;
    if (znamenitosti.some((t) => t.r > 0 && (p.some(([x, z]) => Math.hypot(x - t.x, z - t.z) < t.r + 1.2) || inPoly(t.x, t.z, p)))) continue;
    const A = Math.abs(area(p)); if (A < 6) continue;
    if (!b.vrsta && A < 900 && dzepovi.some(([x, z]) => polyD(x, z, p) < TORANJ_R + 1.5)) continue;
    const o = obb(p);
    let lv = b.lv || (A < 90 ? 1 : A < 260 ? 2 : 3);
    if (pathD(cx, cz) < 30 && !b.lv) lv = Math.min(lv, 2); // čaršija je niska
    const h = b.h || 4.2 + (lv - 1) * 3.1;
    const z = { p: p.map(([x, zz]) => [f2(x), f2(zz)]), h: f2(h), spratova: lv, krov: A / o.ar > 0.8 && !b.vrsta ? o.r : null };
    if (b.vrsta) z.vrsta = b.vrsta;
    zgrade.push(z);
  }

  // ulice
  const SW = { primary: 9, secondary: 8, secondary_link: 7, tertiary: 7, residential: 6, unclassified: 6, service: 5, pedestrian: 5, living_street: 5, footway: 2.6, path: 2, cycleway: 2.5 };
  const ulice = ways.filter((w) => w.p.some((q) => inV(...G(q), 80))).map((w) => { const u = { p: w.p.map(G).map(([x, z]) => [f2(x), f2(z)]), w: SW[w.hw] || 4 }; if (w.most) u.most = true; return u; });

  // spomenici: na mapi ih ne smije biti, osim kad je korisnik izričito dozvolio (plan §2)
  const blizu = spomenici.map((s) => { const [x, z] = G(s.p); return { ...s, x, z, put: pathD(x, z) }; }).filter((s) => inV(s.x, s.z, 15) || s.put < 20);

  // fenjeri uz put (samo vidljivi dio, naizmjenično lijevo-desno)
  const fenjeri = [];
  for (const p of putevi2) {
    const c = cumLen(p.tacke);
    const at = (dd, off) => { let i = 1; while (i < p.tacke.length - 1 && c[i] < dd) i++; const [x1, z1] = p.tacke[i - 1], [x2, z2] = p.tacke[i]; const sl = c[i] - c[i - 1] || 1; const u = (dd - c[i - 1]) / sl; const dx = (x2 - x1) / sl, dz = (z2 - z1) / sl; return [x1 + (x2 - x1) * u - dz * off, z1 + (z2 - z1) * u + dx * off]; };
    for (let s = p.jezgro[0] + 6, i = 0; s < p.jezgro[1]; s += 24, i++) {
      const [x, z] = at(s, (i % 2 ? 1 : -1) * (PW / 2 + 1.3));
      if (zgrade.some((b) => inPoly(x, z, b.p)) || pathD(x, z) < PW / 2 + 0.6 || rijekaD(x, z) < RIJEKA_W / 2 + 1 || fenjeri.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < 10)) continue;
      fenjeri.push([f2(x), f2(z)]);
    }
  }

  // drveće na slobodnim mjestima (rijetko)
  const drvece = [];
  let ti = 0;
  for (let z = V.minz - 60; z < V.maxz + 60; z += 10) for (let x = V.minx - 50; x < V.maxx + 50; x += 10) {
    ti++; const jx = x + (hsh(ti) - 0.5) * 5, jz = z + (hsh(ti + 7) - 0.5) * 5;
    if (hsh(ti + 3) > 0.3) continue;
    if (pathD(jx, jz) < PW / 2 + 5 || rijekaD(jx, jz) < RIJEKA_W / 2 + 2) continue;
    if (znamenitosti.some((t) => Math.hypot(t.x - jx, t.z - jz) < Math.max(t.r, 4) + 3)) continue;
    if (dzepovi.some(([x, z]) => Math.hypot(x - jx, z - jz) < TORANJ_R + 1.5)) continue;
    if (zgrade.some((b) => inPoly(jx, jz, b.p) || b.p.some(([px, pz]) => Math.hypot(px - jx, pz - jz) < 2.2))) continue;
    if (ulice.some(({ p, w }) => p.some((q, i) => i && segD(jx, jz, p[i - 1], q) < w / 2 + 1.5))) continue;
    drvece.push([f2(jx), f2(jz), f2(0.8 + hsh(ti + 11) * 0.5)]);
  }

  // slobodno tlo za tornjeve: mreža 2 m preko vidljivog dijela ('.' slobodno, '#' zauzeto)
  const gr = groblja.map((g) => g.map(G));
  const x0 = Math.floor(V.minx / KORAK) * KORAK, z0 = Math.floor(V.minz / KORAK) * KORAK;
  const sirina = Math.ceil((V.maxx - x0) / KORAK), visina = Math.ceil((V.maxz - z0) / KORAK);
  const slobodnoTlo = (x, z) => !(pathD(x, z) < PW / 2 + 0.8 || rijekaD(x, z) < RIJEKA_W / 2 + 0.5 || zgrade.some((b) => inPoly(x, z, b.p)) || gr.some((g) => inPoly(x, z, g)) || znamenitosti.some((t) => Math.hypot(t.x - x, t.z - z) < Math.max(t.r, 0) + 0.8) || drvece.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 1.6) || blizu.some((s) => Math.hypot(s.x - x, s.z - z) < 4));
  const redovi = [];
  for (let j = 0; j < visina; j++) { let row = ''; for (let i = 0; i < sirina; i++) row += slobodnoTlo(x0 + (i + 0.5) * KORAK, z0 + (j + 0.5) * KORAK) ? '.' : '#'; redovi.push(row); }

  // koliko tornjeva stane uz put (pohlepno, bez preklapanja)
  const free = (i, j) => j >= 0 && j < visina && i >= 0 && i < sirina && redovi[j][i] === '.';
  const rc = Math.ceil(TORANJ_R / KORAK);
  const mjesta = [];
  for (let j = 0; j < visina; j++) for (let i = 0; i < sirina; i++) {
    const x = x0 + (i + 0.5) * KORAK, z = z0 + (j + 0.5) * KORAK;
    if (pathD(x, z) > 28) continue;
    let ok = true; for (let dj = -rc; dj <= rc && ok; dj++) for (let di = -rc; di <= rc && ok; di++) if (di * di + dj * dj <= rc * rc && !free(i + di, j + dj)) ok = false;
    if (ok && mjesta.every(([mx, mz]) => Math.hypot(mx - x, mz - z) >= TORANJ_R * 2)) mjesta.push([x, z]);
  }

  // ---------- provjere ----------
  const greske = [];
  const vw = V.maxx - V.minx, vh = V.maxz - V.minz;
  if (vw > MAX_VIDLJIVO[0] || vh > MAX_VIDLJIVO[1]) greske.push(`vidljivi dio je ${Math.round(vw)} × ${Math.round(vh)} m (najviše ${MAX_VIDLJIVO.join(' × ')})`);
  for (const [k, p] of putevi2.entries()) {
    for (let i = 1; i < p.tacke.length; i++) if (Math.hypot(p.tacke[i][0] - p.tacke[i - 1][0], p.tacke[i][1] - p.tacke[i - 1][1]) > 6) { greske.push(`put ${k + 1} ima rupu kod tačke ${i}`); break; }
    if (inV(...p.tacke[0])) greske.push(`put ${k + 1} počinje na ekranu`);
    if (inV(...p.tacke[p.tacke.length - 1])) greske.push(`put ${k + 1} završava na ekranu`);
    for (const [a, b] of p.mostovi) { const mid = (a + b) / 2; const c = cumLen(p.tacke); let i = 1; while (i < c.length - 1 && c[i] < mid) i++; const [x, z] = p.tacke[i]; if (!mostWays.some((w) => lineD(x, z, w) < 8)) greske.push(`put ${k + 1} prelazi rijeku bez mosta (${Math.round(mid)} m)`); }
  }
  if (m.pravila.includes('rijeka') && putevi2.reduce((n, p) => n + p.mostovi.length, 0) < 2) greske.push('put mora bar dvaput preći rijeku');
  if (m.pravila.includes('dva-ulaza')) {
    if (putevi2.length !== 2) greske.push('mapa s dva ulaza mora imati dva puta');
    else { const [a, b] = putevi2.map((p) => p.tacke[p.tacke.length - 1]); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1) greske.push('dva ulaza moraju imati isti izlaz'); }
  }
  if (blizu.length && m.spomenici !== 'dozvoljeno') greske.push('spomen-obilježja na mapi: ' + blizu.map((s) => `${s.ime} (${Math.round(s.put)} m od puta)`).join(', '));
  // MREZA=1: ispiše mrežu ('=' put, '~' rijeka, 'T' mjesto za toranj, '#' zauzeto)
  if (process.env.MREZA) console.log(redovi.map((r, j) => r.split('').map((ch, i) => { const x = x0 + (i + 0.5) * KORAK, z = z0 + (j + 0.5) * KORAK; return pathD(x, z) < PW / 2 ? '=' : rijekaD(x, z) < RIJEKA_W / 2 ? '~' : mjesta.some(([mx, mz]) => Math.hypot(mx - x, mz - z) < 1.5) ? 'T' : ch; }).join('')).join('\n'));
  if (mjesta.length < MIN_MJESTA) greske.push(`samo ${mjesta.length} mjesta za toranj uz put (treba ${MIN_MJESTA})`);

  const mapa = {
    id: m.id, naziv: m.naziv, cetvrt: m.cetvrt, pravila: m.pravila, izvor: '© OpenStreetMap contributors (ODbL)',
    sirinaPuta: PW, sirinaRijeke: RIJEKA_W, sjever: [f2(-best.s), f2(-best.c)],
    vidljivo: { minx: f2(V.minx), maxx: f2(V.maxx), minz: f2(V.minz), maxz: f2(V.maxz) },
    putevi: putevi2.map(({ tacke, jezgro, mostovi, opis }) => ({ opis, tacke, jezgro, mostovi })),
    zgrade, ulice, rijeka: rijeka.map((r) => r.map(([x, z]) => [f2(x), f2(z)])),
    drvece, fenjeri, znamenitosti,
    slobodno: { korak: KORAK, x0, z0, sirina, visina, redovi },
  };
  return { mapa, greske, izvjestaj: { okret: best.a, vidljivo: `${Math.round(vw)} × ${Math.round(vh)} m`, duzine: putevi2.map((p) => `${Math.round(p.duzina)} m (vidljivo ${Math.round(p.jezgro[1] - p.jezgro[0])} m)`), mostova: putevi2.reduce((n, p) => n + p.mostovi.length, 0), zgrada: zgrade.length, mjesta: mjesta.length, spomenici: blizu.map((s) => `${s.ime} ${Math.round(s.put)} m od puta`) } };
}

function tsIzvor(mapa) {
  const j = (v) => JSON.stringify(v);
  const lines = [
    '// GENERISANO: node scripts/build_cuvari_carsije_mape.mjs — ne mijenjati ručno.',
    `// ${mapa.naziv}. Podaci o ulicama i zgradama: ${mapa.izvor}.`,
    "import type { Mapa } from './types';",
    '',
    'export const MAPA: Mapa = {',
    `  id: ${j(mapa.id)}, naziv: ${j(mapa.naziv)}, cetvrt: ${j(mapa.cetvrt)}, pravila: ${j(mapa.pravila)}, izvor: ${j(mapa.izvor)},`,
    `  sirinaPuta: ${mapa.sirinaPuta}, sirinaRijeke: ${mapa.sirinaRijeke}, sjever: ${j(mapa.sjever)},`,
    `  vidljivo: ${j(mapa.vidljivo)},`,
    '  putevi: [',
    ...mapa.putevi.map((p) => `    { opis: ${j(p.opis)}, jezgro: ${j(p.jezgro)}, mostovi: ${j(p.mostovi)},\n      tacke: ${j(p.tacke)} },`),
    '  ],',
    `  znamenitosti: ${j(mapa.znamenitosti)},`,
    '  zgrade: [',
    ...mapa.zgrade.map((z) => `    ${j(z)},`),
    '  ],',
    '  ulice: [',
    ...mapa.ulice.map((u) => `    ${j(u)},`),
    '  ],',
    `  rijeka: ${j(mapa.rijeka)},`,
    `  drvece: ${j(mapa.drvece)},`,
    `  fenjeri: ${j(mapa.fenjeri)},`,
    `  slobodno: { korak: ${mapa.slobodno.korak}, x0: ${mapa.slobodno.x0}, z0: ${mapa.slobodno.z0}, sirina: ${mapa.slobodno.sirina}, visina: ${mapa.slobodno.visina}, redovi: [`,
    ...mapa.slobodno.redovi.map((r) => `    '${r}',`),
    '  ] },',
    '};',
    '',
  ];
  return lines.join('\n');
}

// popis za meni: mapa se učita tek kad zatreba (svaka je poseban paket)
const popisIzvor = (mape) => [
  '// GENERISANO: node scripts/build_cuvari_carsije_mape.mjs — ne mijenjati ručno.',
  "import type { OpisMape } from './types';",
  '',
  'export const POPIS: readonly OpisMape[] = [',
  ...mape.map((m) => `  { id: '${m.id}', naziv: '${m.naziv}', cetvrt: '${m.cetvrt}', pravila: [${m.pravila.map((p) => `'${p}'`).join(', ')}], ucitaj: () => import('./${m.id}') },`),
  '];',
  '',
].join('\n');

// ---------- pokretanje ----------
const samo = typeof arg('--preuzmi') === 'string' ? arg('--preuzmi') : null;
if (arg('--preuzmi')) for (const m of CONFIG) if (!samo || m.id === samo) await preuzmi(m);

fs.mkdirSync(outDir, { recursive: true });
const gotove = [];
let pad = false;
for (const m of CONFIG) {
  const { mapa, greske, izvjestaj } = napravi(m);
  console.log(`\n${m.naziv} (${m.id})`, izvjestaj);
  if (greske.length) { pad = true; console.log('  GREŠKE:\n   - ' + greske.join('\n   - ')); continue; }
  fs.writeFileSync(path.join(outDir, `${m.id}.ts`), tsIzvor(mapa));
  gotove.push(mapa);
  console.log(`  upisano: src/games/cuvari-carsije/maps/${m.id}.ts`);
}
const pregled = arg('--pregled');
if (typeof pregled === 'string' && gotove.length) {
  const { napraviPregled } = await import('./cuvari-carsije/pregled-mapa.mjs');
  napraviPregled(gotove, path.join(root, pregled), root);
  console.log(`\npregled: ${pregled}`);
}
if (pad) { console.error('\nNeke mape nisu prošle provjere.'); process.exit(1); }
fs.writeFileSync(path.join(outDir, 'popis.ts'), popisIzvor(CONFIG));
console.log('\nupisano: src/games/cuvari-carsije/maps/popis.ts');
