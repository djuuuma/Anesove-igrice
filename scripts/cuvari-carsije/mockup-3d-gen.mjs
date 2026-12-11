// Podaci za 3D mockup „Čuvari čaršije“: stvarna Baščaršija iz OSM-a → JSON + HTML.
// node scripts/cuvari-carsije/mockup-3d-gen.mjs scripts/data/cuvari-carsije/bascarsija-osm.json node_modules/@fontsource-variable/baloo-2 scripts/cuvari-carsije/mockup-3d-scene.js mockups/cuvari-carsije-3d.html
import fs from 'node:fs';
import path from 'node:path';

const [, , dataPath, fontDir, scenePath, outPath] = process.argv;
const d = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const lat0 = 43.85972, lon0 = 18.43122; // Sebilj
const kx = Math.cos((lat0 * Math.PI) / 180) * 111320, ky = 110540;
const L = (p) => [(p.lon - lon0) * kx, (p.lat - lat0) * ky]; // x istok, y sjever (m)
const key = (p) => p.lat.toFixed(7) + ',' + p.lon.toFixed(7);

const nodes = new Map(), adj = new Map();
const ways = [], blds = [], rivers = [];
for (const e of d.elements) {
  const t = e.tags || {}, g = e.geometry;
  if (!g) continue;
  if (t.building) { blds.push({ p: g.map(L), lv: +t['building:levels'] || 0, h: parseFloat(t.height) || 0 }); continue; }
  if (t.waterway === 'river') { rivers.push(g.map(L)); continue; }
  if (!t.highway) continue;
  ways.push({ p: g.map(L), hw: t.highway });
  for (let i = 0; i < g.length; i++) {
    const k = key(g[i]); nodes.set(k, L(g[i]));
    if (i) {
      const a = key(g[i - 1]); const [x1, y1] = nodes.get(a), [x2, y2] = nodes.get(k); const w = Math.hypot(x2 - x1, y2 - y1);
      (adj.get(a) || adj.set(a, []).get(a)).push([k, w]); (adj.get(k) || adj.set(k, []).get(k)).push([a, w]);
    }
  }
}
const nearest = ([x, y]) => { let b, bd = 1e9; for (const [k, [nx, ny]] of nodes) { const dd = Math.hypot(nx - x, ny - y); if (dd < bd && adj.has(k)) { bd = dd; b = k; } } return b; };
function dijkstra(s, t) {
  const dist = new Map([[s, 0]]), prev = new Map(), done = new Set(); const h = [[0, s]];
  const push = (it) => { h.push(it); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
  while (h.length) { const [dd, u] = pop(); if (done.has(u)) continue; done.add(u); if (u === t) break; for (const [v, w] of adj.get(u) || []) { const nd = dd + w; if (nd < (dist.get(v) ?? 1e18)) { dist.set(v, nd); prev.set(v, u); push([nd, v]); } } }
  if (s !== t && !prev.has(t)) throw new Error('nema puta');
  const p = [t]; while (p[0] !== s) p.unshift(prev.get(p[0])); return p;
}
// Sagrdžije → Baščaršija (Sebilj) → Luledžina → Oprkanj → Bravadžiluk → Kazandžiluk → Ćulhan → Sarači
const WP = [[14, 95], [9, 52], [-4, -5], [68, -22], [72, -83], [36, -81], [-15, -39], [-53, -26], [-66, -28], [-100, -31]];
let route = [];
for (let i = 0; i + 1 < WP.length; i++) { const seg = dijkstra(nearest(WP[i]), nearest(WP[i + 1])); route.push(...(i ? seg.slice(1) : seg)); }
route = route.map((k) => nodes.get(k));
// pojednostavi i zagladi
const simp = [route[0]]; for (const p of route.slice(1)) { const q = simp[simp.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 2.5) simp.push(p); }
let sm = simp;
for (let it = 0; it < 3; it++) { const o = [sm[0]]; for (let i = 0; i + 1 < sm.length; i++) { const [a, b] = [sm[i], sm[i + 1]]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(sm[sm.length - 1]); sm = o; }
route = sm;
// jezgro puta (ono što stane na ekran); krajevi izlaze van ekrana stvarnim ulicama
const nearIdx = ([x, y]) => { let b = 0, bd = 1e9; route.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; b = i; } }); return b; };
const I1 = nearIdx(WP[1]), I2 = nearIdx(WP[WP.length - 2]);
const core = route.slice(I1, I2 + 1);

// rotacija za uspravan ekran (390 × 566), start gore
const ASP = 390 / 566;
let best;
for (let a = 0; a < 360; a += 2) {
  const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const pts = core.map(([x, y]) => [x * c - y * s, -(x * s + y * c)]);
  if (pts[0][1] > pts[pts.length - 1][1]) continue;
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) + 24, h = Math.max(...zs) - Math.min(...zs) + 24;
  const sc = Math.min(ASP / w, 1 / h);
  if (!best || sc > best.sc) best = { a, c, s, sc, cx: (Math.max(...xs) + Math.min(...xs)) / 2, cz: (Math.max(...zs) + Math.min(...zs)) / 2 };
}
const G = ([x, y]) => [x * best.c - y * best.s - best.cx, -(x * best.s + y * best.c) - best.cz];
const R = route.map(G);
const f = (n) => Math.round(n * 100) / 100;
const PW = 10; // širina puta (m)

const segD = (px, py, [x1, y1], [x2, y2]) => { const vx = x2 - x1, vy = y2 - y1; const l2 = vx * vx + vy * vy || 1; let u = ((px - x1) * vx + (py - y1) * vy) / l2; u = Math.max(0, Math.min(1, u)); return Math.hypot(px - (x1 + u * vx), py - (y1 + u * vy)); };
const rDist = (x, z) => { let m = 1e9; for (let i = 1; i < R.length; i++) m = Math.min(m, segD(x, z, R[i - 1], R[i])); return m; };
const cum = [0]; for (let i = 1; i < R.length; i++) cum.push(cum[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]));
const RL = cum[cum.length - 1];
const C0 = cum[I1], C1 = cum[I2];
const at = (t, off = 0) => atD(C0 + t * (C1 - C0), off);
const atD = (dd, off = 0) => { let i = 1; while (i < R.length - 1 && cum[i] < dd) i++; const [x1, z1] = R[i - 1], [x2, z2] = R[i]; const sl = cum[i] - cum[i - 1] || 1; const u = (dd - cum[i - 1]) / sl; const dx = (x2 - x1) / sl, dz = (z2 - z1) / sl; return [x1 + (x2 - x1) * u - dz * off, z1 + (z2 - z1) * u + dx * off]; };
const inPoly = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const RCore = R.slice(I1, I2 + 1); const xs = RCore.map((p) => p[0]), zs = RCore.map((p) => p[1]);
const B = { minx: Math.min(...xs), maxx: Math.max(...xs), minz: Math.min(...zs), maxz: Math.max(...zs) };
const near = ([x, z], m) => x > B.minx - m && x < B.maxx + m && z > B.minz - m && z < B.maxz + m;

// tornjevi
const towers = [];
const okSpot = (x, z, r) => rDist(x, z) >= PW / 2 + r - 0.5 && towers.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r + 2);
function place(k, t, side, r) {
  for (const dt of [0, 0.02, -0.02, 0.04, -0.04, 0.06, -0.06, 0.08, -0.08]) for (const sd of [side, -side]) {
    const [x, z] = at(t + dt, sd * (PW / 2 + r + 0.6)); if (okSpot(x, z, r)) { towers.push({ k, x: f(x), z: f(z), r }); return; }
  }
}
{ // Sebilj na svom stvarnom mjestu (ili najbliže slobodno)
  let [x, z] = G([0, 0]); const r = 6.6;
  for (let i = 0; i < 40 && rDist(x, z) < PW / 2 + r + 0.6; i++) { let bi = 1, bd = 1e9; for (let j = 1; j < R.length; j++) { const dd = segD(x, z, R[j - 1], R[j]); if (dd < bd) { bd = dd; bi = j; } } const [ax, az] = R[bi - 1], [bx, bz] = R[bi]; const vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz); let nx = -vz / l, nz = vx / l; if ((x - ax) * nx + (z - az) * nz < 0) { nx = -nx; nz = -nz; } x += nx * 0.6; z += nz * 0.6; }
  towers.push({ k: 'sebilj', x: f(x), z: f(z), r, sel: true });
}
place('cevabdzija', 0.12, 1, 6.4);
place('golubar', 0.36, -1, 6.0);
place('suvenirnica', 0.56, 1, 6.6);
place('nana', 0.8, -1, 5.8);

// zgrade
function area(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; } return a / 2; }
function obb(p) {
  let bestR = null;
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; const l = Math.hypot(x2 - x1, z2 - z1); if (l < 0.5) continue;
    const ux = (x2 - x1) / l, uz = (z2 - z1) / l, vx = -uz, vz = ux;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, z] of p) { const a = x * ux + z * uz, b = x * vx + z * vz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const ar = (a1 - a0) * (b1 - b0);
    if (!bestR || ar < bestR.ar) bestR = { ar, ux, uz, vx, vz, a0, a1, b0, b1 };
  }
  let { ux, uz, a0, a1, b0, b1 } = bestR; let ha = (a1 - a0) / 2, hb = (b1 - b0) / 2;
  const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2; const cx = ca * ux + cb * -uz, cz = ca * uz + cb * ux;
  if (hb > ha) { [ha, hb] = [hb, ha]; [ux, uz] = [-uz, ux]; }
  return { ar: bestR.ar, r: [f(cx), f(cz), f(ux), f(uz), f(ha), f(hb)] };
}
const buildings = [];
for (const b of blds) {
  const p = b.p.map(G); if (p.length > 3 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop();
  if (p.length < 3) continue;
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
  if (!near([cx, cz], 75)) continue;
  if (rDist(cx, cz) < PW / 2 + 2.5 || p.some(([x, z]) => rDist(x, z) < PW / 2 + 0.8)) continue;
  let hit = false; for (let s = 0; s < RL && !hit; s += 1.5) { const [x, z] = atD(s); if (inPoly(x, z, p)) hit = true; }
  if (hit) continue;
  if (towers.some((t) => p.some(([x, z]) => Math.hypot(x - t.x, z - t.z) < t.r + 1.2) || inPoly(t.x, t.z, p))) continue;
  const A = Math.abs(area(p)); if (A < 6) continue;
  const o = obb(p);
  let lv = b.lv || (A < 90 ? 1 : A < 260 ? 2 : 3);
  if (rDist(cx, cz) < 30 && !b.lv) lv = Math.min(lv, 2); // čaršija je niska
  const h = b.h || 4.2 + (lv - 1) * 3.1;
  buildings.push({ p: p.map(([x, z]) => [f(x), f(z)]), h: f(h), lv, rect: A / o.ar > 0.8 ? o.r : null });
}
// ulice
const streets = [];
const SW = { primary: 9, secondary: 8, tertiary: 7, residential: 6, service: 5, pedestrian: 5, living_street: 5, footway: 2.6, steps: 2.4, path: 2 };
for (const w of ways) { const p = w.p.map(G); if (!p.some((q) => near(q, 80))) continue; streets.push([p.map(([x, z]) => [f(x), f(z)]), SW[w.hw] || 4]); }
const riverPts = rivers.map((r) => r.map(G)).filter((r) => r.some((q) => near(q, 120))).map((r) => r.map(([x, z]) => [f(x), f(z)]));
// fenjeri uz put
const lamps = [];
for (let s = 10, i = 0; s < RL - 6; s += 24, i++) {
  const [x, z] = atD(s, (i % 2 ? 1 : -1) * (PW / 2 + 1.3));
  if (buildings.some((b) => inPoly(x, z, b.p)) || towers.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 1) || rDist(x, z) < PW / 2 + 0.6) continue;
  lamps.push([f(x), f(z)]);
}
// drveće na slobodnim mjestima
const trees = [];
const hsh = (n) => { const x = Math.sin(n * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
let ti = 0;
for (let z = B.minz - 60; z < B.maxz + 60; z += 10) for (let x = B.minx - 50; x < B.maxx + 50; x += 10) {
  ti++; const jx = x + (hsh(ti) - 0.5) * 5, jz = z + (hsh(ti + 7) - 0.5) * 5;
  if (hsh(ti + 3) > 0.3) continue;
  if (rDist(jx, jz) < PW / 2 + 5) continue;
  if (towers.some((t) => Math.hypot(t.x - jx, t.z - jz) < t.r + 3)) continue;
  if (buildings.some((b) => inPoly(jx, jz, b.p) || b.p.some(([px, pz]) => Math.hypot(px - jx, pz - jz) < 2.2))) continue;
  if (streets.some(([p, w]) => p.some((q, i) => i && segD(jx, jz, p[i - 1], q) < w / 2 + 1.5))) continue;
  trees.push([f(jx), f(jz), f(0.8 + hsh(ti + 11) * 0.5)]);
}
const DATA = { route: R.map(([x, z]) => [f(x), f(z)]), core: [f(C0), f(C1)], PW, bounds: B, buildings, streets, river: riverPts, towers, lamps, trees };
console.log('route m', Math.round(RL), 'rot', best.a, 'bbox', Math.round(B.maxx - B.minx), 'x', Math.round(B.maxz - B.minz), 'buildings', buildings.length, 'rect', buildings.filter((b) => b.rect).length, 'trees', trees.length, 'lamps', lamps.length, 'towers', towers.map((t) => t.k).join(','));

// font
const css = fs.readFileSync(path.join(fontDir, 'index.css'), 'utf8');
const fontCss = css.split('/*').filter((b) => /latin(-ext)?-wght-normal \*\//.test(b)).map((b) => '/*' + b).join('')
  .replace(/url\(\.\/files\/([^)]+)\)/g, (_, fn) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(fontDir, 'files', fn)).toString('base64')})`)
  .replace(/font-family: '[^']+'/g, "font-family: 'Baloo 2'");
const scene = fs.readFileSync(scenePath, 'utf8');
const ICON = {
  coin: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.2" fill="currentColor"/><circle cx="10" cy="10" r="5.6" fill="none" stroke="#2b1d14" stroke-width="1.4"/></svg>',
  cup: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12l-1.6 8.2a3 3 0 0 1-3 2.4H8.6a3 3 0 0 1-3-2.4z" fill="currentColor"/><path d="M5 18h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M8 3.4c0 1 1 1 1 2M11.4 3c0 1 1 1 1 2" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>',
  pause: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.4" height="12" rx="1" fill="currentColor"/><rect x="11.6" y="4" width="3.4" height="12" rx="1" fill="currentColor"/></svg>',
  lock: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="9" width="12" height="9" rx="2" fill="currentColor"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  check: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.6 3.6 7.4-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const SLOTS = [['cevabdzija', 'Ćevabdžija', 200], ['nana', 'Nana', 350], ['golubar', 'Golubar', 250], ['sebilj', 'Sebilj', 400], ['suvenirnica', 'Suvenirnica', 600]];
const tile = (n, st, price) => `<div class="tile ${st}"><span class="ti">${st === 'own' ? ICON.check : st === 'lock' ? ICON.lock : ''}</span><b>${n}</b><i>${st === 'own' ? 'kupljeno' : st === 'lock' ? 'zaključano' : price + ' KM'}</i></div>`;

const html = `<!doctype html>
<html lang="bs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<title>Čuvari čaršije — 3D mini-grad</title>
<!--
  MOCKUP (samo dizajn): 3D mini-grad u stilu „mekog 3D“, smjer A (okvir „Sumrak na čaršiji“).
  Nije kod igre i ne koristi bazu. Plan: docs/plan-cuvari-carsije.md.
  three.js se učitava s CDN-a (treba internet). Zgrade, ulice i put su stvarna Baščaršija iz
  OpenStreetMapa (© OpenStreetMap contributors, ODbL); put je izračunat po stvarnim ulicama.
  Svi modeli su napravljeni u kodu (bez slika sa strane). Generisano skriptom.
-->
<style>
${fontCss}
* { box-sizing: border-box; }
body { margin: 0; background: #17181b; color: #f2f2ef; font-family: 'Baloo 2', system-ui, sans-serif; line-height: 1.3; }
h1, h2, h4, p { margin: 0; }
button { font: inherit; color: inherit; border: 0; cursor: pointer; }
.intro { text-align: center; padding: 24px 16px 6px; }
.intro h1 { font-size: 1.9rem; }
.intro p { margin: 6px auto 0; max-width: 820px; opacity: .8; }
.modes { display: flex; gap: 8px; justify-content: center; padding: 12px; flex-wrap: wrap; }
.modes button { min-height: 44px; padding: 0 16px; border-radius: 12px; background: #2c2e33; font-weight: 700; }
.modes button[aria-pressed=true] { background: linear-gradient(#d58e52, #a35b2b); color: #2b1407; }
.wrap { display: flex; flex-wrap: wrap; gap: 30px; justify-content: center; align-items: flex-start; padding: 10px 14px 40px; }
.col { display: flex; flex-direction: column; gap: 14px; }
.phone { width: 390px; height: 780px; border-radius: 28px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 14px 40px rgba(0,0,0,.5); background: #2b1d14; color: #f4e8d2; }
.top { height: 64px; display: flex; align-items: center; gap: 8px; padding: 10px 12px 6px; flex: none; background: linear-gradient(#3a2719, #24170f); border-bottom: 2px solid #b8743f; }
.stat { display: inline-flex; align-items: center; gap: 5px; font-weight: 800; font-size: 1.05rem; height: 38px; padding: 0 11px; background: rgba(0,0,0,.3); border-radius: 10px; box-shadow: inset 0 0 0 1px rgba(194,123,69,.55); }
.stat svg { width: 20px; height: 20px; color: #e0a160; }
.stat.wave { margin-left: auto; font-size: .95rem; }
.pause { width: 40px; height: 38px; display: grid; place-items: center; background: rgba(0,0,0,.3); border-radius: 10px; box-shadow: inset 0 0 0 1px rgba(194,123,69,.55); } .pause svg { width: 18px; height: 18px; }
.mapbox { position: relative; width: 390px; height: 566px; flex: none; background: #3b3431; }
.mapbox canvas { display: block; width: 390px; height: 566px; }
.km { position: absolute; font-weight: 800; color: #ffe08a; text-shadow: 0 1px 0 #2a1a10, 0 0 4px #2a1a10; pointer-events: none; font-size: 14px; transform: translate(-50%, -50%); }
.bottom { height: 150px; flex: none; display: flex; flex-direction: column; gap: 8px; padding: 8px 8px 14px; background: linear-gradient(#3a2719, #24170f); border-top: 2px solid #b8743f; }
.slots { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
.slot { height: 74px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding-bottom: 4px; background: rgba(0,0,0,.28); border-radius: 12px; box-shadow: inset 0 0 0 1px rgba(194,123,69,.35); overflow: hidden; }
.slot.sel { background: rgba(224,161,96,.22); box-shadow: inset 0 0 0 2px #e0a160; }
.slot img { width: 54px; height: 46px; object-fit: contain; margin-bottom: -2px; }
.slot b { font-size: .7rem; line-height: 1; } .slot i { font-style: normal; font-size: .72rem; font-weight: 800; color: #f0c07c; }
.acts { display: flex; gap: 8px; } .acts button { height: 44px; font-weight: 800; font-size: 1.05rem; }
.speed { width: 64px; background: rgba(0,0,0,.3); border-radius: 12px; box-shadow: inset 0 0 0 1px #b8743f; }
.go { flex: 1; background: linear-gradient(#d58e52, #a35b2b); border-radius: 12px; color: #2b1407; box-shadow: 0 2px 0 #6f3a17; }
.panel { width: 390px; padding: 12px; display: flex; flex-direction: column; gap: 10px; background: linear-gradient(#3a2719, #24170f); border-radius: 18px; color: #f4e8d2; box-shadow: inset 0 0 0 2px #b8743f; }
.ph { display: flex; align-items: center; gap: 10px; } .ph img { width: 56px; height: 56px; object-fit: contain; }
.ph h4 { font-size: 1.15rem; } .ph small { opacity: .8; }
.sell { margin-left: auto; height: 38px; padding: 0 12px; font-weight: 700; font-size: .85rem; background: rgba(0,0,0,.3); border-radius: 10px; box-shadow: inset 0 0 0 1px #b8743f; }
.bl { display: block; font-weight: 800; font-size: .85rem; margin-bottom: 4px; }
.tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
.tile { min-height: 64px; padding: 6px 5px; display: flex; flex-direction: column; gap: 1px; background: rgba(0,0,0,.28); border-radius: 10px; }
.tile b { font-size: .72rem; line-height: 1.1; } .tile i { font-style: normal; font-size: .68rem; font-weight: 700; opacity: .85; margin-top: auto; }
.tile .ti { height: 16px; } .tile .ti svg { width: 16px; height: 16px; }
.tile.own { background: rgba(224,161,96,.25); } .tile.own .ti { color: #f0c07c; }
.tile.next { box-shadow: inset 0 0 0 2px #e0a160; } .tile.next i { color: #f0c07c; }
.tile.lock { opacity: .45; }
.rule { font-size: .75rem; opacity: .8; }
.cast { position: relative; width: min(1040px, calc(100vw - 28px)); border-radius: 22px; overflow: hidden; box-shadow: 0 14px 40px rgba(0,0,0,.5); background: #2a2622; }
.cast canvas { display: block; width: 100%; height: auto; }
.cast h2 { position: absolute; left: 18px; top: 12px; font-size: 1.3rem; text-shadow: 0 1px 4px rgba(0,0,0,.6); }
.lbl { position: absolute; transform: translate(-50%, 0); font-size: 12px; font-weight: 800; text-align: center; white-space: nowrap; background: rgba(36,23,15,.82); color: #f4e8d2; padding: 1px 8px 2px; border-radius: 8px; box-shadow: inset 0 0 0 1px rgba(194,123,69,.6); pointer-events: none; }
.lbl small { display: block; font-weight: 600; opacity: .75; font-size: 10px; margin-top: -2px; }
.lbl.up { transform: translate(-50%, -100%); }
.notes { width: min(1040px, calc(100vw - 28px)); background: #222428; border-radius: 14px; padding: 12px 16px; font-size: .9rem; }
.notes li { margin: 2px 0; }
.foot { text-align: center; opacity: .55; font-size: .78rem; padding: 0 16px 30px; }
.err { color: #ffb3a8; text-align: center; padding: 20px; }
</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>
</head>
<body>
<div class="intro">
  <h1>Čuvari čaršije — 3D mini-grad</h1>
  <p>Stvarna Baščaršija iz OpenStreetMapa podignuta u 3D: zgrade s prozorima, kapcima, dućanima i krovovima od crijepa. Put protivnika ide stvarnim ulicama: Sagrdžije → Sebilj → Luledžina → Oprkanj → Bravadžiluk → Kazandžiluk → Ćulhan → Sarači. Sve je napravljeno u kodu i animirano.</p>
</div>
<div class="modes" role="group" aria-label="Svjetlo">
  <button data-mode="dan" aria-pressed="true">Dan · talasi 1–10</button>
  <button data-mode="sumrak" aria-pressed="false">Sumrak · talasi 11–25</button>
  <button data-mode="noc" aria-pressed="false">Noć · boss</button>
</div>
<div class="wrap">
  <div class="col">
    <div class="phone">
      <div class="top"><span class="stat">${ICON.coin}1.250</span><span class="stat">${ICON.cup}87</span><span class="stat wave">Talas 12/30</span><button class="pause" aria-label="Pauza">${ICON.pause}</button></div>
      <div class="mapbox" id="mapbox"></div>
      <div class="bottom"><div class="slots">${SLOTS.map(([k, n, p], i) => `<div class="slot${i === 3 ? ' sel' : ''}"><img data-thumb="${k}" alt=""><b>${n}</b><i>${p}</i></div>`).join('')}</div><div class="acts"><button class="speed">×2</button><button class="go">Pusti ih!</button></div></div>
    </div>
    <div class="panel">
      <div class="ph"><img data-thumb="sebilj" alt=""><div><h4>Sebilj</h4><small>Meta: <u>Prvi</u> · pobijedio 37</small></div><button class="sell">Prodaj · 980 KM</button></div>
      <div><span class="bl">A · Hladna voda</span><div class="tiles">${tile('Prskalica', 'own')}${tile('Ledena voda', 'own')}${tile('Zaleđeno', 'own')}${tile('Sarajevska zima', 'next', '2.400')}</div></div>
      <div><span class="bl">B · Ko se napije…</span><div class="tiles">${tile('Mlaz', 'own')}${tile('Vrati se!', 'next', '450')}${tile('Prizemljeno', 'lock')}${tile('Miljacka nadošla', 'lock')}</div></div>
      <p class="rule">Treći korak na grani A zaključao je 3. i 4. korak grane B (najviše 4/2).</p>
    </div>
  </div>
  <div class="col">
    <div class="cast" id="cast"><h2>Likovi izbliza</h2></div>
    <div class="notes"><ul>
      <li><b>Zgrade:</b> stvarni obrisi i raspored; visina po broju spratova, krov na četiri vode, dućani s drvenim ćepencima u prizemlju, prozori s kapcima.</li>
      <li><b>Put:</b> kaldrma s ivičnjacima i fenjerima, širi od stvarne ulice da likovi stanu.</li>
      <li><b>Likovi:</b> meki 3D, krupne glave, oči i brkovi; policija u stvarnim uniformama (po fotografijama): KS i FUP u novoj uniformi FBiH iz 2025. (jarkoplavi gornji dio i rukavi, teget donji, plava traka na šapki), Policija RS u teget jakni sa svijetlom trakom na šapki i natpisom ПОЛИЦИЈА, Granična u teget košulji s kačketom i zastavom BiH na rukavu.</li>
      <li><b>Tornjevi:</b> Ćevabdžija s roštiljem i dimom, Nana na ćilimu s tepsijom, Golubar s golubarnikom, Sebilj po uzoru na pravi, Suvenirnica s bakrenim džezvama.</li>
      <li>Dan → sumrak → noć: u sumraku se pale fenjeri, noću i prozori i dućani.</li>
      <li>Sve se miče: protivnici hodaju putem, tornjevi se okreću prema meti, ćevapi lete, Sebilj prska, golubovi kruže.</li>
    </ul></div>
  </div>
</div>
<p class="foot">Podaci o ulicama i zgradama © OpenStreetMap contributors (ODbL). Modeli su prijedlog izgleda, ne konačni.</p>
<script>window.__TD_DATA__ = ${JSON.stringify(DATA)};</script>
<script type="module">
${scene}
</script>
</body>
</html>
`;
fs.writeFileSync(outPath, html);
console.log('ok', Math.round(html.length / 1024) + ' KB');
