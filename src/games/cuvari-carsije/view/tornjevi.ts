/**
 * Modeli tornjeva (iz mockupa). Svaki toranj ima nepokretni dio i dio koji se okreće prema meti; oba se
 * crtaju kroz `Gomila`, zajedno s istim tornjevima s istim nadogradnjama. Majstorima se miču ruke i
 * glava. Svaka nadogradnja se vidi na modelu (plan, odluka 13): grane `a` i `b` dodaju po jedan predmet
 * za svaki kupljeni korak.
 */
import * as THREE from 'three';
import type { VrstaTornja } from '../logic/types';
import { M, MT, RB, T, gold, kapsula, kugla, kupa, mesh, obruc, sitno, strug, textTex, uzDetalj, valjak } from './kit';
import { figura, savjetnik } from './figure';
import { type Covjek, person, zgloboviCovjeka } from './likovi';
import { DIO, KANAL, zajednicki } from './materijal';
import { type Model, type Zglob, kaoGrupa, spoji } from './spoji';

/** Boja vrste: prsten na postolju, sjaj oko tornja i kartica u traci. */
export const BOJA_TORNJA: Record<VrstaTornja, string> = { cevabdzija: '#ff8427', nana: '#ff4f74', golubar: '#4fb0ff', sebilj: '#2fdcb8', suvenirnica: '#ffd02e', kazandzija: '#a8e03c', harmonikas: '#b57bff', sahisti: '#f4f6ff' };

/** Visina postolja i poluprečnik (m). Poluprečnik je tačno mjesto tornja, pa se dva susjedna samo dodirnu. */
const POSTOLJE_H = 1.1, POSTOLJE_R = 6;

/** Uzdignuto kameno postolje s prstenom u boji vrste; svaka kupljena nadogradnja je zlatna kugla na rubu (grana A lijevo, B desno). */
function postolje(vrsta: VrstaTornja, grane: readonly [number, number]): THREE.Group {
  const p = new THREE.Group(), R = POSTOLJE_R, h = POSTOLJE_H, boja = BOJA_TORNJA[vrsta];
  mesh(valjak(R, R * 1.05, h, 48), [M('#c9b99c', { roughness: 0.9 }), MT(T.postolje, { color: '#fff3dc', roughness: 0.85 }), M('#8f8677')], 0, h / 2, 0, p);
  const obruc_ = sitno(mesh(obruc(R - 0.32, 0.34, 6, 64), M(boja, { emissive: boja, emissiveIntensity: 0.5, roughness: 0.5 }), 0, h, 0, p)); obruc_.rotation.x = Math.PI / 2; obruc_.scale.z = 0.7;
  grane.forEach((n, g) => { for (let k = 0; k < n; k++) {
    const [x, z] = ugao((g ? 1 : -1) * (0.2 + k * 0.27), R - 0.1);
    sitno(mesh(valjak(0.72, 0.8, 0.5, 14), M('#5a2f14', { roughness: 0.6 }), x, h, z, p));
    sitno(mesh(kugla(0.62, 14, 10), M('#ffd76a', { metalness: 0.35, roughness: 0.3, emissive: '#ffb81f', emissiveIntensity: 0.55 }), x, h + 0.45, z, p));
  } });
  return p;
}

/** Golub; `fly` = raširena krila. Krila su zglobovi (mašu u sjenčaru). */
export function pigeon(fly = false): THREE.Group & { userData: { krila: Zglob[] } } {
  const g = new THREE.Group() as THREE.Group & { userData: { krila: Zglob[] } };
  const b = mesh(kugla(0.3, 12, 8), M('#a7b0ba'), 0, 0.32, 0, g); b.scale.set(0.85, 0.8, 1.35);
  mesh(kugla(0.16, 10, 7), M('#8b939e'), 0, 0.58, 0.34, g);
  sitno(mesh(kugla(0.135, 9, 6), M('#5f7d6b', { roughness: 0.3, metalness: 0.3 }), 0, 0.46, 0.27, g));
  const bk = sitno(mesh(kupa(0.045, 0.14, 4), M('#e8b96a'), 0, 0.56, 0.52, g)); bk.rotation.x = Math.PI / 2;
  const t = mesh(new THREE.BoxGeometry(0.24, 0.05, 0.4), M('#6b737c'), 0, 0.34, -0.48, g); t.rotation.x = -0.2;
  const zg: Zglob[] = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.17 * sx, 0.42, 0); g.add(piv);
    if (fly) {
      // krilo: trougao s tamnim vrhom
      const k = new THREE.Shape(); k.moveTo(0, 0.3); k.lineTo(0.62 * sx, 0.18); k.lineTo(1.0 * sx, -0.12); k.lineTo(0.55 * sx, -0.22); k.lineTo(0, -0.3); k.closePath();
      const w = mesh(new THREE.ShapeGeometry(k), M('#c3cad2', { side: THREE.DoubleSide }), 0, 0, 0, piv); w.rotation.x = Math.PI / 2;
      const v = new THREE.Shape(); v.moveTo(0.66 * sx, 0.16); v.lineTo(1.0 * sx, -0.12); v.lineTo(0.62 * sx, -0.2); v.closePath();
      const q = sitno(mesh(new THREE.ShapeGeometry(v), M('#59616b', { side: THREE.DoubleSide }), 0, 0.012, 0, piv)); q.rotation.x = Math.PI / 2;
    } else { const w = mesh(kugla(0.3, 8, 6), M('#7f8893'), 0.08 * sx, -0.02, -0.05, piv); w.scale.set(0.4, 0.5, 1.0); }
    zg.push({ o: piv, dio: sx < 0 ? DIO.kriloL : DIO.kriloD });
  }
  g.userData = { krila: zg };
  return g;
}

/** Model prije spajanja: `turn` se okreće prema meti, `covjek` je majstor u njemu, `golubova` leti, a `tacni` kruži oko tornja. */
interface Sirovi { g: THREE.Group; turn: THREE.Object3D | null; covjek?: Covjek; zglobovi?: Zglob[]; golubova?: number; tacni?: number }

/** Pod uglom `a` (oko osi Y) na udaljenosti `r`: [x, z]. */
const ugao = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
const plamenMat = () => M('#ffb347', { emissive: '#ff6a1a', emissiveIntensity: 1.6, roughness: 1 });
const fenjerMat = () => { const m = new THREE.MeshStandardMaterial({ color: '#ffe3a0', emissive: '#ffb347', emissiveIntensity: 1 }); m.userData.kanal = KANAL.fenjer; return m; };
/** Bakar: tacne, kazani i džezve Kazandžije. */
export const bakarMat = () => M('#e58d4c', { metalness: 0.35, roughness: 0.3 });
const svijetliBakar = () => M('#ffc286', { metalness: 0.35, roughness: 0.25 });
const zarMat = () => M('#2a1208', { emissive: '#ff4a12', emissiveIntensity: 1.8, roughness: 1 });

/** Tacna okrenuta naprijed (prema +z): bakreni krug s rubom i ukucanom šarom; `nagib` je okrene prema nebu. */
export function tacna(u: THREE.Object3D, x: number, y: number, z: number, r: number, nagib = 0): THREE.Group {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = -nagib; u.add(g);
  mesh(valjak(r, r * 0.94, 0.035, 28), bakarMat(), 0, 0, 0, g).rotation.x = Math.PI / 2;
  // rub male tacne je ravan: s te daljine se ne vidi, a trouglova je četiri puta manje
  sitno(mesh(r > 0.25 ? obruc(r * 0.95, r * 0.075, 5, 24) : new THREE.RingGeometry(r * 0.87, r * 1.01, 14), svijetliBakar(), 0, 0, r > 0.25 ? 0.018 : 0.024, g));
  sitno(mesh(new THREE.RingGeometry(r * 0.51, r * 0.61, 14), M('#9a5226', { roughness: 0.6 }), 0, 0, 0.022, g));
  sitno(mesh(kugla(r * 0.22, 10, 6), svijetliBakar(), 0, 0, 0.012, g)).scale.z = 0.35;
  return g;
}

/** Stvar koju lik drži: `f` je crta u prostoru ruke (šaka je na y = -0,48). */
function uRuci(f: (r: THREE.Group) => void): THREE.Group { const r = new THREE.Group(); f(r); return r; }

/** Čekić u šaci; od „Kovanog čekića“ veći, sa zlatnim obručem. */
function cekic(r: THREE.Group, velik: boolean): void {
  const k = velik ? 1.5 : 1;
  mesh(valjak(0.022 * k, 0.026 * k, 0.5 * k, 8), M('#a8763f', { roughness: 0.6 }), 0, -0.5, 0.14 * k, r).rotation.x = Math.PI / 2;
  mesh(RB(0.26 * k, 0.12 * k, 0.12 * k, 0.025), M('#646873', { metalness: 0.45, roughness: 0.35 }), 0, -0.5, 0.38 * k, r);
  if (velik) mesh(RB(0.1, 0.2, 0.2, 0.02), gold(), 0, -0.5, 0.38 * k, r);
}

/** Harmonika na prsima: dva kućišta, mijeh s naborima, dirke i dugmad; ruke su joj sa strane. `rok` je električna, ljubičasta s munjom. */
function harmonika(c: Covjek, rok: boolean): void {
  const h = new THREE.Group(); h.position.set(0, 1.0, 0.38); h.scale.setScalar(1.15); c.add(h);
  const crvena = rok ? M('#7a2fe0', { roughness: 0.25, emissive: '#4a1aa0', emissiveIntensity: 0.5 }) : M('#e02a30', { roughness: 0.3 }), bijela = M('#f7f3ea', { roughness: 0.4 });
  for (const sx of [-1, 1]) {
    const k = new THREE.Group(); k.position.set(sx * 0.3, 0, -0.02); k.rotation.y = -sx * 0.3; h.add(k);
    mesh(RB(0.17, 0.52, 0.27, 0.04), crvena, 0, 0, 0, k);
    sitno(mesh(RB(0.176, 0.05, 0.276, 0.01), gold(), 0, 0.2, 0, k)); sitno(mesh(RB(0.176, 0.05, 0.276, 0.01), gold(), 0, -0.2, 0, k));
    if (sx > 0) {
      mesh(new THREE.BoxGeometry(0.06, 0.46, 0.13), bijela, 0.09, 0, 0.12, k);
      for (let i = 0; i < 5; i++) sitno(mesh(new THREE.BoxGeometry(0.05, 0.035, 0.07), M('#1d1d1f'), 0.1, -0.16 + i * 0.08, 0.17, k));
    } else for (let i = 0; i < 8; i++) sitno(mesh(new THREE.BoxGeometry(0.032, 0.032, 0.02), bijela, -0.03 + (i % 2) * 0.06, -0.12 + Math.floor(i / 2) * 0.08, 0.14, k));
  }
  // mijeh: nabori u luku između kućišta
  for (let i = 0; i < 7; i++) {
    const u = (i - 3) / 3, r = mesh(new THREE.BoxGeometry(0.052, 0.46, 0.22), i % 2 ? M('#2a1a24') : M('#f0c24a', { roughness: 0.5 }), u * 0.2, 0, 0.05 * (1 - u * u), h);
    r.rotation.y = -u * 0.25;
  }
  if (rok) {
    const k = new THREE.Shape(); k.moveTo(0.02, 0.2); k.lineTo(-0.11, -0.03); k.lineTo(-0.01, -0.03); k.lineTo(-0.05, -0.2); k.lineTo(0.12, 0.05); k.lineTo(0.02, 0.05); k.closePath();
    const m = mesh(new THREE.ShapeGeometry(k), M('#ffe14a', { emissive: '#ffb800', emissiveIntensity: 0.8, side: THREE.DoubleSide }), 0, 0, 0.18, h); m.scale.setScalar(1.1);
  }
  c.userData.arms.forEach((r, i) => { r.rotation.x = -0.95; r.rotation.z = (i ? 1 : -1) * 0.34; });
}

const TW: Record<VrstaTornja, (a: number, b: number) => Sirovi> = {
  cevabdzija(a, b) {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s); s.scale.setScalar(4.2);
    const turn = new THREE.Group(); turn.position.y = 0.12; s.add(turn);
    const metal = M('#2d2d31', { metalness: 0.55, roughness: 0.4 });
    for (const [x, z] of [[-0.4, -0.16], [0.4, -0.16], [-0.4, 0.16], [0.4, 0.16]]) mesh(valjak(0.022, 0.022, 0.78, 8), metal, x, 0.39, 0.32 + z, turn);
    mesh(RB(0.95, 0.17, 0.44, 0.03), metal, 0, 0.84, 0.32, turn);
    mesh(new THREE.BoxGeometry(0.86, 0.02, 0.35), zarMat(), 0, 0.93, 0.32, turn);
    for (let i = 0; i < 7; i++) mesh(new THREE.BoxGeometry(0.88, 0.012, 0.012), M('#555', { metalness: 0.8 }), 0, 0.95, 0.17 + i * 0.05, turn);
    for (let i = 0; i < 6; i++) { const c = mesh(kapsula(0.024, 0.08, 4, 8), M('#7a4526', { roughness: 0.6 }), -0.3 + i * 0.12, 0.975, 0.28 + (i % 2) * 0.08, turn); c.rotation.z = Math.PI / 2; }
    mesh(RB(0.36, 0.5, 0.3, 0.03), MT(T.plank), 0.72, 0.25, 0.3, turn);
    for (let i = 0; i < 3; i++) { const l = mesh(valjak(0.13, 0.13, 0.04, 20), M('#e2c38c', { roughness: 0.8 }), 0.72, 0.52 + i * 0.045, 0.3, turn); l.scale.z = 0.85; }
    const cook = person({ jacket: '#f4f1e8', pants: '#3a3a3a', apron: '#e9e4d6', hat: 'chef', mustache: true, hair: '#2a1f17' });
    cook.position.set(0, 0, -0.12); turn.add(cook);
    cook.userData.arms[1].rotation.x = -0.9;
    mesh(valjak(0.03, 0.035, 1.55, 8), M('#5a3a22'), -0.78, 0.78, -0.25, turn);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.28), new THREE.MeshStandardMaterial({ map: textTex('ĆEVAPI', 256, 100, '#7b1f2c', '#f6ead0', 64), roughness: 0.6 }));
    sign.position.set(-0.78, 1.5, -0.22); turn.add(sign);
    mesh(RB(0.74, 0.32, 0.04, 0.02), M('#4a2d18'), -0.78, 1.5, -0.25, turn);
    const cevap = (x: number, y: number, z: number, rx: number, rz: number) => { const c = mesh(kapsula(0.03, 0.1, 4, 8), M('#7a4526', { roughness: 0.6 }), x, y, z, turn); c.rotation.set(rx, 0, rz); };
    // A: Pola porcije, Probija, Somun-bomba, Majstor sa čaršije
    if (a >= 1) { mesh(valjak(0.17, 0.14, 0.03, 24), M('#f4f1e8', { roughness: 0.4 }), 0.72, 0.655, 0.3, turn); for (let i = 0; i < 5; i++) cevap(0.62 + i * 0.05, 0.69, 0.3, Math.PI / 2, 0); }
    if (a >= 2) {
      for (const x of [-0.5, 0.5]) mesh(valjak(0.02, 0.02, 0.3, 6), metal, x, 1.0, 0.32, turn);
      const r = mesh(valjak(0.014, 0.014, 1.06, 6), M('#d4d4da', { metalness: 0.85, roughness: 0.25 }), 0, 1.13, 0.32, turn); r.rotation.z = Math.PI / 2;
      for (let i = 0; i < 6; i++) cevap(-0.3 + i * 0.12, 1.13, 0.32, 0, Math.PI / 2);
    }
    if (a >= 3) { mesh(RB(0.34, 0.18, 0.34, 0.03), MT(T.plank), 0.55, 0.09, -0.55, turn); for (let i = 0; i < 4; i++) mesh(valjak(0.16, 0.16, 0.05, 20), M('#e6c48d', { roughness: 0.85 }), 0.55, 0.21 + i * 0.055, -0.55, turn); }
    if (a >= 4) {
      const z = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2), new THREE.MeshStandardMaterial({ map: textTex('MAJSTOR', 256, 82, '#c99a2e', '#3a1f0c', 58), roughness: 0.4, metalness: 0.3 }));
      z.position.set(-0.78, 1.22, -0.22); turn.add(z);
      mesh(RB(0.66, 0.24, 0.04, 0.02), gold(), -0.78, 1.22, -0.25, turn);
    }
    // B: Vrelo s roštilja, S lukom, Žar, Mangal
    if (b >= 1) for (const x of [-0.3, 0, 0.3]) { const f = mesh(kupa(0.07, 0.2, 10), plamenMat(), x, 1.04, 0.32, turn); f.castShadow = false; }
    if (b >= 2) {
      mesh(valjak(0.17, 0.12, 0.12, 16), M('#8a6a3c', { roughness: 0.9 }), -0.62, 0.06, 0.62, turn);
      for (let i = 0; i < 5; i++) { const [x, z] = ugao(i * 1.26, 0.07); mesh(kugla(0.065, 12, 10), M('#efe6d2', { roughness: 0.5 }), -0.62 + x, 0.15 + (i % 2) * 0.03, 0.62 + z, turn); }
    }
    if (b >= 3) {
      mesh(valjak(0.15, 0.12, 0.24, 16, 1, true), M('#3b3b40', { metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }), -0.42, 0.12, -0.68, turn);
      mesh(valjak(0.14, 0.14, 0.03, 16), zarMat(), -0.42, 0.22, -0.68, turn);
    }
    if (b >= 4) {
      const cop = M('#b87333', { metalness: 0.7, roughness: 0.28 });
      for (let k = 0; k < 3; k++) { const [x, z] = ugao((k * Math.PI * 2) / 3, 0.2); const l = mesh(valjak(0.02, 0.02, 0.3, 6), cop, x, 0.15, 0.86 + z, turn); l.rotation.z = x * 0.6; }
      mesh(kugla(0.3, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M('#b87333', { metalness: 0.7, roughness: 0.28, side: THREE.DoubleSide }), 0, 0.42, 0.86, turn);
      mesh(valjak(0.28, 0.28, 0.03, 24), zarMat(), 0, 0.4, 0.86, turn);
      for (let k = 0; k < 4; k++) { const [x, z] = ugao(k * 1.57 + 0.4, 0.12); const f = mesh(kupa(0.08, 0.34, 10), plamenMat(), x, 0.58, 0.86 + z, turn); f.castShadow = false; }
    }
    return { g, turn, covjek: cook };
  },
  sebilj(a, b) {
    const g = new THREE.Group();
    mesh(valjak(4.6, 4.85, 0.5, 8), M('#cfc5b3', { roughness: 0.85 }), 0, 0.25, 0, g);
    mesh(valjak(3.9, 4.0, 0.45, 8), M('#d8cfbe', { roughness: 0.85 }), 0, 0.72, 0, g);
    mesh(valjak(2.7, 2.7, 3.4, 8), M('#2a1a10'), 0, 2.65, 0, g);
    const lt = T.lattice.clone(); lt.repeat.set(8, 1);
    mesh(valjak(2.9, 2.9, 3.4, 8, 1, true), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.7, side: THREE.DoubleSide }), 0, 2.65, 0, g);
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; mesh(RB(0.32, 3.5, 0.32, 0.06), M('#9a5f30'), Math.sin(a) * 2.95, 2.65, Math.cos(a) * 2.95, g); }
    mesh(valjak(4.35, 4.35, 0.16, 8), M('#7a4722'), 0, 4.38, 0, g);
    mesh(valjak(3.1, 4.3, 0.62, 8), M('#a5682f', { roughness: 0.7 }), 0, 4.75, 0, g);
    mesh(valjak(2.3, 2.5, 0.55, 28), M('#5fc0a4', { roughness: 0.5, metalness: 0.15 }), 0, 5.3, 0, g);
    mesh(kugla(2.45, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), M('#38b092', { roughness: 0.4, metalness: 0.2 }), 0, 5.55, 0, g);
    mesh(valjak(0.08, 0.1, 1.5, 8), gold(), 0, 8.6, 0, g);
    mesh(kugla(0.26, 14, 10), gold(), 0, 8.15, 0, g);
    mesh(kugla(0.17, 14, 10), gold(), 0, 8.75, 0, g);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 8 + (k * Math.PI) / 2, cx = Math.sin(a), cz = Math.cos(a);
      mesh(RB(1.2, 0.5, 0.7, 0.08), M('#bdb3a1'), cx * 3.55, 1.15, cz * 3.55, g).rotation.y = a;
      const tap = mesh(valjak(0.08, 0.08, 0.5, 10), M('#b8893c', { metalness: 0.8, roughness: 0.3 }), cx * 3.15, 2.0, cz * 3.15, g); tap.rotation.set(Math.PI / 2, a, 0, 'YXZ');
      const st = mesh(valjak(0.06, 0.06, 0.65, 8), new THREE.MeshStandardMaterial({ color: '#9fdcf2', transparent: true, opacity: 0.7, roughness: 0.1 }), cx * 3.38, 1.65, cz * 3.38, g); st.castShadow = false;
    }
    for (let i = 0; i < 7; i++) { const p = pigeon(); const u = i * 0.9 + 0.3, r = 5.1 + (i % 3) * 0.5; p.position.set(Math.sin(u) * r, 0, Math.cos(u) * r); p.rotation.y = u * 2.3; g.add(p); }
    const led = new THREE.MeshStandardMaterial({ color: '#d8f3ff', transparent: true, opacity: 0.85, roughness: 0.1, emissive: '#5fb0d0', emissiveIntensity: 0.25 });
    const snijeg = M('#f7fbff', { roughness: 0.9 });
    const mesing = M('#b8893c', { metalness: 0.8, roughness: 0.3 });
    // A: Prskalica, Ledena voda, Zaleđeno, Sarajevska zima
    if (a >= 1) for (let k = 0; k < 4; k++) { const u = (k * Math.PI) / 2, [x, z] = ugao(u, 4.45); const n = mesh(valjak(0.1, 0.16, 0.7, 10), mesing, x, 4.3, z, g); n.rotation.set(1.1, u, 0, 'YXZ'); }
    if (a >= 2) for (let k = 0; k < 16; k++) { const [x, z] = ugao((k * Math.PI) / 8 + 0.2, 4.2); const h = 0.5 + (k % 3) * 0.25; const c = mesh(kupa(0.11, h, 8), led, x, 4.3 - h / 2, z, g); c.rotation.x = Math.PI; c.castShadow = false; }
    if (a >= 3) {
      mesh(valjak(3.2, 4.45, 0.3, 8), snijeg, 0, 4.98, 0, g);
      const k = mesh(kugla(2.5, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.22), snijeg, 0, 5.62, 0, g); k.scale.y = 1.05;
    }
    if (a >= 4) {
      const [x, z] = ugao(Math.PI * 1.875, 5.7);
      for (const [r, y] of [[0.95, 0.9], [0.7, 2.3], [0.5, 3.3]]) mesh(kugla(r, 18, 14), snijeg, x, y, z, g);
      const nos = mesh(kupa(0.1, 0.5, 8), M('#e8742a'), x + Math.sin(Math.PI * 1.875) * 0.6, 3.3, z + Math.cos(Math.PI * 1.875) * 0.6, g); nos.rotation.set(Math.PI / 2, Math.PI * 1.875, 0, 'YXZ');
      mesh(valjak(0.42, 0.42, 0.5, 16), M('#2a2420'), x, 3.85, z, g);
      const sal = mesh(obruc(0.55, 0.13, 8, 20), M('#b3262e'), x, 2.85, z, g); sal.rotation.x = Math.PI / 2;
    }
    // B: Mlaz, Vrati se!, Prizemljeno, Miljacka nadošla
    if (b >= 1) {
      const [x, z] = ugao((Math.PI * 3) / 8, 4.35);
      const kot = mesh(valjak(0.6, 0.6, 0.35, 20), M('#c7302a', { roughness: 0.45 }), x, 1.3, z, g); kot.rotation.set(0, (Math.PI * 3) / 8, Math.PI / 2, 'YXZ');
      mesh(obruc(0.48, 0.12, 8, 20), M('#e9d9b0'), x, 1.3, z, g).rotation.set(0, (Math.PI * 3) / 8 + Math.PI / 2, 0);
      for (const d of [-0.25, 0.25]) mesh(RB(0.12, 0.9, 0.12, 0.03), M('#4a4a50'), x + Math.cos((Math.PI * 3) / 8) * d, 0.85, z - Math.sin((Math.PI * 3) / 8) * d, g);
    }
    if (b >= 2) {
      const u = (Math.PI * 7) / 8, [x, z] = ugao(u, 4.4);
      mesh(valjak(0.07, 0.07, 2.4, 8), M('#5d371d'), x, 1.7, z, g);
      const t = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), new THREE.MeshStandardMaterial({ map: textTex('VRATIĆEŠ SE', 320, 100, '#f2e6c8', '#5d371d', 46), side: THREE.DoubleSide, roughness: 0.6 }));
      t.position.set(x, 2.6, z); t.rotation.y = u; g.add(t);
    }
    if (b >= 3) {
      const u = (Math.PI * 11) / 8, [x, z] = ugao(u, 4.4);
      mesh(RB(0.9, 0.6, 0.9, 0.1), M('#4a4a50', { metalness: 0.4 }), x, 0.8, z, g);
      const c = mesh(valjak(0.2, 0.3, 1.8, 12), mesing, x, 1.7, z, g); c.rotation.set(0.6, u, 0, 'YXZ');
    }
    if (b >= 4) {
      const v = mesh(new THREE.RingGeometry(4.85, 6.6, 48), new THREE.MeshStandardMaterial({ color: '#5fb6d4', transparent: true, opacity: 0.75, roughness: 0.05, metalness: 0.2 }), 0, 0.14, 0, g); v.rotation.x = -Math.PI / 2; v.castShadow = false;
      const [x, z] = ugao(Math.PI * 0.62, 5.8);
      const cam = mesh(kupa(0.5, 1.2, 4), M('#f7f3ea', { roughness: 0.7 }), x, 0.55, z, g); cam.rotation.set(Math.PI, 0.5, Math.PI / 2); cam.scale.set(1, 1, 0.45);
    }
    return { g, turn: null };
  },
  golubar(a, b) {
    const g = new THREE.Group();
    const wood = MT(T.plank, { color: '#f0c794' });
    mesh(valjak(0.32, 0.42, 7.6, 12), M('#9a6b42', { roughness: 0.8 }), 0, 4.2, -0.6, g);
    for (const sx of [-1, 1]) { const b = mesh(valjak(0.14, 0.14, 2.6, 8), M('#9a6b42'), sx * 0.8, 6.9, -0.6, g); b.rotation.z = sx * 0.7; }
    const house = new THREE.Group(); house.position.set(0, 8.9, -0.6); g.add(house);
    mesh(RB(3.4, 2.4, 2.7, 0.08), wood, 0, 0, 0, house);
    const front = sitno(new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.3), MT(T.dove, { roughness: 0.8 }))); front.position.set(0, 0, 1.36); house.add(front);
    mesh(RB(3.8, 0.12, 0.6, 0.03), M('#6b4a2f'), 0, -0.85, 1.55, house);
    const roof = mesh(kupa(2.75, 1.6, 4), MT(T.roof, { color: '#f07a3e', roughness: 0.75 }), 0, 2.0, 0, house); roof.rotation.y = Math.PI / 4; roof.scale.set(1.3, 1, 1.05);
    for (const [x, y, z, r] of [[-1.1, 2.05, 0.3, 0.4], [0.8, 2.25, -0.2, -0.8], [1.5, -0.62, 1.6, 0.2], [-0.6, -0.62, 1.62, -0.3]]) { const p = pigeon(); p.position.set(x, y, z); p.rotation.y = r; house.add(p); }
    const man = person({ jacket: '#3f86cf', pants: '#4a5160', hat: 'flat', hatColor: '#2f5f96', mustache: true, hair: '#cfcac2', hold: (() => { const b = new THREE.Group(); mesh(RB(0.22, 0.26, 0.16, 0.05), M('#d8c79f'), 0, -0.55, 0.08, b); return b; })() });
    const turn = new THREE.Group(); turn.position.set(1.9, 0.45, 1.6); turn.scale.setScalar(3.9); turn.add(man); g.add(turn);
    const golubova = 3 + (a >= 1 ? 1 : 0) + (a >= 4 ? 4 : 0);
    const golub = (x: number, y: number, z: number, r: number, sk = 2.2) => { const p = pigeon(); p.position.set(x, y, z); p.rotation.y = r; p.scale.setScalar(sk); g.add(p); };
    // A: Veće jato, Golubije oko, Iznenađenje odozgo, Nebo nad Baščaršijom
    if (a >= 1) for (let i = 0; i < 3; i++) golub(-1.6 + i * 1.1, 0.45, 3.1 - (i % 2) * 0.4, 0.4 - i * 0.6);
    if (a >= 2) {
      const [x, z] = [-2.5, -1.9];
      for (let k = 0; k < 3; k++) { const [dx, dz] = ugao((k * Math.PI * 2) / 3, 0.6); const n = mesh(valjak(0.06, 0.06, 2.4, 6), M('#5a3a22'), x + dx * 0.6, 1.5, z + dz * 0.6, g); n.rotation.set(dz * 0.35, 0, -dx * 0.35); }
      const d = mesh(valjak(0.16, 0.24, 1.9, 14), M('#b8893c', { metalness: 0.8, roughness: 0.3 }), x, 2.85, z, g); d.rotation.set(-0.9, 0.6, 0, 'YXZ');
    }
    if (a >= 3) {
      const p = mesh(valjak(0.08, 0.08, 3.6, 8), M('#6b4a2f'), 0, 5.6, -0.6, g); p.rotation.z = Math.PI / 2;
      for (let i = 0; i < 4; i++) golub(-1.5 + i, 5.7, -0.6, Math.PI * (i % 2), 1.6);
    }
    if (a >= 4) {
      mesh(valjak(0.05, 0.05, 1.4, 6), gold(), 0, 11.6, -0.6, g);
      const p = pigeon(); p.position.set(0, 12.3, -0.6); p.scale.setScalar(1.8);
      p.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = gold(); }); g.add(p);
    }
    // B: Hitna pošta, Preporučeno, Paket s kajmakom, Jato s Vijećnice
    if (b >= 1) {
      mesh(valjak(0.1, 0.1, 1.6, 8), M('#3b3f46'), 2.6, 1.25, -1.8, g);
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
      for (let i = 0; i < 6; i++) mesh(valjak(0.75, 0.75, 0.5, 16), M(i % 2 ? '#a5462e' : '#e0a458', { roughness: 0.7 }), 0, 0.7 + i * 0.5, -3.1, g);
      mesh(kugla(0.75, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#5f9a86', { metalness: 0.2, roughness: 0.5 }), 0, 3.45, -3.1, g);
    }
    return { g, turn, covjek: man, golubova };
  },
  nana(a, b) {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s); s.scale.setScalar(4.1);
    mesh(new THREE.BoxGeometry(1.5, 0.025, 1.0), [M('#8a2f2a'), M('#8a2f2a'), MT(T.kilim, { roughness: 0.95 }), M('#8a2f2a'), M('#8a2f2a'), M('#8a2f2a')], 0, 0.095, 0.05, s);
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(0.012, 0.005, 0.06), M('#e7dbbe'), sx * 0.77, 0.1, -0.4 + i * 0.11, s).rotation.y = Math.PI / 2;
    const turn = new THREE.Group(); turn.position.y = 0.1; s.add(turn);
    const roll = new THREE.Group(); const rp = mesh(valjak(a >= 1 ? 0.036 : 0.028, a >= 1 ? 0.036 : 0.028, a >= 1 ? 0.92 : 0.62, 12), M(a >= 1 ? '#a8763f' : '#c99a62', { roughness: 0.6 }), 0, -0.5, 0.1, roll); rp.rotation.x = Math.PI / 2 - 0.3;
    const nana = person({ jacket: '#c8324f', pants: '#6a4f94', wideLegs: true, skirt: true, apron: '#e9dfc8', hat: 'scarf', glasses: true, hair: '#d9d4cc', skin: '#e9b896', hold: roll, shoes: '#3a2a20' });
    nana.position.z = -0.12; turn.add(nana);
    nana.userData.arms[1].rotation.x = -1.2;
    mesh(valjak(0.34, 0.31, 0.05, 32), M('#b87333', { metalness: 0.65, roughness: 0.3 }), 0.52, 0.13, 0.32, s);
    const pt = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshStandardMaterial({ map: T.pita, roughness: 0.7 })); pt.rotation.x = -Math.PI / 2; pt.position.set(0.52, 0.158, 0.32); s.add(pt);
    mesh(RB(0.42, 0.16, 0.34, 0.07), M('#8a2f2a', { roughness: 0.9 }), -0.5, 0.18, -0.3, s);
    const bakar = M('#b87333', { metalness: 0.65, roughness: 0.3 });
    const tepsija = (x: number, y: number, z: number, r: number, boja?: string) => {
      mesh(valjak(r, r * 0.92, 0.05, 28), bakar, x, y, z, s);
      const p = new THREE.Mesh(new THREE.CircleGeometry(r * 0.88, 28), boja ? M(boja, { roughness: 0.8 }) : new THREE.MeshStandardMaterial({ map: T.pita, roughness: 0.7 }));
      p.rotation.x = -Math.PI / 2; p.position.set(x, y + 0.028, z); s.add(p);
    };
    // A: Široki zamah (duža oklagija), Papuča, Ko je ovo napravio?!, Nana se naljutila
    if (a >= 2) for (const x of [-0.12, 0.04]) { mesh(RB(0.1, 0.05, 0.22, 0.03), M('#a3262a', { roughness: 0.6 }), x, 0.12, 0.62, s); mesh(RB(0.1, 0.03, 0.08, 0.015), M('#e2b44a'), x, 0.15, 0.58, s); }
    if (a >= 3) {
      const m = new THREE.Group(); m.position.set(-0.86, 0.1, 0.12); m.rotation.z = -0.25; s.add(m);
      mesh(valjak(0.018, 0.018, 0.9, 8), M('#a8763f'), 0, 0.5, 0, m);
      mesh(kupa(0.12, 0.3, 12), M('#d9b45a', { roughness: 0.9 }), 0, 0.12, 0, m);
    }
    if (a >= 4) {
      const r2 = new THREE.Group(); const c = mesh(valjak(0.036, 0.036, 0.92, 12), M('#a8763f', { roughness: 0.6 }), 0, -0.5, 0.1, r2); c.rotation.x = Math.PI / 2 - 0.3;
      nana.userData.arms[0].add(r2); nana.userData.arms[0].rotation.x = -1.2;
    }
    // B: Burek, Tri pite, Tepsija, Sofra
    if (b >= 1) { tepsija(0.55, 0.11, -0.45, 0.22); tepsija(0.55, 0.17, -0.45, 0.2); }
    if (b >= 2) [['#f3e6be', -0.24], [undefined, 0], ['#e3b55b', 0.24]].forEach(([c, x]) => tepsija(x as number, 0.11, -0.8, 0.12, c as string | undefined));
    if (b >= 3) {
      const t = mesh(valjak(0.42, 0.4, 0.04, 32), bakar, -0.88, 0.48, -0.02, s); t.rotation.set(0, 0, Math.PI / 2 - 0.25);
    }
    if (b >= 4) {
      const drvo = M('#8a5a32', { roughness: 0.7 });
      mesh(valjak(0.3, 0.3, 0.03, 28), drvo, -0.52, 0.2, 0.48, s);
      mesh(valjak(0.2, 0.24, 0.1, 20), drvo, -0.52, 0.14, 0.48, s);
      for (let k = 0; k < 4; k++) { const [x, z] = ugao(k * 1.57 + 0.4, 0.18); mesh(kugla(0.06, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M('#f4f1e8', { side: THREE.DoubleSide }), -0.52 + x, 0.27, 0.48 + z, s); }
      mesh(valjak(0.05, 0.07, 0.16, 12), bakar, -0.52, 0.3, 0.48, s);
    }
    return { g, turn, covjek: nana };
  },
  suvenirnica(a, b) {
    const g = new THREE.Group();
    const wood = MT(T.plank, { color: '#f2c896' });
    mesh(new THREE.BoxGeometry(5.4, 3.5, 2.8), [wood, wood, wood, wood, MT(T.shelves, { roughness: 0.8 }), wood], 0, 2.2, -0.6, g);
    mesh(RB(5.2, 1.1, 0.8, 0.06), MT(T.plank, { color: '#d9a673' }), 0, 1.0, 1.35, g);
    const roof = mesh(kupa(4.2, 1.9, 4), MT(T.roof, { color: '#f07a3e', roughness: 0.75 }), 0, 4.9, -0.4, g); roof.rotation.y = Math.PI / 4; roof.scale.set(1.0, 1, 0.66);
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.8), new THREE.MeshStandardMaterial({ map: T.awning, side: THREE.DoubleSide, roughness: 0.8 })); aw.position.set(0, 3.55, 1.45); aw.rotation.x = -1.05; aw.castShadow = true; g.add(aw);
    const cop = M('#c07a3e', { metalness: 0.75, roughness: 0.28 });
    const prof = [[0, 0], [0.22, 0], [0.26, 0.12], [0.2, 0.36], [0.15, 0.48], [0.2, 0.56], [0, 0.56]].map(([x, y]) => new THREE.Vector2(x, y));
    for (let i = 0; i < 4; i++) { const dz = new THREE.Group(); dz.position.set(-1.8 + i * 1.2, 1.55, 1.35); g.add(dz); dz.scale.setScalar(1.3); mesh(new THREE.LatheGeometry(prof, 20), cop, 0, 0, 0, dz); const h = mesh(valjak(0.03, 0.03, 0.55, 8), M('#5a3a22'), 0.35, 0.4, 0, dz); h.rotation.z = Math.PI / 2 - 0.3; }
    for (let i = 0; i < 3; i++) { const p = mesh(valjak(0.42, 0.42, 0.05, 24), cop, -1.6 + i * 1.6, 2.75, 0.85, g); p.rotation.x = Math.PI / 2; }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.7), new THREE.MeshStandardMaterial({ map: textTex('SUVENIRI', 320, 86, '#2e1f15', '#e9b870', 58), roughness: 0.6 })); sign.position.set(0, 4.25, 0.82); g.add(sign);
    const boje = ['#c7302a', '#2f6fb0', '#e0a43a', '#3f8f5a', '#8a3fa0'];
    // A: Razglednice, Džezve i fildžani, Turistički autobus (turista), Sezona na čaršiji
    if (a >= 1) {
      mesh(valjak(0.08, 0.08, 2.6, 8), M('#3b3f46', { metalness: 0.5 }), -3.6, 1.75, 0.6, g);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const u = (k * Math.PI) / 2 + r * 0.4; const [x, z] = ugao(u, 0.32); const c = mesh(new THREE.BoxGeometry(0.42, 0.55, 0.03), M(boje[(r * 4 + k) % 5], { roughness: 0.6 }), -3.6 + x, 1.2 + r * 0.7, 0.6 + z, g); c.rotation.y = u; }
    }
    if (a >= 2) {
      mesh(valjak(0.75, 0.75, 0.08, 24), M('#7a4a26'), -2.1, 1.3, 3.0, g);
      mesh(valjak(0.12, 0.12, 0.85, 8), M('#5a3a22'), -2.1, 0.85, 3.0, g);
      mesh(valjak(0.55, 0.55, 0.04, 24), cop, -2.1, 1.36, 3.0, g);
      for (let k = 0; k < 5; k++) { const [x, z] = ugao(k * 1.26, 0.34); mesh(valjak(0.09, 0.07, 0.14, 12), M('#f4f1e8', { roughness: 0.3 }), -2.1 + x, 1.45, 3.0 + z, g); }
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
      mesh(valjak(0.02, 0.02, 0.5, 6), M('#2a2a2a'), x, 3.05, 2.2, g);
      mesh(valjak(0.16, 0.22, 0.42, 8), fenjerMat(), x, 2.65, 2.2, g);
      mesh(kupa(0.24, 0.2, 8), cop, x, 2.95, 2.2, g);
    }
    // B: Kasa, Mjenjačnica, Zlatarska radnja, Pazarni dan
    if (b >= 1) {
      mesh(RB(1.0, 1.3, 0.8, 0.05), MT(T.plank, { color: '#a77c55' }), 3.5, 1.1, 0.9, g);
      mesh(RB(0.8, 0.5, 0.6, 0.08), M('#3a3d42', { roughness: 0.4 }), 3.5, 2.0, 0.9, g);
      mesh(RB(0.5, 0.22, 0.05, 0.02), M('#9be07a', { emissive: '#4a8a3a', emissiveIntensity: 0.6 }), 3.5, 2.35, 0.62, g);
      mesh(RB(0.82, 0.08, 0.62, 0.03), gold(), 3.5, 2.27, 0.9, g);
    }
    if (b >= 2) {
      for (const d of [-0.95, 0.95]) mesh(valjak(0.06, 0.06, 2.4, 8), M('#3b3f46'), 2.6 + d, 1.6, 3.0, g);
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
      for (let i = 0; i < 6; i++) mesh(kugla(0.17, 12, 10), M(k ? '#5c9a3a' : '#c7302a', { roughness: 0.5 }), x - 0.3 + (i % 3) * 0.3, 1.02, z - 0.15 + Math.floor(i / 3) * 0.3, g);
    }
    return { g, turn: null };
  },
  kazandzija(a, b) {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s); s.scale.setScalar(4.2);
    const drvo = M('#8a5630', { roughness: 0.8 }), zeljezo = M('#646873', { metalness: 0.45, roughness: 0.38 });
    // stalak s tacnama iza majstora
    for (const x of [-0.64, 0.64]) mesh(valjak(0.032, 0.04, 1.72, 8), drvo, x, 0.86, -0.5, s);
    mesh(RB(1.5, 0.07, 0.08, 0.02), drvo, 0, 1.66, -0.5, s);
    const glavna = tacna(s, 0, 2.02, -0.46, 0.36, 0.35);
    for (const x of [-0.42, 0.42]) tacna(s, x, 1.34, -0.44, 0.2, 0.35);
    // A: Bakrena tacna, Odbija se, Dvije ruke (tacna i u lijevoj), Krug od bakra (kruže u `majstori.ts`)
    if (a >= 1) { tacna(s, 0.76, 0.36, -0.12, 0.33, 0.45).rotation.y = -0.5; tacna(s, 0.7, 0.3, 0.12, 0.25, 0.5).rotation.y = -0.5; }
    if (a >= 2) for (const k of [-2, -1, 1, 2]) tacna(s, k * 0.4, 2.05 - Math.abs(k) * 0.1, -0.5 - Math.abs(k) * 0.03, 0.2, 0.35).rotation.z = -k * 0.3;
    if (a >= 4) { const o = mesh(obruc(0.42, 0.05, 8, 32), gold(), 0, 0, 0, glavna); for (let k = 0; k < 8; k++) { const [x, y] = ugao((k * Math.PI) / 4, 0.42); sitno(mesh(new THREE.OctahedronGeometry(0.085, 0), gold(), x, y, 0, o)); } }
    // B: Kovani čekić (u ruci), Iskre (ognjište), Zakivanje (bure zakivaka), Kazan
    if (b >= 2) {
      mesh(RB(0.44, 0.26, 0.44, 0.04), M('#b7a58c', { roughness: 0.9 }), -0.66, 0.13, 0.12, s);
      mesh(valjak(0.17, 0.17, 0.05, 16), zarMat(), -0.66, 0.27, 0.12, s);
      for (let k = 0; k < 4; k++) { const [x, z] = ugao(k * 1.57 + 0.5, 0.1); mesh(kupa(0.07, 0.22 + (k % 2) * 0.08, 8), plamenMat(), -0.66 + x, 0.37, 0.12 + z, s).castShadow = false; }
    }
    if (b >= 3) {
      mesh(valjak(0.17, 0.15, 0.32, 14), MT(T.plank, { color: '#c98f5a' }), 0.62, 0.16, 0.42, s);
      for (const y of [0.07, 0.26]) sitno(mesh(valjak(0.172, 0.172, 0.035, 14, 1, true), zeljezo, 0.62, y, 0.42, s));
      for (let k = 0; k < 7; k++) { const [x, z] = ugao(k * 1.047, k ? 0.1 : 0); mesh(new THREE.OctahedronGeometry(0.065, 0), svijetliBakar(), 0.62 + x, k ? 0.34 : 0.38, 0.42 + z, s); }
    }
    if (b >= 4) {
      for (let k = 0; k < 3; k++) { const [x, z] = ugao(k * 2.09 + 0.5, 0.3); const n = mesh(valjak(0.025, 0.03, 0.62, 6), zeljezo, -0.66 + x, 0.31, 0.12 + z, s); n.rotation.set(-z * 0.5, 0, x * 0.5); }
      mesh(kugla(0.4, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bakarMat(), -0.66, 0.86, 0.12, s);
      mesh(valjak(0.37, 0.4, 0.17, 24), bakarMat(), -0.66, 0.94, 0.12, s);
      mesh(obruc(0.38, 0.035, 8, 24), svijetliBakar(), -0.66, 1.03, 0.12, s).rotation.x = Math.PI / 2;
      mesh(valjak(0.35, 0.35, 0.02, 20), M('#7a3d1c', { roughness: 0.7 }), -0.66, 1.02, 0.12, s);
      for (let k = 0; k < 8; k++) { const [x, z] = ugao((k * Math.PI) / 4, 0.4); sitno(mesh(new THREE.OctahedronGeometry(0.04, 0), gold(), -0.66 + x, 0.89, 0.12 + z, s)); }
    }
    const turn = new THREE.Group(); s.add(turn);
    // panj, nakovanj i kazan koji se kuje
    mesh(valjak(0.21, 0.24, 0.36, 16), MT(T.plank, { color: '#d9a673' }), 0, 0.18, 0.46, turn);
    mesh(RB(0.36, 0.1, 0.2, 0.03), zeljezo, 0, 0.41, 0.46, turn);
    mesh(kugla(0.13, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), bakarMat(), 0, 0.46, 0.46, turn);
    const majstor = person({ jacket: '#6f9a2c', pants: '#4a3a30', apron: '#9a5a2e', hairCap: true, mustache: true, hair: '#2a1f17', hold: uRuci((r) => (b >= 3 ? cekic(r, true) : tacna(r, 0, a >= 1 ? -0.7 : -0.62, 0.04, a >= 1 ? 0.29 : 0.21))) });
    majstor.position.z = -0.08; turn.add(majstor);
    // fes s kićankom
    const fes = new THREE.Group(); fes.position.y = 0.3; fes.rotation.x = -0.12; majstor.userData.head.add(fes);
    mesh(valjak(0.19, 0.245, 0.25, 20), M('#b3262e', { roughness: 0.85 }), 0, 0, 0, fes);
    mesh(valjak(0.012, 0.012, 0.2, 5), M('#1d1d1f'), 0.17, 0.08, 0.08, fes).rotation.z = 0.5;
    mesh(kugla(0.04, 8, 6), M('#1d1d1f'), 0.22, -0.02, 0.08, fes);
    majstor.userData.arms[1].rotation.x = -0.7; majstor.userData.arms[0].rotation.x = -0.9;
    majstor.userData.arms[0].add(uRuci((r) => (a >= 3 ? tacna(r, 0, -0.7, 0.04, 0.29) : b >= 3 ? tacna(r, 0, -0.62, 0.04, 0.21) : cekic(r, b >= 1))));
    return { g, turn, covjek: majstor, tacni: a >= 4 ? 8 : 0 };
  },
  harmonikas(a, b) {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s); s.scale.setScalar(4.2);
    // bina s ćilimom
    mesh(valjak(0.72, 0.76, 0.12, 24), MT(T.plank, { color: '#b9835a' }), 0, 0.06, 0, s);
    mesh(new THREE.BoxGeometry(1.0, 0.02, 0.7), [M('#5a2f7a'), M('#5a2f7a'), MT(T.kilim, { roughness: 0.95 }), M('#5a2f7a'), M('#5a2f7a'), M('#5a2f7a')], 0, 0.13, 0.05, s);
    const turn = new THREE.Group(); turn.position.y = 0.13; s.add(turn);
    const covjek = person({ jacket: '#f6f1e6', pants: '#26222e', vest: '#5b2f8f', hairCap: true, mustache: true, hair: '#1d1712' });
    turn.add(covjek);
    harmonika(covjek, b >= 3);
    // mali šešir nakrivo, da se vidi lice
    const sesir = new THREE.Group(); sesir.position.set(0.03, 0.2, -0.03); sesir.rotation.set(-0.16, 0, -0.14); covjek.userData.head.add(sesir);
    const filc = M('#2b1d3c', { roughness: 0.85 });
    mesh(valjak(0.37, 0.37, 0.03, 24), filc, 0, 0, 0, sesir);
    mesh(valjak(0.2, 0.25, 0.22, 20), filc, 0, 0.12, 0, sesir);
    mesh(valjak(0.253, 0.258, 0.06, 20), M(b >= 3 ? '#f0c040' : '#d8262c'), 0, 0.045, 0, sesir);
    const crno = M('#26242c', { roughness: 0.5 }), ruza = M('#e0304a', { roughness: 0.6 }), list = M('#4f8f3a', { roughness: 0.8 });
    const cvijet = (u: THREE.Object3D, x: number, y: number, z: number, r = 0.07) => { mesh(new THREE.IcosahedronGeometry(r * 1.08, 0), ruza, x, y, z, u); sitno(mesh(new THREE.OctahedronGeometry(r * 0.6, 0), M('#ff7a8c'), x, y + r * 0.45, z + r * 0.5, u)); };
    // A: Tužna pjesma (vaza s ružama), Dert (sto s maramicama i fildžanom), Rasplakani (dva fenjera), Sevdalinka (luk od ruža)
    if (a >= 1) {
      mesh(valjak(0.075, 0.055, 0.3, 14), M('#4f8fd0', { roughness: 0.3 }), 0.62, 0.27, 0.3, s);
      for (const [x, y, z] of [[0, 0.5, 0], [-0.09, 0.44, 0.04], [0.1, 0.45, 0.03], [0.02, 0.42, 0.1]]) { mesh(valjak(0.01, 0.01, 0.2, 5), list, 0.62 + x * 0.6, y, 0.3 + z * 0.6, s); cvijet(s, 0.62 + x, y + 0.12, 0.3 + z); }
    }
    if (a >= 2) {
      const drvo = M('#7a4a28', { roughness: 0.7 });
      mesh(valjak(0.24, 0.24, 0.035, 22), drvo, -0.6, 0.46, 0.3, s); mesh(valjak(0.035, 0.05, 0.34, 8), drvo, -0.6, 0.29, 0.3, s);
      mesh(RB(0.17, 0.1, 0.12, 0.02), M('#7fc4e8', { roughness: 0.5 }), -0.65, 0.53, 0.25, s);
      const m = mesh(kupa(0.07, 0.13, 5), M('#ffffff', { roughness: 0.9 }), -0.65, 0.63, 0.25, s); m.rotation.set(Math.PI, 0.4, 0.15);
      mesh(valjak(0.05, 0.035, 0.07, 12), M('#f4f1e8', { roughness: 0.3 }), -0.5, 0.51, 0.38, s);
      for (const [x, z] of [[-0.48, 0.62], [-0.3, 0.7]]) sitno(mesh(kugla(0.045, 7, 5), M('#ffffff', { roughness: 0.9 }), x, 0.15, z, s)).scale.y = 0.6;
    }
    if (a >= 3) for (const x of [-0.6, 0.6]) {
      mesh(valjak(0.022, 0.03, 1.25, 8), crno, x, 0.72, -0.42, s);
      mesh(valjak(0.1, 0.075, 0.2, 6), fenjerMat(), x, 1.42, -0.42, s);
      mesh(kupa(0.14, 0.12, 6), crno, x, 1.58, -0.42, s);
    }
    if (a >= 4) {
      const luk = mesh(new THREE.TorusGeometry(0.68, 0.035, 4, 14, Math.PI), list, 0, 1.55, -0.42, s); luk.castShadow = true;
      for (let k = 0; k <= 10; k++) { const u = (k / 10) * Math.PI; cvijet(s, Math.cos(u) * 0.68, 1.55 + Math.sin(u) * 0.68, -0.38, k === 5 ? 0.15 : 0.1); }
    }
    // B: Pojačalo, Dugi ton (truba gramofona), Rif (električna harmonika s munjom), Koncert (kula zvučnika i reflektori)
    const zvucnik = (x: number, y: number, z: number, w: number, h: number) => {
      const k = new THREE.Group(); k.position.set(x, y + h / 2, z); k.rotation.y = -Math.sign(x) * 0.25; s.add(k);
      mesh(new THREE.BoxGeometry(w, h, w * 0.8), crno, 0, 0, 0, k);
      for (const [dy, r] of [[-h * 0.17, w * 0.36], [h * 0.27, w * 0.2]]) {
        sitno(mesh(new THREE.CircleGeometry(r, 14), M('#8d8a99', { roughness: 0.4 }), 0, dy, w * 0.41, k));
        sitno(mesh(kupa(r * 0.62, r * 0.3, 8), M('#b57bff', { emissive: '#7a3fd0', emissiveIntensity: 0.6 }), 0, dy, w * 0.44, k)).rotation.x = Math.PI / 2;
      }
    };
    if (b >= 1) zvucnik(-0.62, 0.12, -0.2, 0.36, b >= 4 ? 0.62 : 0.5);
    if (b >= 2) {
      // truba okrenuta naprijed
      const t = new THREE.Group(); t.position.set(0.6, 0.12, -0.25); s.add(t);
      mesh(RB(0.3, 0.2, 0.3, 0.03), M('#7a4a28', { roughness: 0.7 }), 0, 0.1, 0, t);
      mesh(valjak(0.03, 0.04, 0.7, 8), gold(), 0, 0.5, -0.08, t);
      const l = mesh(valjak(0.3, 0.04, 0.5, 18, 1, true), M('#f0c040', { metalness: 0.3, roughness: 0.3, side: THREE.DoubleSide }), 0, 0.98, 0.12, t); l.rotation.x = 1.05;
    }
    if (b >= 4) {
      zvucnik(-0.62, 0.75, -0.24, 0.34, 0.5); zvucnik(0.64, 0.12, -0.55, 0.34, 0.62); zvucnik(0.64, 0.75, -0.55, 0.32, 0.5);
      for (const x of [-0.74, 0.74]) mesh(valjak(0.03, 0.035, 2.3, 8), M('#8d8a99', { metalness: 0.4, roughness: 0.4 }), x, 1.2, -0.62, s);
      mesh(RB(1.6, 0.07, 0.07, 0.02), M('#8d8a99', { metalness: 0.4, roughness: 0.4 }), 0, 2.34, -0.62, s);
      ['#ff5a6a', '#ffd45a', '#7fe0ff', '#b57bff'].forEach((c, k) => {
        const r = new THREE.Group(); r.position.set(-0.54 + k * 0.36, 2.24, -0.56); r.rotation.x = -0.4; s.add(r);
        mesh(valjak(0.075, 0.1, 0.16, 12), crno, 0, 0, 0, r).rotation.x = Math.PI / 2;
        mesh(valjak(0.085, 0.085, 0.02, 12), M(c, { emissive: c, emissiveIntensity: 1.3 }), 0, 0, 0.09, r).rotation.x = Math.PI / 2;
      });
    }
    return { g, turn, covjek };
  },
  sahisti(a, b) {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s); s.scale.setScalar(4.2);
    // velika tabla na Trgu, a penzioner stoji na njoj
    mesh(RB(1.2, 0.08, 1.2, 0.02), M('#6a4329', { roughness: 0.8 }), 0, 0.04, 0, s);
    mesh(new THREE.BoxGeometry(1.1, 0.012, 1.1), M('#f6ead0', { roughness: 0.7 }), 0, 0.086, 0, s).castShadow = false;
    const P = 1.1 / 6, tamno = M('#4b3330', { roughness: 0.7 });
    for (let i = 0; i < 36; i++) if ((i + Math.floor(i / 6)) % 2) sitno(mesh(new THREE.PlaneGeometry(P, P), tamno, ((i % 6) - 2.5) * P, 0.094, (Math.floor(i / 6) - 2.5) * P, s)).rotation.x = -Math.PI / 2;
    const stavi = (f: THREE.Object3D, x: number, z: number, v: number, okret = 0) => { f.position.set(x, 0.09, z); f.scale.setScalar(v); f.rotation.y = okret; s.add(f); };
    stavi(figura('pjesak', true), -0.45, 0.45, 0.42);
    // A: Dva pješaka, Top, Lovac, Dama (kruna na jastuku; ona sama šeta putem)
    if (a >= 1) { stavi(figura('pjesak'), -0.14, 0.52, 0.42); stavi(figura('pjesak'), 0.15, 0.52, 0.42); }
    if (a >= 2) stavi(figura('top'), 0.5, -0.42, 0.62);
    if (a >= 3) stavi(figura('lovac'), -0.5, -0.42, 0.66);
    if (a >= 4) {
      mesh(valjak(0.1, 0.14, 0.62, 12), M('#f6ead0', { roughness: 0.5 }), 0.68, 0.31, 0.06, s);
      mesh(RB(0.34, 0.1, 0.34, 0.05), M('#c8283c', { roughness: 0.8 }), 0.68, 0.66, 0.06, s);
      const k = new THREE.Group(); k.position.set(0.68, 0.72, 0.06); s.add(k);
      mesh(valjak(0.15, 0.13, 0.1, 14, 1, true), M('#ffd76a', { metalness: 0.35, roughness: 0.3, side: THREE.DoubleSide }), 0, 0.05, 0, k);
      for (let i = 0; i < 6; i++) { const [x, z] = ugao((i * Math.PI) / 3, 0.145); mesh(kupa(0.05, 0.15, 5), gold(), x, 0.16, z, k); sitno(mesh(kugla(0.03, 6, 4), M('#ff5a78', { emissive: '#c01a3a', emissiveIntensity: 0.6 }), x, 0.25, z, k)); }
    }
    // B: Savjetnici (jedan uz tablu), Skakač, Pat (šahovski sat), Šah-mat (oboren crni kralj i pehar)
    if (b >= 1) stavi(savjetnik('#7a5f8a'), -0.66, 0.02, 0.62, Math.PI / 2);
    if (b >= 2) stavi(figura('skakac'), 0.5, 0.42, 0.62, -1);
    if (b >= 3) {
      const k = new THREE.Group(); k.position.set(-0.56, 0.2, -0.46); k.rotation.y = 0.35; s.add(k);
      for (const x of [-0.24, 0.24]) mesh(valjak(0.03, 0.035, 1.05, 6), M('#6a4329'), x, 0.42, 0, k);
      mesh(RB(0.86, 0.42, 0.18, 0.04), M('#8a4f2a', { roughness: 0.5 }), 0, 1.15, 0, k);
      for (const [x, kaz] of [[-0.21, 0.5], [0.21, -2.2]]) {
        sitno(mesh(valjak(0.165, 0.165, 0.02, 18), gold(), x, 1.15, 0.09, k)).rotation.x = Math.PI / 2;
        sitno(mesh(valjak(0.14, 0.14, 0.02, 18), M('#fffaf0', { emissive: '#fff0c8', emissiveIntensity: 0.25 }), x, 1.15, 0.1, k)).rotation.x = Math.PI / 2;
        for (const [d, w] of [[0.11, kaz], [0.08, kaz + 2]]) { const r = sitno(mesh(new THREE.BoxGeometry(0.02, d, 0.01), M('#1d1d1f'), x + Math.sin(w) * d * 0.5, 1.15 + Math.cos(w) * d * 0.5, 0.115, k)); r.rotation.z = -w; }
      }
      for (const x of [-0.21, 0.21]) mesh(valjak(0.05, 0.05, x > 0 ? 0.05 : 0.11, 10), M('#e0304a'), x, 1.39, 0, k);
    }
    if (b >= 4) {
      const kralj = figura('kralj', true); stavi(kralj, 0.1, 0.34, 0.5); kralj.rotation.set(0, 0.5, Math.PI / 2, 'YXZ'); kralj.position.set(0.3, 0.26, 0.3);
      const p = new THREE.Group(); p.position.set(0.68, 0, -0.02); s.add(p);
      mesh(RB(0.24, 0.2, 0.24, 0.03), M('#3a2a2c'), 0, 0.1, 0, p);
      tijeloPehara(p);
    }
    const turn = new THREE.Group(); turn.position.y = 0.09; s.add(turn);
    const covjek = person({ jacket: '#b9a27a', pants: '#4b4d5c', vest: '#8c2f3a', hair: '#ece9e2', mustache: true, glasses: true, hat: 'flat', hatColor: '#55654a', hold: uRuci((r) => { const f = figura('pjesak'); f.scale.setScalar(0.5); f.position.set(0, -0.92, 0.05); r.add(f); }) });
    covjek.position.z = -0.1; turn.add(covjek);
    // kačket je odozgo zaobljen, da se ispod njega ne vidi tjeme
    mesh(kugla(0.295, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#55654a', { roughness: 0.9 }), 0, 0.2, -0.02, covjek.userData.kapa).scale.y = 0.42;
    covjek.userData.arms[1].rotation.x = -0.75; covjek.userData.arms[0].rotation.x = 0.35;
    return { g, turn, covjek };
  },
};

/** Zlatni pehar za „Šah-mat“. */
function tijeloPehara(p: THREE.Object3D): void {
  const z = M('#ffd76a', { metalness: 0.35, roughness: 0.28, emissive: '#ffb81f', emissiveIntensity: 0.25 });
  mesh(strug([[0.12, 0.2], [0.04, 0.3], [0.04, 0.42], [0.18, 0.56], [0.2, 0.82], [0.17, 0.82], [0.13, 0.6], [0, 0.58]]), z, 0, 0, 0, p);
  for (const s of [-1, 1]) mesh(obruc(0.08, 0.02, 5, 12), z, s * 0.22, 0.7, 0, p);
}

/** Veličina modela na mapi: likovi su namjerno dvostruko veći od policije, da se tornjevi vide na prvi pogled. */
const SKALA: Record<VrstaTornja, number> = { cevabdzija: 1.66, nana: 1.68, golubar: 1.7, suvenirnica: 1.62, sebilj: 1.5, kazandzija: 1.66, harmonikas: 1.66, sahisti: 1.66 };
/** Visina stare ploče u modelu: stvari na tornju stoje na njoj (jedinice modela). */
const PLOCA: Record<VrstaTornja, number> = { cevabdzija: 0.5, nana: 0.33, golubar: 0.45, suvenirnica: 0.45, sebilj: 0, kazandzija: 0, harmonikas: 0, sahisti: 0 };
/** Visina s koje toranj baca (m). */
export const VISINA_BACANJA: Record<VrstaTornja, number> = { cevabdzija: 9.5, nana: 7, golubar: 16, sebilj: 11.8, suvenirnica: 0, kazandzija: 8, harmonikas: 0, sahisti: 2 };

/** Podjela modela u igri (sličice imaju puni model). */
const DETALJ_IGRE = 0.55;
/** Dijelovi manjeg poluprečnika (m) ne bacaju sjenku. */
const SITNO = 0.8;

export interface ModelTornja {
  stat: Model;
  /** Dio koji se okreće prema meti i njegovo mjesto na tornju. */
  okret: Model | null;
  okretM: THREE.Matrix4 | null;
  skala: number;
  /** Koliko golubova i koliko bakrenih tacni kruži oko tornja. */
  golubova: number;
  tacni: number;
}

const kes = new Map<string, ModelTornja>();

/** Ključ modela: vrsta i nadogradnje (isti ključ dijeli geometriju). */
export const kljucTornja = (vrsta: VrstaTornja, grane: readonly [number, number] = [0, 0]) => `${vrsta}:${grane[0]}:${grane[1]}`;

/** Toranj spojen u dva dijela; geometrija se dijeli među istim tornjevima s istim nadogradnjama. */
export function napraviToranj(vrsta: VrstaTornja, grane: readonly [number, number] = [0, 0], detalj = DETALJ_IGRE): ModelTornja {
  const kljuc = `${kljucTornja(vrsta, grane)}:${detalj}`;
  let k = kes.get(kljuc);
  if (!k) {
    k = uzDetalj(detalj, () => {
      const s = TW[vrsta](grane[0], grane[1]), sve = new THREE.Group(), p = postolje(vrsta, grane), S = SKALA[vrsta];
      p.scale.setScalar(1 / S); s.g.position.y = POSTOLJE_H / S - PLOCA[vrsta];
      sve.add(p, s.g); sve.updateMatrixWorld(true);
      return {
        stat: spoji(sve, { preskoci: new Set(s.turn ? [s.turn] : []), sitno: SITNO / S }),
        okret: s.turn ? spoji(s.turn, { zglobovi: s.covjek ? zgloboviCovjeka(s.covjek) : [], sitno: SITNO / S }) : null,
        okretM: s.turn ? s.turn.matrixWorld.clone() : null,
        skala: S, golubova: s.golubova ?? 0, tacni: s.tacni ?? 0,
      };
    });
    kes.set(kljuc, k);
  }
  return k;
}

/** Toranj kao obične mreže (duh pri postavljanju, sličice). `ziv` = i golubovi i tacne koji kruže. */
export function toranjKaoGrupa(vrsta: VrstaTornja, grane: readonly [number, number] = [0, 0], detalj = DETALJ_IGRE, ziv = false): THREE.Group {
  const m = napraviToranj(vrsta, grane, detalj), g = new THREE.Group();
  g.add(kaoGrupa(m.stat));
  if (m.okret && m.okretM) { const t = kaoGrupa(m.okret); m.okretM.decompose(t.position, t.quaternion, t.scale); g.add(t); }
  if (ziv) for (let i = 0; i < m.golubova; i++) {
    const u = (i * Math.PI * 2) / m.golubova, p = kaoGrupa(golubModel());
    p.position.set(Math.sin(u) * 6, 12, -0.6 + Math.cos(u) * 6); p.rotation.y = u + Math.PI / 2; p.scale.setScalar(1.6); g.add(p);
  }
  if (ziv) for (let i = 0; i < m.tacni; i++) {
    const [x, z] = ugao((i * Math.PI * 2) / m.tacni, 5.6), t = tacna(g, x, 4.2, z, 0.3, Math.PI / 2 - 0.3); t.scale.setScalar(4.2);
  }
  g.scale.setScalar(m.skala);
  return g;
}

let golubM: Model | null = null;
/** Golub u letu za `Gomila`. */
export function golubModel(): Model {
  if (!golubM) { const p = uzDetalj(0.8, () => pigeon(true)); golubM = spoji(p, { zglobovi: p.userData.krila }); }
  return golubM;
}

/** Pravi Sebilj kao ukras na mapi (znamenitost): model prije spajanja, ide u nepokretni grad. */
export function ukrasSebilj(): THREE.Group {
  const g = uzDetalj(DETALJ_IGRE, () => TW.sebilj(0, 0).g);
  g.scale.setScalar(1.2);
  return g;
}

/** Providni materijali za duha tornja. */
export function materijaliDuha(): { n: THREE.Material; p: THREE.Material } {
  const Z = zajednicki();
  const kopija = (m: THREE.MeshStandardMaterial, op: number) => {
    const k = m.clone();
    k.defines = { ...m.defines }; k.onBeforeCompile = m.onBeforeCompile; k.customProgramCacheKey = m.customProgramCacheKey;
    k.transparent = true; k.opacity = op; k.depthWrite = false;
    return k;
  };
  return { n: kopija(Z.n, 0.68), p: kopija(Z.p, 0.4) };
}
