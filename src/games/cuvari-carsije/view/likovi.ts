/**
 * Likovi: ljudi (protivnici i majstori u tornjevima) i vozila. Policija nosi stvarne uniforme
 * (provjereno na fotografijama, vidi plan §11): FBiH (KS, FUP) od 2025. jarkoplavi gornji dio i
 * rukavi, teget donji dio i šapka s plavom trakom; RS teget jakna, svijetla traka i „ПОЛИЦИЈА“;
 * Granična teget košulja i kačket sa zastavom BiH; Brčko obična teget uniforma.
 */
import * as THREE from 'three';
import type { Protivnik, VrstaProtivnika } from '../logic/types';
import { M, MT, RB, SKIN, T, glossBlack, gold, mesh, tex, textTex } from './kit';
import { type Rig, type Varijanta, napraviRig } from './spoji';

export interface Osoba {
  jacket: string; pants: string; skin?: string; sleeve?: string; shoes?: string; gloves?: string; hair?: string;
  wideLegs?: boolean; pantStripe?: string; skirt?: boolean; vest?: string; apron?: string; belt?: boolean; holster?: boolean;
  radio?: boolean; yoke?: string; badge?: boolean; label?: THREE.Texture; collar?: string; epaulets?: boolean;
  patch?: THREE.Texture; hold?: THREE.Object3D; sunglasses?: boolean; stern?: boolean; mustache?: boolean;
  glasses?: boolean; hairCap?: boolean; hat?: 'police' | 'traffic' | 'cap' | 'flat' | 'chef' | 'scarf' | 'kaciga';
  hatColor?: string; band?: string; opacity?: number;
}

export interface Covjek extends THREE.Group { userData: { legs: THREE.Group[]; arms: THREE.Group[]; head: THREE.Group } }

/** Čovjek visok ~1,9 jedinica; u igri se poveća (krupni likovi kao u BTD6). */
export function person(o: Osoba): Covjek {
  const g = new THREE.Group() as Covjek;
  const skin = M(o.skin || SKIN, { roughness: 0.6 });
  const legs: THREE.Group[] = [], arms: THREE.Group[] = [];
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
    mesh(new THREE.BoxGeometry(0.07, 0.055, 0.02), gold(), 0, 0.78, 0.207, g);
  }
  if (o.holster) mesh(RB(0.08, 0.17, 0.12, 0.025), M('#141414', { roughness: 0.4 }), 0.27, 0.73, 0.02, g);
  if (o.radio) { mesh(RB(0.075, 0.12, 0.05, 0.02), M('#202022'), -0.14, 1.22, 0.2, g); mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08), M('#202022'), -0.12, 1.32, 0.2, g); }
  if (o.yoke) {
    const y1 = mesh(new THREE.SphereGeometry(0.256, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(o.yoke, { roughness: 0.6 }), 0, 1.18, 0, g); y1.scale.set(1, 1, 0.78);
    const y2 = mesh(new THREE.CylinderGeometry(0.256, 0.256, 0.1, 28, 1, true), M(o.yoke, { roughness: 0.6, side: THREE.DoubleSide }), 0, 1.13, 0, g); y2.scale.set(1, 1, 0.78);
    const pp = mesh(new THREE.CylinderGeometry(0.259, 0.259, 0.016, 28, 1, true), M('#e9eef5', { side: THREE.DoubleSide }), 0, 1.08, 0, g); pp.scale.set(1, 1, 0.78);
  }
  if (o.badge) { const bd = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 12), gold(), 0.11, 1.0, 0.197, g); bd.rotation.x = Math.PI / 2; }
  if (o.label) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.085), new THREE.MeshStandardMaterial({ map: o.label, transparent: true, roughness: 0.4 }));
    pl.position.set(0, o.yoke && !o.vest ? 0.92 : 1.18, 0.205); g.add(pl);
    const bk = pl.clone(); bk.position.set(0, 1.12, -0.205); bk.rotation.y = Math.PI; bk.scale.setScalar(1.25); g.add(bk);
  }
  if (o.collar) { const c = mesh(new THREE.ConeGeometry(0.13, 0.16, 4), M(o.collar), 0, 1.38, 0.17, g); c.rotation.set(Math.PI, Math.PI / 4, 0); c.scale.z = 0.35; }
  if (o.epaulets) for (const sx of [-1, 1]) mesh(RB(0.13, 0.03, 0.16, 0.012), M(o.jacket), 0.23 * sx, 1.36, 0, g);
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.31 * sx, 1.24, 0); piv.rotation.z = sx * 0.12; g.add(piv);
    mesh(new THREE.CapsuleGeometry(0.078, 0.36, 4, 12), M(o.sleeve || o.jacket), 0, -0.22, 0, piv);
    mesh(new THREE.SphereGeometry(0.085, 14, 10), o.gloves ? M(o.gloves) : skin, 0, -0.48, 0, piv);
    if (o.patch && sx === 1) {
      const pt = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.128), new THREE.MeshStandardMaterial({ map: o.patch, roughness: 0.5, transparent: true }));
      pt.position.set(0.03, -0.1, 0.081); pt.rotation.y = 0.5; piv.add(pt);
    }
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
  if (o.glasses) { for (const sx of [-1, 1]) mesh(new THREE.TorusGeometry(0.062, 0.012, 8, 20), M('#3a2a1e', { metalness: 0.4 }), 0.095 * sx, 0.03, 0.262, head); mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), M('#3a2a1e'), 0, 0.04, 0.27, head); }
  if (o.sunglasses) { for (const sx of [-1, 1]) mesh(RB(0.13, 0.075, 0.03, 0.02), glossBlack(), 0.09 * sx, 0.035, 0.25, head); mesh(new THREE.BoxGeometry(0.06, 0.015, 0.015), glossBlack(), 0, 0.05, 0.262, head); }
  if (o.hairCap) mesh(new THREE.SphereGeometry(0.283, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), M(o.hair || '#2a2018'), 0, 0.01, -0.01, head);
  const hat = o.hat;
  if (hat === 'police' || hat === 'traffic') {
    const crown = hat === 'traffic' ? '#f4f4ef' : o.hatColor || '#1b2a46';
    mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.085, 28), M(o.band || '#15151a'), 0, 0.2, 0, head);
    mesh(new THREE.CylinderGeometry(0.315, 0.27, 0.13, 28), M(crown), 0, 0.3, 0, head);
    const vz = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), glossBlack(), 0, 0.16, 0.12, head); vz.rotation.x = 0.28;
    const bd = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16), gold(), 0, 0.29, 0.3, head); bd.rotation.x = Math.PI / 2 - 0.15;
  }
  if (hat === 'cap') {
    mesh(new THREE.SphereGeometry(0.287, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(o.hatColor!), 0, 0.05, 0, head);
    const b = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), M(o.hatColor!), 0, 0.07, 0.2, head); b.scale.z = 1.3;
  }
  if (hat === 'kaciga') {
    mesh(new THREE.SphereGeometry(0.315, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), M(o.hatColor || '#2a2d33', { roughness: 0.35 }), 0, 0.03, -0.01, head);
    const viz = mesh(new THREE.SphereGeometry(0.33, 24, 10, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.3), M('#9fb4c8', { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), 0, 0.02, 0.01, head);
    viz.castShadow = false;
  }
  if (hat === 'flat') { mesh(new THREE.CylinderGeometry(0.3, 0.285, 0.11, 24), M(o.hatColor!), 0, 0.2, -0.02, head); const b = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), M(o.hatColor!), 0, 0.17, 0.2, head); b.scale.z = 1.2; }
  if (hat === 'chef') { mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.3, 24), M('#f7f5ee'), 0, 0.32, 0, head); const p = mesh(new THREE.SphereGeometry(0.27, 24, 16), M('#f7f5ee'), 0, 0.5, 0, head); p.scale.y = 0.55; }
  if (hat === 'scarf') {
    mesh(new THREE.SphereGeometry(0.305, 28, 20, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.74), MT(T.scarf, { side: THREE.DoubleSide, roughness: 0.8 }), 0, 0.02, 0, head);
    mesh(new THREE.SphereGeometry(0.07, 12, 10), MT(T.scarf), 0, -0.26, 0.12, head);
    mesh(new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), M('#9b9590'), 0, 0.07, 0.03, head);
  }
  if (o.opacity !== undefined) g.traverse((m) => {
    const mm = m as THREE.Mesh;
    if (mm.isMesh) { const mat = (mm.material as THREE.MeshStandardMaterial).clone(); mat.transparent = true; mat.opacity = o.opacity!; mm.material = mat; }
  });
  g.userData = { legs, arms, head };
  return g;
}

const ruka = (...dijelovi: THREE.Object3D[]) => { const b = new THREE.Group(); b.add(...dijelovi); return b; };

/** Oznake i amblemi (prave se poslije učitavanja fonta). */
function oznake() {
  const label = (t: string, bg: string | null = null, fg = '#f2f5f7') => textTex(t, 256, 64, bg, fg, 46);
  const patchTex = (draw: (g: CanvasRenderingContext2D) => void) => tex(96, 112, (g) => {
    g.beginPath(); g.moveTo(6, 6); g.lineTo(90, 6); g.lineTo(90, 64); g.quadraticCurveTo(90, 98, 48, 108); g.quadraticCurveTo(6, 98, 6, 64); g.closePath();
    g.save(); g.clip(); draw(g); g.restore(); g.lineWidth = 7; g.strokeStyle = '#d4b24a'; g.stroke();
  }, false);
  const shieldText = (bg: string, t: string, fg = '#e8c867') => patchTex((g) => { g.fillStyle = bg; g.fillRect(0, 0, 96, 112); g.fillStyle = fg; g.font = "800 30px 'Baloo 2 Variable', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 48, 56); });
  const P = {
    KS: patchTex((g) => { g.fillStyle = '#101a3a'; g.fillRect(0, 0, 96, 112); g.fillStyle = '#e2c25a'; g.beginPath(); g.moveTo(30, 30); g.lineTo(66, 30); g.lineTo(66, 62); g.quadraticCurveTo(66, 80, 48, 86); g.quadraticCurveTo(30, 80, 30, 62); g.closePath(); g.fill(); g.fillStyle = '#101a3a'; g.fillRect(44, 38, 8, 36); g.fillRect(36, 50, 24, 8); }),
    FUP: shieldText('#101a3a', 'FUP'),
    RS: patchTex((g) => { (['#c8202c', '#1c3f94', '#f4f4f4'] as const).forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 37, 96, 38); }); g.fillStyle = '#d4b24a'; g.beginPath(); g.arc(48, 56, 15, 0, 7); g.fill(); }),
    GR: patchTex((g) => { g.fillStyle = '#002395'; g.fillRect(0, 0, 96, 112); g.fillStyle = '#fecb00'; g.beginPath(); g.moveTo(26, 0); g.lineTo(80, 0); g.lineTo(80, 70); g.closePath(); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(16 + i * 10, 6 + i * 13, 3.4, 0, 7); g.fill(); } }),
    BD: shieldText('#1c2540', 'BD'),
  };
  return { label, P, LBL: { pol: label('POLICIJA'), polRS: label('ПОЛИЦИЈА'), park: label('PARKING', null, '#1d2433') } };
}

/** Veličina ljudi u igri (krupni, kao u BTD6) i vozila. */
export const SKALA_LJUDI = 4.6;
const SKALA_VOZILA = 1.85;

const T4 = (x: number, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);

/** Svi modeli protivnika kao rigovi za gomilu. Ključ: vrsta ili „patrola-<služba>“. */
export function napraviProtivnike(): Map<string, Varijanta> {
  const { P, LBL, label } = oznake();
  const FBIH: Osoba = { jacket: '#1a2238', yoke: '#4677d8', sleeve: '#4677d8', pants: '#161d30', hatColor: '#1a2238', band: '#4677d8', collar: '#1a2238', pantStripe: '#d3dbe8', badge: true };
  const UNI: Record<string, Osoba> = {
    KS: { ...FBIH, patch: P.KS },
    FUP: { ...FBIH, patch: P.FUP },
    RS: { jacket: '#1b2236', pants: '#151a28', hatColor: '#1b2236', band: '#c9ced8', collar: '#cfe0f2', badge: true, patch: P.RS, label: LBL.polRS },
    GR: { jacket: '#1a2133', pants: '#161c2b', hat: 'cap', hatColor: '#1a2133', collar: '#1a2133', badge: true, patch: P.GR },
    BD: { jacket: '#1c2540', pants: '#161d30', hatColor: '#1c2540', band: '#15151a', collar: '#a9c8ea', patch: P.BD },
  };
  const officer = (ag: string, ex: Partial<Osoba> = {}) => person({ ...UNI[ag], hat: UNI[ag].hat || 'police', label: UNI[ag].label || LBL.pol, belt: true, holster: true, radio: true, epaulets: true, stern: true, ...ex });
  const covjekRig = (c: Covjek): Rig => napraviRig(c, [
    { o: c.userData.legs[0], anim: 'noga0' }, { o: c.userData.legs[1], anim: 'noga1' },
    { o: c.userData.arms[0], anim: 'ruka0' }, { o: c.userData.arms[1], anim: 'ruka1' },
  ]);
  const jedan = (c: Covjek, skala = 1): Varijanta => ({ osobe: [{ rig: covjekRig(c), pomak: new THREE.Matrix4() }], skala: SKALA_LJUDI * skala, visina: 0 });
  const par = (a: Covjek, b: Covjek, razmak = 0.36): Varijanta => ({ osobe: [{ rig: covjekRig(a), pomak: T4(-razmak) }, { rig: covjekRig(b), pomak: T4(razmak, 0, -0.15) }], skala: SKALA_LJUDI, visina: 0 });
  const vozilo = (g: THREE.Group, pokretni: { o: THREE.Object3D; anim: 'elisa' }[] = [], skala = SKALA_VOZILA, visina = 0): Varijanta =>
    ({ osobe: [{ rig: napraviRig(g, pokretni), pomak: new THREE.Matrix4() }], skala, visina });
  const rotacija = (boja: string, oznaka = 'rotacija') => { const m = new THREE.MeshStandardMaterial({ color: boja, emissive: boja, emissiveIntensity: 1.5, roughness: 0.3 }); m.userData.oznaka = oznaka; return m; };
  const tocak = (s: THREE.Object3D, x: number, z: number, r = 0.45) => { const w = mesh(new THREE.CylinderGeometry(r, r, 0.3, 18), M('#161616', { roughness: 0.8 }), x, r, z, s); w.rotation.z = Math.PI / 2; };
  const natpis = (s: THREE.Object3D, t: string, w: number, h: number, x: number, y: number, z: number, fg = '#f2f5f7') => {
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: label(t, null, fg), transparent: true })); p.position.set(x * sx, y, z); p.rotation.y = (sx * Math.PI) / 2; s.add(p); }
  };

  const v = new Map<string, Varijanta>();
  v.set('parking', jedan(person({ jacket: '#2b3550', pants: '#222937', vest: '#c9e03a', hat: 'cap', hatColor: '#2b3550', label: LBL.park, hold: ruka(mesh(RB(0.16, 0.2, 0.03, 0.01), M('#f4f4f0'), 0, -0.5, 0.1)) })));
  for (const ag of ['KS', 'FUP', 'RS', 'BD', 'GR']) v.set(`patrola-${ag}`, par(officer(ag, { mustache: true }), officer(ag)));
  const pistaljka = tex(16, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f4ef' : '#c8312b'; g.fillRect(0, i * 8, 16, 8); } }, false);
  const palica = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 10), new THREE.MeshStandardMaterial({ map: pistaljka }), 0, -0.6, 0.1); palica.rotation.x = 0.6;
  v.set('saobracajac', jedan(person({ ...FBIH, band: '#1a2238', vest: '#e2ef3a', hat: 'traffic', label: LBL.pol, patch: P.KS, belt: true, holster: true, gloves: '#f4f4ef', stern: true, hold: ruka(palica) })));
  v.set('sipa', jedan(person({ jacket: '#1c1c1e', pants: '#3b4658', sleeve: '#1c1c1e', sunglasses: true, hairCap: true, hair: '#2a2018', opacity: 0.55 })));
  const termos = ruka(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 14), M('#a9b0b8', { metalness: 0.7, roughness: 0.3 }), 0, -0.55, 0.1), mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 14), M('#7b1f2c'), 0, -0.38, 0.1));
  v.set('dezurni', jedan(officer('KS', { mustache: true, hold: termos, hair: '#6b6259' }), 1.05));
  const stit = new THREE.Group();
  const ploca = mesh(RB(0.62, 1.0, 0.05, 0.06), M('#8fa6bb', { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.6 }), 0, -0.45, 0.24, stit); ploca.castShadow = false;
  const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), new THREE.MeshStandardMaterial({ map: LBL.pol, transparent: true })); sl.position.set(0, -0.3, 0.27); stit.add(sl);
  const spec = (m: boolean) => person({ jacket: '#23262c', pants: '#1d2026', sleeve: '#23262c', gloves: '#111214', vest: '#2f333a', hat: 'kaciga', label: LBL.pol, belt: true, holster: true, mustache: m, stern: true, hold: m ? stit : stit.clone() });
  v.set('specijalci', par(spec(true), spec(false), 0.42));
  const fascikla = ruka(mesh(RB(0.3, 0.38, 0.05, 0.02), M('#d9c79f'), 0, -0.45, 0.18));
  v.set('sef', jedan(officer('KS', { mustache: true, band: '#d1a83c', hold: fascikla, hair: '#8f877d' }), 1.12));
  const megafon = new THREE.Group();
  const lijevak = mesh(new THREE.CylinderGeometry(0.18, 0.06, 0.4, 18, 1, true), M('#f2f2ee', { side: THREE.DoubleSide }), 0, -0.55, 0.3, megafon); lijevak.rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 18, 1, true), M('#c8312b', { side: THREE.DoubleSide }), 0, -0.55, 0.5, megafon).rotation.x = Math.PI / 2;
  v.set('komandir', jedan(officer('FUP', { mustache: true, band: '#d1a83c', hold: megafon, hair: '#4a3a2c' }), 1.45));

  // dron: mali kvadrokopter
  {
    const g = new THREE.Group();
    mesh(RB(0.55, 0.18, 0.55, 0.06), M('#e9edf2', { roughness: 0.4 }), 0, 0, 0, g);
    mesh(RB(0.57, 0.06, 0.2, 0.02), M('#1f4fa8'), 0, 0.02, 0, g);
    mesh(new THREE.SphereGeometry(0.07, 10, 8), rotacija('#2d7dff'), 0, -0.1, 0.2, g);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const k = mesh(new THREE.BoxGeometry(0.42, 0.04, 0.05), M('#2b2f36'), x * 0.24, 0.03, z * 0.24, g); k.rotation.y = x * z > 0 ? -Math.PI / 4 : Math.PI / 4;
      const e = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.01, 20), M('#c8d0da', { transparent: true, opacity: 0.35 }), x * 0.4, 0.1, z * 0.4, g); e.castShadow = false;
    }
    v.set('dron', vozilo(g, [], 3.2, 7));
  }
  // helikopter
  {
    const g = new THREE.Group();
    const t = mesh(new THREE.SphereGeometry(1, 24, 16), M('#eef1f4', { roughness: 0.35 }), 0, 0, 0.3, g); t.scale.set(0.95, 0.85, 1.6);
    const st = mesh(new THREE.SphereGeometry(1.002, 24, 8, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.1), M('#1f4fa8'), 0, 0, 0.3, g); st.scale.set(0.95, 0.85, 1.6);
    const st2 = mesh(new THREE.SphereGeometry(0.75, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), M('#2b3a46', { roughness: 0.1, metalness: 0.3 }), 0, 0.12, 1.05, g); st2.rotation.x = 1.2;
    const rep = mesh(new THREE.CylinderGeometry(0.16, 0.3, 2.6, 12), M('#eef1f4'), 0, 0.25, -2.2, g); rep.rotation.x = Math.PI / 2 - 0.08;
    mesh(RB(0.08, 0.9, 0.55, 0.03), M('#1f4fa8'), 0, 0.7, -3.4, g);
    for (const sx of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), M('#2b2f36'), sx * 0.75, -0.95, 0.3, g).rotation.x = Math.PI / 2; mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6), M('#2b2f36'), sx * 0.7, -0.75, 0.3, g); }
    natpis(g, 'POLICIJA', 1.6, 0.4, 0.92, -0.05, 0.3);
    mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 10), M('#2b2f36'), 0, 0.95, 0.3, g);
    mesh(new THREE.SphereGeometry(0.1, 10, 8), rotacija('#2d7dff', 'rotacija2'), 0, -0.85, 0.9, g);
    const elisa = new THREE.Group(); elisa.position.set(0, 1.22, 0.3); g.add(elisa);
    for (const a of [0, Math.PI / 2]) { const k = mesh(new THREE.BoxGeometry(5.6, 0.04, 0.26), M('#2b2f36', { roughness: 0.5 }), 0, 0, 0, elisa); k.rotation.y = a; }
    v.set('helikopter', vozilo(g, [{ o: elisa, anim: 'elisa' }], 2.4, 13));
  }
  // Pauk (šlep-služba)
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    mesh(RB(2.2, 0.5, 7.0, 0.1), M('#3c4046'), 0, 0.8, 0, s);
    mesh(RB(2.3, 1.9, 2.0, 0.3), M('#f0b400', { roughness: 0.4 }), 0, 1.85, 2.45, s);
    mesh(RB(2.05, 0.75, 0.12, 0.05), M('#1d2a35', { roughness: 0.15, metalness: 0.3 }), 0, 2.25, 3.42, s);
    for (const sx of [-1, 1]) mesh(RB(0.08, 0.6, 1.2, 0.03), M('#1d2a35', { roughness: 0.15 }), 1.13 * sx, 2.25, 2.4, s);
    const bed = mesh(RB(2.4, 0.22, 4.4, 0.05), M('#8c939b', { metalness: 0.5, roughness: 0.4 }), 0, 1.2, -1.1, s); bed.rotation.x = -0.05;
    mesh(RB(1.75, 0.75, 3.6, 0.35), M('#6d8fb0', { roughness: 0.35 }), 0, 1.75, -1.2, s);
    mesh(RB(1.5, 0.6, 1.9, 0.28), M('#2b3a46', { roughness: 0.15, metalness: 0.3 }), 0, 2.3, -1.4, s);
    for (const [x, z] of [[-1.05, 2.4], [1.05, 2.4], [-1.05, -0.6], [1.05, -0.6], [-1.05, -2.3], [1.05, -2.3]]) tocak(s, x, z, 0.48);
    mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.24, 14), rotacija('#ff8a1c'), 0, 2.92, 2.45, s);
    natpis(s, 'PAUK', 1.2, 0.32, 1.16, 1.55, 2.45, '#1d1d1b');
    v.set('pauk', vozilo(g));
  }
  // Marica
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    mesh(RB(2.2, 2.2, 5.2, 0.35), M('#eef1f4', { roughness: 0.35 }), 0, 1.55, 0, s);
    mesh(RB(2.24, 0.42, 5.0, 0.12), M('#1f4fa8', { roughness: 0.4 }), 0, 1.3, 0, s);
    mesh(RB(2.0, 0.8, 0.12, 0.05), M('#1d2a35', { roughness: 0.15, metalness: 0.3 }), 0, 2.15, 2.56, s);
    for (const sx of [-1, 1]) mesh(RB(0.06, 0.55, 3.6, 0.03), M('#1d2a35', { roughness: 0.15 }), 1.11 * sx, 2.2, -0.4, s);
    natpis(s, 'POLICIJA', 2.6, 0.38, 1.135, 1.3, -0.2);
    mesh(RB(1.5, 0.16, 0.45, 0.05), M('#151515'), 0, 2.72, 0.9, s);
    mesh(RB(0.6, 0.2, 0.36, 0.06), rotacija('#2d7dff'), -0.38, 2.86, 0.9, s);
    mesh(RB(0.6, 0.2, 0.36, 0.06), rotacija('#2d7dff', 'rotacija2'), 0.38, 2.86, 0.9, s);
    for (const [x, z] of [[-1.02, 1.6], [1.02, 1.6], [-1.02, -1.6], [1.02, -1.6]]) tocak(s, x, z);
    v.set('marica', vozilo(g));
  }
  // Ministrova kolona: crna limuzina s rotacijom i zastavicama
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    const crna = M('#141518', { roughness: 0.18, metalness: 0.4 });
    mesh(RB(2.1, 0.85, 6.6, 0.3), crna, 0, 0.95, 0, s);
    mesh(RB(1.85, 0.75, 3.4, 0.3), M('#1d2a35', { roughness: 0.1, metalness: 0.4 }), 0, 1.65, -0.4, s);
    mesh(RB(1.7, 0.12, 3.2, 0.05), crna, 0, 2.05, -0.4, s);
    mesh(RB(2.12, 0.12, 6.5, 0.05), M('#9aa1a8', { metalness: 0.9, roughness: 0.2 }), 0, 0.72, 0, s);
    for (const [x, z] of [[-1.02, 2.2], [1.02, 2.2], [-1.02, -2.2], [1.02, -2.2]]) tocak(s, x, z, 0.42);
    mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 14), rotacija('#2d7dff'), -0.45, 2.2, 0.4, s);
    for (const sx of [-1, 1]) {
      mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), M('#c9ccd0', { metalness: 0.8 }), sx * 0.95, 1.65, 2.9, s);
      mesh(new THREE.BoxGeometry(0.02, 0.28, 0.42), M('#002395'), sx * 0.95, 1.85, 2.7, s);
      mesh(new THREE.BoxGeometry(0.025, 0.2, 0.16), M('#fecb00'), sx * 0.95, 1.87, 2.72, s);
    }
    v.set('kolona', vozilo(g, [], SKALA_VOZILA * 1.1));
  }
  // džip pratnje
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    const crna = M('#1b1d21', { roughness: 0.25, metalness: 0.35 });
    mesh(RB(2.2, 1.3, 4.6, 0.3), crna, 0, 1.25, 0, s);
    mesh(RB(2.0, 0.85, 2.8, 0.25), M('#1d2a35', { roughness: 0.1, metalness: 0.4 }), 0, 2.15, -0.4, s);
    mesh(RB(1.9, 0.14, 2.7, 0.05), crna, 0, 2.6, -0.4, s);
    for (const [x, z] of [[-1.05, 1.5], [1.05, 1.5], [-1.05, -1.5], [1.05, -1.5]]) tocak(s, x, z, 0.5);
    mesh(RB(1.3, 0.16, 0.36, 0.05), M('#151515'), 0, 2.72, 0.5, s);
    mesh(RB(0.55, 0.18, 0.3, 0.05), rotacija('#2d7dff'), -0.35, 2.85, 0.5, s);
    mesh(RB(0.55, 0.18, 0.3, 0.05), rotacija('#2d7dff', 'rotacija2'), 0.35, 2.85, 0.5, s);
    v.set('dzip', vozilo(g));
  }
  return v;
}

/** Koji model crta protivnika. */
export function kljucModela(p: Protivnik): string {
  return p.vrsta === 'patrola' ? `patrola-${p.sluzba ?? 'KS'}` : p.vrsta;
}

/** Ljudi hodaju (noge i ruke se njišu), vozila i leteći ne. */
export const HODA: Record<VrstaProtivnika, boolean> = {
  parking: true, patrola: true, saobracajac: true, sipa: true, dezurni: true, specijalci: true, sef: true, komandir: true,
  dron: false, helikopter: false, pauk: false, marica: false, kolona: false, dzip: false,
};

/** Materijali rotacija (svjetla na vozilima), da trepću. */
export function rotacije(v: Map<string, Varijanta>): { a: THREE.MeshStandardMaterial[]; b: THREE.MeshStandardMaterial[] } {
  const a = new Set<THREE.MeshStandardMaterial>(), b = new Set<THREE.MeshStandardMaterial>();
  for (const x of v.values()) for (const o of x.osobe) for (const d of o.rig) for (const s of d.slojevi) {
    if (s.mat.userData.oznaka === 'rotacija') a.add(s.mat);
    if (s.mat.userData.oznaka === 'rotacija2') b.add(s.mat);
  }
  return { a: [...a], b: [...b] };
}

