/**
 * Zgrade po kojima se mapa prepozna: bogomolje, Vijećnica, sahat-kula i bezistan iznad puta. Obrisi su iz
 * podataka mape, a izgled se crta ovdje. Krov bezistana se sam providi (`Krov`) dok je neko ispod njega.
 */
import * as THREE from 'three';
import type { Mapa, Put, Tacka, Zgrada } from '../maps/types';
import { FONT, M, hsh, kugla, kupa, mesh, rr, sitno, tex, valjak } from './kit';
import { KANAL, zakrpi } from './materijal';
import { type Buf, type P3, type UV, buf, cumOf, hipPoly, inset, inP, polyArea, quad, segDist, tackaNa, toGeo, tri } from './oblici';

/** Materijal koji svijetli po dobu dana (`KANAL`). */
export const svijetlo = (boja: string, sjaj: string, kanal: number, jacina = 1) => { const m = new THREE.MeshStandardMaterial({ color: boja, emissive: sjaj, emissiveIntensity: jacina, roughness: 0.3 }); m.userData.kanal = kanal; return m; };

const sredina = (p: Tacka[]): Tacka => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
const zlato = () => M('#d9b04a', { metalness: 0.7, roughness: 0.3 });

/** Posebna zgrada: dodaci iznad običnih zidova i krova, ili (Vijećnica, sahat-kula) cijeli model. */
export function znamenitaZgrada(parent: THREE.Object3D, scene: THREE.Object3D, b: Zgrada, sjever: Tacka, slike: THREE.Texture[]): void {
  if (b.vrsta === 'vijecnica') vijecnica(parent, scene, b.p, slike);
  else if (b.vrsta === 'sahat-kula') sahatKula(parent, b.p);
  else bogomolja(parent, b, sjever);
}
/** Zgrade koje imaju cijeli svoj model, pa im se ne prave obični zidovi i krov. */
export const SVOJ_MODEL = new Set(['vijecnica', 'sahat-kula']);

/** Bogomolje dobiju kupolu i munaru ili zvonike, da se prepoznaju. */
function bogomolja(parent: THREE.Object3D, b: Zgrada, sjever: Tacka): void {
  const p = b.p, n = p.length; const cx = p.reduce((s, q) => s + q[0], 0) / n, cz = p.reduce((s, q) => s + q[1], 0) / n;
  const r = Math.min(...p.map((q, i) => segDist(cx, cz, p[(i + n - 1) % n], q)));
  const lead = M('#8b9096', { roughness: 0.5, metalness: 0.3 }), white = M('#efe9dc', { roughness: 0.8 }), stone = M('#c9b48f', { roughness: 0.85 });
  if (b.vrsta === 'mosque') {
    // kupola na tamburu, iznad krova na četiri vode
    const R = Math.max(2.5, r * 0.62), y = b.h + Math.min(r * 0.5, 4);
    mesh(valjak(R * 1.06, R * 1.12, y - b.h + 1.6, 8), white, cx, b.h + (y - b.h + 1.6) / 2, cz, parent);
    for (let k = 0; k < 8; k++) { const u = (k * Math.PI) / 4 + Math.PI / 8; sitno(mesh(new THREE.BoxGeometry(R * 0.34, 1.1, 0.12), svijetlo('#2b3a48', '#ffb35c', KANAL.prozor), cx + Math.sin(u) * R * 1.03, y + 0.6, cz + Math.cos(u) * R * 1.03, parent)).rotation.y = u; }
    mesh(kugla(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lead, cx, y + 1.5, cz, parent).scale.y = 0.85;
    mesh(valjak(0.05, 0.12, 1.6, 6), M('#d9b04a', { metalness: 0.7, roughness: 0.3 }), cx, y + 1.5 + R * 0.85 + 0.7, cz, parent);
    const far = p.reduce((a, q) => (Math.hypot(q[0] - cx, q[1] - cz) > Math.hypot(a[0] - cx, a[1] - cz) ? q : a));
    const mx = far[0] + (cx - far[0]) * 0.12, mz = far[1] + (cz - far[1]) * 0.12, mh = b.h + 15;
    mesh(valjak(0.85, 1, mh, 12), white, mx, mh / 2, mz, parent);
    mesh(valjak(1.4, 1.0, 0.8, 12), white, mx, mh - 4, mz, parent);
    sitno(mesh(valjak(1.42, 1.42, 0.7, 12, 1, true), M('#cfc6b4', { roughness: 0.85, side: THREE.DoubleSide }), mx, mh - 3.3, mz, parent));
    sitno(mesh(valjak(0.9, 0.9, 0.35, 12), svijetlo('#e8dcc0', '#ffd28a', KANAL.fenjer), mx, mh - 2.2, mz, parent));
    mesh(kupa(1.05, 4.6, 12), lead, mx, mh + 2.3, mz, parent);
    mesh(kugla(0.22, 8, 6), M('#d9b04a', { metalness: 0.7, roughness: 0.3 }), mx, mh + 4.8, mz, parent);
  } else if (b.vrsta === 'cathedral' || b.vrsta === 'church') {
    const west = [-sjever[1], sjever[0]];
    const order = p.slice().sort((a, q) => (q[0] * west[0] + q[1] * west[1]) - (a[0] * west[0] + a[1] * west[1]));
    for (const q of order.slice(0, 2)) {
      const tx = q[0] + (cx - q[0]) * 0.14, tz = q[1] + (cz - q[1]) * 0.14, th = b.h + 13;
      mesh(new THREE.BoxGeometry(3.6, th, 3.6), stone, tx, th / 2, tz, parent);
      mesh(kupa(2.9, 6, 4), M('#5f6b6e', { roughness: 0.6 }), tx, th + 3, tz, parent).rotation.y = Math.PI / 4;
      mesh(new THREE.BoxGeometry(4.1, 0.5, 4.1), M('#ded0b4', { roughness: 0.85 }), tx, th, tz, parent);
      mesh(new THREE.BoxGeometry(0.16, 1.6, 0.16), M('#d9b04a', { metalness: 0.7, roughness: 0.3 }), tx, th + 6.7, tz, parent); mesh(new THREE.BoxGeometry(0.8, 0.16, 0.16), M('#d9b04a', { metalness: 0.7, roughness: 0.3 }), tx, th + 6.9, tz, parent);
      for (let k = 0; k < 4; k++) { const u = (k * Math.PI) / 2; sitno(mesh(new THREE.BoxGeometry(1.1, 2.4, 0.1), svijetlo('#2b3a48', '#ffb35c', KANAL.prozor), tx + Math.sin(u) * 1.82, th - 2.6, tz + Math.cos(u) * 1.82, parent)).rotation.y = u; }
    }
  } else {
    const R = Math.max(2, r * 0.6), y = b.h + Math.min(r * 0.45, 3.4);
    mesh(valjak(R * 1.05, R * 1.05, y - b.h + 1, 12), white, cx, b.h + (y - b.h + 1) / 2, cz, parent);
    mesh(kugla(R, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lead, cx, y + 1, cz, parent);
  }
}

/**
 * Dijelovi svakog puta [od, do] (m) koje zgrada ispred zaklanja kameri nagnutoj 48°. Skripta za mape
 * sklanja obične kuće s takvih mjesta, pa ovo daju samo sačuvane velike zgrade.
 */
export function izaZgrada(m: Mapa): [number, number][][] {
  const visoke = m.zgrade.map((b) => ({ p: b.p, h: b.vrsta === 'vijecnica' ? VISINA_V : b.vrsta === 'sahat-kula' ? 0 : b.h })).filter((b) => b.h > 6);
  return m.putevi.map(({ tacke }) => {
    const c = cumOf(tacke), o: [number, number][] = [];
    for (let s = 0; s < c[c.length - 1]; s += 2) {
      const { x, z } = tackaNa(tacke, c, s);
      if (!visoke.some((b) => { for (let d = 1; d < b.h * 1.11; d += 1.5) if (inP(x, z + d, b.p)) return true; return false; })) continue;
      const zadnji = o[o.length - 1];
      if (zadnji && s - 4 <= zadnji[1] + 4) zadnji[1] = s + 4; else o.push([s - 4, s + 4]);
    }
    return o;
  });
}

// ---------------- sahat-kula ----------------

/** Kamena kula sa satom na sve četiri strane; niža od prave (30 m), da ne zaklanja put. */
function sahatKula(parent: THREE.Object3D, p: Tacka[]): void {
  const g = new THREE.Group(), [cx, cz] = sredina(p), a = Math.sqrt(Math.abs(polyArea(p))) * 1.06, H = 21;
  const kamen = M('#d2c3a2', { roughness: 0.9 }), tamni = M('#b09f80', { roughness: 0.9 }), svijetli = M('#e9dfc8', { roughness: 0.85 });
  g.position.set(cx, 0, cz); g.rotation.y = Math.atan2(p[1][0] - p[0][0], p[1][1] - p[0][1]);
  const kutija = (w: number, h: number, y: number, m: THREE.Material) => mesh(new THREE.BoxGeometry(w, h, w), m, 0, y + h / 2, 0, g);
  kutija(a * 1.22, 1.2, 0, tamni); kutija(a, H, 0, kamen);
  // redovi kamena
  for (let y = 2.4; y < 13; y += 1.7) sitno(kutija(a + 0.08, 0.22, y, tamni));
  kutija(a * 1.16, 0.5, 14, svijetli); kutija(a * 1.24, 0.6, H, svijetli);
  for (let k = 0; k < 4; k++) {
    const s = new THREE.Group(); s.rotation.y = (k * Math.PI) / 2; g.add(s);
    const z = a / 2 + 0.06;
    // sat
    const okvir = mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.16, 20), zlato(), 0, 18, z, s); okvir.rotation.x = Math.PI / 2;
    const lice = sitno(mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.12, 20), svijetlo('#f7f1df', '#ffe2a8', KANAL.fenjer, 0.35), 0, 18, z + 0.06, s)); lice.rotation.x = Math.PI / 2;
    for (let i = 0; i < 12; i += 3) { const u = (i * Math.PI) / 6; sitno(mesh(new THREE.BoxGeometry(0.16, 0.34, 0.06), M('#2a2320'), Math.sin(u) * 1.08, 18 + Math.cos(u) * 1.08, z + 0.13, s)).rotation.z = -u; }
    for (const [d, u] of [[0.75, 0.9], [1.05, -1.9]]) sitno(mesh(new THREE.BoxGeometry(0.15, d, 0.06), M('#2a2320'), (Math.sin(u) * d) / 2, 18 + (Math.cos(u) * d) / 2, z + 0.15, s)).rotation.z = -u;
    // uski prozori ispod sata i na zidu
    for (const [x, y, h] of [[-0.62, 15.1, 1.2], [0.62, 15.1, 1.2], [0, 9, 1.7], [0, 4.4, 1.7]]) sitno(mesh(new THREE.BoxGeometry(0.62, h, 0.1), svijetlo('#2b2a30', '#ffb35c', KANAL.prozor, 0.8), x, y + h / 2, z, s));
  }
  const krov = mesh(kupa(a * 0.93, 5.2, 4), M('#6f7f7a', { roughness: 0.5, metalness: 0.35 }), 0, H + 0.6 + 2.6, 0, g); krov.rotation.y = Math.PI / 4;
  mesh(kugla(0.3, 8, 6), zlato(), 0, H + 6, 0, g); mesh(valjak(0.05, 0.09, 1.5, 5), zlato(), 0, H + 6.8, 0, g);
  parent.add(g);
}

// ---------------- Vijećnica ----------------

/** Visina zidova Vijećnice u igri (prava je viša; ovako put iza nje ostane bar djelimično vidljiv). */
const VISINA_V = 12.4;
const ZUTA = '#e9bd62', CRVENA = '#bd6a45', KREM = '#f4e8ca';

/** Luk potkovica, kao na prozorima Vijećnice: dno na `y`, širina `w`, ukupna visina `h` (y raste prema dolje). */
function potkovica(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const r = w * 0.6, cy = y - h + r, a = Math.acos(Math.min(1, w / 2 / r));
  g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, cy + Math.sin(a) * r); g.arc(x, cy, r, Math.PI - a, a); g.lineTo(x + w / 2, y); g.closePath();
}
/** Visina natpisa na vrhu slike fasade (px) i dio slike ispod njega. */
const NATPIS_V = 64, FASADA_V = 640 / (640 + NATPIS_V);
/** Fasada: četiri polja jedno do drugog (dva obična, lođa, ugaona kula), iznad njih natpis; `sjaj` = samo upaljeni prozori. */
function fasada(sjaj: boolean): THREE.CanvasTexture {
  const W = 256, H = 640, px = H / VISINA_V, Y = (m: number) => NATPIS_V + H - m * px;
  return tex(W * 4, H + NATPIS_V, (g) => {
    g.fillStyle = sjaj ? '#000' : ZUTA; g.fillRect(0, 0, W * 4, H + NATPIS_V);
    if (!sjaj) {
      for (let k = 0; k * 0.62 < VISINA_V; k += 2) { g.fillStyle = CRVENA; g.fillRect(0, Y((k + 1) * 0.62), W * 4, 0.62 * px); }
      for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(70,30,10,${hsh(i) * 0.1})`; g.fillRect(hsh(i + 0.5) * W * 4, NATPIS_V + hsh(i + 0.7) * H, 2, 2); }
      g.fillStyle = '#b8a78a'; g.fillRect(0, Y(0.8), W * 4, 0.8 * px);
      g.fillStyle = '#2f5a54'; g.fillRect(0, 0, W * 4, NATPIS_V); g.fillStyle = '#ffe9b4'; g.font = `800 60px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VIJEĆNICA', 220, 35);
    }
    const prozor = (x: number, m: number, w: number, h: number, okvir: number, upaljen: boolean) => {
      if (sjaj) { if (!upaljen) return; const gr = g.createLinearGradient(0, Y(m + h), 0, Y(m)); gr.addColorStop(0, '#ffe3a2'); gr.addColorStop(1, '#ff9a3c'); g.fillStyle = gr; potkovica(g, x, Y(m), w * px, h * px); g.fill(); return; }
      if (okvir) { g.fillStyle = KREM; potkovica(g, x, Y(m - 0.12), (w + okvir) * px, (h + okvir * 0.9) * px); g.fill(); }
      const gr = g.createLinearGradient(0, Y(m + h), 0, Y(m)); gr.addColorStop(0, '#24323c'); gr.addColorStop(1, '#5d7f8c');
      g.fillStyle = gr; potkovica(g, x, Y(m), w * px, h * px); g.fill();
    };
    const pojas = (m: number, h: number) => { if (sjaj) return; g.fillStyle = KREM; g.fillRect(0, Y(m + h), W * 4, h * px); g.fillStyle = 'rgba(80,40,20,.35)'; g.fillRect(0, Y(m), W * 4, 5); };
    pojas(4.1, 0.35); pojas(9.1, 0.3); pojas(11, 1.4);
    // šara ispod vijenca
    if (!sjaj) for (let i = 0; i < 32; i++) { const x = (i + 0.5) * 32, y = Y(11.7); g.fillStyle = i % 2 ? '#2f7f86' : '#a8402f'; g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 13, y); g.lineTo(x, y + 24); g.lineTo(x - 13, y); g.fill(); }
    for (let k = 0; k < 4; k++) {
      const c = W * (k + 0.5), pali = (n: number) => hsh(k * 7.7 + n) > 0.35;
      if (k === 2) { // lođa: visoki lukovi na bijelim stubovima, iza njih tama
        if (!sjaj) { g.fillStyle = KREM; g.fillRect(k * W, Y(9.1), W, 4.65 * px); }
        prozor(c, 4.45, 3.1, 4.4, 0, true); prozor(c, 0.8, 2.3, 3, 0.45, true);
        if (!sjaj) { g.fillStyle = '#fffaf0'; for (const s of [-1, 1]) { g.fillRect(c + s * 1.86 * px - 9, Y(7.2), 18, 2.7 * px); g.fillRect(c + s * 1.86 * px - 15, Y(7.3), 30, 9); } }
      } else {
        prozor(c, 1.3, 1.5, 2.3, 0.45, pali(1));
        if (!sjaj) { // ukrasni pravougaonik oko dvostrukog prozora
          g.fillStyle = KREM; g.fillRect(c - 1.6 * px, Y(8.8), 3.2 * px, 4 * px); g.strokeStyle = '#2f7f86'; g.lineWidth = 6; g.strokeRect(c - 1.45 * px, Y(8.65), 2.9 * px, 3.7 * px);
          g.fillStyle = '#a8402f'; g.beginPath(); g.arc(c, Y(8.2), 8, 0, 7); g.fill();
        }
        for (const s of [-1, 1]) prozor(c + s * 0.66 * px, 5.2, 0.95, 2.9, 0, pali(2));
      }
      for (const s of [-1, 0, 1]) prozor(c + s * 1.15 * px, 9.6, 0.62, 1.2, 0.22, pali(4 + s));
    }
  }, false);
}

/** Najveći upisani krug: tu stoji kupola. */
function unutra(p: Tacka[]): { x: number; z: number; r: number } {
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), n = { x: 0, z: 0, r: 0 };
  for (let x = Math.min(...xs); x < Math.max(...xs); x++) for (let z = Math.min(...zs); z < Math.max(...zs); z++) {
    if (!inP(x, z, p)) continue;
    const r = Math.min(...p.map((q, i) => segDist(x, z, q, p[(i + 1) % p.length])));
    if (r > n.r) Object.assign(n, { x, z, r });
  }
  return n;
}

/** Vijećnica: prugasti zidovi s lukovima, kruništa, ugaone kule, lođa prema rijeci i staklena kupola. */
function vijecnica(parent: THREE.Object3D, scene: THREE.Object3D, obris: Tacka[], slike: THREE.Texture[]): void {
  const p = polyArea(obris) < 0 ? obris.slice().reverse() : obris, H = VISINA_V, bijela = new THREE.Color('#fff'), Z = buf();
  const krem = M(KREM, { roughness: 0.85 }), zuta = M(ZUTA, { roughness: 0.85 }), crvena = M(CRVENA, { roughness: 0.85 });
  const [cx, cz] = sredina(p);
  /** Komad zida s jednim poljem fasade. */
  const polje = (a: Tacka, b: Tacka, k: number, n: P3) => {
    const u0 = k / 4 + 0.002, u1 = (k + 1) / 4 - 0.002;
    quad(Z, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]], [u0, 0], [u1, 0], [u1, FASADA_V - 0.001], [u0, FASADA_V - 0.001], bijela, n);
  };
  /** Kutija duž zida: sredina, dužina, visina, debljina i smjer. */
  const kutija = (x: number, y: number, z: number, d: number, h: number, w: number, ugao: number, m: THREE.Material) => { const q = mesh(new THREE.BoxGeometry(d, h, w), m, x, y, z, parent); q.rotation.y = ugao; return q; };
  const krunista = (a: Tacka, b: Tacka, y: number) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.9)), ugao = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; kutija(a[0] + (b[0] - a[0]) * t, y + 0.55, a[1] + (b[1] - a[1]) * t, Math.min(1.05, l * 0.7), 1.1, 0.5, ugao, i % 2 ? krem : zuta); }
  };
  const ivice = p.map((a, i) => {
    const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: P3 = [(b[1] - a[1]) / (l || 1), 0, -(b[0] - a[0]) / (l || 1)];
    return { a, b, l, n, ispred: n[0] * a[0] + n[2] * a[1] };
  });
  // lođa je na isturenom dijelu fasade koja gleda na rijeku (prema kameri)
  const naprijed = ivice.filter((e) => e.n[2] > 0.5 && e.l > 9), najdalje = Math.max(...naprijed.map((e) => e.ispred));
  const lodja = naprijed.filter((e) => e.ispred > najdalje - 1);
  for (const e of ivice) {
    if (e.l < 0.05) continue;
    const n = Math.max(1, Math.round(e.l / 4.2)), T = (t: number): Tacka => [e.a[0] + (e.b[0] - e.a[0]) * t, e.a[1] + (e.b[1] - e.a[1]) * t], ugao = -Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
    for (let i = 0; i < n; i++) polje(T(i / n), T((i + 1) / n), e.l < 2.6 ? 3 : lodja.includes(e) ? 2 : i % 2, e.n);
    const [mx, mz] = T(0.5);
    for (const [y, h, w] of [[4.3, 0.35, 0.5], [H, 0.5, 0.9]]) kutija(mx + e.n[0] * 0.05, y, mz + e.n[2] * 0.05, e.l + 0.3, h, w, ugao, krem);
    if (!lodja.includes(e)) krunista(e.a, e.b, H + 0.2);
  }
  // krov iza kruništa i povišen zid s natpisom iznad lođe
  const K = buf(), uvucen = inset(p, 1.1);
  if (!hipPoly(uvucen, H - 0.3, bijela, K, 0.3, 5)) for (const t of THREE.ShapeUtils.triangulateShape(p.map(([x, z]) => new THREE.Vector2(x, z)), [])) { const [a, b, c] = t.map((i): P3 => [p[i][0], H, p[i][1]]); const o: UV = [0, 0]; tri(K, a, b, c, o, o, o, bijela, [0, 1, 0]); }
  mesh(toGeo(K), M('#7c8f8a', { roughness: 0.55, metalness: 0.25 }), 0, 0, 0, parent);
  if (lodja.length) {
    const krajevi = lodja.flatMap((e) => [e.a, e.b]), t = lodja[0], smjer: Tacka = [-t.n[2], t.n[0]], duz = krajevi.map((q) => q[0] * smjer[0] + q[1] * smjer[1]);
    const d0 = Math.min(...duz), d1 = Math.max(...duz), l = d1 - d0, s = (d0 + d1) / 2, x = smjer[0] * s + t.n[0] * najdalje, z = smjer[1] * s + t.n[2] * najdalje, ugao = Math.atan2(t.n[0], t.n[2]);
    for (let k = 0; k < 4; k++) kutija(x - t.n[0] * 1.4, H + 0.35 + k * 0.62, z - t.n[2] * 1.4, l, 0.64, 2.8, ugao, k % 2 ? crvena : zuta);
    const A: Tacka = [x - (smjer[0] * l) / 2 - t.n[0] * 0.3, z - (smjer[1] * l) / 2 - t.n[2] * 0.3], B: Tacka = [A[0] + smjer[0] * l, A[1] + smjer[1] * l];
    kutija(x - t.n[0] * 1.4, H + 2.75, z - t.n[2] * 1.4, l + 0.5, 0.4, 3.2, ugao, krem); krunista(A, B, H + 2.9);
    const N = (d: number, y: number): P3 => [x + smjer[0] * d + t.n[0] * 0.12, H + y, z + smjer[1] * d + t.n[2] * 0.12], d = l * 0.31, desno = smjer[0] > 0 ? 1 : -1;
    quad(Z, N(-d * desno, 0.45), N(d * desno, 0.45), N(d * desno, 2.45), N(-d * desno, 2.45), [0, FASADA_V + 0.004], [0.43, FASADA_V + 0.004], [0.43, 0.998], [0, 0.998], bijela, t.n);
  }
  // ugaone kule
  const uglovi: Tacka[] = [];
  for (let k = 0; k < 3; k++) uglovi.push(p.filter((q) => uglovi.every((u) => Math.hypot(u[0] - q[0], u[1] - q[1]) > 24)).reduce((a, q) => (Math.hypot(q[0] - cx, q[1] - cz) > Math.hypot(a[0] - cx, a[1] - cz) ? q : a)));
  for (const [ux, uz] of uglovi) {
    const l = Math.hypot(ux - cx, uz - cz), R = 3.6, x = ux - ((ux - cx) / l) * R, z = uz - ((uz - cz) / l) * R, vrh = H + 3.4;
    const ugao8 = (k: number): Tacka => [x + Math.sin(((k + 0.5) * Math.PI) / 4) * R, z + Math.cos(((k + 0.5) * Math.PI) / 4) * R];
    for (let k = 0; k < 5; k++) mesh(valjak(R, R, 0.69, 8), k % 2 ? crvena : zuta, x, H + 0.35 + k * 0.68, z, parent).rotation.y = Math.PI / 8;
    mesh(valjak(R + 0.35, R + 0.35, 0.45, 8), krem, x, vrh, z, parent).rotation.y = Math.PI / 8;
    for (let k = 0; k < 8; k++) krunista(ugao8(k), ugao8(k + 1), vrh + 0.1);
    mesh(valjak(0.2, R - 0.5, 2.2, 8), M('#7c8f8a', { roughness: 0.55, metalness: 0.25 }), x, vrh + 1.3, z, parent).rotation.y = Math.PI / 8;
    mesh(kugla(0.35, 8, 6), zlato(), x, vrh + 2.7, z, parent);
  }
  // šestougaona kupola od obojenog stakla
  const k = unutra(p), R = Math.min(8.5, k.r * 0.66), y = H + 1.2, tambur = 3;
  mesh(valjak(R * 1.06, R * 1.1, tambur, 6), zuta, k.x, y + tambur / 2, k.z, parent);
  mesh(valjak(R * 1.14, R * 1.14, 0.45, 6), krem, k.x, y + tambur, k.z, parent);
  for (let i = 0; i < 6; i++) {
    const u = ((i + 0.5) * Math.PI) / 3, ap = R * 1.08 * Math.cos(Math.PI / 6);
    for (const s of [-1, 0, 1]) sitno(mesh(new THREE.BoxGeometry(R * 0.2, tambur * 0.62, 0.3), svijetlo('#33525c', '#ffb35c', KANAL.prozor), k.x + Math.sin(u) * ap + Math.cos(u) * s * R * 0.3, y + tambur * 0.5, k.z + Math.cos(u) * ap - Math.sin(u) * s * R * 0.3, parent)).rotation.y = u;
  }
  const staklo = mesh(kugla(R, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), svijetlo('#8fc4c6', '#ffcf86', KANAL.prozor, 0.55), k.x, y + tambur + 0.2, k.z, parent); staklo.scale.y = 0.82;
  for (let i = 0; i < 3; i++) { const rebro = mesh(new THREE.TorusGeometry(R * 1.005, 0.17, 5, 20, Math.PI), krem, k.x, y + tambur + 0.2, k.z, parent); rebro.rotation.y = (i * Math.PI) / 3; rebro.scale.y = 0.82; }
  for (const f of [0.42, 0.75]) { const prsten = mesh(new THREE.TorusGeometry(R * Math.cos(f) * 1.005, 0.12, 4, 20), krem, k.x, y + tambur + 0.2 + R * 0.82 * Math.sin(f), k.z, parent); prsten.rotation.x = Math.PI / 2; }
  mesh(valjak(0.8, 1.1, 1, 6), krem, k.x, y + tambur + R * 0.82 + 0.5, k.z, parent); mesh(kupa(1, 1.6, 6), zlato(), k.x, y + tambur + R * 0.82 + 1.8, k.z, parent);

  const map = fasada(false), emissiveMap = fasada(true); slike.push(map, emissiveMap);
  const zid = new THREE.Mesh(toGeo(Z), zakrpi(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.85, emissive: '#ffffff', emissiveMap }), 'zid'));
  zid.castShadow = zid.receiveShadow = true; scene.add(zid);
}

// ---------------- bezistan ----------------

/** Dio modela koji se providi dok igrač treba vidjeti šta je iza njega. */
export class Krov {
  readonly grupa = new THREE.Group();
  private sad = 1;
  /** `mat` mora biti providan; prvo se upiše dubina, pa se kroz krov vide samo likovi, a ne i njegova druga strana. */
  constructor(geo: THREE.BufferGeometry, private mat: THREE.MeshStandardMaterial) {
    const dubina = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    const boja = new THREE.Mesh(geo, mat); boja.castShadow = boja.receiveShadow = true;
    this.grupa.add(dubina, boja);
    this.red(2.4);
  }
  private red(r: number) { this.grupa.children.forEach((c, i) => { c.renderOrder = r + i * 0.1; }); }

  osvjezi(providno: boolean, dt: number): void {
    const cilj = providno ? 0.3 : 1;
    if (this.sad === cilj) return;
    this.sad += Math.sign(cilj - this.sad) * Math.min(Math.abs(cilj - this.sad), dt * 3.2);
    this.mat.opacity = this.sad;
    // providan krov ide poslije čestica, da se pogoci ispod njega vide; cijeli prije njih, da dim bude ispred
    this.red(this.sad < 0.95 ? 7 : 2.4);
  }
}

/** Poluširina zida i strehe (`KROV_R` u skripti za mape ostavlja 7,4 m). */
const ZID_B = 6.9, VISINA_B = 4.3, SVOD_B = 3.5;

/** Slika bezistana: polje zida s lukom, olovni svod, natpis i vrata. */
function slikaBezistana(sjaj: boolean): THREE.CanvasTexture {
  return tex(1024, 512, (g, w, h) => {
    g.fillStyle = sjaj ? '#000' : '#cdbd9c'; g.fillRect(0, 0, w, h);
    const luk = (x: number, dno: number, sir: number, vis: number) => { g.beginPath(); g.moveTo(x - sir / 2, dno); g.lineTo(x - sir / 2, dno - vis + sir / 2); g.arc(x, dno - vis + sir / 2, sir / 2, Math.PI, 0); g.lineTo(x + sir / 2, dno); g.closePath(); };
    const topla = (dno: number, vis: number) => { const s = g.createLinearGradient(0, dno - vis, 0, dno); s.addColorStop(0, '#ffdf9a'); s.addColorStop(1, '#ff9438'); g.fillStyle = s; };
    // zid (lijeva polovina): redovi kamena i dva polja s lukovima
    if (!sjaj) for (let r = 0; r < 9; r++) for (let c = -1; c < 9; c++) { const l = 176 + hsh(r * 9 + c) * 46; g.fillStyle = `rgb(${l},${l * 0.925},${l * 0.77})`; g.fillRect(c * 64 + (r % 2) * 32 + 2, 256 + r * 28.5 + 2, 60, 24.5); }
    for (const [i, x] of [128, 384].entries()) {
      if (!sjaj) { g.fillStyle = '#e6dabd'; luk(x, 494, 156, 196); g.fill(); g.fillStyle = '#2a211c'; luk(x, 494, 124, 178); g.fill(); g.fillStyle = i ? '#7b3a2a' : '#355b58'; g.fillRect(x - 62, 424, 124, 10); g.fillStyle = '#8a5d3b'; g.fillRect(x - 62, 462, 124, 32); }
      topla(494, 178); if (!sjaj) g.globalAlpha = 0.28; luk(x, 460, 108, 136); g.fill(); g.globalAlpha = 1;
      for (let k = 0; k < 5; k++) { g.fillStyle = sjaj ? 'rgba(0,0,0,.55)' : ['#c07a3e', '#a3322f', '#d9a441', '#3f6b72', '#e9d9a8'][(k + i * 2) % 5]; g.fillRect(x - 54 + k * 22, 436, 17, 26); }
    }
    // olovni svod (desno gore): ploče s rebrima
    if (!sjaj) {
      g.save(); g.beginPath(); g.rect(512, 0, 512, 256); g.clip(); g.fillStyle = '#8d979c'; g.fillRect(512, 0, 512, 256);
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${hsh(i) > 0.5 ? '255,255,255' : '40,55,60'},.06)`; g.fillRect(512 + hsh(i + 0.2) * 512, hsh(i + 0.4) * 256, 30 + hsh(i) * 80, 20); }
      for (let k = 0; k <= 8; k++) { g.fillStyle = 'rgba(35,45,50,.5)'; g.fillRect(512 + k * 64 - 3, 0, 5, 256); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(512 + k * 64 + 2, 0, 3, 256); }
      g.fillStyle = 'rgba(35,45,50,.28)'; for (const y of [62, 126, 190]) g.fillRect(512, y, 512, 3);
      g.restore();
    }
    // natpis (lijevo gore)
    if (!sjaj) {
      g.fillStyle = '#2f5a54'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#e8c878'; g.lineWidth = 7; rr(g, 9, 9, 494, 110, 12); g.stroke();
      g.fillStyle = '#ffe9b4'; g.font = `800 84px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BEZISTAN', 256, 70);
    }
    // staklo krovnih prozora i čist kamen
    g.fillStyle = sjaj ? '#ffc46a' : '#a9d3d6'; g.fillRect(0, 136, 120, 112);
    if (!sjaj) { g.fillStyle = '#e3d6b8'; g.fillRect(136, 136, 112, 112); g.fillStyle = '#8f979a'; g.fillRect(264, 136, 112, 112); }
  }, false);
}
const POLJA: Record<'zid' | 'svod' | 'natpis' | 'staklo' | 'kamen' | 'olovo', [number, number, number, number]> = {
  zid: [0, 0, 512, 256], svod: [512, 256, 512, 256], natpis: [0, 384, 512, 128], staklo: [8, 272, 104, 96], kamen: [144, 272, 96, 96], olovo: [272, 272, 96, 96],
};

/**
 * Bezistan iznad natkrivenog dijela puta: kameni zidovi s dućanima, dugačak olovni svod s prozorima i
 * kapije na krajevima. Svod i zid prema kameri vraća kao `Krov` koji se providi; stražnji zid, kapije i
 * podnožje ostaju (`parent`), a dućani s unutrašnje strane idu među ostale izloge (`izlozi`).
 */
export function bezistan(parent: THREE.Object3D, put: Put, [od, do_]: [number, number], izlozi: Buf, slike: THREE.Texture[]): Krov {
  const c = cumOf(put.tacke), KOR = 4, n = Math.max(2, Math.round((do_ - od) / KOR)), P = Array.from({ length: n + 1 }, (_, i) => tackaNa(put.tacke, c, od + ((do_ - od) * i) / n));
  // normala u svakom presjeku, da se zidovi i svod nastavljaju bez pukotina
  const N = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: -(b.z - a.z) / l, z: (b.x - a.x) / l }; });
  const T = (i: number, o: number, y: number): P3 => [P[i].x + N[i].x * o, y, P[i].z + N[i].z * o];
  const F = buf(), bijela = new THREE.Color('#fff'), kamen = M('#cbbb99', { roughness: 0.9 }), svijetli = M('#e6dabd', { roughness: 0.85 });
  const uv = (k: keyof typeof POLJA, u: number, v: number): UV => { const [x, y, w, h] = POLJA[k]; return [(x + 1 + u * (w - 2)) / 1024, (y + 1 + v * (h - 2)) / 512]; };
  const ploca = (k: keyof typeof POLJA, a: P3, b: P3, d: P3, e: P3, nn: P3, u0 = 0, u1 = 1, v0 = 0, v1 = 1) => quad(F, a, b, d, e, uv(k, u0, v0), uv(k, u1, v0), uv(k, u1, v1), uv(k, u0, v1), bijela, nn);
  const R = ZID_B + 0.45, svod = (t: number) => ({ o: -Math.cos(t * Math.PI) * R, y: VISINA_B + Math.sin(t * Math.PI) * SVOD_B }), KRISKI = 10;
  const juzna = N[Math.floor(n / 2)].z > 0 ? 1 : -1; // strana zida prema kameri
  for (let i = 0; i < n; i++) {
    const g = i % 2 ? [0.5, 1] : [0, 0.5];
    // zid prema kameri (providi se) i zid iza puta (stoji; iznutra su dućani)
    ploca('zid', T(i, juzna * ZID_B, 0.7), T(i + 1, juzna * ZID_B, 0.7), T(i + 1, juzna * ZID_B, VISINA_B), T(i, juzna * ZID_B, VISINA_B), [N[i].x * juzna, 0, N[i].z * juzna], g[0], g[1]);
    ploca('kamen', T(i, juzna * ZID_B, VISINA_B), T(i + 1, juzna * ZID_B, VISINA_B), T(i + 1, juzna * R, VISINA_B), T(i, juzna * R, VISINA_B), [N[i].x * juzna, 0.01, N[i].z * juzna]);
    const s = -juzna, q = Math.floor(hsh(i * 3.1) * 4), vani: P3 = [N[i].x * s, 0, N[i].z * s];
    quad(izlozi, T(i, s * 6.2, 0), T(i + 1, s * 6.2, 0), T(i + 1, s * 6.2, VISINA_B), T(i, s * 6.2, VISINA_B), [q, 0], [q + 1, 0], [q + 1, 1], [q, 1], bijela, [-vani[0], 0, -vani[2]]);
    for (let k = 0; k < KRISKI; k++) {
      const a = svod(k / KRISKI), b = svod((k + 1) / KRISKI), m = svod((k + 0.5) / KRISKI);
      ploca('svod', T(i, a.o, a.y), T(i + 1, a.o, a.y), T(i + 1, b.o, b.y), T(i, b.o, b.y), [N[i].x * m.o, (m.y - VISINA_B) * 2 + 0.2, N[i].z * m.o], g[0], g[1], k / KRISKI, (k + 1) / KRISKI);
    }
  }
  // bijeli kameni pojasevi preko svoda svakih 12 m, između njih stakleni prozori na sljemenu
  for (let i = 1; i < n; i++) {
    const w = 0.35, smjer = { x: N[i].z, z: -N[i].x }, S = (o: number, y: number, d: number): P3 => { const t = T(i, o, y); return [t[0] + smjer.x * d, t[1], t[2] + smjer.z * d]; };
    if (i % 3 === 0) for (let k = 0; k < KRISKI; k++) {
      const a = svod(k / KRISKI), b = svod((k + 1) / KRISKI), m = svod((k + 0.5) / KRISKI), d = 0.18;
      ploca('kamen', S(a.o, a.y + d, -w), S(a.o, a.y + d, w), S(b.o, b.y + d, w), S(b.o, b.y + d, -w), [N[i].x * m.o, 4, N[i].z * m.o]);
    } else if (i % 3 === 1 && i + 1 < n) {
      const y0 = VISINA_B + SVOD_B - 0.35, y1 = y0 + 1.15, y2 = y1 + 0.75, L = (o: number, y: number, d: number): P3 => { const t = T(i, o, y), z = T(i + 1, o, y); return [t[0] + (z[0] - t[0]) * d, y, t[2] + (z[2] - t[2]) * d]; };
      for (const s of [-1, 1]) {
        ploca('staklo', L(s * 1.3, y0, 0), L(s * 1.3, y0, 1), L(s * 1.3, y1, 1), L(s * 1.3, y1, 0), [N[i].x * s, 0, N[i].z * s]);
        ploca('olovo', L(s * 1.5, y1, -0.05), L(s * 1.5, y1, 1.05), L(0, y2, 1.05), L(0, y2, -0.05), [N[i].x * s, 1.5, N[i].z * s]);
      }
      for (const d of [0, 1]) for (const [y, v, k] of [[y0, y1, 'staklo'], [y1, y2, 'kamen']] as const) ploca(k, L(-1.3, y, d), L(1.3, y, d), L(k === 'kamen' ? 0 : 1.3, v, d), L(k === 'kamen' ? 0 : -1.3, v, d), [smjer.x * (d ? 1 : -1), 0, smjer.z * (d ? 1 : -1)]);
    }
  }
  // natpis nad bočnim ulazom, nagnut prema igraču
  const sr = Math.floor(n / 2), poluN = 6.4, uz = { x: Math.abs(N[sr].z), z: -N[sr].x * Math.sign(N[sr].z) };
  const L2 = (d: number, o: number, y: number): P3 => { const t = T(sr, juzna * o, y); return [t[0] + uz.x * d, y, t[2] + uz.z * d]; }, prema: P3 = [N[sr].x * juzna, 0.6, N[sr].z * juzna];
  ploca('natpis', L2(-poluN, R + 0.5, 3.9), L2(poluN, R + 0.5, 3.9), L2(poluN, R - 0.7, 6.7), L2(-poluN, R - 0.7, 6.7), prema);
  ploca('kamen', L2(-poluN - 0.3, R - 0.72, 6.75), L2(poluN + 0.3, R - 0.72, 6.75), L2(poluN + 0.3, R - 2.6, 6.75), L2(-poluN - 0.3, R - 2.6, 6.75), [0, 1, 0]);
  for (const s of [-1, 1]) { const x = s * (poluN + 0.05); const a = L2(x, R + 0.5, 3.9), b = L2(x, R - 0.7, 6.7), d = L2(x, R - 2.6, 6.7), e = L2(x, R - 2.6, 3.9); ploca('kamen', a, b, d, e, [uz.x * s, 0, uz.z * s]); }

  // što ostaje i kad je krov providan: podnožje, zid iza puta i kapije na krajevima
  const traka = (o: number, sir: number, vis: number, m: THREE.Material) => {
    const B = buf(), o0: UV = [0, 0], a = o - sir / 2, b = o + sir / 2;
    for (let i = 0; i < n; i++) {
      quad(B, T(i, a, vis), T(i + 1, a, vis), T(i + 1, b, vis), T(i, b, vis), o0, o0, o0, o0, bijela, [0, 1, 0]);
      for (const [q, s] of [[a, -1], [b, 1]]) quad(B, T(i, q, 0), T(i + 1, q, 0), T(i + 1, q, vis), T(i, q, vis), o0, o0, o0, o0, bijela, [N[i].x * s, 0, N[i].z * s]);
    }
    mesh(toGeo(B), m, 0, 0, 0, parent);
  };
  traka(juzna * (ZID_B - 0.35), 0.8, 0.7, kamen); traka(-juzna * (ZID_B - 0.3), 0.72, VISINA_B, kamen);
  for (const i of [0, n]) {
    const g = new THREE.Group(); g.position.set(P[i].x, 0, P[i].z); g.rotation.y = Math.atan2(-N[i].z, N[i].x);
    const VAN = ZID_B + 0.9, B: [number, number][] = [], U: [number, number][] = [];
    for (let k = 0; k <= 12; k++) { const t = (k / 12) * Math.PI; B.push([-Math.cos(t) * VAN, VISINA_B + 0.3 + Math.sin(t) * (SVOD_B + 0.7)]); U.push([-Math.cos(t) * 5.5, 3.2 + Math.sin(t) * 3.4]); }
    const luk = new THREE.Shape(); luk.moveTo(-VAN, 0); for (const q of B) luk.lineTo(...q); luk.lineTo(VAN, 0); luk.lineTo(5.5, 0); for (const q of U.slice().reverse()) luk.lineTo(...q); luk.lineTo(-5.5, 0); luk.closePath();
    mesh(new THREE.ExtrudeGeometry(luk, { depth: 1.5, bevelEnabled: false, curveSegments: 1 }), svijetli, 0, 0, -0.75, g);
    parent.add(g);
  }
  const map = slikaBezistana(false), emissiveMap = slikaBezistana(true); slike.push(map, emissiveMap);
  return new Krov(toGeo(F), zakrpi(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.75, transparent: true, emissive: '#ffffff', emissiveMap }), 'zid'));
}

// ---------------- račva ----------------

/** Putokaz s dvije strelice na mjestu gdje se put podijeli. */
export function putokaz(parent: THREE.Object3D, putevi: Put[]): void {
  const [a, b] = putevi;
  if (!a?.racva || !b?.racva) return;
  const ca = cumOf(a.tacke), cb = cumOf(b.tacke);
  for (let d = 4; d < a.racva[1] - a.racva[0]; d++) {
    const p = tackaNa(a.tacke, ca, a.racva[0] + d), q = tackaNa(b.tacke, cb, b.racva[0] + d);
    if (Math.hypot(p.x - q.x, p.z - q.z) < 17) continue;
    const g = new THREE.Group(), drvo = M('#7b5130', { roughness: 0.8 });
    mesh(valjak(0.2, 0.24, 6, 6), drvo, 0, 3, 0, g); mesh(kupa(0.42, 0.6, 6), M('#4c6b57'), 0, 6.3, 0, g);
    for (const [s, y] of [[-1, 5.2], [1, 3.9]]) {
      const o = new THREE.Shape([[0, -0.5], [2.6, -0.5], [3.4, 0], [2.6, 0.5], [0, 0.5]].map(([x, z]) => new THREE.Vector2(x * s, z)));
      mesh(new THREE.ExtrudeGeometry(o, { depth: 0.2, bevelEnabled: false }), M(s < 0 ? '#2f7f86' : '#c8892f'), 0, y, 0.1, g);
    }
    g.scale.setScalar(1.35); g.rotation.x = -0.12; g.position.set((p.x + q.x) / 2, 0, (p.z + q.z) / 2); parent.add(g);
    return;
  }
}
