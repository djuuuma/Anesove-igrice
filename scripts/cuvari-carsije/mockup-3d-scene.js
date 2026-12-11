import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const D = window.__TD_DATA__;
try {
  await document.fonts.ready;
  main();
} catch (e) {
  const p = document.createElement('p'); p.className = 'err'; p.textContent = 'Greška u 3D prikazu: ' + (e && e.message ? e.message : e);
  document.body.prepend(p); console.error(e);
}

function main() {
  // ================= pomoćno =================
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const hsh = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  function tex(w, h, draw, rep = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } };
  function textTex(text, w, h, bg, fg, size, font = "800 {s}px 'Baloo 2', sans-serif") {
    return tex(w, h, (g) => {
      if (bg) { g.fillStyle = bg; rr(g, 0, 0, w, h, h * 0.18); g.fill(); }
      g.fillStyle = fg; g.font = font.replace('{s}', size); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + size * 0.06);
    }, false);
  }

  // ================= teksture =================
  const T = {};
  T.wall = tex(128, 128, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); speck(g, 128, 128, 500, 0.05);
    g.fillStyle = '#ece6db'; g.fillRect(37, 20, 54, 76);
    const gr = g.createLinearGradient(0, 26, 0, 92); gr.addColorStop(0, '#5d7585'); gr.addColorStop(1, '#2a3945');
    g.fillStyle = gr; g.fillRect(42, 25, 44, 66);
    g.fillStyle = '#ece6db'; g.fillRect(62, 25, 4, 66); g.fillRect(42, 50, 44, 4);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(44, 27, 14, 20);
    for (const x of [15, 92]) { g.fillStyle = '#6a4427'; g.fillRect(x, 20, 21, 76); g.fillStyle = '#4f311b'; for (let y = 24; y < 94; y += 6) g.fillRect(x + 2, y, 17, 2); g.fillStyle = '#7d5431'; g.fillRect(x, 20, 21, 3); }
    g.fillStyle = '#b4aca0'; g.fillRect(33, 96, 62, 6);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 124, 128, 4);
  });
  T.wallGlow = tex(512, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { if (rnd() < 0.42) continue; const x = c * 128, y = r * 128; const gr = g.createLinearGradient(0, y + 25, 0, y + 91); gr.addColorStop(0, '#ffd27a'); gr.addColorStop(1, '#ff9a3c'); g.fillStyle = gr; g.fillRect(x + 42, y + 25, 44, 66); g.fillStyle = '#000'; g.fillRect(x + 62, y + 25, 4, 66); g.fillRect(x + 42, y + 50, 44, 4); }
  });
  T.wallGlow.repeat.set(0.25, 0.5);
  T.shopGlow = tex(128, 180, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 180); g.fillStyle = '#ffb35c'; g.fillRect(16, 52, 96, 94); });
  T.shop = tex(128, 180, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 180); speck(g, 128, 180, 400, 0.05);
    g.fillStyle = '#7b5130'; g.fillRect(4, 26, 120, 18); g.fillStyle = '#5a381f'; for (let x = 8; x < 124; x += 10) g.fillRect(x, 26, 2, 18);
    g.fillStyle = '#5c3a21'; g.fillRect(8, 44, 112, 128);
    g.fillStyle = '#25190f'; g.fillRect(16, 52, 96, 98);
    const goods = ['#b8733f', '#c98a4b', '#8c3b2e', '#d3b06a', '#5f7a6a', '#a5552f', '#3f5a7a'];
    for (let i = 0; i < 9; i++) { g.fillStyle = goods[i % goods.length]; const x = 22 + (i % 3) * 30, y = 58 + Math.floor(i / 3) * 30; g.beginPath(); g.ellipse(x + 12, y + 12, 10, 11, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 7, y + 5, 4, 6); }
    g.fillStyle = '#7b5130'; g.fillRect(8, 146, 112, 24); g.fillStyle = '#5a381f'; for (let x = 12; x < 120; x += 10) g.fillRect(x, 146, 2, 24);
    g.fillStyle = '#9a948a'; g.fillRect(0, 170, 128, 10);
  });
  T.roof = tex(128, 128, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 8; row++) {
      const y = row * 16;
      for (let col = -1; col < 9; col++) {
        const x = col * 16 + (row % 2) * 8;
        const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#cfc6be'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, '#bdb3aa');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y); g.lineTo(x + 16, y + 13); g.quadraticCurveTo(x + 8, y + 18, x, y + 13); g.closePath(); g.fill();
        g.fillStyle = 'rgba(70,35,25,.32)'; g.fillRect(x, y + 14, 16, 2);
      }
    }
  });
  T.cobble = tex(256, 256, (g) => {
    g.fillStyle = '#5e574d'; g.fillRect(0, 0, 256, 256);
    const cols = ['#a39a8b', '#978e80', '#aca394', '#8f877a', '#b5ac9c', '#9d9486', '#a8a194'];
    const n = 9, s = 256 / n;
    for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) {
      const x = i * s + (j % 2) * s / 2 + (rnd() - 0.5) * 3, y = j * s + (rnd() - 0.5) * 2, w = s - 3 - rnd() * 3, h = s - 3 - rnd() * 2;
      const col = cols[(rnd() * cols.length) | 0];
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        g.fillStyle = col; rr(g, x + ox, y + oy, w, h, 8); g.fill();
        g.fillStyle = 'rgba(255,255,255,.13)'; rr(g, x + ox + 3, y + oy + 2, w - 7, h * 0.38, 6); g.fill();
        g.fillStyle = 'rgba(0,0,0,.13)'; rr(g, x + ox + 3, y + oy + h * 0.66, w - 6, h * 0.28, 6); g.fill();
      }
    }
  });
  T.paving = tex(256, 256, (g) => {
    g.fillStyle = '#b3a993'; g.fillRect(0, 0, 256, 256);
    const cols = ['#d6cdb9', '#cfc5b0', '#dbd2c0', '#c9bfa9'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = cols[(rnd() * 4) | 0]; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
    speck(g, 256, 256, 900, 0.06);
  });
  T.ground = tex(256, 256, (g) => {
    g.fillStyle = '#b2ab92'; g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + rnd() * 0.05})`; g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
    speck(g, 256, 256, 1500, 0.06);
  });
  T.lattice = tex(128, 192, (g) => {
    g.fillStyle = '#7c4b2a'; g.fillRect(0, 0, 128, 192);
    g.fillStyle = '#5d371d'; g.fillRect(10, 22, 108, 150);
    g.fillStyle = '#21140b'; g.beginPath(); g.moveTo(18, 166); g.lineTo(18, 70); g.quadraticCurveTo(18, 30, 64, 28); g.quadraticCurveTo(110, 30, 110, 70); g.lineTo(110, 166); g.closePath(); g.fill();
    g.save(); g.clip(); g.strokeStyle = '#c8995e'; g.lineWidth = 2.2;
    for (let k = -200; k < 300; k += 13) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 192, 192); g.stroke(); g.beginPath(); g.moveTo(k + 192, 0); g.lineTo(k, 192); g.stroke(); }
    g.restore();
    g.fillStyle = '#9b6a3e'; g.fillRect(0, 172, 128, 20); g.fillRect(0, 0, 128, 10);
  });
  T.kilim = tex(256, 160, (g) => {
    g.fillStyle = '#8a2f2a'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#28324d'; g.fillRect(0, 0, 256, 18); g.fillRect(0, 142, 256, 18);
    g.fillStyle = '#e7dbbe'; for (let x = 0; x < 256; x += 16) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x + 8, 28); g.lineTo(x + 16, 18); g.fill(); g.beginPath(); g.moveTo(x, 142); g.lineTo(x + 8, 132); g.lineTo(x + 16, 142); g.fill(); }
    const dia = (cx, cy, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r * 1.3, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r * 1.3, cy); g.closePath(); g.fill(); };
    for (const cx of [52, 128, 204]) { dia(cx, 80, 40, '#e7dbbe'); dia(cx, 80, 30, '#28324d'); dia(cx, 80, 19, '#c98f3a'); dia(cx, 80, 8, '#8a2f2a'); }
  }, false);
  T.pita = tex(128, 128, (g) => {
    g.fillStyle = '#c98d45'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#e8b766'; g.lineWidth = 9; g.beginPath();
    for (let a = 0; a < Math.PI * 9; a += 0.1) { const r = 4 + a * 2.1; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.stroke();
    g.strokeStyle = 'rgba(120,70,20,.5)'; g.lineWidth = 1.5; g.stroke();
  }, false);
  T.awning = tex(128, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#efe3c9' : '#7b1f2c'; g.fillRect(i * 16, 0, 16, 64); } g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 56, 128, 8); }, false);
  T.plank = tex(128, 128, (g) => { g.fillStyle = '#8a5d3b'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 16) { g.fillStyle = `rgba(0,0,0,${0.06 + rnd() * 0.08})`; g.fillRect(0, y, 128, 15); g.fillStyle = 'rgba(40,20,8,.55)'; g.fillRect(0, y + 15, 128, 1.5); } speck(g, 128, 128, 300, 0.12); });
  T.shelves = tex(256, 160, (g) => {
    g.fillStyle = '#3a2516'; g.fillRect(0, 0, 256, 160);
    for (const y of [40, 88, 136]) { g.fillStyle = '#7b5130'; g.fillRect(0, y, 256, 8); }
    const items = ['#c07a3e', '#d39a55', '#8c3b2e', '#b8733f', '#e0c28a', '#4f6b8a', '#a5552f'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) { g.fillStyle = items[(i + r * 3) % items.length]; const x = 8 + i * 22, y = 40 + r * 48; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y); g.lineTo(x + 13, y - 20 - (i % 3) * 4); g.lineTo(x + 3, y - 20 - (i % 3) * 4); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 4, y - 16, 3, 9); }
  }, false);
  T.scarf = tex(64, 64, (g) => { g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#a3443d' : '#5d7a50'; g.beginPath(); g.arc(rnd() * 64, rnd() * 64, 2.4, 0, 7); g.fill(); } });
  T.dove = tex(128, 96, (g) => { g.fillStyle = '#8a5d3b'; g.fillRect(0, 0, 128, 96); for (let y = 0; y < 96; y += 12) { g.fillStyle = 'rgba(40,20,8,.4)'; g.fillRect(0, y + 11, 128, 1.5); } for (const x of [22, 64, 106]) { g.fillStyle = '#1b120b'; g.beginPath(); g.arc(x, 44, 11, Math.PI, 0); g.lineTo(x + 11, 58); g.lineTo(x - 11, 58); g.fill(); g.fillStyle = '#b48a5a'; g.fillRect(x - 16, 58, 32, 5); } }, false);

  // ================= materijali i oblici =================
  const mc = new Map();
  const M = (color, o = {}) => { const k = color + JSON.stringify(o); if (!mc.has(k)) mc.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o })); return mc.get(k); };
  const MT = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.7, ...o });
  function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }
  const RB = (w, h, d, r = 0.05, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  const SKIN = '#eab48c';
  const gold = M('#d1a83c', { metalness: 0.8, roughness: 0.3 });
  const glossBlack = M('#121214', { roughness: 0.25 });

  // ================= likovi =================
  function person(o) {
    const g = new THREE.Group();
    const skin = M(o.skin || SKIN, { roughness: 0.6 });
    const legs = [], arms = [];
    for (const sx of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(0.11 * sx, 0.72, 0); g.add(piv);
      mesh(new THREE.CapsuleGeometry(o.wideLegs ? 0.13 : 0.095, 0.42, 4, 12), M(o.pants), 0, -0.3, 0, piv);
      if (o.pantStripe) mesh(new THREE.BoxGeometry(0.014, 0.5, 0.028), M(o.pantStripe), 0.094 * sx, -0.3, 0, piv);
      mesh(RB(0.17, 0.1, 0.29, 0.04), M(o.shoes || '#1d1d1f', { roughness: 0.35 }), 0, -0.66, 0.04, piv);
      legs.push(piv);
    }
    const torso = mesh(new THREE.CapsuleGeometry(0.25, 0.32, 8, 20), M(o.jacket), 0, 1.02, 0, g); torso.scale.set(1, 1, 0.78);
    if (o.skirt) mesh(new THREE.CylinderGeometry(0.25, 0.38, 0.5, 24), M(o.jacket), 0, 0.62, 0, g);
    if (o.vest) {
      const v = mesh(new THREE.CylinderGeometry(0.262, 0.27, 0.4, 24, 1, true), M(o.vest, { roughness: 0.45, side: THREE.DoubleSide }), 0, 1.04, 0, g); v.scale.set(1, 1, 0.8);
      for (const y of [0.94, 1.12]) { const s = mesh(new THREE.CylinderGeometry(0.272, 0.272, 0.035, 24, 1, true), M('#eef3f6', { roughness: 0.15, metalness: 0.4, side: THREE.DoubleSide }), 0, y, 0, g); s.scale.set(1, 1, 0.8); }
    }
    if (o.apron) mesh(RB(0.34, 0.5, 0.03, 0.01), M(o.apron), 0, 0.82, 0.205, g);
    if (o.belt) {
      const b = mesh(new THREE.CylinderGeometry(0.258, 0.258, 0.07, 24, 1, true), M('#141414', { side: THREE.DoubleSide }), 0, 0.78, 0, g); b.scale.set(1, 1, 0.8);
      mesh(new THREE.BoxGeometry(0.07, 0.055, 0.02), gold, 0, 0.78, 0.207, g);
    }
    if (o.holster) mesh(RB(0.08, 0.17, 0.12, 0.025), M('#141414', { roughness: 0.4 }), 0.27, 0.73, 0.02, g);
    if (o.radio) { mesh(RB(0.075, 0.12, 0.05, 0.02), M('#202022'), -0.14, 1.22, 0.2, g); mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08), M('#202022'), -0.12, 1.32, 0.2, g); }
    if (o.yoke) {
      const y1 = mesh(new THREE.SphereGeometry(0.256, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(o.yoke, { roughness: 0.6 }), 0, 1.18, 0, g); y1.scale.set(1, 1, 0.78);
      const y2 = mesh(new THREE.CylinderGeometry(0.256, 0.256, 0.1, 28, 1, true), M(o.yoke, { roughness: 0.6, side: THREE.DoubleSide }), 0, 1.13, 0, g); y2.scale.set(1, 1, 0.78);
      const pp = mesh(new THREE.CylinderGeometry(0.259, 0.259, 0.016, 28, 1, true), M('#e9eef5', { side: THREE.DoubleSide }), 0, 1.08, 0, g); pp.scale.set(1, 1, 0.78);
    }
    if (o.badge) { const bd = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 12), gold, 0.11, 1.0, 0.197, g); bd.rotation.x = Math.PI / 2; }
    if (o.label) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.085), new THREE.MeshStandardMaterial({ map: o.label, transparent: true, roughness: 0.4 })); pl.position.set(0, o.yoke && !o.vest ? 0.92 : 1.18, 0.205); g.add(pl); const bk = pl.clone(); bk.position.set(0, 1.12, -0.205); bk.rotation.y = Math.PI; bk.scale.setScalar(1.25); g.add(bk); }
    if (o.collar) { const c = mesh(new THREE.ConeGeometry(0.13, 0.16, 4), M(o.collar), 0, 1.38, 0.17, g); c.rotation.set(Math.PI, Math.PI / 4, 0); c.scale.z = 0.35; }
    if (o.epaulets) for (const sx of [-1, 1]) mesh(RB(0.13, 0.03, 0.16, 0.012), M(o.jacket), 0.23 * sx, 1.36, 0, g);
    for (const sx of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(0.31 * sx, 1.24, 0); piv.rotation.z = sx * 0.12; g.add(piv);
      mesh(new THREE.CapsuleGeometry(0.078, 0.36, 4, 12), M(o.sleeve || o.jacket), 0, -0.22, 0, piv);
      mesh(new THREE.SphereGeometry(0.085, 14, 10), o.gloves ? M(o.gloves) : skin, 0, -0.48, 0, piv);
      if (o.patch && sx === 1) { const pt = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.128), new THREE.MeshStandardMaterial({ map: o.patch, roughness: 0.5, transparent: true })); pt.position.set(0.03, -0.1, 0.081); pt.rotation.y = 0.5; piv.add(pt); }
      arms.push(piv);
    }
    if (o.hold) arms[1].add(o.hold);
    const head = new THREE.Group(); head.position.set(0, 1.6, 0); g.add(head);
    mesh(new THREE.SphereGeometry(0.27, 28, 20), skin, 0, 0, 0, head);
    for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.06, 12, 8), skin, 0.262 * sx, -0.01, 0, head);
    if (!o.sunglasses) for (const sx of [-1, 1]) {
      mesh(new THREE.SphereGeometry(0.046, 14, 10), M('#1a1410', { roughness: 0.15 }), 0.095 * sx, 0.03, 0.232, head);
      mesh(new THREE.SphereGeometry(0.015, 8, 6), M('#ffffff', { roughness: 0.1 }), 0.095 * sx + 0.014, 0.048, 0.27, head);
      const br = mesh(RB(0.1, 0.026, 0.03, 0.01), M(o.hair || '#3a2a1e'), 0.095 * sx, 0.115, 0.238, head); br.rotation.z = -sx * (o.stern ? 0.28 : 0.1);
    }
    mesh(new THREE.SphereGeometry(0.052, 14, 10), M(o.skin ? o.skin : '#e3a47c', { roughness: 0.6 }), 0, -0.035, 0.268, head);
    const mouth = mesh(new THREE.CapsuleGeometry(0.012, 0.06, 2, 6), M('#7a3b2e'), 0, -0.13, 0.245, head); mouth.rotation.z = Math.PI / 2;
    if (o.mustache) { const m = mesh(new THREE.CapsuleGeometry(0.032, 0.13, 4, 8), M(o.hair || '#3a2a1e'), 0, -0.088, 0.258, head); m.rotation.z = Math.PI / 2; }
    if (o.glasses) { for (const sx of [-1, 1]) { const t = mesh(new THREE.TorusGeometry(0.062, 0.012, 8, 20), M('#3a2a1e', { metalness: 0.4 }), 0.095 * sx, 0.03, 0.262, head); } mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), M('#3a2a1e'), 0, 0.04, 0.27, head); }
    if (o.sunglasses) { for (const sx of [-1, 1]) mesh(RB(0.13, 0.075, 0.03, 0.02), glossBlack, 0.09 * sx, 0.035, 0.25, head); mesh(new THREE.BoxGeometry(0.06, 0.015, 0.015), glossBlack, 0, 0.05, 0.262, head); }
    if (o.hairCap) mesh(new THREE.SphereGeometry(0.283, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), M(o.hair || '#2a2018'), 0, 0.01, -0.01, head);
    const hat = o.hat;
    if (hat === 'police' || hat === 'traffic') {
      const crown = hat === 'traffic' ? '#f4f4ef' : o.hatColor || '#1b2a46';
      mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.085, 28), M(o.band || '#15151a'), 0, 0.2, 0, head);
      mesh(new THREE.CylinderGeometry(0.315, 0.27, 0.13, 28), M(crown), 0, 0.3, 0, head);
      const vz = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), glossBlack, 0, 0.16, 0.12, head); vz.rotation.x = 0.28;
      const bd = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16), gold, 0, 0.29, 0.3, head); bd.rotation.x = Math.PI / 2 - 0.15;
    }
    if (hat === 'cap') {
      mesh(new THREE.SphereGeometry(0.287, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(o.hatColor), 0, 0.05, 0, head);
      const b = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), M(o.hatColor), 0, 0.07, 0.2, head); b.scale.z = 1.3;
    }
    if (hat === 'flat') { mesh(new THREE.CylinderGeometry(0.3, 0.285, 0.11, 24), M(o.hatColor), 0, 0.2, -0.02, head); const b = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), M(o.hatColor), 0, 0.17, 0.2, head); b.scale.z = 1.2; }
    if (hat === 'chef') { mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.3, 24), M('#f7f5ee'), 0, 0.32, 0, head); const p = mesh(new THREE.SphereGeometry(0.27, 24, 16), M('#f7f5ee'), 0, 0.5, 0, head); p.scale.y = 0.55; }
    if (hat === 'scarf') {
      const sc = mesh(new THREE.SphereGeometry(0.305, 28, 20, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.74), MT(T.scarf, { side: THREE.DoubleSide, roughness: 0.8 }), 0, 0.02, 0, head);
      mesh(new THREE.SphereGeometry(0.07, 12, 10), MT(T.scarf), 0, -0.26, 0.12, head);
      mesh(new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), M('#9b9590'), 0, 0.07, 0.03, head);
    }
    g.userData = { legs, arms, head, phase: rnd() * 6 };
    return g;
  }
  const label = (t, bg = null, fg = '#f2f5f7') => textTex(t, 256, 64, bg, fg, 46);
  const LBL = { pol: label('POLICIJA'), polRS: label('ПОЛИЦИЈА'), park: label('PARKING', null, '#1d2433') };
  // stvarne uniforme (provjereno na fotografijama):
  // FBiH (KS, FUP) od 2025: jarkoplavi gornji dio i rukavi, teget donji dio, teget šapka s plavom trakom
  // RS: teget jakna, svijetloplava košulja, teget šapka sa svijetlom trakom
  // Granična policija BiH: teget košulja i kačket, zastava BiH na rukavu
  // Brčko: fotografija nije nađena, ostaje obična teget uniforma
  const patchTex = (draw) => tex(96, 112, (g) => { g.beginPath(); g.moveTo(6, 6); g.lineTo(90, 6); g.lineTo(90, 64); g.quadraticCurveTo(90, 98, 48, 108); g.quadraticCurveTo(6, 98, 6, 64); g.closePath(); g.save(); g.clip(); draw(g); g.restore(); g.lineWidth = 7; g.strokeStyle = '#d4b24a'; g.stroke(); }, false);
  const shieldText = (bg, t, fg = '#e8c867') => patchTex((g) => { g.fillStyle = bg; g.fillRect(0, 0, 96, 112); g.fillStyle = fg; g.font = "800 30px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 48, 56); });
  const P = {
    KS: patchTex((g) => { g.fillStyle = '#101a3a'; g.fillRect(0, 0, 96, 112); g.fillStyle = '#e2c25a'; g.beginPath(); g.moveTo(30, 30); g.lineTo(66, 30); g.lineTo(66, 62); g.quadraticCurveTo(66, 80, 48, 86); g.quadraticCurveTo(30, 80, 30, 62); g.closePath(); g.fill(); g.fillStyle = '#101a3a'; g.fillRect(44, 38, 8, 36); g.fillRect(36, 50, 24, 8); }),
    FUP: shieldText('#101a3a', 'FUP'),
    RS: patchTex((g) => { for (const [i, c] of [['#c8202c', 0], ['#1c3f94', 1], ['#f4f4f4', 2]].map(([c, i]) => [i, c])) { g.fillStyle = c; g.fillRect(0, i * 37, 96, 38); } g.fillStyle = '#d4b24a'; g.beginPath(); g.arc(48, 56, 15, 0, 7); g.fill(); }),
    GR: patchTex((g) => { g.fillStyle = '#002395'; g.fillRect(0, 0, 96, 112); g.fillStyle = '#fecb00'; g.beginPath(); g.moveTo(26, 0); g.lineTo(80, 0); g.lineTo(80, 70); g.closePath(); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(16 + i * 10, 6 + i * 13, 3.4, 0, 7); g.fill(); } }),
    BR: shieldText('#1c2540', 'BD'),
  };
  const FBIH = { jacket: '#1a2238', yoke: '#4677d8', sleeve: '#4677d8', pants: '#161d30', hatColor: '#1a2238', band: '#4677d8', collar: '#1a2238', pantStripe: '#d3dbe8', badge: true };
  const UNI = {
    KS: { ...FBIH, patch: P.KS },
    FUP: { ...FBIH, patch: P.FUP },
    RS: { jacket: '#1b2236', pants: '#151a28', hatColor: '#1b2236', band: '#c9ced8', collar: '#cfe0f2', badge: true, patch: P.RS, label: LBL.polRS },
    GR: { jacket: '#1a2133', pants: '#161c2b', hat: 'cap', hatColor: '#1a2133', collar: '#1a2133', badge: true, patch: P.GR },
    BR: { jacket: '#1c2540', pants: '#161d30', hatColor: '#1c2540', band: '#15151a', collar: '#a9c8ea', patch: P.BR },
  };
  const officer = (ag, ex = {}) => person({ ...UNI[ag], hat: UNI[ag].hat || 'police', label: UNI[ag].label || LBL.pol, belt: true, holster: true, radio: true, epaulets: true, mustache: ex.mustache, stern: true, ...ex });
  const E = {
    parking: () => person({ jacket: '#2b3550', pants: '#222937', vest: '#c9e03a', hat: 'cap', hatColor: '#2b3550', label: LBL.park, hold: (() => { const b = new THREE.Group(); mesh(RB(0.16, 0.2, 0.03, 0.01), M('#f4f4f0'), 0, -0.5, 0.1, b); return b; })() }),
    patrol: (ag) => { const g = new THREE.Group(); const a = officer(ag, { mustache: true }); a.position.x = -0.36; const b = officer(ag); b.position.x = 0.36; g.add(a, b); g.userData = { pair: [a, b] }; return g; },
    officer: (ag) => officer(ag, { mustache: ag !== 'RS' }),
    traffic: () => person({ ...FBIH, band: '#1a2238', vest: '#e2ef3a', hat: 'traffic', label: LBL.pol, patch: P.KS, belt: true, holster: true, gloves: '#f4f4ef', stern: true, hold: (() => { const b = new THREE.Group(); const s = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 10), MT(textTex('', 32, 128, null, '#000', 1)), 0, -0.6, 0.1, b); s.material = new THREE.MeshStandardMaterial({ map: tex(16, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f4ef' : '#c8312b'; g.fillRect(0, i * 8, 16, 8); } }, false) }); s.rotation.x = 0.6; return b; })() }),
    sipa: () => { const p = person({ jacket: '#1c1c1e', pants: '#3b4658', sleeve: '#1c1c1e', sunglasses: true, hairCap: true, hair: '#2a2018' }); p.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.55; } }); return p; },
    pauk: () => {
      const g = new THREE.Group(); const s = new THREE.Group(); g.add(s); s.scale.setScalar(1.85);
      mesh(RB(2.2, 0.5, 7.0, 0.1), M('#3c4046'), 0, 0.8, 0, s);
      mesh(RB(2.3, 1.9, 2.0, 0.3), M('#f0b400', { roughness: 0.4 }), 0, 1.85, 2.45, s);
      mesh(RB(2.05, 0.75, 0.12, 0.05), M('#1d2a35', { roughness: 0.15, metalness: 0.3 }), 0, 2.25, 3.42, s);
      for (const sx of [-1, 1]) mesh(RB(0.08, 0.6, 1.2, 0.03), M('#1d2a35', { roughness: 0.15 }), 1.13 * sx, 2.25, 2.4, s);
      const bed = mesh(RB(2.4, 0.22, 4.4, 0.05), M('#8c939b', { metalness: 0.5, roughness: 0.4 }), 0, 1.2, -1.1, s); bed.rotation.x = -0.05;
      mesh(RB(1.75, 0.75, 3.6, 0.35), M('#6d8fb0', { roughness: 0.35 }), 0, 1.75, -1.2, s);
      mesh(RB(1.5, 0.6, 1.9, 0.28), M('#2b3a46', { roughness: 0.15, metalness: 0.3 }), 0, 2.3, -1.4, s);
      for (const [x, z] of [[-1.05, 2.4], [1.05, 2.4], [-1.05, -0.6], [1.05, -0.6], [-1.05, -2.3], [1.05, -2.3]]) { const w = mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.35, 18), M('#161616', { roughness: 0.8 }), x, 0.48, z, s); w.rotation.z = Math.PI / 2; }
      const bc = mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.24, 14), new THREE.MeshStandardMaterial({ color: '#ff8a1c', emissive: '#ff7a00', emissiveIntensity: 1.5, roughness: 0.3 }), 0, 2.92, 2.45, s);
      for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.32), new THREE.MeshStandardMaterial({ map: textTex('PAUK', 256, 64, null, '#1d1d1b', 46), transparent: true })); t.position.set(1.16 * sx, 1.55, 2.45); t.rotation.y = (sx * Math.PI) / 2; s.add(t); }
      g.userData = { beacons: [bc.material], vehicle: true };
      return g;
    },
    marica: () => {
      const g = new THREE.Group(); const s = new THREE.Group(); g.add(s); s.scale.setScalar(1.85);
      mesh(RB(2.2, 2.2, 5.2, 0.35), M('#eef1f4', { roughness: 0.35 }), 0, 1.55, 0, s);
      mesh(RB(2.24, 0.42, 5.0, 0.12), M('#1f4fa8', { roughness: 0.4 }), 0, 1.3, 0, s);
      mesh(RB(2.0, 0.8, 0.12, 0.05), M('#1d2a35', { roughness: 0.15, metalness: 0.3 }), 0, 2.15, 2.56, s);
      for (const sx of [-1, 1]) mesh(RB(0.06, 0.55, 3.6, 0.03), M('#1d2a35', { roughness: 0.15 }), 1.11 * sx, 2.2, -0.4, s);
      for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.38), new THREE.MeshStandardMaterial({ map: label('POLICIJA'), transparent: true })); t.position.set(1.135 * sx, 1.3, -0.2); t.rotation.y = (sx * Math.PI) / 2; s.add(t); }
      mesh(RB(1.5, 0.16, 0.45, 0.05), M('#151515'), 0, 2.72, 0.9, s);
      const b1 = mesh(RB(0.6, 0.2, 0.36, 0.06), new THREE.MeshStandardMaterial({ color: '#2d7dff', emissive: '#2d7dff', emissiveIntensity: 1.5, roughness: 0.3 }), -0.38, 2.86, 0.9, s);
      const b2 = mesh(RB(0.6, 0.2, 0.36, 0.06), new THREE.MeshStandardMaterial({ color: '#2d7dff', emissive: '#2d7dff', emissiveIntensity: 1.5, roughness: 0.3 }), 0.38, 2.86, 0.9, s);
      for (const [x, z] of [[-1.02, 1.6], [1.02, 1.6], [-1.02, -1.6], [1.02, -1.6]]) { const w = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 18), M('#161616', { roughness: 0.8 }), x, 0.45, z, s); w.rotation.z = Math.PI / 2; }
      g.userData = { beacons: [b1.material, b2.material], vehicle: true, alt: true };
      return g;
    },
  };

  // ================= tornjevi =================
  function baseDisc(parent, r, h = 0.5) {
    const m = new THREE.MeshStandardMaterial({ map: T.cobble.clone(), color: '#d9d0c0', roughness: 0.85 }); m.map.repeat.set(r / 1.5, r / 1.5); m.map.needsUpdate = true;
    mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 40), [M('#a99f8e', { roughness: 0.9 }), m, m], 0, h / 2, 0, parent);
  }
  function pigeon(fly = false) {
    const g = new THREE.Group();
    const b = mesh(new THREE.SphereGeometry(0.3, 16, 12), M('#9aa3ad'), 0, 0.32, 0, g); b.scale.set(0.85, 0.8, 1.35);
    mesh(new THREE.SphereGeometry(0.16, 14, 10), M('#8b939e'), 0, 0.58, 0.34, g);
    mesh(new THREE.SphereGeometry(0.13, 12, 8), M('#5f7d6b', { roughness: 0.3, metalness: 0.3 }), 0, 0.46, 0.27, g);
    const bk = mesh(new THREE.ConeGeometry(0.04, 0.12, 8), M('#d9c8a8'), 0, 0.56, 0.52, g); bk.rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.025, 8, 6), M('#ff8a2a'), 0.1 * sx, 0.62, 0.45, g);
    const t = mesh(RB(0.22, 0.05, 0.36, 0.02), M('#6b737c'), 0, 0.34, -0.48, g); t.rotation.x = -0.2;
    const wings = [];
    for (const sx of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(0.2 * sx, 0.4, 0); g.add(piv); const w = mesh(new THREE.SphereGeometry(0.3, 12, 8), M('#7f8893'), 0.2 * sx, 0, -0.05, piv); w.scale.set(fly ? 1.6 : 0.4, 0.14, 0.9); wings.push(piv); }
    g.userData.wings = wings;
    return g;
  }
  const TW = {
    cevabdzija() {
      const g = new THREE.Group(); const s = new THREE.Group(); g.add(s); s.scale.setScalar(4.2);
      baseDisc(s, 1.15, 0.12);
      const turn = new THREE.Group(); turn.position.y = 0.12; s.add(turn);
      const metal = M('#2d2d31', { metalness: 0.55, roughness: 0.4 });
      for (const [x, z] of [[-0.4, -0.16], [0.4, -0.16], [-0.4, 0.16], [0.4, 0.16]]) mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 8), metal, x, 0.39, 0.32 + z, turn);
      mesh(RB(0.95, 0.17, 0.44, 0.03), metal, 0, 0.84, 0.32, turn);
      mesh(new THREE.BoxGeometry(0.86, 0.02, 0.35), new THREE.MeshStandardMaterial({ color: '#2a1208', emissive: '#ff5a1f', emissiveIntensity: 1.3, roughness: 1 }), 0, 0.93, 0.32, turn);
      for (let i = 0; i < 7; i++) mesh(new THREE.BoxGeometry(0.88, 0.012, 0.012), M('#555', { metalness: 0.8 }), 0, 0.95, 0.17 + i * 0.05, turn);
      for (let i = 0; i < 6; i++) { const c = mesh(new THREE.CapsuleGeometry(0.024, 0.08, 4, 8), M('#7a4526', { roughness: 0.6 }), -0.3 + i * 0.12, 0.975, 0.28 + (i % 2) * 0.08, turn); c.rotation.z = Math.PI / 2; }
      mesh(RB(0.36, 0.5, 0.3, 0.03), MT(T.plank), 0.72, 0.25, 0.3, turn);
      for (let i = 0; i < 3; i++) { const l = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 20), M('#e2c38c', { roughness: 0.8 }), 0.72, 0.52 + i * 0.045, 0.3, turn); l.scale.z = 0.85; }
      const cook = person({ jacket: '#f4f1e8', pants: '#3a3a3a', apron: '#e9e4d6', hat: 'chef', mustache: true, hair: '#2a1f17' });
      cook.position.set(0, 0, -0.12); turn.add(cook);
      cook.userData.arms[1].rotation.x = -0.9;
      mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.55, 8), M('#5a3a22'), -0.78, 0.78, -0.25, turn);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.28), new THREE.MeshStandardMaterial({ map: textTex('ĆEVAPI', 256, 100, '#7b1f2c', '#f6ead0', 64), roughness: 0.6 }));
      sign.position.set(-0.78, 1.5, -0.22); turn.add(sign);
      mesh(RB(0.74, 0.32, 0.04, 0.02), M('#4a2d18'), -0.78, 1.5, -0.25, turn);
      const smoke = [];
      for (let i = 0; i < 5; i++) { const m = mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ color: '#e8e4de', transparent: true, opacity: 0.5, roughness: 1 }), 0, 1.1 + i * 0.25, 0.32, turn); m.castShadow = false; smoke.push(m); }
      g.userData = { turn, smoke, hand: cook.userData.arms[1], range: 24 };
      return g;
    },
    sebilj() {
      const g = new THREE.Group();
      mesh(new THREE.CylinderGeometry(4.6, 4.85, 0.5, 8), M('#cfc5b3', { roughness: 0.85 }), 0, 0.25, 0, g);
      mesh(new THREE.CylinderGeometry(3.9, 4.0, 0.45, 8), M('#d8cfbe', { roughness: 0.85 }), 0, 0.72, 0, g);
      mesh(new THREE.CylinderGeometry(2.7, 2.7, 3.4, 8), M('#2a1a10'), 0, 2.65, 0, g);
      const lt = T.lattice.clone(); lt.repeat.set(8, 1); lt.needsUpdate = true;
      mesh(new THREE.CylinderGeometry(2.9, 2.9, 3.4, 8, 1, true), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.7, side: THREE.DoubleSide }), 0, 2.65, 0, g);
      for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; mesh(RB(0.32, 3.5, 0.32, 0.06), M('#5d371d'), Math.sin(a) * 2.95, 2.65, Math.cos(a) * 2.95, g); }
      mesh(new THREE.CylinderGeometry(4.35, 4.35, 0.16, 8), M('#4a2b17'), 0, 4.38, 0, g);
      mesh(new THREE.CylinderGeometry(3.1, 4.3, 0.62, 8), M('#5d371d', { roughness: 0.7 }), 0, 4.75, 0, g);
      mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.55, 28), M('#5f9a86', { roughness: 0.5, metalness: 0.15 }), 0, 5.3, 0, g);
      mesh(new THREE.SphereGeometry(2.45, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), M('#4a8a76', { roughness: 0.42, metalness: 0.25 }), 0, 5.55, 0, g);
      mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 8), gold, 0, 8.6, 0, g);
      mesh(new THREE.SphereGeometry(0.26, 14, 10), gold, 0, 8.15, 0, g);
      mesh(new THREE.SphereGeometry(0.17, 14, 10), gold, 0, 8.75, 0, g);
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 8 + (k * Math.PI) / 2, cx = Math.sin(a), cz = Math.cos(a);
        mesh(RB(1.2, 0.5, 0.7, 0.08), M('#bdb3a1'), cx * 3.55, 1.15, cz * 3.55, g).rotation.y = a;
        const tap = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 10), M('#b8893c', { metalness: 0.8, roughness: 0.3 }), cx * 3.15, 2.0, cz * 3.15, g); tap.rotation.set(Math.PI / 2, a, 0, 'YXZ');
        const st = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 8), new THREE.MeshStandardMaterial({ color: '#9fdcf2', transparent: true, opacity: 0.7, roughness: 0.1 }), cx * 3.38, 1.65, cz * 3.38, g); st.castShadow = false;
      }
      for (let i = 0; i < 7; i++) { const p = pigeon(); const a = i * 0.9 + 0.3, r = 5.1 + (i % 3) * 0.5; p.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); p.rotation.y = a * 2.3; g.add(p); }
      g.userData = { turn: null, nozzle: V(0, 7.2, 0) };
      return g;
    },
    golubar() {
      const g = new THREE.Group();
      baseDisc(g, 4.2, 0.45);
      const wood = MT(T.plank, { color: '#c9a27a' });
      mesh(new THREE.CylinderGeometry(0.26, 0.34, 7.6, 12), M('#6b4a2f', { roughness: 0.8 }), 0, 4.2, -0.6, g);
      for (const sx of [-1, 1]) { const b = mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 8), M('#6b4a2f'), sx * 0.8, 6.9, -0.6, g); b.rotation.z = sx * 0.7; }
      const house = new THREE.Group(); house.position.set(0, 8.9, -0.6); g.add(house);
      mesh(RB(3.4, 2.4, 2.7, 0.08), wood, 0, 0, 0, house);
      const front = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.3), new THREE.MeshStandardMaterial({ map: T.dove, roughness: 0.8 })); front.position.set(0, 0, 1.36); house.add(front);
      mesh(RB(3.8, 0.12, 0.6, 0.03), M('#6b4a2f'), 0, -0.85, 1.55, house);
      const roof = mesh(new THREE.ConeGeometry(2.75, 1.6, 4), MT(T.roof, { color: '#b5532e', roughness: 0.75 }), 0, 2.0, 0, house); roof.rotation.y = Math.PI / 4; roof.scale.set(1.3, 1, 1.05);
      for (const [x, y, z, r] of [[-1.1, 2.05, 0.3, 0.4], [0.8, 2.25, -0.2, -0.8], [1.5, -0.62, 1.6, 0.2], [-0.6, -0.62, 1.62, -0.3]]) { const p = pigeon(); p.position.set(x, y, z); p.rotation.y = r; house.add(p); }
      const man = person({ jacket: '#5f6670', pants: '#3b3f46', hat: 'flat', hatColor: '#4b4f55', mustache: true, hair: '#cfcac2', hold: (() => { const b = new THREE.Group(); mesh(RB(0.22, 0.26, 0.16, 0.05), M('#d8c79f'), 0, -0.55, 0.08, b); return b; })() });
      const turn = new THREE.Group(); turn.position.set(1.9, 0.45, 1.6); turn.scale.setScalar(3.4); turn.add(man); g.add(turn);
      const flyers = []; for (let i = 0; i < 3; i++) { const p = pigeon(true); p.scale.setScalar(1.3); g.add(p); flyers.push(p); }
      g.userData = { turn, flyers, range: 30 };
      return g;
    },
    nana() {
      const g = new THREE.Group(); const s = new THREE.Group(); g.add(s); s.scale.setScalar(4.1);
      baseDisc(s, 1.05, 0.08);
      const rug = mesh(new THREE.BoxGeometry(1.5, 0.025, 1.0), [M('#8a2f2a'), M('#8a2f2a'), MT(T.kilim, { roughness: 0.95 }), M('#8a2f2a'), M('#8a2f2a'), M('#8a2f2a')], 0, 0.095, 0.05, s);
      for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(0.012, 0.005, 0.06), M('#e7dbbe'), sx * 0.77, 0.1, -0.4 + i * 0.11, s).rotation.y = Math.PI / 2;
      const turn = new THREE.Group(); turn.position.y = 0.1; s.add(turn);
      const roll = new THREE.Group(); const rp = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 12), M('#c99a62', { roughness: 0.6 }), 0, -0.5, 0.1, roll); rp.rotation.x = Math.PI / 2 - 0.3;
      const nana = person({ jacket: '#7a2e3b', pants: '#4c3d63', wideLegs: true, skirt: true, apron: '#e9dfc8', hat: 'scarf', glasses: true, hair: '#d9d4cc', skin: '#e9b896', hold: roll, shoes: '#3a2a20' });
      nana.position.z = -0.12; turn.add(nana);
      nana.userData.arms[1].rotation.x = -1.2;
      mesh(new THREE.CylinderGeometry(0.34, 0.31, 0.05, 32), M('#b87333', { metalness: 0.65, roughness: 0.3 }), 0.52, 0.13, 0.32, s);
      const pt = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshStandardMaterial({ map: T.pita, roughness: 0.7 })); pt.rotation.x = -Math.PI / 2; pt.position.set(0.52, 0.158, 0.32); s.add(pt);
      mesh(RB(0.42, 0.16, 0.34, 0.07), M('#8a2f2a', { roughness: 0.9 }), -0.5, 0.18, -0.3, s);
      g.userData = { turn, range: 18 };
      return g;
    },
    suvenirnica() {
      const g = new THREE.Group();
      baseDisc(g, 4.6, 0.45);
      const wood = MT(T.plank, { color: '#d2a77d' });
      mesh(new THREE.BoxGeometry(5.4, 3.5, 2.8), [wood, wood, wood, wood, MT(T.shelves, { roughness: 0.8 }), wood], 0, 2.2, -0.6, g);
      mesh(RB(5.2, 1.1, 0.8, 0.06), MT(T.plank, { color: '#a77c55' }), 0, 1.0, 1.35, g);
      const roof = mesh(new THREE.ConeGeometry(4.2, 1.9, 4), MT(T.roof, { color: '#b5532e', roughness: 0.75 }), 0, 4.9, -0.4, g); roof.rotation.y = Math.PI / 4; roof.scale.set(1.0, 1, 0.66);
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.8), new THREE.MeshStandardMaterial({ map: T.awning, side: THREE.DoubleSide, roughness: 0.8 })); aw.position.set(0, 3.55, 1.45); aw.rotation.x = -1.05; aw.castShadow = true; g.add(aw);
      const cop = M('#c07a3e', { metalness: 0.75, roughness: 0.28 });
      const prof = [[0, 0], [0.22, 0], [0.26, 0.12], [0.2, 0.36], [0.15, 0.48], [0.2, 0.56], [0, 0.56]].map(([x, y]) => new THREE.Vector2(x, y));
      for (let i = 0; i < 4; i++) { const dz = new THREE.Group(); dz.position.set(-1.8 + i * 1.2, 1.55, 1.35); g.add(dz); dz.scale.setScalar(1.3); mesh(new THREE.LatheGeometry(prof, 20), cop, 0, 0, 0, dz); const h = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), M('#5a3a22'), 0.35, 0.4, 0, dz); h.rotation.z = Math.PI / 2 - 0.3; }
      for (let i = 0; i < 3; i++) { const p = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 24), cop, -1.6 + i * 1.6, 2.75, 0.85, g); p.rotation.x = Math.PI / 2; }
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.7), new THREE.MeshStandardMaterial({ map: textTex('SUVENIRI', 320, 86, '#2e1f15', '#e9b870', 58), roughness: 0.6 })); sign.position.set(0, 4.25, 0.82); g.add(sign);
      g.userData = { turn: null, range: 0 };
      return g;
    },
  };

  const TS = { cevabdzija: 1.33, nana: 1.32, golubar: 1.42, suvenirnica: 1.4, sebilj: 1.36 };
  const RANGE = { cevabdzija: 27, nana: 20, golubar: 33, sebilj: 31, suvenirnica: 0 };
  const makeTower = (k) => { const g = TW[k](); g.scale.setScalar(TS[k]); g.userData.range = RANGE[k]; g.userData.k = k; return g; };

  // ================= svjetlo =================
  const MODES = {
    dan: { sky: '#dbe9ff', gnd: '#b8a88f', hemi: 1.25, sun: '#fff1dc', sunI: 2.7, dir: [-0.55, 1, -0.4], exp: 1.0, lamp: 0.2, lampL: 0, beacon: 0, win: 0 },
    sumrak: { sky: '#c0aee0', gnd: '#8a6a52', hemi: 0.95, sun: '#ffb070', sunI: 2.5, dir: [-1, 0.62, -0.3], exp: 1.08, lamp: 2.2, lampL: 22, beacon: 12, win: 0.35 },
    noc: { sky: '#4a5fa3', gnd: '#24202c', hemi: 0.5, sun: '#a9bdff', sunI: 0.6, dir: [-0.35, 1, 0.3], exp: 1.25, lamp: 3.2, lampL: 55, beacon: 30, win: 1.1 },
  };
  function makeLights(scene, center, ext) {
    const hemi = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff', 2); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
    const c = sun.shadow.camera; c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 1; c.far = 600;
    sun.target.position.copy(center); scene.add(sun, sun.target);
    return { hemi, sun, center };
  }
  const lampMats = [], lampLights = [], beaconLights = [], glowMats = [];
  const allLights = [];
  let mode = 'dan';
  function applyMode(m) {
    mode = m; const P = MODES[m];
    for (const L of allLights) {
      L.hemi.color.set(P.sky); L.hemi.groundColor.set(P.gnd); L.hemi.intensity = P.hemi;
      L.sun.color.set(P.sun); L.sun.intensity = P.sunI;
      L.sun.position.copy(L.center).add(V(...P.dir).normalize().multiplyScalar(220));
    }
    for (const r of renderers) r.toneMappingExposure = P.exp;
    for (const mt of lampMats) mt.emissiveIntensity = P.lamp;
    for (const mt of glowMats) mt.emissiveIntensity = P.win;
    for (const l of lampLights) l.intensity = P.lampL;
    document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  }
  const renderers = [];
  function makeRenderer(w, h, alpha = false) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha, preserveDrawingBuffer: alpha });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setSize(w, h, false);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    renderers.push(r); return r;
  }

  // ================= geometrija grada =================
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const buf = () => ({ p: [], n: [], uv: [], c: [] });
  function tri(B, a, b, c, ua, ub, uc, col, nExp) {
    let n = cross(sub(b, a), sub(c, a));
    if (nExp && dot(n, nExp) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; n = cross(sub(b, a), sub(c, a)); }
    n = nrm(n);
    B.p.push(...a, ...b, ...c); B.n.push(...n, ...n, ...n); B.uv.push(...ua, ...ub, ...uc); B.c.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  }
  function quad(B, a, b, c, d, uva, uvb, uvc, uvd, col, nExp) { tri(B, a, b, c, uva, uvb, uvc, col, nExp); tri(B, a, c, d, uva, uvc, uvd, col, nExp); }
  function toGeo(B) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3)); return g; }
  const WALLC = ['#efe7da', '#e9dcc4', '#e2cfab', '#dcd7cf', '#e6c9b0', '#f3eee6', '#d9c7a5', '#e8d8bd'].map((c) => new THREE.Color(c));
  const ROOFC = ['#bb5730', '#a94a2b', '#c4683d', '#9c4a33', '#b25b39', '#b04e2c'].map((c) => new THREE.Color(c));
  const FLATC = new THREE.Color('#b9b3a8'), CHIMC = new THREE.Color('#9a5a42');
  function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; } return a / 2; }

  function cleanPoly(p) {
    let q = p.slice();
    for (let pass = 0; pass < 3; pass++) {
      const o = [];
      for (let i = 0; i < q.length; i++) {
        const a = o.length ? o[o.length - 1] : q[q.length - 1], b = q[i], c = q[(i + 1) % q.length];
        const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
        const crs = ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) / ((l1 * l2) || 1);
        if (l1 < 0.9 || Math.abs(crs) < 0.12) continue;
        o.push(b);
      }
      if (o.length < 3) return p;
      q = o;
    }
    return q;
  }
  function inset(p, d) {
    const n = p.length, o = [];
    for (let i = 0; i < n; i++) {
      const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n];
      const e1 = nrm([b[0] - a[0], 0, b[1] - a[1]]), e2 = nrm([c[0] - b[0], 0, c[1] - b[1]]);
      const n1 = [-e1[2], e1[0]], n2 = [-e2[2], e2[0]];
      let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
      const k = Math.min(3, 1 / Math.max(0.2, mx * n1[0] + mz * n1[1]));
      o.push([b[0] + mx * d * k, b[1] + mz * d * k]);
    }
    return o;
  }
  const inP = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  function insetOk(p, q) {
    if (polyArea(q) <= 0.5) return false;
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length;
      if ((p[j][0] - p[i][0]) * (q[j][0] - q[i][0]) + (p[j][1] - p[i][1]) * (q[j][1] - q[i][1]) <= 0) return false;
      if (!inP(q[i][0], q[i][1], p)) return false;
    }
    return true;
  }
  // krov na četiri vode za nepravilan tlocrt: niz uvučenih prstenova s istim nagibom
  function hipPoly(poly0, h, rc, BR, BF) {
    const poly = cleanPoly(poly0); if (poly.length < 3 || polyArea(poly) <= 0) return false;
    const slope = 0.72, step = 1.2, ov = 0.45;
    const rings = [{ p: inset(poly, -ov), dist: -ov }];
    if (!insetOk(rings[0].p, poly)) return false;
    let cur = poly, dist = 0;
    for (let k = 0; k < 24; k++) { let st = step, q = inset(cur, st); if (!insetOk(cur, q)) { st = step / 2; q = inset(cur, st); if (!insetOk(cur, q)) { st = step / 4; q = inset(cur, st); if (!insetOk(cur, q)) break; } } cur = q; dist += st; rings.push({ p: q, dist }); }
    if (rings.length < 2) return false;
    const y0 = h - 0.15, Y = (dd) => y0 + (dd + ov) * slope, Vv = (dd) => ((dd + ov) * 1.25) / 1.6;
    for (let r = 0; r + 1 < rings.length; r++) {
      const A = rings[r], Bn = rings[r + 1];
      for (let i = 0; i < poly.length; i++) {
        const j = (i + 1) % poly.length;
        const ex = poly[j][0] - poly[i][0], ez = poly[j][1] - poly[i][1], el = Math.hypot(ex, ez) || 1;
        const ux = ex / el, uz = ez / el, U = (pt) => (pt[0] * ux + pt[1] * uz) / 1.6;
        const a1 = [A.p[i][0], Y(A.dist), A.p[i][1]], a2 = [A.p[j][0], Y(A.dist), A.p[j][1]], b2 = [Bn.p[j][0], Y(Bn.dist), Bn.p[j][1]], b1 = [Bn.p[i][0], Y(Bn.dist), Bn.p[i][1]];
        quad(BR, a1, a2, b2, b1, [U(A.p[i]), Vv(A.dist)], [U(A.p[j]), Vv(A.dist)], [U(Bn.p[j]), Vv(Bn.dist)], [U(Bn.p[i]), Vv(Bn.dist)], rc, [uz, 1.2, -ux]);
      }
    }
    const top = rings[rings.length - 1], yt = Y(top.dist);
    const tris = THREE.ShapeUtils.triangulateShape(top.p.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const [i0, i1, i2] of tris) { const P = (k) => [top.p[k][0], yt, top.p[k][1]]; tri(BR, P(i0), P(i1), P(i2), [top.p[i0][0] / 1.6, top.p[i0][1] / 1.6], [top.p[i1][0] / 1.6, top.p[i1][1] / 1.6], [top.p[i2][0] / 1.6, top.p[i2][1] / 1.6], rc, [0, 1, 0]); }
    return true;
  }

  function buildCity(scene) {
    const BG = buf(), BU = buf(), BR = buf(), BF = buf();
    D.buildings.forEach((b, i) => {
      const wc = WALLC[Math.floor(hsh(i) * WALLC.length)], rc = ROOFC[Math.floor(hsh(i + 50) * ROOFC.length)];
      let poly;
      if (b.rect) { const [cx, cz, ux, uz, a, bb] = b.rect; const vx = -uz, vz = ux; poly = [[cx - a * ux - bb * vx, cz - a * uz - bb * vz], [cx + a * ux - bb * vx, cz + a * uz - bb * vz], [cx + a * ux + bb * vx, cz + a * uz + bb * vz], [cx - a * ux + bb * vx, cz - a * uz + bb * vz]]; }
      else poly = b.p.slice();
      if (polyArea(poly) < 0) poly.reverse();
      const h = b.h, gh = Math.min(4.2, h);
      let acc = 0;
      for (let k = 0; k < poly.length; k++) {
        const [x1, z1] = poly[k], [x2, z2] = poly[(k + 1) % poly.length]; const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.05) continue;
        const n = [(z2 - z1) / len, 0, -(x2 - x1) / len];
        const u0 = acc / 3, u1 = (acc + len) / 3;
        quad(BG, [x1, 0, z1], [x2, 0, z2], [x2, gh, z2], [x1, gh, z1], [u0, 0], [u1, 0], [u1, 1], [u0, 1], wc, n);
        if (h > gh + 0.2) { const vt = (h - gh) / 3.1; quad(BU, [x1, gh, z1], [x2, gh, z2], [x2, h, z2], [x1, h, z1], [u0, 0], [u1, 0], [u1, vt], [u0, vt], wc, n); }
        acc += len;
      }
      if (b.rect) {
        const [cx, cz, ux, uz, a0, b0] = b.rect; const vx = -uz, vz = ux, o = 0.55, a = a0 + o, bb = b0 + o;
        const rh = Math.min(b0 * 0.85, 3.6), ry = h + rh, e = Math.max(0, a - bb);
        const P = (s, t, y) => [cx + s * ux + t * vx, y, cz + s * uz + t * vz];
        const A = P(-a, -bb, h - 0.15), Bq = P(a, -bb, h - 0.15), Cq = P(a, bb, h - 0.15), Dq = P(-a, bb, h - 0.15), R1 = P(-e, 0, ry), R2 = P(e, 0, ry);
        const center = [cx, h, cz];
        const face = (vs) => {
          const e0 = nrm(sub(vs[1], vs[0]));
          const uvs = vs.map((p) => { const d = sub(p, vs[0]); const u = dot(d, e0); const pp = [d[0] - e0[0] * u, d[1] - e0[1] * u, d[2] - e0[2] * u]; return [u / 1.6, Math.hypot(...pp) / 1.6]; });
          const c = vs.reduce((s, p) => [s[0] + p[0] / vs.length, s[1] + p[1] / vs.length, s[2] + p[2] / vs.length], [0, 0, 0]);
          const nExp = [c[0] - center[0], 2.5, c[2] - center[2]];
          for (let k = 1; k + 1 < vs.length; k++) tri(BR, vs[0], vs[k], vs[k + 1], uvs[0], uvs[k], uvs[k + 1], rc, nExp);
        };
        face([A, Bq, R2, R1]); face([Cq, Dq, R1, R2]); face([Bq, Cq, R2]); face([Dq, A, R1]);
        if (a0 * b0 > 18 && hsh(i + 9) > 0.35) { // dimnjak
          const s0 = (hsh(i + 3) - 0.5) * a0, t0 = b0 * 0.35, w = 0.35, y0 = h + rh * 0.35, y1 = ry + 0.7;
          const c4 = [[-w, -w], [w, -w], [w, w], [-w, w]].map(([s, t]) => [cx + (s0 + s) * ux + (t0 + t) * vx, cz + (s0 + s) * uz + (t0 + t) * vz]);
          for (let k = 0; k < 4; k++) { const [x1, z1] = c4[k], [x2, z2] = c4[(k + 1) % 4]; const ln = Math.hypot(x2 - x1, z2 - z1); quad(BF, [x1, y0, z1], [x2, y0, z2], [x2, y1, z2], [x1, y1, z1], [0, 0], [1, 0], [1, 1], [0, 1], CHIMC, [(z2 - z1) / ln, 0, -(x2 - x1) / ln]); }
          quad(BF, [c4[0][0], y1, c4[0][1]], [c4[1][0], y1, c4[1][1]], [c4[2][0], y1, c4[2][1]], [c4[3][0], y1, c4[3][1]], [0, 0], [1, 0], [1, 1], [0, 1], new THREE.Color('#6d4030'), [0, 1, 0]);
        }
      } else if (!hipPoly(poly, h, rc, BR, BF)) {
        const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, z)), []);
        for (const [i0, i1, i2] of tris) tri(BF, [poly[i0][0], h, poly[i0][1]], [poly[i1][0], h, poly[i1][1]], [poly[i2][0], h, poly[i2][1]], [0, 0], [0, 0], [0, 0], FLATC, [0, 1, 0]);
        for (let k = 0; k < poly.length; k++) { const [x1, z1] = poly[k], [x2, z2] = poly[(k + 1) % poly.length]; const len = Math.hypot(x2 - x1, z2 - z1); if (len < 0.05) continue; quad(BF, [x1, h, z1], [x2, h, z2], [x2, h + 0.5, z2], [x1, h + 0.5, z1], [0, 0], [0, 0], [0, 0], [0, 0], wc, [(z2 - z1) / len, 0, -(x2 - x1) / len]); }
      }
    });
    const add = (B, mat, glow) => { if (glow) glowMats.push(mat); if (!B.p.length) return; const m = new THREE.Mesh(toGeo(B), mat); m.castShadow = true; m.receiveShadow = true; scene.add(m); };
    add(BG, new THREE.MeshStandardMaterial({ map: T.shop, vertexColors: true, roughness: 0.9, emissive: '#ffffff', emissiveMap: T.shopGlow, emissiveIntensity: 0 }), 'glow');
    add(BU, new THREE.MeshStandardMaterial({ map: T.wall, vertexColors: true, roughness: 0.9, emissive: '#ffffff', emissiveMap: T.wallGlow, emissiveIntensity: 0 }), 'glow');
    add(BR, new THREE.MeshStandardMaterial({ map: T.roof, vertexColors: true, roughness: 0.75 }));
    add(BF, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  }
  function ribbon(pts, w, y, off = 0, uS = 3, vS = 3) {
    const pos = [], uv = [], idx = []; let L = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const nx = -tz, nz = tx; let m = 1;
      if (i > 0 && i < pts.length - 1) { const sx = p[0] - a[0], sz = p[1] - a[1], sl = Math.hypot(sx, sz) || 1; m = 1 / Math.max(0.55, nx * (-sz / sl) + nz * (sx / sl)); }
      if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const o1 = (off - w / 2) * m, o2 = (off + w / 2) * m;
      pos.push(p[0] + nx * o1, y, p[1] + nz * o1, p[0] + nx * o2, y, p[1] + nz * o2);
      uv.push((off - w / 2) / uS, L / vS, (off + w / 2) / uS, L / vS);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
    return g;
  }
  // put (uzorkovanje po dužini)
  const R = D.route, RC = [0]; for (let i = 1; i < R.length; i++) RC.push(RC[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]));
  const RL = RC[RC.length - 1];
  function pathAt(s) { s = Math.max(0, Math.min(RL - 0.001, s)); let i = 1; while (i < R.length - 1 && RC[i] < s) i++; const sl = RC[i] - RC[i - 1] || 1, u = (s - RC[i - 1]) / sl; const dx = (R[i][0] - R[i - 1][0]) / sl, dz = (R[i][1] - R[i - 1][1]) / sl; return { x: R[i - 1][0] + (R[i][0] - R[i - 1][0]) * u, z: R[i - 1][1] + (R[i][1] - R[i - 1][1]) * u, dx, dz }; }

  function buildStreetsAndPath(scene) {
    const gt = T.ground.clone(); gt.repeat.set(160, 160); gt.needsUpdate = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const pv = new THREE.MeshStandardMaterial({ map: T.paving, roughness: 0.9, color: '#f6efe2' });
    D.streets.forEach(([p, w], i) => { if (p.length < 2) return; const m = new THREE.Mesh(ribbon(p, w, 0.02 + i * 0.0004, 0, 4, 4), pv); m.receiveShadow = true; scene.add(m); });
    for (const r of D.river) { if (r.length < 2) continue; const wm = new THREE.Mesh(ribbon(r, 26, 0.12, 0, 26, 30), new THREE.MeshStandardMaterial({ color: '#2f6f73', roughness: 0.15, metalness: 0.2 })); wm.receiveShadow = true; scene.add(wm); for (const sd of [-1, 1]) scene.add(new THREE.Mesh(ribbon(r, 1.6, 0.3, sd * 13.4), M('#b9b0a0', { roughness: 0.9 }))); }
    const cm = new THREE.MeshStandardMaterial({ map: T.cobble, roughness: 0.85, color: '#e6d7bf' });
    const path = new THREE.Mesh(ribbon(R, D.PW, 0.07, 0, 3, 3), cm); path.receiveShadow = true; scene.add(path);
    const ao = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.16, depthWrite: false });
    for (const sd of [-1, 1]) {
      scene.add(new THREE.Mesh(ribbon(R, 1.1, 0.08, sd * (D.PW / 2 - 0.55)), ao));
      const cb = new THREE.Mesh(ribbon(R, 0.55, 0.22, sd * (D.PW / 2 + 0.27), 1, 1.2), M('#d8d0c2', { roughness: 0.8 })); cb.receiveShadow = true; scene.add(cb);
      scene.add(new THREE.Mesh(ribbon(R, 0.5, 0.03, sd * (D.PW / 2 + 0.8)), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.12, depthWrite: false })));
    }
  }
  function lampPost(withLight) {
    const g = new THREE.Group(); const iron = M('#22352b', { metalness: 0.5, roughness: 0.45 });
    mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.5, 12), iron, 0, 0.25, 0, g);
    mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.4, 10), iron, 0, 2.6, 0, g);
    mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.18, 6), iron, 0, 4.85, 0, g);
    const glassM = new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffc566', emissiveIntensity: 0.2, roughness: 0.2 }); lampMats.push(glassM);
    mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.8, 6), glassM, 0, 5.35, 0, g);
    mesh(new THREE.ConeGeometry(0.5, 0.45, 6), iron, 0, 5.98, 0, g);
    mesh(new THREE.SphereGeometry(0.08, 8, 6), iron, 0, 6.25, 0, g);
    if (withLight) { const l = new THREE.PointLight('#ffc47a', 0, 20, 1.6); l.position.set(0, 5.2, 0); g.add(l); lampLights.push(l); }
    return g;
  }
  function tree(sc) {
    const g = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.28, 0.4, 3.2, 10), M('#6b4a2f', { roughness: 0.9 }), 0, 1.6, 0, g);
    const greens = ['#5f8f3e', '#6c9c47', '#527f35'];
    for (let i = 0; i < 4; i++) { const r = 1.9 + rnd() * 0.8; const b = mesh(new THREE.IcosahedronGeometry(r, 3), M(greens[i % 3], { roughness: 0.8 }), (rnd() - 0.5) * 2.2, 4.3 + rnd() * 1.5, (rnd() - 0.5) * 2.2, g); b.scale.y = 0.85; }
    g.scale.setScalar(sc * 1.15);
    return g;
  }

  // ================= glavna mapa =================
  const box = document.getElementById('mapbox');
  const W = 390, H = 566;
  const ren = makeRenderer(W, H); box.appendChild(ren.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#bdb4a0');
  const Bd = D.bounds; const center = V((Bd.minx + Bd.maxx) / 2, 0, (Bd.minz + Bd.maxz) / 2);
  const ext = Math.max(Bd.maxx - Bd.minx, Bd.maxz - Bd.minz) / 2 + 55;
  allLights.push(makeLights(scene, center, ext));
  buildStreetsAndPath(scene);
  buildCity(scene);
  D.lamps.forEach(([x, z], i) => { const l = lampPost(i % 2 === 0); l.position.set(x, 0, z); scene.add(l); });
  D.trees.forEach(([x, z, s]) => { const t = tree(s); t.position.set(x, 0, z); scene.add(t); });

  const towers = D.towers.map((t) => { const g = makeTower(t.k); g.position.set(t.x, 0, t.z); scene.add(g); if (t.sel) { const ring = new THREE.Mesh(new THREE.RingGeometry(g.userData.range - 0.5, g.userData.range, 72), new THREE.MeshBasicMaterial({ color: '#ffd38a', transparent: true, opacity: 0.8, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(t.x, 0.3, t.z); scene.add(ring); const fill = new THREE.Mesh(new THREE.CircleGeometry(g.userData.range, 72), new THREE.MeshBasicMaterial({ color: '#ffd38a', transparent: true, opacity: 0.1, depthWrite: false })); fill.rotation.x = -Math.PI / 2; fill.position.set(t.x, 0.28, t.z); scene.add(fill); } return g; });
  // protivnici: talas 12
  const ES = 4.6;
  const wave = [['parking', 0], ['parking', 5], ['parking', 10], ['patrol', 26, 'KS'], ['marica', 52], ['pauk', 92], ['sipa', 120], ['traffic', 142], ['patrol', 170, 'RS'], ['parking', 205], ['patrol', 236, 'GR'], ['traffic', 262], ['parking', 290]];
  const enemies = wave.map(([k, s, ag]) => {
    const g = E[k](ag); const veh = !!g.userData.vehicle;
    if (!veh) g.scale.setScalar(ES);
    scene.add(g);
    const e = { g, k, s: s % RL, speed: veh ? 5.2 : k === 'traffic' ? 7 : 6, veh, hp: 1 };
    if (veh) { const pl = new THREE.PointLight(k === 'pauk' ? '#ff8a1c' : '#3a7dff', 0, 26, 1.4); pl.position.set(0, 5, 0); g.add(pl); beaconLights.push({ pl, e }); }
    return e;
  });

  // kamera
  const cam = new THREE.PerspectiveCamera(28, W / H, 1, 2000);
  (function fit() {
    const tilt = (48 * Math.PI) / 180, m = 3;
    const corners = [[Bd.minx - m, Bd.minz - m], [Bd.maxx + m, Bd.minz - m], [Bd.minx - m, Bd.maxz + m], [Bd.maxx + m, Bd.maxz + m]].map(([x, z]) => V(x, 0, z));
    let tgt = center.clone();
    for (let it = 0; it < 4; it++) {
      let lo = 20, hi = 3000;
      for (let k = 0; k < 40; k++) { const dd = (lo + hi) / 2; cam.position.set(tgt.x, dd * Math.cos(tilt), tgt.z + dd * Math.sin(tilt)); cam.lookAt(tgt); cam.updateMatrixWorld(); const ok = corners.every((v) => { const p = v.clone().project(cam); return Math.abs(p.x) <= 0.97 && Math.abs(p.y) <= 0.97; }); if (ok) hi = dd; else lo = dd; }
      cam.position.set(tgt.x, hi * Math.cos(tilt), tgt.z + hi * Math.sin(tilt)); cam.lookAt(tgt); cam.updateMatrixWorld();
      const ys = corners.map((v) => v.clone().project(cam).y); const mid = (Math.max(...ys) + Math.min(...ys)) / 2;
      tgt.z += mid * 25;
    }
  })();

  // projektili i efekti
  const cev = towers.find((t) => t.userData.k === 'cevabdzija'), seb = towers.find((t) => t.userData.k === 'sebilj'), gol = towers.find((t) => t.userData.k === 'golubar');
  const shots = [];
  const cevGeo = new THREE.CapsuleGeometry(0.28, 1.0, 4, 10), cevMat = M('#7a4526', { roughness: 0.5 });
  let water = null; const waterMat = new THREE.MeshStandardMaterial({ color: '#8fdcf5', transparent: true, opacity: 0.72, roughness: 0.05, emissive: '#2a6f8a', emissiveIntensity: 0.25 });
  const kmLayer = box; const kms = [];
  function popKM(pos, amount) { const el = document.createElement('div'); el.className = 'km'; el.textContent = `+${amount} KM`; kmLayer.appendChild(el); kms.push({ el, pos: pos.clone(), t: 0 }); }
  const REWARD = { parking: 2, patrol: 4, traffic: 4, sipa: 6, pauk: 15, marica: 25 };
  const posOf = (e) => e.g.position;
  function nearest(tw, range) { let best = null, bd = range; for (const e of enemies) { if (e.k === 'sipa' && tw.userData.k !== 'golubar') continue; const d = Math.hypot(e.g.position.x - tw.position.x, e.g.position.z - tw.position.z); if (d < bd) { bd = d; best = e; } } return best; }

  // ================= likovi izbliza =================
  const cast = document.getElementById('cast');
  const CW = 1040, CH = 480;
  const ren2 = makeRenderer(CW, CH); ren2.domElement.style.width = '100%'; ren2.domElement.style.height = 'auto'; cast.appendChild(ren2.domElement);
  const scene2 = new THREE.Scene(); scene2.background = new THREE.Color('#cbbfa6'); scene2.fog = new THREE.Fog('#cbbfa6', 120, 260);
  allLights.push(makeLights(scene2, V(0, 0, 0), 60));
  { const pt = T.cobble.clone(); pt.repeat.set(150, 150); pt.needsUpdate = true; const pl = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.85 })); pl.rotation.x = -Math.PI / 2; pl.receiveShadow = true; scene2.add(pl); }
  const castItems = [];
  const TL = [['cevabdzija', 'Ćevabdžija', 'osnovni bacač'], ['nana', 'Nana s oklagijom', 'izbliza, pite'], ['golubar', 'Golubar', 'zrak, vidi SIPU'], ['sebilj', 'Sebilj', 'voda i kontrola'], ['suvenirnica', 'Suvenirnica', 'zarada']];
  TL.forEach(([k, n, d], i) => { const g = makeTower(k); g.position.set(-42 + i * 21, 0, -13); g.rotation.y = 0.18; scene2.add(g); castItems.push({ g, n, d, top: true }); });
  const EL = [['parking', 'Parking služba', '', '', -47], ['officer', 'Policija KS', 'uniforma FBiH', 'KS', -38.5], ['officer', 'FUP', 'ista uniforma', 'FUP', -30], ['officer', 'Policija RS', '', 'RS', -21.5], ['officer', 'Granična', '', 'GR', -13], ['traffic', 'Saobraćajac', '', '', -4.5], ['sipa', 'SIPA u civilu', 'nevidljiv', '', 4], ['pauk', 'Pauk', 'oklop', '', 21], ['marica', 'Marica', 'izbacuje patrole', '', 40]];
  EL.forEach(([k, n, d, ag, x]) => { const g = E[k](ag); if (!g.userData.vehicle) { g.scale.setScalar(ES); g.rotation.y = -0.12; } else g.rotation.y = 0.95; g.position.set(x, 0, 10); scene2.add(g); castItems.push({ g, n, d, top: false }); });
  const cam2 = new THREE.PerspectiveCamera(30, CW / CH, 1, 1000); cam2.position.set(-3, 40, 96); cam2.lookAt(-3, 5, -1);
  const lbls = castItems.map((it) => { const el = document.createElement('div'); el.className = 'lbl'; el.innerHTML = `${it.n}${it.d ? `<small>${it.d}</small>` : ''}`; cast.appendChild(el); return el; });
  let alt = 0; castItems.forEach((it) => { if (!it.top && !it.g.userData.vehicle) alt++; if (it.top) { const bb = new THREE.Box3().setFromObject(it.g); it.anchor = V(it.g.position.x, bb.max.y + 1.2, it.g.position.z); } else it.anchor = V(it.g.position.x, 0, it.g.position.z + (it.g.userData.vehicle ? 6.5 : alt % 2 ? 2.4 : 7.4)); });
  function placeLabels() { const r = ren2.domElement.getBoundingClientRect(), cr = cast.getBoundingClientRect(); castItems.forEach((it, i) => { const p = it.anchor.clone().project(cam2); lbls[i].style.left = `${((p.x + 1) / 2) * r.width + (r.left - cr.left)}px`; lbls[i].style.top = `${((1 - p.y) / 2) * r.height + (r.top - cr.top)}px`; lbls[i].classList.toggle('up', it.top); }); }

  // ================= sličice tornjeva =================
  (function thumbs() {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(160, 140, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    const urls = {};
    for (const k of Object.keys(TW)) {
      const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#e8f0ff', '#a89880', 1.6)); const dl = new THREE.DirectionalLight('#fff3e0', 2.6); dl.position.set(-4, 8, 6); sc.add(dl);
      const g = TW[k](); sc.add(g); const bb = new THREE.Box3().setFromObject(g); const sz = bb.getSize(V()), c = bb.getCenter(V());
      const cm = new THREE.PerspectiveCamera(30, 160 / 140, 0.1, 500); const dist = Math.max(sz.x, sz.y * 1.15, sz.z) * 1.85;
      cm.position.set(c.x + dist * 0.35, c.y + dist * 0.45, c.z + dist * 0.85); cm.lookAt(c);
      r.render(sc, cm); urls[k] = r.domElement.toDataURL('image/png');
    }
    document.querySelectorAll('img[data-thumb]').forEach((im) => { im.src = urls[im.dataset.thumb] || ''; });
    r.dispose();
  })();

  // ================= petlja =================
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => applyMode(b.dataset.mode)));
  applyMode(MODES[location.hash.slice(1)] ? location.hash.slice(1) : 'dan');
  const clock = new THREE.Clock(); let t = 0, cevCd = 0.3, waterT = 0;
  function animatePerson(p, tt, moving) { const u = p.userData; if (!u || !u.legs) { if (p.userData && p.userData.pair) p.userData.pair.forEach((q) => animatePerson(q, tt, moving)); return; } const a = moving ? Math.sin(tt * 9 + u.phase) * 0.55 : 0; u.legs[0].rotation.x = a; u.legs[1].rotation.x = -a; u.arms[0].rotation.x = -a * 0.7; if (!u.keepArm) u.arms[1].rotation.x = moving ? a * 0.7 : u.arms[1].rotation.x; }
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05); t += dt;
    for (const e of enemies) {
      e.s += e.speed * dt; if (e.s >= RL) e.s -= RL;
      const p = pathAt(e.s); const lat = e.k === 'patrol' ? 0 : 0;
      e.g.position.set(p.x + lat, e.veh ? 0 : Math.abs(Math.sin(t * 9 + e.s)) * 0.12, p.z); e.g.rotation.y = Math.atan2(p.dx, p.dz);
      if (!e.veh) animatePerson(e.g, t, true);
      if (e.veh) { const on = 0.5 + 0.5 * Math.sin(t * 10); e.g.userData.beacons.forEach((m, i) => { m.emissiveIntensity = 0.4 + 2.2 * (e.g.userData.alt ? (i ? on : 1 - on) : on); }); }
    }
    for (const b of beaconLights) b.pl.intensity = MODES[mode].beacon * (0.35 + 0.65 * Math.abs(Math.sin(t * 6)));
    for (const tw of towers) {
      const u = tw.userData; if (u.smoke) u.smoke.forEach((m, i) => { const k = (t * 0.35 + i / u.smoke.length) % 1; m.position.y = 1.05 + k * 1.6; m.position.x = Math.sin(k * 5 + i) * 0.12; m.scale.setScalar(0.6 + k * 1.6); m.material.opacity = 0.55 * (1 - k); });
      if (u.flyers) u.flyers.forEach((p, i) => { const a = t * 0.9 + (i * Math.PI * 2) / 3; p.position.set(Math.sin(a) * 7, 12 + Math.sin(t * 2 + i) * 1.2, -0.6 + Math.cos(a) * 7); p.rotation.y = a + Math.PI / 2; p.userData.wings.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * Math.sin(t * 14 + i) * 0.6; }); });
      if (u.turn && u.range) { const tg = nearest(tw, u.range); if (tg) { const a = Math.atan2(tg.g.position.x - tw.position.x, tg.g.position.z - tw.position.z); u.turn.rotation.y += ((a - u.turn.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 8); } }
    }
    // ćevapi
    cevCd -= dt;
    if (cev && cevCd <= 0) { const tg = nearest(cev, cev.userData.range); if (tg) { const from = new THREE.Vector3(); cev.userData.hand.getWorldPosition(from); const m = new THREE.Mesh(cevGeo, cevMat); m.castShadow = true; scene.add(m); shots.push({ m, from, tg, t: 0 }); cevCd = 0.55; } else cevCd = 0.2; }
    for (let i = shots.length - 1; i >= 0; i--) { const sh = shots[i]; sh.t += dt / 0.42; const to = sh.tg.g.position.clone().add(V(0, 3.5, 0)); const p = sh.from.clone().lerp(to, sh.t); p.y += Math.sin(Math.PI * Math.min(1, sh.t)) * 4; sh.m.position.copy(p); sh.m.rotation.set(t * 12, 0, Math.PI / 2); if (sh.t >= 1) { scene.remove(sh.m); shots.splice(i, 1); if (Math.random() < 0.45) popKM(to, REWARD[sh.tg.k] || 2); } }
    // Sebilj mlaz
    waterT -= dt;
    if (seb && waterT <= 0) { waterT = 0.08; if (water) { scene.remove(water); water.geometry.dispose(); water = null; } const tg = nearest(seb, seb.userData.range); if (tg) { const a = seb.localToWorld(seb.userData.nozzle.clone()), b = tg.g.position.clone().add(V(0, 3, 0)); const mid = a.clone().lerp(b, 0.5); mid.y += 7; const wob = Math.sin(t * 20) * 0.08; water = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 24, 0.42 + wob, 10), waterMat); scene.add(water); } }
    for (let i = kms.length - 1; i >= 0; i--) { const k = kms[i]; k.t += dt; const p = k.pos.clone(); p.y += k.t * 6; p.project(cam); k.el.style.left = `${((p.x + 1) / 2) * W}px`; k.el.style.top = `${((1 - p.y) / 2) * H}px`; k.el.style.opacity = String(Math.max(0, 1 - k.t / 1.1)); if (k.t > 1.1) { k.el.remove(); kms.splice(i, 1); } }
    ren.render(scene, cam);
    // izbliza: lagano disanje
    castItems.forEach((it, i) => { const u = it.g.userData; if (u.smoke) u.smoke.forEach((m, j) => { const k = (t * 0.35 + j / u.smoke.length) % 1; m.position.y = 1.05 + k * 1.6; m.scale.setScalar(0.6 + k * 1.6); m.material.opacity = 0.55 * (1 - k); }); if (u.flyers) u.flyers.forEach((p, j) => { const a = t * 0.9 + (j * Math.PI * 2) / 3; p.position.set(Math.sin(a) * 6, 12 + Math.sin(t * 2 + j) * 1.2, -0.6 + Math.cos(a) * 6); p.rotation.y = a + Math.PI / 2; p.userData.wings.forEach((w, q) => { w.rotation.z = (q ? -1 : 1) * Math.sin(t * 14 + j) * 0.6; }); }); if (u.beacons) { const on = 0.5 + 0.5 * Math.sin(t * 10); u.beacons.forEach((m, q) => { m.emissiveIntensity = 0.4 + 2.2 * (u.alt ? (q ? on : 1 - on) : on); }); } if (u.legs || u.pair) { const pp = u.pair || [it.g]; pp.forEach((q) => { q.userData.head.rotation.y = Math.sin(t * 0.8 + i) * 0.25; }); } });
    ren2.render(scene2, cam2);
    requestAnimationFrame(frame);
  }
  placeLabels(); window.addEventListener('resize', placeLabels);
  frame();
}
