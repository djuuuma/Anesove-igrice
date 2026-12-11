// DIO KODA (nije samostalan fajl): pregled-mapa.mjs ga ubacuje u funkciju main() iz
// mockup-3d-scene.js, umjesto dijela „glavna mapa“. Koristi modele, teksture i svjetla odande.
// Crta sve mape (window.__MAPE__) jednu do druge, s mostovima, oba puta i slobodnim tlom.

  const MAPE = window.__MAPE__;
  const W = 390, H = 566;
  const segDist = (px, pz, a, b) => { const vx = b[0] - a[0], vz = b[1] - a[1]; const l2 = vx * vx + vz * vz || 1; let u = ((px - a[0]) * vx + (pz - a[1]) * vz) / l2; u = Math.max(0, Math.min(1, u)); return Math.hypot(px - (a[0] + u * vx), pz - (a[1] + u * vz)); };
  const cumOf = (pts) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; };
  function sampler(pts) {
    const c = cumOf(pts), L = c[c.length - 1];
    return { L, at(s) { s = Math.max(0, Math.min(L - 0.001, s)); let i = 1; while (i < pts.length - 1 && c[i] < s) i++; const sl = c[i] - c[i - 1] || 1, u = (s - c[i - 1]) / sl; return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, z: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u, dx: (pts[i][0] - pts[i - 1][0]) / sl, dz: (pts[i][1] - pts[i - 1][1]) / sl }; } };
  }
  /** Dio linije [od, do] (m) kao niz tačaka. */
  function slice(pts, a, b) { const sm = sampler(pts); const out = []; for (let s = a; s < b; s += 1) { const p = sm.at(s); out.push([p.x, p.z]); } const p = sm.at(b); out.push([p.x, p.z]); return out; }
  /** Okomit zid duž linije, pomaknut za off. */
  function wallStrip(pts, off, y0, y1) {
    const pos = [], idx = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const x = pts[i][0] - tz * off, z = pts[i][1] + tx * off; pos.push(x, y0, z, x, y1, z);
      if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  /** Most: kamena ploča iznad vode, zidovi sa strane i ograda. */
  function bridge(scene, pts, w, deckM, stoneM) {
    const y = 0.62;
    const deck = new THREE.Mesh(ribbon(pts, w + 1.4, y, 0, 3, 3), deckM); deck.receiveShadow = true; scene.add(deck);
    for (const sd of [-1, 1]) {
      const side = new THREE.Mesh(wallStrip(pts, sd * (w / 2 + 0.7), -0.2, y), stoneM); side.material.side = THREE.DoubleSide; side.castShadow = true; scene.add(side);
      const rail = new THREE.Mesh(ribbon(pts, 0.6, y + 0.85, sd * (w / 2 + 0.4), 1, 1), stoneM); rail.castShadow = true; scene.add(rail);
      const rw = new THREE.Mesh(wallStrip(pts, sd * (w / 2 + 0.1), y, y + 0.85), stoneM); scene.add(rw);
      const rw2 = new THREE.Mesh(wallStrip(pts, sd * (w / 2 + 0.7), y, y + 0.85), stoneM); scene.add(rw2);
    }
  }
  /** Bogomolje dobiju kupolu i munaru ili zvonike, da se prepoznaju (pravi modeli dolaze s prikazom igre). */
  function landmark(scene, b, sjever) {
    const p = b.p, n = p.length; const cx = p.reduce((s, q) => s + q[0], 0) / n, cz = p.reduce((s, q) => s + q[1], 0) / n;
    const r = Math.min(...p.map((q, i) => segDist(cx, cz, p[(i + n - 1) % n], q)));
    const lead = M('#8b9096', { roughness: 0.5, metalness: 0.3 }), white = M('#efe9dc', { roughness: 0.8 }), stone = M('#c9b48f', { roughness: 0.85 });
    if (b.vrsta === 'mosque') {
      const dome = mesh(new THREE.SphereGeometry(Math.max(2.5, r * 0.8), 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lead, cx, b.h + 0.4, cz); scene.add(dome);
      mesh(new THREE.CylinderGeometry(Math.max(2.6, r * 0.82), Math.max(2.6, r * 0.82), 0.8, 24), white, cx, b.h + 0.2, cz, scene);
      const far = p.reduce((a, q) => (Math.hypot(q[0] - cx, q[1] - cz) > Math.hypot(a[0] - cx, a[1] - cz) ? q : a));
      const mx = far[0] + (cx - far[0]) * 0.12, mz = far[1] + (cz - far[1]) * 0.12, mh = b.h + 15;
      mesh(new THREE.CylinderGeometry(0.85, 1, mh, 12), white, mx, mh / 2, mz, scene);
      mesh(new THREE.CylinderGeometry(1.35, 1.1, 0.6, 12), white, mx, mh - 4, mz, scene);
      mesh(new THREE.ConeGeometry(1, 4.2, 12), lead, mx, mh + 2.1, mz, scene);
    } else if (b.vrsta === 'cathedral' || b.vrsta === 'church') {
      const west = [-sjever[1], sjever[0]]; // zapad je lijevo od sjevera
      const order = p.slice().sort((a, q) => (q[0] * west[0] + q[1] * west[1]) - (a[0] * west[0] + a[1] * west[1]));
      for (const q of order.slice(0, 2)) {
        const tx = q[0] + (cx - q[0]) * 0.14, tz = q[1] + (cz - q[1]) * 0.14, th = b.h + 13;
        mesh(new THREE.BoxGeometry(3.6, th, 3.6), stone, tx, th / 2, tz, scene);
        mesh(new THREE.ConeGeometry(2.9, 6, 4), M('#5f6b6e', { roughness: 0.6 }), tx, th + 3, tz, scene).rotation.y = Math.PI / 4;
      }
    } else {
      mesh(new THREE.SphereGeometry(Math.max(2, r * 0.6), 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lead, cx, b.h, cz, scene);
    }
  }

  function napraviMapu(MP, box) {
    const ren = makeRenderer(W, H); box.appendChild(ren.domElement);
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#bdb4a0');
    const Bd = MP.vidljivo; const center = V((Bd.minx + Bd.maxx) / 2, 0, (Bd.minz + Bd.maxz) / 2);
    allLights.push(makeLights(scene, center, Math.max(Bd.maxx - Bd.minx, Bd.maxz - Bd.minz) / 2 + 55));
    const PW = MP.sirinaPuta;

    // tlo, ulice, rijeka
    const gt = T.ground.clone(); gt.repeat.set(160, 160); gt.needsUpdate = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const pv = new THREE.MeshStandardMaterial({ map: T.paving, roughness: 0.9, color: '#f6efe2' });
    const stoneM = M('#cbbfa9', { roughness: 0.85 }), deckM = new THREE.MeshStandardMaterial({ map: T.paving, roughness: 0.9, color: '#e9dcc6' });
    const rw = MP.sirinaRijeke;
    for (const r of MP.rijeka) {
      if (r.length < 2) continue;
      const wm = new THREE.Mesh(ribbon(r, rw + 2, 0.12, 0, 26, 30), new THREE.MeshStandardMaterial({ color: '#2f6f73', roughness: 0.15, metalness: 0.2 })); wm.receiveShadow = true; scene.add(wm);
      for (const sd of [-1, 1]) scene.add(new THREE.Mesh(ribbon(r, 1.6, 0.3, sd * (rw / 2 + 1.4)), M('#b9b0a0', { roughness: 0.9 })));
    }
    const nearRiver = (x, z) => MP.rijeka.some((r) => r.some((q, i) => i && segDist(x, z, r[i - 1], q) < rw / 2 + 1.5));
    // ulice ispod puta (y < 0.05); most ulice samo ako ga ne pokriva most puta
    const onPath = (x, z) => MP.putevi.some((p) => p.tacke.some((q, i) => i && segDist(x, z, p.tacke[i - 1], q) < PW / 2));
    MP.ulice.forEach((u, i) => {
      if (u.p.length < 2) return;
      const m = new THREE.Mesh(ribbon(u.p, u.w, 0.02 + (i % 60) * 0.0003, 0, 4, 4), pv); m.receiveShadow = true; scene.add(m);
      if (u.most && u.p.some(([x, z]) => nearRiver(x, z)) && !u.p.filter(([x, z]) => nearRiver(x, z)).every(([x, z]) => onPath(x, z))) bridge(scene, u.p, u.w, deckM, stoneM);
    });

    // putevi: kaldrma, ivičnjaci (bez dijelova koji bi presjekli drugi put), mostovi
    const cm = new THREE.MeshStandardMaterial({ map: T.cobble, roughness: 0.85, color: '#e6d7bf' });
    const ao = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.16, depthWrite: false });
    const curbM = M('#d8d0c2', { roughness: 0.8 });
    const paths = MP.putevi.map((pt) => ({ pt, sm: sampler(pt.tacke), c: cumOf(pt.tacke) }));
    const hiddenCurb = (x, z, k, s) => paths.some((q, j) => q.pt.tacke.some((pp, i) => i && (j !== k || Math.abs(q.c[i] - s) > 18) && segDist(x, z, q.pt.tacke[i - 1], pp) < PW / 2 - 0.15));
    paths.forEach(({ pt, c, sm: sm0 }, k) => {
      const R = pt.tacke;
      const path = new THREE.Mesh(ribbon(R, PW, 0.07 + k * 0.003, 0, 3, 3), cm); path.receiveShadow = true; scene.add(path);
      for (const sd of [-1, 1]) {
        let run = [];
        const flush = () => { if (run.length > 1) { scene.add(new THREE.Mesh(ribbon(run, 1.1, 0.08 + k * 0.003, sd * (PW / 2 - 0.55)), ao)); const cb = new THREE.Mesh(ribbon(run, 0.55, 0.22, sd * (PW / 2 + 0.27), 1, 1.2), curbM); cb.receiveShadow = true; scene.add(cb); } run = []; };
        R.forEach((p, i) => {
          const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
          const x = p[0] - tz * sd * (PW / 2 + 0.27), z = p[1] + tx * sd * (PW / 2 + 0.27);
          const onBridge = pt.mostovi.some(([a0, b0]) => c[i] > a0 - 2 && c[i] < b0 + 2);
          if (hiddenCurb(x, z, k, c[i]) || onBridge) flush(); else run.push(p);
        });
        flush();
      }
      for (const [a0, b0] of pt.mostovi) {
        // most je prav: od tačke na početku do tačke na kraju, malo produžen preko obala
        const pa = sm0.at(a0), pb = sm0.at(b0); const bl = Math.hypot(pb.x - pa.x, pb.z - pa.z) || 1, ux = (pb.x - pa.x) / bl, uz = (pb.z - pa.z) / bl;
        const bp = []; for (let k = 0; k <= Math.ceil(bl + 3); k++) { const d = Math.min(k, bl + 3) - 1.5; bp.push([pa.x + ux * d, pa.z + uz * d]); }
        bridge(scene, bp, PW, deckM, stoneM);
        const top = new THREE.Mesh(ribbon(bp, PW - 0.4, 0.66, 0, 3, 3), cm); top.receiveShadow = true; scene.add(top);
      }
    });

    // zgrade (buildCity čita D.buildings), bogomolje, fenjeri, drveće
    D.buildings = MP.zgrade.map((z) => ({ p: z.p, h: z.h, lv: z.spratova, rect: z.krov }));
    buildCity(scene);
    for (const b of MP.zgrade) if (b.vrsta) landmark(scene, b, MP.sjever);
    MP.fenjeri.forEach(([x, z], i) => { const l = lampPost(i % 2 === 0); l.position.set(x, 0, z); scene.add(l); });
    MP.drvece.forEach(([x, z, s]) => { const t = tree(s); t.position.set(x, 0, z); scene.add(t); });

    // slobodno tlo (uključuje se dugmetom)
    const S = MP.slobodno; const cells = [];
    S.redovi.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '.') cells.push([S.x0 + (i + 0.5) * S.korak, S.z0 + (j + 0.5) * S.korak]); });
    const cg = new THREE.PlaneGeometry(S.korak * 0.86, S.korak * 0.86); cg.rotateX(-Math.PI / 2);
    const overlay = new THREE.InstancedMesh(cg, new THREE.MeshBasicMaterial({ color: '#6fe07a', transparent: true, opacity: 0.42, depthWrite: false }), cells.length);
    const mtx = new THREE.Matrix4(); cells.forEach(([x, z], i) => { mtx.makeTranslation(x, 0.36, z); overlay.setMatrixAt(i, mtx); });
    overlay.visible = false; scene.add(overlay);

    // primjer tornjeva na slobodnim mjestima (da se vidi razmjer)
    const free = (i, j) => j >= 0 && j < S.visina && i >= 0 && i < S.sirina && S.redovi[j][i] === '.';
    const pathD = (x, z) => Math.min(...paths.map(({ pt }) => Math.min(...pt.tacke.map((q, i) => (i ? segDist(x, z, pt.tacke[i - 1], q) : 1e9)))));
    const spots = []; const rc = Math.ceil(6.4 / S.korak);
    for (let j = 0; j < S.visina; j++) for (let i = 0; i < S.sirina; i++) {
      const x = S.x0 + (i + 0.5) * S.korak, z = S.z0 + (j + 0.5) * S.korak; const pd = pathD(x, z); if (pd > 16) continue;
      let ok = true; for (let dj = -rc; dj <= rc && ok; dj++) for (let di = -rc; di <= rc && ok; di++) if (di * di + dj * dj <= rc * rc && !free(i + di, j + dj)) ok = false;
      if (ok && spots.every(([a, b]) => Math.hypot(a - x, b - z) > 34)) spots.push([x, z]);
    }
    const kinds = ['cevabdzija', 'golubar', 'nana', 'suvenirnica'];
    const towers = spots.slice(0, 5).map(([x, z], i) => { const g = makeTower(kinds[i % kinds.length]); g.position.set(x, 0, z); scene.add(g); return g; });
    for (const zn of MP.znamenitosti) if (zn.k === 'sebilj') { const g = makeTower('sebilj'); g.position.set(zn.x, 0, zn.z); scene.add(g); }

    // protivnici na svakom putu
    const ES = 4.6;
    const ROSTER = [['parking'], ['patrol', 'KS'], ['parking'], ['traffic'], ['marica'], ['patrol', 'RS'], ['sipa'], ['pauk'], ['patrol', 'GR'], ['parking']];
    const enemies = [];
    paths.forEach(({ pt, sm }, k) => {
      const [c0, c1] = pt.jezgro; const n = Math.max(4, Math.round((c1 - c0) / 32));
      for (let i = 0; i < n; i++) {
        const [kind, ag] = ROSTER[(i + k * 3) % ROSTER.length]; const g = E[kind](ag); const veh = !!g.userData.vehicle; if (!veh) g.scale.setScalar(ES); scene.add(g);
        enemies.push({ g, kind, veh, sm, pt, s: c0 - 20 + ((c1 - c0 + 40) * i) / n, speed: veh ? 5.2 : kind === 'traffic' ? 7 : 6 });
      }
    });

    // kamera: cijeli vidljivi dio, nagnuta kao u igri
    const cam = new THREE.PerspectiveCamera(28, W / H, 1, 2000);
    (function fit() {
      const tilt = (48 * Math.PI) / 180, m = 3;
      const corners = [[Bd.minx - m, Bd.minz - m], [Bd.maxx + m, Bd.minz - m], [Bd.minx - m, Bd.maxz + m], [Bd.maxx + m, Bd.maxz + m]].map(([x, z]) => V(x, 0, z));
      const tgt = center.clone();
      for (let it = 0; it < 4; it++) {
        let lo = 20, hi = 3000;
        for (let k = 0; k < 40; k++) { const dd = (lo + hi) / 2; cam.position.set(tgt.x, dd * Math.cos(tilt), tgt.z + dd * Math.sin(tilt)); cam.lookAt(tgt); cam.updateMatrixWorld(); const ok = corners.every((v) => { const p = v.clone().project(cam); return Math.abs(p.x) <= 0.97 && Math.abs(p.y) <= 0.97; }); if (ok) hi = dd; else lo = dd; }
        cam.position.set(tgt.x, hi * Math.cos(tilt), tgt.z + hi * Math.sin(tilt)); cam.lookAt(tgt); cam.updateMatrixWorld();
        const ys = corners.map((v) => v.clone().project(cam).y); tgt.z += ((Math.max(...ys) + Math.min(...ys)) / 2) * 25;
      }
    })();

    function update(dt, t) {
      for (const e of enemies) {
        const L = e.sm.L; e.s += e.speed * dt; if (e.s > L) e.s -= L;
        const p = e.sm.at(e.s); const up = e.pt.mostovi.some(([a, b]) => e.s > a - 2 && e.s < b + 2) ? 0.66 : 0;
        e.g.position.set(p.x, up + (e.veh ? 0 : Math.abs(Math.sin(t * 9 + e.s)) * 0.12), p.z); e.g.rotation.y = Math.atan2(p.dx, p.dz);
        if (!e.veh) animatePerson(e.g, t, true);
        else { const on = 0.5 + 0.5 * Math.sin(t * 10); e.g.userData.beacons.forEach((mt, i) => { mt.emissiveIntensity = 0.4 + 2.2 * (e.g.userData.alt ? (i ? on : 1 - on) : on); }); }
      }
      for (const tw of towers) {
        const u = tw.userData;
        if (u.smoke) u.smoke.forEach((m, i) => { const k = (t * 0.35 + i / u.smoke.length) % 1; m.position.y = 1.05 + k * 1.6; m.position.x = Math.sin(k * 5 + i) * 0.12; m.scale.setScalar(0.6 + k * 1.6); m.material.opacity = 0.55 * (1 - k); });
        if (u.flyers) u.flyers.forEach((p, i) => { const a = t * 0.9 + (i * Math.PI * 2) / 3; p.position.set(Math.sin(a) * 7, 12 + Math.sin(t * 2 + i) * 1.2, -0.6 + Math.cos(a) * 7); p.rotation.y = a + Math.PI / 2; p.userData.wings.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * Math.sin(t * 14 + i) * 0.6; }); });
        if (u.turn && u.range) {
          let best = null, bd = u.range; for (const e of enemies) { const d = Math.hypot(e.g.position.x - tw.position.x, e.g.position.z - tw.position.z); if (d < bd) { bd = d; best = e; } }
          if (best) { const a = Math.atan2(best.g.position.x - tw.position.x, best.g.position.z - tw.position.z); u.turn.rotation.y += ((a - u.turn.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 8); }
        }
      }
      ren.render(scene, cam);
    }
    return { update, overlay };
  }
  function animatePerson(p, tt, moving) { const u = p.userData; if (!u || !u.legs) { if (p.userData && p.userData.pair) p.userData.pair.forEach((q) => animatePerson(q, tt, moving)); return; } const a = moving ? Math.sin(tt * 9 + u.phase) * 0.55 : 0; u.legs[0].rotation.x = a; u.legs[1].rotation.x = -a; u.arms[0].rotation.x = -a * 0.7; if (!u.keepArm) u.arms[1].rotation.x = moving ? a * 0.7 : u.arms[1].rotation.x; }

  const views = MAPE.map((MP) => napraviMapu(MP, document.getElementById('mapa-' + MP.id)));
  const tloBtn = document.querySelector('[data-tlo]');
  tloBtn.addEventListener('click', () => { const on = tloBtn.getAttribute('aria-pressed') !== 'true'; tloBtn.setAttribute('aria-pressed', String(on)); views.forEach((v) => { v.overlay.visible = on; }); });
  if (/tlo/.test(location.hash)) tloBtn.click();
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => applyMode(b.dataset.mode)));
  const hm = Object.keys(MODES).find((k) => location.hash.includes(k));
  applyMode(hm || 'dan');
  const clock = new THREE.Clock(); let t = 0;
  (function frame() { const dt = Math.min(clock.getDelta(), 0.05); t += dt; views.forEach((v) => v.update(dt, t)); requestAnimationFrame(frame); })();
}
