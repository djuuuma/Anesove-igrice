/**
 * Likovi: ljudi (protivnici i majstori u tornjevima) i vozila. Policija nosi stvarne uniforme
 * (provjereno na fotografijama, vidi plan §11): FBiH (KS, FUP) od 2025. jarkoplavi gornji dio i
 * rukavi, teget donji dio i šapka s plavom trakom; RS teget jakna, svijetla traka i „ПОЛИЦИЈА“;
 * Granična teget košulja i kačket sa zastavom BiH; Brčko obična teget uniforma.
 */
import * as THREE from 'three';
import type { Protivnik, VrstaProtivnika } from '../logic/types';
import { M, MT, RB, SKIN, T, glossBlack, gold, kapsula, kugla, kupa, mesh, naljepnica, obruc, sitno, tex, textTex, uzDetalj, valjak } from './kit';
import { DIO, KANAL } from './materijal';
import { type Model, type Zglob, spoji } from './spoji';

export interface Osoba {
  jacket: string; pants: string; skin?: string; sleeve?: string; shoes?: string; gloves?: string; hair?: string;
  wideLegs?: boolean; pantStripe?: string; skirt?: boolean; vest?: string; apron?: string; belt?: boolean; holster?: boolean;
  radio?: boolean; yoke?: string; badge?: boolean; label?: THREE.Texture; collar?: string; epaulets?: boolean;
  patch?: THREE.Texture; hold?: THREE.Object3D; sunglasses?: boolean; stern?: boolean; mustache?: boolean;
  glasses?: boolean; hairCap?: boolean; hat?: 'police' | 'traffic' | 'cap' | 'flat' | 'chef' | 'scarf' | 'kaciga';
  hatColor?: string; band?: string; opacity?: number;
}

export interface Covjek extends THREE.Group { userData: { legs: THREE.Group[]; arms: THREE.Group[]; head: THREE.Group; kapa: THREE.Group } }

/** Čovjek visok ~1,9 jedinica; u igri se poveća (krupni likovi kao u BTD6). */
export function person(o: Osoba): Covjek {
  const g = new THREE.Group() as Covjek;
  const skin = M(o.skin || SKIN, { roughness: 0.6 });
  const legs: THREE.Group[] = [], arms: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.11 * sx, 0.72, 0); g.add(piv);
    mesh(kapsula(o.wideLegs ? 0.13 : 0.095, 0.42, 4, 12), M(o.pants), 0, -0.3, 0, piv);
    if (o.pantStripe) sitno(mesh(new THREE.BoxGeometry(0.02, 0.5, 0.034), M(o.pantStripe), 0.094 * sx, -0.3, 0, piv));
    mesh(RB(0.17, 0.1, 0.29, 0.04), M(o.shoes || '#1d1d1f', { roughness: 0.35 }), 0, -0.66, 0.04, piv);
    legs.push(piv);
  }
  const torso = mesh(kapsula(0.25, 0.32, 8, 20), M(o.jacket), 0, 1.02, 0, g); torso.scale.set(1, 1, 0.78);
  if (o.skirt) mesh(valjak(0.25, 0.38, 0.5, 24), M(o.jacket), 0, 0.62, 0, g);
  if (o.vest) {
    const v = mesh(valjak(0.262, 0.27, 0.4, 24, 1, true), M(o.vest, { roughness: 0.45, side: THREE.DoubleSide }), 0, 1.04, 0, g); v.scale.set(1, 1, 0.8);
    for (const y of [0.94, 1.12]) { const s = sitno(mesh(valjak(0.272, 0.272, 0.035, 24, 1, true), M('#eef3f6', { roughness: 0.15, metalness: 0.4, side: THREE.DoubleSide }), 0, y, 0, g)); s.scale.set(1, 1, 0.8); }
  }
  if (o.apron) mesh(RB(0.34, 0.5, 0.03, 0.01), M(o.apron), 0, 0.82, 0.205, g);
  if (o.belt) {
    const b = sitno(mesh(valjak(0.258, 0.258, 0.07, 24, 1, true), M('#141414'), 0, 0.78, 0, g)); b.scale.set(1, 1, 0.8);
    sitno(mesh(new THREE.BoxGeometry(0.07, 0.055, 0.02), gold(), 0, 0.78, 0.207, g));
  }
  if (o.holster) mesh(RB(0.08, 0.17, 0.12, 0.025), M('#141414', { roughness: 0.4 }), 0.27, 0.73, 0.02, g);
  if (o.radio) { sitno(mesh(RB(0.075, 0.12, 0.05, 0.02), M('#202022'), -0.14, 1.22, 0.2, g)); sitno(mesh(valjak(0.01, 0.01, 0.1, 4), M('#202022'), -0.12, 1.32, 0.2, g)); }
  if (o.yoke) {
    const y1 = mesh(kugla(0.256, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(o.yoke, { roughness: 0.6 }), 0, 1.18, 0, g); y1.scale.set(1, 1, 0.78);
    const y2 = sitno(mesh(valjak(0.256, 0.256, 0.1, 28, 1, true), M(o.yoke, { roughness: 0.6 }), 0, 1.13, 0, g)); y2.scale.set(1, 1, 0.78);
    const pp = sitno(mesh(valjak(0.26, 0.26, 0.02, 28, 1, true), M('#e9eef5'), 0, 1.08, 0, g)); pp.scale.set(1, 1, 0.78);
  }
  if (o.badge) { const bd = sitno(mesh(valjak(0.034, 0.034, 0.012, 8), gold(), 0.11, 1.0, 0.197, g)); bd.rotation.x = Math.PI / 2; }
  if (o.label) {
    // natpis savijen oko prsa i leđa, preko boje onoga što je ispod
    const pod = o.vest || o.jacket;
    for (const [y, ugao, w] of [[o.yoke && !o.vest ? 0.93 : 1.14, 0, 1.25], [1.1, Math.PI, 1.6]] as const) {
      const pl = sitno(mesh(valjak(0.279, 0.279, 0.115, 6, 1, true, ugao - w / 2, w), naljepnica(o.label, pod, { roughness: 0.5 }), 0, y, 0, g));
      pl.scale.set(1, 1, 0.8);
    }
  }
  if (o.collar) { const c = mesh(kupa(0.13, 0.16, 4), M(o.collar), 0, 1.38, 0.17, g); c.rotation.set(Math.PI, Math.PI / 4, 0); c.scale.z = 0.35; }
  if (o.epaulets) for (const sx of [-1, 1]) sitno(mesh(RB(0.13, 0.03, 0.16, 0.012), M(o.jacket), 0.23 * sx, 1.36, 0, g));
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.31 * sx, 1.24, 0); piv.rotation.z = sx * 0.12; g.add(piv);
    mesh(kapsula(0.078, 0.36, 4, 12), M(o.sleeve || o.jacket), 0, -0.22, 0, piv);
    mesh(kugla(0.085, 14, 10), o.gloves ? M(o.gloves) : skin, 0, -0.48, 0, piv);
    if (o.patch && sx === 1) {
      const pt = sitno(mesh(new THREE.PlaneGeometry(0.13, 0.15), naljepnica(o.patch, o.sleeve || o.jacket), 0.03, -0.1, 0.082, piv));
      pt.rotation.y = 0.5;
    }
    arms.push(piv);
  }
  if (o.hold) arms[1].add(o.hold);
  const head = new THREE.Group(); head.position.set(0, 1.6, 0); g.add(head);
  // kapa je posebno: pri padu odleti
  const kapa = new THREE.Group(); head.add(kapa);
  mesh(kugla(0.27, 28, 20), skin, 0, 0, 0, head);
  for (const sx of [-1, 1]) sitno(mesh(kugla(0.06, 12, 8), skin, 0.262 * sx, -0.01, 0, head));
  if (!o.sunglasses) for (const sx of [-1, 1]) {
    sitno(mesh(kugla(0.05, 10, 8), M('#1a1410', { roughness: 0.15 }), 0.095 * sx, 0.03, 0.232, head));
    sitno(mesh(kugla(0.017, 6, 4), M('#ffffff', { roughness: 0.1 }), 0.095 * sx + 0.014, 0.048, 0.272, head));
    const br = mesh(RB(0.1, 0.026, 0.03, 0.01), M(o.hair || '#3a2a1e'), 0.095 * sx, 0.115, 0.238, head); br.rotation.z = -sx * (o.stern ? 0.28 : 0.1); sitno(br);
  }
  sitno(mesh(kugla(0.052, 14, 10), M(o.skin ? o.skin : '#e3a47c', { roughness: 0.6 }), 0, -0.035, 0.268, head));
  const mouth = mesh(kapsula(0.012, 0.06, 2, 6), M('#7a3b2e'), 0, -0.13, 0.245, head); mouth.rotation.z = Math.PI / 2; sitno(mouth);
  if (o.mustache) { const m = mesh(kapsula(0.032, 0.13, 4, 8), M(o.hair || '#3a2a1e'), 0, -0.088, 0.258, head); m.rotation.z = Math.PI / 2; sitno(m); }
  if (o.glasses) { for (const sx of [-1, 1]) mesh(obruc(0.062, 0.012, 8, 20), M('#3a2a1e', { metalness: 0.4 }), 0.095 * sx, 0.03, 0.262, head); mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), M('#3a2a1e'), 0, 0.04, 0.27, head); }
  if (o.sunglasses) { for (const sx of [-1, 1]) mesh(RB(0.13, 0.075, 0.03, 0.02), glossBlack(), 0.09 * sx, 0.035, 0.25, head); mesh(new THREE.BoxGeometry(0.06, 0.015, 0.015), glossBlack(), 0, 0.05, 0.262, head); }
  if (o.hairCap) mesh(kugla(0.283, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), M(o.hair || '#2a2018'), 0, 0.01, -0.01, head);
  const hat = o.hat;
  if (hat === 'police' || hat === 'traffic') {
    const crown = hat === 'traffic' ? '#f4f4ef' : o.hatColor || '#1b2a46';
    mesh(valjak(0.265, 0.265, 0.085, 28), M(o.band || '#15151a'), 0, 0.2, 0, kapa);
    mesh(valjak(0.315, 0.27, 0.13, 28), M(crown), 0, 0.3, 0, kapa);
    const vz = mesh(valjak(0.2, 0.2, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), glossBlack(), 0, 0.16, 0.12, kapa); vz.rotation.x = 0.28;
    const bd = sitno(mesh(valjak(0.055, 0.055, 0.02, 8), gold(), 0, 0.29, 0.3, kapa)); bd.rotation.x = Math.PI / 2 - 0.15;
  }
  if (hat === 'cap') {
    mesh(kugla(0.287, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(o.hatColor!), 0, 0.05, 0, kapa);
    const b = mesh(valjak(0.17, 0.17, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), M(o.hatColor!), 0, 0.07, 0.2, kapa); b.scale.z = 1.3;
  }
  if (hat === 'kaciga') {
    mesh(kugla(0.315, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), M(o.hatColor || '#2a2d33', { roughness: 0.35 }), 0, 0.03, -0.01, kapa);
    const viz = mesh(kugla(0.33, 24, 10, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.3), M('#9fb4c8', { roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), 0, 0.02, 0.01, kapa);
    sitno(viz);
  }
  if (hat === 'flat') { mesh(valjak(0.3, 0.285, 0.11, 24), M(o.hatColor!), 0, 0.2, -0.02, kapa); const b = mesh(valjak(0.16, 0.16, 0.02, 20, 1, false, -Math.PI / 2, Math.PI), M(o.hatColor!), 0, 0.17, 0.2, kapa); b.scale.z = 1.2; }
  if (hat === 'chef') { mesh(valjak(0.22, 0.24, 0.3, 24), M('#f7f5ee'), 0, 0.32, 0, kapa); const p = mesh(kugla(0.27, 24, 16), M('#f7f5ee'), 0, 0.5, 0, kapa); p.scale.y = 0.55; }
  if (hat === 'scarf') {
    mesh(kugla(0.305, 28, 20, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.74), MT(T.scarf, { color: '#7fdcd2', side: THREE.DoubleSide, roughness: 0.8 }), 0, 0.02, 0, kapa);
    mesh(kugla(0.07, 12, 10), MT(T.scarf, { color: '#7fdcd2' }), 0, -0.26, 0.12, kapa);
    mesh(kugla(0.284, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.34), M('#c9c4be'), 0, 0.004, 0.002, kapa);
  }
  if (o.opacity !== undefined) g.traverse((m) => {
    const mm = m as THREE.Mesh;
    if (mm.isMesh) { const mat = (mm.material as THREE.MeshStandardMaterial).clone(); mat.transparent = true; mat.opacity = o.opacity!; mm.material = mat; }
  });
  g.userData = { legs, arms, head, kapa };
  return g;
}

/** Zglobovi jednog čovjeka (za `spoji`): noge, ruke, glava i kapa. */
export const zgloboviCovjeka = (c: Covjek, drugi = false): Zglob[] => {
  const { legs, arms, head, kapa } = c.userData;
  return [
    { o: legs[0], dio: DIO.nogaL, drugi }, { o: legs[1], dio: DIO.nogaD, drugi }, { o: arms[0], dio: DIO.rukaL, drugi }, { o: arms[1], dio: DIO.rukaD, drugi },
    { o: head, dio: DIO.glava, drugi }, { o: kapa, dio: DIO.kapa, drugi },
  ];
};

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

/** Model protivnika i kako se kreće. */
export interface Lik {
  model: Model;
  skala: number;
  /** Visina iznad puta (leteći). */
  visina: number;
  /** Poluprečnik točka u metrima (vozila); 0 = nema točkova. */
  tocak: number;
  /** Visina trake zdravlja iznad tla (m). */
  vrh: number;
}

/** Podjela modela u igri; puni model (1) je samo za sličice. */
const DETALJ_IGRE = 0.45;

/** Svi modeli protivnika. Ključ: vrsta ili „patrola-<služba>“. */
export const napraviProtivnike = (detalj = DETALJ_IGRE): Map<string, Lik> => uzDetalj(detalj, sviLikovi);

function sviLikovi(): Map<string, Lik> {
  const { P, LBL, label } = oznake();
  const FBIH: Osoba = { jacket: '#1a2238', yoke: '#4677d8', sleeve: '#4677d8', pants: '#161d30', hatColor: '#1a2238', band: '#4677d8', collar: '#1a2238', pantStripe: '#d3dbe8', badge: true };
  const UNI: Record<string, Osoba> = {
    KS: { ...FBIH, patch: P.KS },
    FUP: { ...FBIH, patch: P.FUP },
    RS: { jacket: '#26304c', pants: '#1a2134', hatColor: '#26304c', band: '#c9ced8', collar: '#cfe0f2', badge: true, patch: P.RS, label: LBL.polRS },
    GR: { jacket: '#232c44', pants: '#1c2436', hat: 'cap', hatColor: '#232c44', collar: '#1a2133', badge: true, patch: P.GR },
    BD: { jacket: '#273356', pants: '#1c253d', hatColor: '#273356', band: '#15151a', collar: '#a9c8ea', patch: P.BD },
  };
  const officer = (ag: string, ex: Partial<Osoba> = {}) => person({ ...UNI[ag], hat: UNI[ag].hat || 'police', label: UNI[ag].label || LBL.pol, belt: true, holster: true, radio: true, epaulets: true, stern: true, ...ex });
  const jedan = (c: Covjek, skala = 1): Lik => ({ model: spoji(c, { zglobovi: zgloboviCovjeka(c) }), skala: SKALA_LJUDI * skala, visina: 0, tocak: 0, vrh: 2.25 * SKALA_LJUDI * skala });
  const par = (a: Covjek, b: Covjek, razmak = 0.36): Lik => {
    const g = new THREE.Group(); a.position.x = -razmak; b.position.set(razmak, 0, -0.15); g.add(a, b);
    return { model: spoji(g, { zglobovi: [...zgloboviCovjeka(a), ...zgloboviCovjeka(b, true)] }), skala: SKALA_LJUDI, visina: 0, tocak: 0, vrh: 2.25 * SKALA_LJUDI };
  };
  /** Točkovi vozila koje se upravo gradi. */
  let tockovi: Zglob[] = [];
  const vozilo = (g: THREE.Group, o: { zglobovi?: Zglob[]; skala?: number; visina?: number; r?: number; vrh: number }): Lik => {
    const skala = o.skala ?? SKALA_VOZILA;
    const m = spoji(g, { zglobovi: [...tockovi, ...(o.zglobovi ?? [])] }); tockovi = [];
    return { model: m, skala, visina: o.visina ?? 0, tocak: (o.r ?? 0) * skala, vrh: (o.visina ?? 0) + o.vrh * skala };
  };
  const svijetli = (boja: string, jacina: number, kanal: number) => { const m = new THREE.MeshStandardMaterial({ color: boja, emissive: boja, emissiveIntensity: jacina, roughness: 0.3 }); m.userData.kanal = kanal; return m; };
  const rotacija = (boja: string, druga = false) => svijetli(boja, 1.5, druga ? KANAL.rotacija2 : KANAL.rotacija);
  const tocak = (s: THREE.Object3D, x: number, z: number, r = 0.45) => {
    const t = new THREE.Group(); t.position.set(x, r, z); s.add(t);
    mesh(valjak(r, r, 0.3, 18), M('#1b1b1d', { roughness: 0.85 }), 0, 0, 0, t).rotation.z = Math.PI / 2;
    // felna s kracima, da se okretanje vidi
    const sx = Math.sign(x) || 1;
    sitno(mesh(valjak(r * 0.6, r * 0.6, 0.02, 12), M('#8d949c', { metalness: 0.6, roughness: 0.35 }), sx * 0.155, 0, 0, t)).rotation.z = Math.PI / 2;
    for (let k = 0; k < 2; k++) sitno(mesh(new THREE.BoxGeometry(0.03, r * 1.15, r * 0.2), M('#d9dee3', { metalness: 0.5 }), sx * 0.165, 0, 0, t)).rotation.x = (k * Math.PI) / 2;
    tockovi.push({ o: t, dio: DIO.tocak });
  };
  const natpis = (s: THREE.Object3D, t: string, w: number, h: number, x: number, y: number, z: number, podloga: string, fg = '#f2f5f7') => {
    for (const sx of [-1, 1]) sitno(mesh(new THREE.PlaneGeometry(w, h), naljepnica(label(t, null, fg), podloga, { roughness: 0.4 }), x * sx, y, z, s)).rotation.y = (sx * Math.PI) / 2;
  };
  /** Farovi (svijetle noću) i stop-svjetla. */
  const farovi = (s: THREE.Object3D, x: number, y: number, naprijed: number, nazad: number) => {
    for (const sx of [-1, 1]) {
      sitno(mesh(RB(0.36, 0.22, 0.06, 0.02), svijetli('#fff2cf', 2.2, KANAL.farovi), sx * x, y, naprijed, s));
      sitno(mesh(RB(0.26, 0.2, 0.06, 0.02), svijetli('#d8281e', 1.1, KANAL.farovi), sx * x, y, nazad, s));
    }
  };
  const staklo = () => M('#2b4152', { roughness: 0.12, metalness: 0.45 });

  const v = new Map<string, Lik>();
  v.set('parking', jedan(person({ jacket: '#2b3550', pants: '#222937', vest: '#c9e03a', hat: 'cap', hatColor: '#2b3550', label: LBL.park, hold: ruka(mesh(RB(0.16, 0.2, 0.03, 0.01), M('#f4f4f0'), 0, -0.5, 0.1)) })));
  for (const ag of ['KS', 'FUP', 'RS', 'BD', 'GR']) v.set(`patrola-${ag}`, par(officer(ag, { mustache: true }), officer(ag)));
  const pistaljka = tex(16, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f4ef' : '#c8312b'; g.fillRect(0, i * 8, 16, 8); } }, false);
  const palica = mesh(valjak(0.03, 0.03, 0.55, 6), new THREE.MeshStandardMaterial({ map: pistaljka }), 0, -0.6, 0.1); palica.rotation.x = 0.6;
  v.set('saobracajac', jedan(person({ ...FBIH, band: '#1a2238', vest: '#e2ef3a', hat: 'traffic', label: LBL.pol, patch: P.KS, belt: true, holster: true, gloves: '#f4f4ef', stern: true, hold: ruka(palica) })));
  v.set('sipa', jedan(person({ jacket: '#1c1c1e', pants: '#3b4658', sleeve: '#1c1c1e', sunglasses: true, hairCap: true, hair: '#2a2018', opacity: 0.55 })));
  const termos = ruka(mesh(valjak(0.07, 0.07, 0.3, 14), M('#a9b0b8', { metalness: 0.7, roughness: 0.3 }), 0, -0.55, 0.1), mesh(valjak(0.075, 0.075, 0.06, 14), M('#7b1f2c'), 0, -0.38, 0.1));
  v.set('dezurni', jedan(officer('KS', { mustache: true, hold: termos, hair: '#6b6259' }), 1.05));
  const stit = new THREE.Group();
  sitno(mesh(RB(0.62, 1.0, 0.05, 0.06), M('#9fb8cd', { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.55 }), 0, -0.45, 0.24, stit));
  sitno(mesh(new THREE.PlaneGeometry(0.52, 0.14), naljepnica(LBL.pol, '#20304a'), 0, -0.3, 0.272, stit));
  const spec = (m: boolean) => person({ jacket: '#23262c', pants: '#1d2026', sleeve: '#23262c', gloves: '#111214', vest: '#2f333a', hat: 'kaciga', label: LBL.pol, belt: true, holster: true, mustache: m, stern: true, hold: m ? stit : stit.clone() });
  v.set('specijalci', par(spec(true), spec(false), 0.42));
  const fascikla = ruka(mesh(RB(0.3, 0.38, 0.05, 0.02), M('#d9c79f'), 0, -0.45, 0.18));
  v.set('sef', jedan(officer('KS', { mustache: true, band: '#d1a83c', hold: fascikla, hair: '#8f877d' }), 1.12));
  const megafon = new THREE.Group();
  const lijevak = mesh(valjak(0.18, 0.06, 0.4, 18, 1, true), M('#f2f2ee', { side: THREE.DoubleSide }), 0, -0.55, 0.3, megafon); lijevak.rotation.x = Math.PI / 2;
  mesh(valjak(0.19, 0.19, 0.05, 18, 1, true), M('#c8312b', { side: THREE.DoubleSide }), 0, -0.55, 0.5, megafon).rotation.x = Math.PI / 2;
  v.set('komandir', jedan(officer('FUP', { mustache: true, band: '#d1a83c', hold: megafon, hair: '#4a3a2c' }), 1.45));

  // dron: mali kvadrokopter
  {
    const g = new THREE.Group(), zg: Zglob[] = [];
    mesh(RB(0.55, 0.18, 0.55, 0.06), M('#e9edf2', { roughness: 0.4 }), 0, 0, 0, g);
    mesh(RB(0.57, 0.06, 0.2, 0.02), M('#1f4fa8'), 0, 0.02, 0, g);
    mesh(kugla(0.09, 10, 8), rotacija('#2d7dff'), 0, -0.1, 0.2, g);
    sitno(mesh(kugla(0.07, 10, 8), staklo(), 0, -0.02, 0.29, g));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const k = mesh(new THREE.BoxGeometry(0.42, 0.04, 0.05), M('#2b2f36'), x * 0.24, 0.03, z * 0.24, g); k.rotation.y = x * z > 0 ? -Math.PI / 4 : Math.PI / 4;
      sitno(mesh(valjak(0.21, 0.21, 0.01, 20), M('#c8d0da', { transparent: true, opacity: 0.28 }), x * 0.4, 0.1, z * 0.4, g));
      const e = new THREE.Group(); e.position.set(x * 0.4, 0.115, z * 0.4); g.add(e); zg.push({ o: e, dio: DIO.elisa });
      mesh(new THREE.BoxGeometry(0.4, 0.012, 0.045), M('#3a4048'), 0, 0, 0, e);
    }
    v.set('dron', vozilo(g, { zglobovi: zg, skala: 3.2, visina: 7, vrh: 0.7 }));
  }
  // helikopter
  {
    const g = new THREE.Group();
    const t = mesh(kugla(1, 24, 16), M('#eef1f4', { roughness: 0.35 }), 0, 0, 0.3, g); t.scale.set(0.95, 0.85, 1.6);
    const st = sitno(mesh(kugla(1.012, 24, 8, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.14), M('#1f4fa8'), 0, 0, 0.3, g)); st.scale.set(0.95, 0.85, 1.6);
    const st2 = mesh(kugla(0.78, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), staklo(), 0, 0.12, 1.05, g); st2.rotation.x = 1.2;
    const rep = mesh(valjak(0.16, 0.3, 2.6, 12), M('#eef1f4'), 0, 0.25, -2.2, g); rep.rotation.x = Math.PI / 2 - 0.08;
    mesh(RB(0.08, 0.9, 0.55, 0.03), M('#1f4fa8'), 0, 0.7, -3.4, g);
    for (const sx of [-1, 1]) { mesh(valjak(0.05, 0.05, 2.6, 8), M('#2b2f36'), sx * 0.75, -0.95, 0.3, g).rotation.x = Math.PI / 2; mesh(valjak(0.04, 0.04, 0.4, 6), M('#2b2f36'), sx * 0.7, -0.75, 0.3, g); }
    natpis(g, 'POLICIJA', 1.5, 0.34, 0.975, 0.02, 0.3, '#1f4fa8');
    mesh(valjak(0.1, 0.1, 0.5, 10), M('#2b2f36'), 0, 0.95, 0.3, g);
    mesh(kugla(0.12, 10, 8), rotacija('#2d7dff', true), 0, -0.85, 0.9, g);
    sitno(mesh(kugla(0.16, 10, 8), svijetli('#fff2cf', 2.4, KANAL.farovi), 0, -0.6, 1.6, g));
    const elisa = new THREE.Group(); elisa.position.set(0, 1.22, 0.3); g.add(elisa);
    for (const a of [0, Math.PI / 2]) { const k = mesh(new THREE.BoxGeometry(5.6, 0.04, 0.26), M('#2b2f36', { roughness: 0.5 }), 0, 0, 0, elisa); k.rotation.y = a; for (const sx of [-1, 1]) sitno(mesh(new THREE.BoxGeometry(0.4, 0.045, 0.27), M('#f0b400'), Math.cos(a) * sx * 2.6, 0, -Math.sin(a) * sx * 2.6, elisa)).rotation.y = a; }
    sitno(mesh(valjak(2.8, 2.8, 0.01, 28), M('#c8d0da', { transparent: true, opacity: 0.13 }), 0, 1.2, 0.3, g));
    const repna = new THREE.Group(); repna.position.set(0.12, 0.85, -3.45); g.add(repna);
    for (const a of [0, Math.PI / 2]) mesh(new THREE.BoxGeometry(0.03, 1.1, 0.12), M('#2b2f36'), 0, 0, 0, repna).rotation.x = a;
    v.set('helikopter', vozilo(g, { zglobovi: [{ o: elisa, dio: DIO.elisa }, { o: repna, dio: DIO.tocak }], skala: 2.4, visina: 13, vrh: 2.2 }));
  }
  // Pauk (šlep-služba)
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    mesh(RB(2.2, 0.5, 7.0, 0.1), M('#3c4046'), 0, 0.8, 0, s);
    mesh(RB(2.3, 1.9, 2.0, 0.3), M('#f0b400', { roughness: 0.4 }), 0, 1.85, 2.45, s);
    mesh(RB(2.05, 0.75, 0.12, 0.05), staklo(), 0, 2.25, 3.42, s);
    for (const sx of [-1, 1]) mesh(RB(0.08, 0.6, 1.2, 0.03), staklo(), 1.13 * sx, 2.25, 2.4, s);
    const bed = mesh(RB(2.4, 0.22, 4.4, 0.05), M('#8c939b', { metalness: 0.5, roughness: 0.4 }), 0, 1.2, -1.1, s); bed.rotation.x = -0.05;
    mesh(RB(1.75, 0.75, 3.6, 0.35), M('#6d8fb0', { roughness: 0.35 }), 0, 1.75, -1.2, s);
    mesh(RB(1.5, 0.6, 1.9, 0.28), staklo(), 0, 2.3, -1.4, s);
    for (const [x, z] of [[-1.05, 2.4], [1.05, 2.4], [-1.05, -0.6], [1.05, -0.6], [-1.05, -2.3], [1.05, -2.3]]) tocak(s, x, z, 0.48);
    mesh(valjak(0.2, 0.24, 0.24, 14), rotacija('#ff8a1c'), 0, 2.92, 2.45, s);
    natpis(s, 'PAUK', 1.2, 0.36, 1.16, 1.55, 2.45, '#f0b400', '#1d1d1b');
    farovi(s, 0.75, 1.25, 3.47, -3.5);
    // kran s kukom
    const kran = mesh(RB(0.24, 0.24, 3.2, 0.05), M('#f0b400', { roughness: 0.4 }), 0, 3.0, 0.3, s); kran.rotation.x = 0.32;
    mesh(valjak(0.04, 0.04, 0.7, 6), M('#2b2f36'), 0, 3.1, -1.2, s);
    v.set('pauk', vozilo(g, { r: 0.48, vrh: 4 }));
  }
  // Marica
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    mesh(RB(2.2, 2.2, 5.2, 0.35), M('#eef1f4', { roughness: 0.35 }), 0, 1.55, 0, s);
    mesh(RB(2.24, 0.42, 5.0, 0.12), M('#1f4fa8', { roughness: 0.4 }), 0, 1.3, 0, s);
    mesh(RB(2.0, 0.8, 0.12, 0.05), staklo(), 0, 2.15, 2.56, s);
    for (const sx of [-1, 1]) mesh(RB(0.06, 0.55, 3.6, 0.03), staklo(), 1.11 * sx, 2.2, -0.4, s);
    natpis(s, 'POLICIJA', 2.6, 0.38, 1.135, 1.3, -0.2, '#1f4fa8');
    farovi(s, 0.78, 0.85, 2.6, -2.6);
    mesh(RB(2.1, 0.3, 0.2, 0.06), M('#2b2f36'), 0, 0.5, 2.62, s);
    mesh(RB(1.5, 0.16, 0.45, 0.05), M('#151515'), 0, 2.72, 0.9, s);
    mesh(RB(0.6, 0.2, 0.36, 0.06), rotacija('#2d7dff'), -0.38, 2.86, 0.9, s);
    mesh(RB(0.6, 0.2, 0.36, 0.06), rotacija('#2d7dff', true), 0.38, 2.86, 0.9, s);
    for (const [x, z] of [[-1.02, 1.6], [1.02, 1.6], [-1.02, -1.6], [1.02, -1.6]]) tocak(s, x, z);
    v.set('marica', vozilo(g, { r: 0.45, vrh: 3.7 }));
  }
  // Ministrova kolona: crna limuzina s rotacijom i zastavicama
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    const crna = M('#141518', { roughness: 0.18, metalness: 0.4 });
    mesh(RB(2.1, 0.85, 6.6, 0.3), crna, 0, 0.95, 0, s);
    mesh(RB(1.85, 0.75, 3.4, 0.3), staklo(), 0, 1.65, -0.4, s);
    mesh(RB(1.7, 0.12, 3.2, 0.05), crna, 0, 2.05, -0.4, s);
    mesh(RB(2.12, 0.12, 6.5, 0.05), M('#9aa1a8', { metalness: 0.9, roughness: 0.2 }), 0, 0.72, 0, s);
    for (const [x, z] of [[-1.02, 2.2], [1.02, 2.2], [-1.02, -2.2], [1.02, -2.2]]) tocak(s, x, z, 0.42);
    mesh(valjak(0.17, 0.2, 0.2, 14), rotacija('#2d7dff'), -0.45, 2.2, 0.4, s);
    for (const sx of [-1, 1]) {
      mesh(valjak(0.02, 0.02, 0.6, 6), M('#c9ccd0', { metalness: 0.8 }), sx * 0.95, 1.65, 2.9, s);
      mesh(new THREE.BoxGeometry(0.02, 0.28, 0.42), M('#002395'), sx * 0.95, 1.85, 2.7, s);
      mesh(new THREE.BoxGeometry(0.025, 0.2, 0.16), M('#fecb00'), sx * 0.95, 1.87, 2.72, s);
    }
    farovi(s, 0.72, 1.0, 3.31, -3.31);
    v.set('kolona', vozilo(g, { r: 0.42, skala: SKALA_VOZILA * 1.1, vrh: 3.2 }));
  }
  // džip pratnje
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    const crna = M('#1b1d21', { roughness: 0.25, metalness: 0.35 });
    mesh(RB(2.2, 1.3, 4.6, 0.3), crna, 0, 1.25, 0, s);
    mesh(RB(2.0, 0.85, 2.8, 0.25), staklo(), 0, 2.15, -0.4, s);
    mesh(RB(1.9, 0.14, 2.7, 0.05), crna, 0, 2.6, -0.4, s);
    for (const [x, z] of [[-1.05, 1.5], [1.05, 1.5], [-1.05, -1.5], [1.05, -1.5]]) tocak(s, x, z, 0.5);
    mesh(RB(1.3, 0.16, 0.36, 0.05), M('#151515'), 0, 2.72, 0.5, s);
    mesh(RB(0.55, 0.18, 0.3, 0.05), rotacija('#2d7dff'), -0.35, 2.85, 0.5, s);
    mesh(RB(0.55, 0.18, 0.3, 0.05), rotacija('#2d7dff', true), 0.35, 2.85, 0.5, s);
    farovi(s, 0.75, 1.3, 2.32, -2.32);
    v.set('dzip', vozilo(g, { r: 0.5, vrh: 3.7 }));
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
