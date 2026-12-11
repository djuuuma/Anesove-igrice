/**
 * Modeli tornjeva (iz mockupa). Svaki toranj se spoji u nekoliko mreža: nepokretni dio, dio koji
 * se okreće prema meti i živi ukrasi (dim, golubovi). Svaka nadogradnja se vidi na modelu
 * (plan, odluka 13): grane `a` i `b` dodaju po jedan predmet za svaki kupljeni korak.
 */
import * as THREE from 'three';
import type { VrstaTornja } from '../logic/types';
import { M, MT, RB, T, V, gold, mesh, textTex } from './kit';
import { person } from './likovi';
import { kaoGrupa, spoji } from './spoji';

function baseDisc(parent: THREE.Object3D, r: number, h = 0.5) {
  const m = new THREE.MeshStandardMaterial({ map: T.cobble.clone(), color: '#d9d0c0', roughness: 0.85 });
  m.map!.repeat.set(r / 1.5, r / 1.5); m.map!.needsUpdate = true;
  mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 40), [M('#a99f8e', { roughness: 0.9 }), m, m], 0, h / 2, 0, parent);
}

export function pigeon(fly = false): THREE.Group {
  const g = new THREE.Group();
  const b = mesh(new THREE.SphereGeometry(0.3, 16, 12), M('#9aa3ad'), 0, 0.32, 0, g); b.scale.set(0.85, 0.8, 1.35);
  mesh(new THREE.SphereGeometry(0.16, 14, 10), M('#8b939e'), 0, 0.58, 0.34, g);
  mesh(new THREE.SphereGeometry(0.13, 12, 8), M('#5f7d6b', { roughness: 0.3, metalness: 0.3 }), 0, 0.46, 0.27, g);
  const bk = mesh(new THREE.ConeGeometry(0.04, 0.12, 8), M('#d9c8a8'), 0, 0.56, 0.52, g); bk.rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.025, 8, 6), M('#ff8a2a'), 0.1 * sx, 0.62, 0.45, g);
  const t = mesh(RB(0.22, 0.05, 0.36, 0.02), M('#6b737c'), 0, 0.34, -0.48, g); t.rotation.x = -0.2;
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.name = 'krilo'; piv.position.set(0.2 * sx, 0.4, 0); g.add(piv);
    const w = mesh(new THREE.SphereGeometry(0.3, 12, 8), M('#7f8893'), 0.2 * sx, 0, -0.05, piv); w.scale.set(fly ? 1.6 : 0.4, 0.14, 0.9);
  }
  return g;
}

/** Krila goluba (za mahanje). */
export function krila(p: THREE.Object3D): THREE.Object3D[] {
  return p.children.filter((c) => c.name === 'krilo');
}

interface Sirovi { g: THREE.Group; turn: THREE.Object3D | null; smoke: THREE.Mesh[]; flyers: THREE.Group[] }

/** Pod uglom `a` (oko osi Y) na udaljenosti `r`: [x, z]. */
const ugao = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
const plamenMat = () => new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff6a1a', emissiveIntensity: 1.6, roughness: 1 });
const zarMat = () => new THREE.MeshStandardMaterial({ color: '#2a1208', emissive: '#ff4a12', emissiveIntensity: 1.4, roughness: 1 });

const TW: Record<VrstaTornja, (a: number, b: number) => Sirovi> = {
  cevabdzija(a, b) {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s); s.scale.setScalar(4.2);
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
    const cevap = (x: number, y: number, z: number, rx: number, rz: number) => { const c = mesh(new THREE.CapsuleGeometry(0.03, 0.1, 4, 8), M('#7a4526', { roughness: 0.6 }), x, y, z, turn); c.rotation.set(rx, 0, rz); };
    // A: Pola porcije, Probija, Somun-bomba, Majstor sa čaršije
    if (a >= 1) { mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.03, 24), M('#f4f1e8', { roughness: 0.4 }), 0.72, 0.655, 0.3, turn); for (let i = 0; i < 5; i++) cevap(0.62 + i * 0.05, 0.69, 0.3, Math.PI / 2, 0); }
    if (a >= 2) {
      for (const x of [-0.5, 0.5]) mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), metal, x, 1.0, 0.32, turn);
      const r = mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.06, 6), M('#d4d4da', { metalness: 0.85, roughness: 0.25 }), 0, 1.13, 0.32, turn); r.rotation.z = Math.PI / 2;
      for (let i = 0; i < 6; i++) cevap(-0.3 + i * 0.12, 1.13, 0.32, 0, Math.PI / 2);
    }
    if (a >= 3) { mesh(RB(0.34, 0.18, 0.34, 0.03), MT(T.plank), 0.55, 0.09, -0.55, turn); for (let i = 0; i < 4; i++) mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 20), M('#e6c48d', { roughness: 0.85 }), 0.55, 0.21 + i * 0.055, -0.55, turn); }
    if (a >= 4) {
      const z = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2), new THREE.MeshStandardMaterial({ map: textTex('MAJSTOR', 256, 82, '#c99a2e', '#3a1f0c', 58), roughness: 0.4, metalness: 0.3 }));
      z.position.set(-0.78, 1.22, -0.22); turn.add(z);
      mesh(RB(0.66, 0.24, 0.04, 0.02), gold(), -0.78, 1.22, -0.25, turn);
    }
    // B: Vrelo s roštilja, S lukom, Žar, Mangal
    if (b >= 1) for (const x of [-0.3, 0, 0.3]) { const f = mesh(new THREE.ConeGeometry(0.07, 0.2, 10), plamenMat(), x, 1.04, 0.32, turn); f.castShadow = false; }
    if (b >= 2) {
      mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.12, 16), M('#8a6a3c', { roughness: 0.9 }), -0.62, 0.06, 0.62, turn);
      for (let i = 0; i < 5; i++) { const [x, z] = ugao(i * 1.26, 0.07); mesh(new THREE.SphereGeometry(0.065, 12, 10), M('#efe6d2', { roughness: 0.5 }), -0.62 + x, 0.15 + (i % 2) * 0.03, 0.62 + z, turn); }
    }
    if (b >= 3) {
      mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.24, 16, 1, true), M('#3b3b40', { metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }), -0.42, 0.12, -0.68, turn);
      mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), zarMat(), -0.42, 0.22, -0.68, turn);
    }
    if (b >= 4) {
      const cop = M('#b87333', { metalness: 0.7, roughness: 0.28 });
      for (let k = 0; k < 3; k++) { const [x, z] = ugao((k * Math.PI * 2) / 3, 0.2); const l = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), cop, x, 0.15, 0.86 + z, turn); l.rotation.z = x * 0.6; }
      mesh(new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M('#b87333', { metalness: 0.7, roughness: 0.28, side: THREE.DoubleSide }), 0, 0.42, 0.86, turn);
      mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 24), zarMat(), 0, 0.4, 0.86, turn);
      for (let k = 0; k < 4; k++) { const [x, z] = ugao(k * 1.57 + 0.4, 0.12); const f = mesh(new THREE.ConeGeometry(0.08, 0.34, 10), plamenMat(), x, 0.58, 0.86 + z, turn); f.castShadow = false; }
    }
    const smoke: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) { const m = mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ color: '#e8e4de', transparent: true, opacity: 0.5, roughness: 1, depthWrite: false }), 0, 1.1 + i * 0.25, 0.32, turn); m.castShadow = false; smoke.push(m); }
    return { g, turn, smoke, flyers: [] };
  },
  sebilj(a, b) {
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
    mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 8), gold(), 0, 8.6, 0, g);
    mesh(new THREE.SphereGeometry(0.26, 14, 10), gold(), 0, 8.15, 0, g);
    mesh(new THREE.SphereGeometry(0.17, 14, 10), gold(), 0, 8.75, 0, g);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 8 + (k * Math.PI) / 2, cx = Math.sin(a), cz = Math.cos(a);
      mesh(RB(1.2, 0.5, 0.7, 0.08), M('#bdb3a1'), cx * 3.55, 1.15, cz * 3.55, g).rotation.y = a;
      const tap = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 10), M('#b8893c', { metalness: 0.8, roughness: 0.3 }), cx * 3.15, 2.0, cz * 3.15, g); tap.rotation.set(Math.PI / 2, a, 0, 'YXZ');
      const st = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 8), new THREE.MeshStandardMaterial({ color: '#9fdcf2', transparent: true, opacity: 0.7, roughness: 0.1 }), cx * 3.38, 1.65, cz * 3.38, g); st.castShadow = false;
    }
    for (let i = 0; i < 7; i++) { const p = pigeon(); const u = i * 0.9 + 0.3, r = 5.1 + (i % 3) * 0.5; p.position.set(Math.sin(u) * r, 0, Math.cos(u) * r); p.rotation.y = u * 2.3; g.add(p); }
    const led = new THREE.MeshStandardMaterial({ color: '#d8f3ff', transparent: true, opacity: 0.85, roughness: 0.1, emissive: '#5fb0d0', emissiveIntensity: 0.25 });
    const snijeg = M('#f7fbff', { roughness: 0.9 });
    const mesing = M('#b8893c', { metalness: 0.8, roughness: 0.3 });
    // A: Prskalica, Ledena voda, Zaleđeno, Sarajevska zima
    if (a >= 1) for (let k = 0; k < 4; k++) { const u = (k * Math.PI) / 2, [x, z] = ugao(u, 4.45); const n = mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.7, 10), mesing, x, 4.3, z, g); n.rotation.set(1.1, u, 0, 'YXZ'); }
    if (a >= 2) for (let k = 0; k < 16; k++) { const [x, z] = ugao((k * Math.PI) / 8 + 0.2, 4.2); const h = 0.5 + (k % 3) * 0.25; const c = mesh(new THREE.ConeGeometry(0.11, h, 8), led, x, 4.3 - h / 2, z, g); c.rotation.x = Math.PI; c.castShadow = false; }
    if (a >= 3) {
      mesh(new THREE.CylinderGeometry(3.2, 4.45, 0.3, 8), snijeg, 0, 4.98, 0, g);
      const k = mesh(new THREE.SphereGeometry(2.5, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.22), snijeg, 0, 5.62, 0, g); k.scale.y = 1.05;
    }
    if (a >= 4) {
      const [x, z] = ugao(Math.PI * 1.875, 5.7);
      for (const [r, y] of [[0.95, 0.9], [0.7, 2.3], [0.5, 3.3]]) mesh(new THREE.SphereGeometry(r, 18, 14), snijeg, x, y, z, g);
      const nos = mesh(new THREE.ConeGeometry(0.1, 0.5, 8), M('#e8742a'), x + Math.sin(Math.PI * 1.875) * 0.6, 3.3, z + Math.cos(Math.PI * 1.875) * 0.6, g); nos.rotation.set(Math.PI / 2, Math.PI * 1.875, 0, 'YXZ');
      mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 16), M('#2a2420'), x, 3.85, z, g);
      const sal = mesh(new THREE.TorusGeometry(0.55, 0.13, 8, 20), M('#b3262e'), x, 2.85, z, g); sal.rotation.x = Math.PI / 2;
    }
    // B: Mlaz, Vrati se!, Prizemljeno, Miljacka nadošla
    if (b >= 1) {
      const [x, z] = ugao((Math.PI * 3) / 8, 4.35);
      const kot = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.35, 20), M('#c7302a', { roughness: 0.45 }), x, 1.3, z, g); kot.rotation.set(0, (Math.PI * 3) / 8, Math.PI / 2, 'YXZ');
      mesh(new THREE.TorusGeometry(0.48, 0.12, 8, 20), M('#e9d9b0'), x, 1.3, z, g).rotation.set(0, (Math.PI * 3) / 8 + Math.PI / 2, 0);
      for (const d of [-0.25, 0.25]) mesh(RB(0.12, 0.9, 0.12, 0.03), M('#4a4a50'), x + Math.cos((Math.PI * 3) / 8) * d, 0.85, z - Math.sin((Math.PI * 3) / 8) * d, g);
    }
    if (b >= 2) {
      const u = (Math.PI * 7) / 8, [x, z] = ugao(u, 4.4);
      mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8), M('#5d371d'), x, 1.7, z, g);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), new THREE.MeshStandardMaterial({ map: textTex('VRATIĆEŠ SE', 320, 100, '#f2e6c8', '#5d371d', 46), side: THREE.DoubleSide, roughness: 0.6 }));
      t.position.set(x, 2.6, z); t.rotation.y = u; g.add(t);
    }
    if (b >= 3) {
      const u = (Math.PI * 11) / 8, [x, z] = ugao(u, 4.4);
      mesh(RB(0.9, 0.6, 0.9, 0.1), M('#4a4a50', { metalness: 0.4 }), x, 0.8, z, g);
      const c = mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.8, 12), mesing, x, 1.7, z, g); c.rotation.set(0.6, u, 0, 'YXZ');
    }
    if (b >= 4) {
      const v = mesh(new THREE.RingGeometry(4.85, 6.6, 48), new THREE.MeshStandardMaterial({ color: '#5fb6d4', transparent: true, opacity: 0.75, roughness: 0.05, metalness: 0.2 }), 0, 0.14, 0, g); v.rotation.x = -Math.PI / 2; v.castShadow = false;
      const [x, z] = ugao(Math.PI * 0.62, 5.8);
      const cam = mesh(new THREE.ConeGeometry(0.5, 1.2, 4), M('#f7f3ea', { roughness: 0.7 }), x, 0.55, z, g); cam.rotation.set(Math.PI, 0.5, Math.PI / 2); cam.scale.set(1, 1, 0.45);
    }
    return { g, turn: null, smoke: [], flyers: [] };
  },
  golubar(a, b) {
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
    const flyers: THREE.Group[] = [];
    const leti = 3 + (a >= 1 ? 1 : 0) + (a >= 4 ? 4 : 0);
    for (let i = 0; i < leti; i++) { const p = pigeon(true); p.scale.setScalar(1.3); g.add(p); flyers.push(p); }
    const golub = (x: number, y: number, z: number, r: number, sk = 2.2) => { const p = pigeon(); p.position.set(x, y, z); p.rotation.y = r; p.scale.setScalar(sk); g.add(p); };
    // A: Veće jato, Golubije oko, Iznenađenje odozgo, Nebo nad Baščaršijom
    if (a >= 1) for (let i = 0; i < 3; i++) golub(-1.6 + i * 1.1, 0.45, 3.1 - (i % 2) * 0.4, 0.4 - i * 0.6);
    if (a >= 2) {
      const [x, z] = [-2.5, -1.9];
      for (let k = 0; k < 3; k++) { const [dx, dz] = ugao((k * Math.PI * 2) / 3, 0.6); const n = mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), M('#5a3a22'), x + dx * 0.6, 1.5, z + dz * 0.6, g); n.rotation.set(dz * 0.35, 0, -dx * 0.35); }
      const d = mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.9, 14), M('#b8893c', { metalness: 0.8, roughness: 0.3 }), x, 2.85, z, g); d.rotation.set(-0.9, 0.6, 0, 'YXZ');
    }
    if (a >= 3) {
      const p = mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), M('#6b4a2f'), 0, 5.6, -0.6, g); p.rotation.z = Math.PI / 2;
      for (let i = 0; i < 4; i++) golub(-1.5 + i, 5.7, -0.6, Math.PI * (i % 2), 1.6);
    }
    if (a >= 4) {
      mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), gold(), 0, 11.6, -0.6, g);
      const p = pigeon(); p.position.set(0, 12.3, -0.6); p.scale.setScalar(1.8);
      p.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = gold(); }); g.add(p);
    }
    // B: Hitna pošta, Preporučeno, Paket s kajmakom, Jato s Vijećnice
    if (b >= 1) {
      mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 8), M('#3b3f46'), 2.6, 1.25, -1.8, g);
      mesh(RB(1.0, 1.2, 0.7, 0.12), M('#f2c230', { roughness: 0.45 }), 2.6, 2.6, -1.8, g);
      mesh(RB(0.6, 0.08, 0.05, 0.02), M('#2a2a2a'), 2.6, 2.85, -1.44, g);
    }
    if (b >= 2) {
      mesh(RB(1.1, 0.8, 0.4, 0.12), M('#7a4a26', { roughness: 0.7 }), 0.5, 0.85, 3.3, g);
      for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(0.8, 0.05, 0.55), M('#f7f3ea'), -0.6 + i * 0.05, 0.5 + i * 0.06, 3.4, g).rotation.y = i * 0.3;
    }
    if (b >= 3) {
      for (let i = 0; i < 2; i++) { const k = mesh(RB(1.2 - i * 0.3, 0.8, 1.0 - i * 0.2, 0.05), M('#b48a5a', { roughness: 0.85 }), -2.6, 0.85 + i * 0.8, 1.6, g); k.rotation.y = i * 0.4; }
      mesh(new THREE.BoxGeometry(1.24, 0.06, 0.08), M('#e9e0c8'), -2.6, 1.26, 1.6, g);
    }
    if (b >= 4) {
      for (let i = 0; i < 6; i++) mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 16), M(i % 2 ? '#a5462e' : '#e0a458', { roughness: 0.7 }), 0, 0.7 + i * 0.5, -3.1, g);
      mesh(new THREE.SphereGeometry(0.75, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#5f9a86', { metalness: 0.2, roughness: 0.5 }), 0, 3.45, -3.1, g);
    }
    return { g, turn, smoke: [], flyers };
  },
  nana(a, b) {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s); s.scale.setScalar(4.1);
    baseDisc(s, 1.05, 0.08);
    mesh(new THREE.BoxGeometry(1.5, 0.025, 1.0), [M('#8a2f2a'), M('#8a2f2a'), MT(T.kilim, { roughness: 0.95 }), M('#8a2f2a'), M('#8a2f2a'), M('#8a2f2a')], 0, 0.095, 0.05, s);
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(0.012, 0.005, 0.06), M('#e7dbbe'), sx * 0.77, 0.1, -0.4 + i * 0.11, s).rotation.y = Math.PI / 2;
    const turn = new THREE.Group(); turn.position.y = 0.1; s.add(turn);
    const roll = new THREE.Group(); const rp = mesh(new THREE.CylinderGeometry(a >= 1 ? 0.036 : 0.028, a >= 1 ? 0.036 : 0.028, a >= 1 ? 0.92 : 0.62, 12), M(a >= 1 ? '#a8763f' : '#c99a62', { roughness: 0.6 }), 0, -0.5, 0.1, roll); rp.rotation.x = Math.PI / 2 - 0.3;
    const nana = person({ jacket: '#7a2e3b', pants: '#4c3d63', wideLegs: true, skirt: true, apron: '#e9dfc8', hat: 'scarf', glasses: true, hair: '#d9d4cc', skin: '#e9b896', hold: roll, shoes: '#3a2a20' });
    nana.position.z = -0.12; turn.add(nana);
    nana.userData.arms[1].rotation.x = -1.2;
    mesh(new THREE.CylinderGeometry(0.34, 0.31, 0.05, 32), M('#b87333', { metalness: 0.65, roughness: 0.3 }), 0.52, 0.13, 0.32, s);
    const pt = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshStandardMaterial({ map: T.pita, roughness: 0.7 })); pt.rotation.x = -Math.PI / 2; pt.position.set(0.52, 0.158, 0.32); s.add(pt);
    mesh(RB(0.42, 0.16, 0.34, 0.07), M('#8a2f2a', { roughness: 0.9 }), -0.5, 0.18, -0.3, s);
    const bakar = M('#b87333', { metalness: 0.65, roughness: 0.3 });
    const tepsija = (x: number, y: number, z: number, r: number, boja?: string) => {
      mesh(new THREE.CylinderGeometry(r, r * 0.92, 0.05, 28), bakar, x, y, z, s);
      const p = new THREE.Mesh(new THREE.CircleGeometry(r * 0.88, 28), boja ? M(boja, { roughness: 0.8 }) : new THREE.MeshStandardMaterial({ map: T.pita, roughness: 0.7 }));
      p.rotation.x = -Math.PI / 2; p.position.set(x, y + 0.028, z); s.add(p);
    };
    // A: Široki zamah (duža oklagija), Papuča, Ko je ovo napravio?!, Nana se naljutila
    if (a >= 2) for (const x of [-0.12, 0.04]) { mesh(RB(0.1, 0.05, 0.22, 0.03), M('#a3262a', { roughness: 0.6 }), x, 0.12, 0.62, s); mesh(RB(0.1, 0.03, 0.08, 0.015), M('#e2b44a'), x, 0.15, 0.58, s); }
    if (a >= 3) {
      const m = new THREE.Group(); m.position.set(-0.86, 0.1, 0.12); m.rotation.z = -0.25; s.add(m);
      mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 8), M('#a8763f'), 0, 0.5, 0, m);
      mesh(new THREE.ConeGeometry(0.12, 0.3, 12), M('#d9b45a', { roughness: 0.9 }), 0, 0.12, 0, m);
    }
    if (a >= 4) {
      const r2 = new THREE.Group(); const c = mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.92, 12), M('#a8763f', { roughness: 0.6 }), 0, -0.5, 0.1, r2); c.rotation.x = Math.PI / 2 - 0.3;
      nana.userData.arms[0].add(r2); nana.userData.arms[0].rotation.x = -1.2;
    }
    // B: Burek, Tri pite, Tepsija, Sofra
    if (b >= 1) { tepsija(0.55, 0.11, -0.45, 0.22); tepsija(0.55, 0.17, -0.45, 0.2); }
    if (b >= 2) [['#f3e6be', -0.24], [undefined, 0], ['#e3b55b', 0.24]].forEach(([c, x]) => tepsija(x as number, 0.11, -0.8, 0.12, c as string | undefined));
    if (b >= 3) {
      const t = mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.04, 32), bakar, -0.88, 0.48, -0.02, s); t.rotation.set(0, 0, Math.PI / 2 - 0.25);
    }
    if (b >= 4) {
      const drvo = M('#8a5a32', { roughness: 0.7 });
      mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 28), drvo, -0.52, 0.2, 0.48, s);
      mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 20), drvo, -0.52, 0.14, 0.48, s);
      for (let k = 0; k < 4; k++) { const [x, z] = ugao(k * 1.57 + 0.4, 0.18); mesh(new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M('#f4f1e8', { side: THREE.DoubleSide }), -0.52 + x, 0.27, 0.48 + z, s); }
      mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.16, 12), bakar, -0.52, 0.3, 0.48, s);
    }
    return { g, turn, smoke: [], flyers: [] };
  },
  suvenirnica(a, b) {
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
    const boje = ['#c7302a', '#2f6fb0', '#e0a43a', '#3f8f5a', '#8a3fa0'];
    // A: Razglednice, Džezve i fildžani, Turistički autobus (turista), Sezona na čaršiji
    if (a >= 1) {
      mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), M('#3b3f46', { metalness: 0.5 }), -3.6, 1.75, 0.6, g);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const u = (k * Math.PI) / 2 + r * 0.4; const [x, z] = ugao(u, 0.32); const c = mesh(new THREE.BoxGeometry(0.42, 0.55, 0.03), M(boje[(r * 4 + k) % 5], { roughness: 0.6 }), -3.6 + x, 1.2 + r * 0.7, 0.6 + z, g); c.rotation.y = u; }
    }
    if (a >= 2) {
      mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 24), M('#7a4a26'), -2.1, 1.3, 3.0, g);
      mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.85, 8), M('#5a3a22'), -2.1, 0.85, 3.0, g);
      mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 24), cop, -2.1, 1.36, 3.0, g);
      for (let k = 0; k < 5; k++) { const [x, z] = ugao(k * 1.26, 0.34); mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 12), M('#f4f1e8', { roughness: 0.3 }), -2.1 + x, 1.45, 3.0 + z, g); }
    }
    if (a >= 3) {
      const kamera = new THREE.Group(); mesh(RB(0.24, 0.16, 0.12, 0.03), M('#1d1d1f'), 0, -0.55, 0.12, kamera);
      const t = person({ jacket: '#3aa0c8', pants: '#e9dcc0', hat: 'cap', hatColor: '#f2c230', sunglasses: true, hair: '#c9a46a', hold: kamera });
      t.position.set(0.4, 0.45, 2.9); t.rotation.y = Math.PI + 0.3; t.scale.setScalar(2.4); g.add(t);
      t.userData.arms[1].rotation.x = -1.3;
      mesh(RB(0.5, 0.6, 0.3, 0.08), M('#c7302a'), 0.4 + Math.sin(0.3) * 0.5, 2.9, 2.9 + Math.cos(0.3) * 0.5, g);
    }
    if (a >= 4) for (let k = 0; k < 4; k++) {
      const x = -2.1 + k * 1.4;
      mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M('#2a2a2a'), x, 3.05, 2.2, g);
      mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.42, 8), new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#ffb347', emissiveIntensity: 1.3 }), x, 2.65, 2.2, g);
      mesh(new THREE.ConeGeometry(0.24, 0.2, 8), cop, x, 2.95, 2.2, g);
    }
    // B: Kasa, Mjenjačnica, Zlatarska radnja, Pazarni dan
    if (b >= 1) {
      mesh(RB(1.0, 1.3, 0.8, 0.05), MT(T.plank, { color: '#a77c55' }), 3.5, 1.1, 0.9, g);
      mesh(RB(0.8, 0.5, 0.6, 0.08), M('#3a3d42', { roughness: 0.4 }), 3.5, 2.0, 0.9, g);
      mesh(RB(0.5, 0.22, 0.05, 0.02), M('#9be07a', { emissive: '#4a8a3a', emissiveIntensity: 0.6 }), 3.5, 2.35, 0.62, g);
      mesh(RB(0.82, 0.08, 0.62, 0.03), gold(), 3.5, 2.27, 0.9, g);
    }
    if (b >= 2) {
      for (const d of [-0.95, 0.95]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), M('#3b3f46'), 2.6 + d, 1.6, 3.0, g);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.8), new THREE.MeshStandardMaterial({ map: textTex('MJENJAČNICA', 340, 130, '#1f3f66', '#f2c230', 48), side: THREE.DoubleSide, roughness: 0.5 }));
      t.position.set(2.6, 2.4, 3.0); t.rotation.y = -0.3; g.add(t);
    }
    if (b >= 3) {
      mesh(RB(1.0, 0.9, 0.8, 0.05), M('#5a1f2a', { roughness: 0.8 }), 3.4, 0.9, -0.9, g);
      for (let i = 0; i < 6; i++) { const red = i < 3 ? 0 : i < 5 ? 1 : 2; mesh(new THREE.BoxGeometry(0.3, 0.14, 0.18), gold(), 3.4 + (i - (red === 0 ? 1 : red === 1 ? 3.5 : 5)) * 0.32, 1.42 + red * 0.15, -0.9, g); }
    }
    if (b >= 4) for (let k = 0; k < 2; k++) {
      const [x, z] = [-3.2 + k * 0.4, -1.0 - k * 1.1];
      mesh(RB(1.0, 0.5, 0.8, 0.04), MT(T.plank, { color: '#c9a27a' }), x, 0.7, z, g);
      for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(0.17, 12, 10), M(k ? '#5c9a3a' : '#c7302a', { roughness: 0.5 }), x - 0.3 + (i % 3) * 0.3, 1.02, z - 0.15 + Math.floor(i / 3) * 0.3, g);
    }
    return { g, turn: null, smoke: [], flyers: [] };
  },
};

/** Veličina modela na mapi (prečnik oko 12 m, kao mjesto za toranj). */
const SKALA: Record<VrstaTornja, number> = { cevabdzija: 1.33, nana: 1.32, golubar: 1.42, suvenirnica: 1.4, sebilj: 1.36 };
/** Visina s koje toranj baca (m). */
export const VISINA_BACANJA: Record<VrstaTornja, number> = { cevabdzija: 7, nana: 5, golubar: 12.5, sebilj: 9.8, suvenirnica: 0 };

export interface ModelTornja { g: THREE.Group; turn: THREE.Object3D | null; smoke: THREE.Mesh[]; flyers: THREE.Group[] }

const kes = new Map<string, { stat: ReturnType<typeof spoji>; okret: ReturnType<typeof spoji> | null; okretM: THREE.Matrix4 | null; sirovi: Sirovi }>();

/** Ključ modela: vrsta i nadogradnje (isti ključ dijeli geometriju). */
export const kljucTornja = (vrsta: VrstaTornja, grane: readonly [number, number] = [0, 0]) => `${vrsta}:${grane[0]}:${grane[1]}`;

/** Toranj spojen u nekoliko mreža (geometrija se dijeli među istim tornjevima s istim nadogradnjama). */
export function napraviToranj(vrsta: VrstaTornja, grane: readonly [number, number] = [0, 0]): ModelTornja {
  const kljuc = kljucTornja(vrsta, grane);
  let k = kes.get(kljuc);
  if (!k) {
    const s = TW[vrsta](grane[0], grane[1]);
    s.g.updateMatrixWorld(true);
    const zivi = new Set<THREE.Object3D>([...s.smoke, ...s.flyers]);
    if (s.turn) zivi.add(s.turn);
    const stat = spoji(s.g, zivi);
    const okret = s.turn ? spoji(s.turn, new Set(s.smoke)) : null;
    const okretM = s.turn ? s.g.matrixWorld.clone().invert().multiply(s.turn.matrixWorld) : null;
    k = { stat, okret, okretM, sirovi: s };
    kes.set(kljuc, k);
  }
  const g = new THREE.Group();
  g.add(kaoGrupa(k.stat));
  let turn: THREE.Object3D | null = null;
  const smoke: THREE.Mesh[] = [];
  if (k.okret && k.okretM) {
    turn = kaoGrupa(k.okret);
    k.okretM.decompose(turn.position, turn.quaternion, turn.scale);
    for (const m of k.sirovi.smoke) { const c = m.clone(); c.material = (m.material as THREE.Material).clone(); turn.add(c); smoke.push(c); }
    const piv = new THREE.Group(); piv.position.copy(turn.position); g.add(piv);
    turn.position.set(0, 0, 0); piv.add(turn);
    turn = piv;
  }
  const flyers = k.sirovi.flyers.map((f) => { const c = f.clone(); g.add(c); return c; });
  g.scale.setScalar(SKALA[vrsta]);
  return { g, turn, smoke, flyers };
}

/** Sličice tornjeva za traku (crta ih poseban mali renderer, pa se ugasi). */
export function slicice(vrste: readonly VrstaTornja[]): Record<string, string> {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(160, 140, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  const urls: Record<string, string> = {};
  for (const k of vrste) {
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight('#e8f0ff', '#a89880', 1.6));
    const dl = new THREE.DirectionalLight('#fff3e0', 2.6); dl.position.set(-4, 8, 6); sc.add(dl);
    const g = napraviToranj(k).g; g.scale.setScalar(1); sc.add(g);
    const bb = new THREE.Box3().setFromObject(g); const sz = bb.getSize(V()), c = bb.getCenter(V());
    const cm = new THREE.PerspectiveCamera(30, 160 / 140, 0.1, 500); const dist = Math.max(sz.x, sz.y * 1.15, sz.z) * 1.85;
    cm.position.set(c.x + dist * 0.35, c.y + dist * 0.45, c.z + dist * 0.85); cm.lookAt(c);
    r.render(sc, cm); urls[k] = r.domElement.toDataURL('image/png');
  }
  r.dispose(); r.forceContextLoss();
  return urls;
}

/** Pravi Sebilj kao ukras na mapi (znamenitost), bez golubova koji se miču. */
export function ukrasSebilj(): THREE.Group {
  const g = napraviToranj('sebilj').g;
  g.scale.setScalar(1.2);
  return g;
}
