/**
 * Likovi: ljudi (protivnici i majstori u tornjevima) i vozila.
 *
 * Na telefonu je lik visok tridesetak piksela i gleda se odozgo, pa se vrste razlikuju po onome što se
 * tada vidi: jedna glavna boja (`BOJA_PROTIVNIKA`), kapa, jedan preveliki predmet, veličina i hod
 * (`HOD` u `protivnici.ts`). Nov protivnik mora imati svoje od svega toga (docs plan izgleda §10);
 * provjera je `scripts/cuvari-carsije/postroj.cjs`.
 *
 * Patrola nosi stvarne uniforme (plan §11), ali svih pet službi u istoj policijsko plavoj, svjetlijoj
 * nego u stvarnosti, da se odmah vidi da su ista vrsta. Službu pokazuju kroj kape, traka, amblem i natpis.
 */
import * as THREE from 'three';
import type { Protivnik, VrstaProtivnika } from '../logic/types';
import { M, MT, RB, SKIN, T, glossBlack, gold, kapsula, kugla, kupa, mesh, naljepnica, obruc, sitno, tex, textTex, uGuzvi, uzDetalj, valjak } from './kit';
import { DIO, KANAL } from './materijal';
import { type Model, type Zglob, spoji } from './spoji';
import { termosica } from './znakovi';

export interface Osoba {
  jacket: string; pants: string; skin?: string; sleeve?: string; shoes?: string; gloves?: string; hair?: string;
  wideLegs?: boolean; pantStripe?: string; skirt?: boolean; vest?: string; apron?: string; belt?: boolean; holster?: boolean;
  radio?: boolean; yoke?: string; badge?: boolean; label?: THREE.Texture; collar?: string; epaulets?: boolean;
  patch?: THREE.Texture; hold?: THREE.Object3D; sunglasses?: boolean; stern?: boolean; mustache?: boolean;
  glasses?: boolean; hairCap?: boolean; hat?: 'police' | 'traffic' | 'cap' | 'flat' | 'chef' | 'scarf' | 'kaciga' | 'sesir' | 'pletena';
  hatColor?: string; band?: string; opacity?: number;
  /** Dugi mantil do koljena (boja) i zlatna dugmad na njemu. */
  mantil?: string; dugmad?: boolean;
  /** Stomak u boji jakne. */
  stomak?: boolean;
  /** Zlatni širiti na ramenima. */
  siriti?: boolean;
  /** Ogrtač niz leđa (boja). */
  ogrtac?: string;
  /** Koliko je kapa veća od obične. */
  kapaVelika?: number;
  /** Ruke koje stalno drže nešto [lijeva, desna] (radijani, − = podignuta naprijed); takva se ruka ne njiše. */
  poza?: [number | null, number | null];
}

export interface Covjek extends THREE.Group { userData: { legs: THREE.Group[]; arms: THREE.Group[]; head: THREE.Group; kapa: THREE.Group; poza?: Osoba['poza'] } }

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
  if (o.mantil) {
    mesh(valjak(0.255, 0.39, 0.78, 20), M(o.mantil), 0, 0.78, 0, g).scale.set(1, 1, 0.82);
    if (o.dugmad) for (const sx of [-1, 1]) for (const y of [0.72, 0.9, 1.08]) sitno(mesh(kugla(0.036, 8, 6), gold(), 0.1 * sx, y, 0.27 - (y - 0.72) * 0.14, g));
  }
  if (o.stomak) mesh(kugla(0.29, 18, 12), M(o.mantil || o.jacket), 0, 0.93, 0.08, g);
  if (o.siriti) for (const sx of [-1, 1]) {
    mesh(valjak(0.13, 0.15, 0.07, 12), gold(), 0.3 * sx, 1.36, 0, g);
  }
  if (o.ogrtac) {
    const og = mesh(valjak(0.3, 0.56, 1.12, 14, 1, true, Math.PI * 0.6, Math.PI * 0.8), M(o.ogrtac, { side: THREE.DoubleSide, roughness: 0.7 }), 0, 0.84, 0.02, g); og.scale.z = 0.95;
    const kr = mesh(obruc(0.2, 0.06, 8, 18), M(o.ogrtac, { roughness: 0.7 }), 0, 1.38, 0, g); kr.rotation.x = Math.PI / 2;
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
  o.poza?.forEach((a, i) => { if (a !== null) { arms[i].rotation.x = a; arms[i].rotation.z = 0; } });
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
  if (o.kapaVelika) kapa.scale.setScalar(o.kapaVelika);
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
  if (hat === 'sesir') {
    mesh(valjak(0.47, 0.47, 0.035, 24), M(o.hatColor!), 0, 0.15, 0, kapa).rotation.x = 0.07;
    mesh(valjak(0.21, 0.27, 0.24, 20), M(o.hatColor!), 0, 0.28, 0, kapa);
    sitno(mesh(valjak(0.266, 0.274, 0.07, 20, 1, true), M(o.band || '#15151a'), 0, 0.2, 0, kapa));
  }
  if (hat === 'pletena') {
    mesh(kugla(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), M(o.hatColor!, { roughness: 0.9 }), 0, 0.06, -0.02, kapa).scale.y = 1.12;
    mesh(valjak(0.31, 0.31, 0.12, 24), M(o.band || '#f3ecdc', { roughness: 0.9 }), 0, 0.08, -0.02, kapa);
    mesh(kugla(0.12, 12, 8), M(o.band || '#f3ecdc', { roughness: 0.9 }), 0, 0.47, -0.02, kapa);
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
  g.userData = { legs, arms, head, kapa, poza: o.poza };
  return g;
}

/** Zglobovi jednog čovjeka (za `spoji`): noge, ruke, glava i kapa. */
export const zgloboviCovjeka = (c: Covjek, drugi = false): Zglob[] => {
  const { legs, arms, head, kapa, poza } = c.userData;
  const ruke: Zglob[] = [{ o: arms[0], dio: DIO.rukaL, drugi }, { o: arms[1], dio: DIO.rukaD, drugi }];
  return [
    { o: legs[0], dio: DIO.nogaL, drugi }, { o: legs[1], dio: DIO.nogaD, drugi }, ...ruke.filter((_, i) => (poza?.[i] ?? null) === null),
    { o: head, dio: DIO.glava, drugi }, { o: kapa, dio: DIO.kapa, drugi },
  ];
};

const ruka = (...dijelovi: THREE.Object3D[]) => { const b = new THREE.Group(); b.add(...dijelovi); return b; };

/**
 * Oznake, amblemi i novine. Slikaju se jednom (poslije učitavanja fonta): atlas je zajednički za cijelu sesiju, pa bi se
 * inače s nekoliko partija napunio i amblemi bi ostali prazni.
 */
let slike: ReturnType<typeof naslikaj> | null = null;
const oznake = () => (slike ??= naslikaj());
function naslikaj() {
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
  const novine = tex(128, 96, (g) => { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#2a2a2e'; g.fillRect(8, 8, 112, 14); for (let y = 30; y < 90; y += 9) for (const x of [8, 70]) g.fillRect(x, y, 50, 4); g.fillStyle = '#9a9488'; g.fillRect(70, 30, 50, 26); }, false);
  return { label, P, novine, LBL: { pol: label('POLICIJA'), polRS: label('ПОЛИЦИЈА'), park: label('PARKING', null, '#1d2433'), P: textTex('P', 96, 96, null, '#ffffff', 92), stop: textTex('STOP', 128, 128, null, '#ffffff', 46) } };
}

/** Veličina ljudi u igri (krupni, kao u BTD6) i vozila. */
export const SKALA_LJUDI = 4.6;
/** Dijelovi manjeg poluprečnika (m) ne bacaju sjenku. */
const SITNO = 0.8;
const SKALA_VOZILA = 2.35;

/**
 * Glavna boja svake vrste: ono po čemu se prepozna na prvi pogled. Koriste je model i najava novog
 * protivnika. Svaka dva se moraju jasno razlikovati (`likovi.test.ts`).
 */
export const BOJA_PROTIVNIKA: Record<VrstaProtivnika, string> = {
  parking: '#e4f02c', patrola: '#3f74e6', saobracajac: '#f7f6f0', sipa: '#c04bd4', dezurni: '#ff8a1c', dron: '#12b5ea', specijalci: '#2a2d35',
  sef: '#2f9a5b', pauk: '#f0b400', marica: '#dfe8f2', helikopter: '#2a62d8', komandir: '#d8263c', kolona: '#0c0c0f', dzip: '#59616c',
  'veliki-pauk': '#f0481a',
};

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
  /** Koji oklop dobije u punoj opremi (`OPREMA`) i dužina vozila za njega. */
  oprema: keyof typeof OPREMA;
  duzina: number;
  /** Kapa i glavni predmet: odlete kad se skine sloj, a `y` je visina oko koje se okreću. Ima ga samo lakši model. */
  skida?: { model: Model; y: number };
}

/** Oklop „u punoj opremi“: poseban model koji se crta preko lika, istim pokretom. */
export const OPREMA = { covjek: 'oprema-covjek', par: 'oprema-par', specijalci: 'oprema-specijalci', vozilo: 'oprema-vozilo', nista: '' } as const;

/** Podjela modela u igri; puni model (1) je samo za sličice. */
const DETALJ_IGRE = 0.35;

/** Svi modeli protivnika. Ključ: vrsta, „patrola-<služba>“ ili „sipa-otkriven“. */
export const napraviProtivnike = (detalj = DETALJ_IGRE): Map<string, Lik> => uzDetalj(detalj, sviLikovi);

function sviLikovi(): Map<string, Lik> {
  const { P, LBL, label, novine: novineSlika } = oznake();
  const PLAVA = BOJA_PROTIVNIKA.patrola;
  const FBIH: Osoba = { jacket: '#2b56b8', yoke: '#5b8cf2', sleeve: '#5b8cf2', pants: '#1b2747', hatColor: PLAVA, band: '#16213f', collar: '#1a2238', pantStripe: '#d3dbe8', badge: true };
  const UNI: Record<string, Osoba> = {
    KS: { ...FBIH, patch: P.KS },
    FUP: { ...FBIH, patch: P.FUP },
    RS: { jacket: '#2f5cc4', sleeve: PLAVA, pants: '#1b2747', hatColor: PLAVA, band: '#dfe4ec', collar: '#cfe0f2', badge: true, patch: P.RS, label: LBL.polRS },
    GR: { jacket: '#2f5cc4', sleeve: PLAVA, pants: '#1b2747', hat: 'cap', hatColor: PLAVA, collar: '#fecb00', badge: true, patch: P.GR },
    BD: { jacket: '#2f5cc4', sleeve: PLAVA, pants: '#24386e', hatColor: PLAVA, band: '#9ec2ee', collar: '#a9c8ea', patch: P.BD },
  };
  const officer = (ag: string, ex: Partial<Osoba> = {}) => person({ ...UNI[ag], hat: UNI[ag].hat || 'police', label: UNI[ag].label || LBL.pol, belt: true, holster: true, radio: true, epaulets: true, stern: true, ...ex });
  /** Dijelovi lika na svom mjestu, kao poseban model. Poziva se tek kad je lik spojen, jer mu ih oduzme. */
  const skidaj = (g: THREE.Group, dijelovi: THREE.Object3D[]): Lik['skida'] => {
    if (!uGuzvi()) return undefined;
    const s = new THREE.Group(); g.updateMatrixWorld(true);
    for (const d of dijelovi) s.attach(d);
    return { model: spoji(s, { sitno: SITNO / SKALA_LJUDI }), y: new THREE.Box3().setFromObject(s).getCenter(new THREE.Vector3()).y };
  };
  /** `siri` = deblji lik; `vrh` = visina najvišeg dijela modela; `skida` = šta uz kapu odleti kad se skine sloj. */
  const jedan = (c: Covjek, skala = 1, o: { siri?: number; vrh?: number; skida?: THREE.Object3D[] } = {}): Lik => {
    const g = new THREE.Group(); g.add(c); c.scale.set(o.siri ?? 1, 1, o.siri ?? 1);
    return { model: spoji(g, { zglobovi: zgloboviCovjeka(c), sitno: SITNO / SKALA_LJUDI }), skala: SKALA_LJUDI * skala, visina: 0, tocak: 0, vrh: (o.vrh ?? 2.25) * SKALA_LJUDI * skala, oprema: 'covjek', duzina: 1, skida: skidaj(g, [c.userData.kapa, ...(o.skida ?? [])]) };
  };
  const par = (a: Covjek, b: Covjek, o: { razmak?: number; skala?: number; vrh?: number; uz?: THREE.Object3D } = {}): Lik => {
    const g = new THREE.Group(), r = o.razmak ?? 0.36, skala = SKALA_LJUDI * (o.skala ?? 1); a.position.x = -r; b.position.set(r, 0, -0.15); g.add(a, b);
    if (o.uz) g.add(o.uz);
    return { model: spoji(g, { zglobovi: [...zgloboviCovjeka(a), ...zgloboviCovjeka(b, true)], sitno: SITNO / SKALA_LJUDI }), skala, visina: 0, tocak: 0, vrh: (o.vrh ?? 2.25) * skala, oprema: o.uz ? 'specijalci' : 'par', duzina: 1, skida: skidaj(g, [a.userData.kapa, b.userData.kapa, ...(o.uz ? [o.uz] : [])]) };
  };
  /** Točkovi vozila koje se upravo gradi. */
  let tockovi: Zglob[] = [];
  const vozilo = (g: THREE.Group, o: { zglobovi?: Zglob[]; skala?: number; visina?: number; r?: number; vrh: number; duzina?: number }): Lik => {
    const skala = o.skala ?? SKALA_VOZILA;
    const m = spoji(g, { zglobovi: [...tockovi, ...(o.zglobovi ?? [])], sitno: SITNO / skala }); tockovi = [];
    return { model: m, skala, visina: o.visina ?? 0, tocak: (o.r ?? 0) * skala, vrh: (o.visina ?? 0) + o.vrh * skala, oprema: o.duzina ? 'vozilo' : 'nista', duzina: o.duzina ?? 1 };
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
  // Parking kontrolor: mali, sav fluorescentan, s velikom kockom „P“ na štapu (odozgo žuta, da ne liči na patrolu)
  {
    const b = BOJA_PROTIVNIKA.parking, znak = new THREE.Group();
    mesh(valjak(0.03, 0.03, 1.5, 6), M('#3a4048'), 0, 0, 0, znak);
    mesh(RB(0.6, 0.6, 0.6, 0.06), M(b, { roughness: 0.35 }), 0, 0.95, 0, znak);
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; sitno(mesh(new THREE.PlaneGeometry(0.46, 0.46), naljepnica(LBL.P, '#1c5fe0'), Math.sin(a) * 0.304, 0.95, Math.cos(a) * 0.304, znak)).rotation.y = a; }
    const c = person({ jacket: b, pants: '#2b3550', hat: 'cap', hatColor: b, kapaVelika: 1.12, label: LBL.park, poza: [null, -1.1] });
    znak.position.set(0.31, 1.2, 0.46); c.add(znak);
    v.set('parking', jedan(c, 0.84, { vrh: 2.55 }));
  }
  // Patrola: uvijek dvojica u plavom
  for (const ag of ['KS', 'FUP', 'RS', 'BD', 'GR']) v.set(`patrola-${ag}`, par(officer(ag, { mustache: true }), officer(ag)));
  // Saobraćajac: sav u bijelom, u podignutoj ruci crvena „STOP“ tablica (ukoso, da se vidi iz svakog smjera)
  {
    const b = BOJA_PROTIVNIKA.saobracajac, tabla = new THREE.Group();
    mesh(valjak(0.035, 0.035, 0.5, 6), M('#f4f4ef'), 0, 0, 0, tabla);
    const krug = new THREE.Group(); krug.position.y = 0.55; krug.rotation.y = 0.75; tabla.add(krug);
    mesh(valjak(0.4, 0.4, 0.05, 24), M('#f7f6f0', { roughness: 0.4 }), 0, 0, 0, krug).rotation.x = Math.PI / 2;
    mesh(valjak(0.34, 0.34, 0.07, 24), M('#e01f2d', { roughness: 0.4 }), 0, 0, 0, krug).rotation.x = Math.PI / 2;
    for (const s of [0, Math.PI]) sitno(mesh(new THREE.PlaneGeometry(0.6, 0.6), naljepnica(LBL.stop, '#e01f2d'), 0, 0, Math.cos(s) * 0.04, krug)).rotation.y = s;
    tabla.position.y = -0.62; tabla.rotation.x = Math.PI;
    v.set('saobracajac', jedan(person({ jacket: b, sleeve: b, pants: '#1b2747', pantStripe: '#e01f2d', hat: 'traffic', band: '#e01f2d', kapaVelika: 1.2, collar: '#1b2747', belt: true, gloves: '#ffffff', stern: true, badge: true, patch: P.KS, poza: [null, -2.75], hold: ruka(tabla) }), 1.04, { vrh: 2.95, skida: [tabla] }));
  }
  // SIPA u civilu: ljubičasti mantil i šešir, viri preko novina. Proziran je dok ga Golubar ne otkrije
  {
    const b = BOJA_PROTIVNIKA.sipa;
    const agent = (opacity?: number) => {
      const novine = new THREE.Group(); novine.position.set(0, 1.18, 0.56); novine.rotation.x = -0.2;
      const mat = new THREE.MeshStandardMaterial({ map: novineSlika, roughness: 0.8, side: THREE.DoubleSide, ...(opacity ? { transparent: true, opacity: 0.85 } : {}) });
      for (const sx of [-1, 1]) mesh(new THREE.PlaneGeometry(0.44, 0.56), mat, 0.21 * sx, 0, 0.05, novine).rotation.y = -0.28 * sx;
      const c = person({ jacket: b, mantil: b, pants: '#3a2140', sunglasses: true, hat: 'sesir', hatColor: '#7d2a94', band: '#1b1428', hair: '#2a2018', hairCap: true, poza: [-1.2, -1.2], opacity });
      c.add(novine);
      return jedan(c, 1, { vrh: 2.2, skida: [novine] });
    };
    v.set('sipa', agent(0.62)); v.set('sipa-otkriven', agent());
  }
  // Dežurni: debeo, u narandžastom džemperu i pletenoj kapi, na leđima ogromna termosica
  {
    const b = BOJA_PROTIVNIKA.dezurni, termos = termosica();
    termos.position.set(0, 1.25, -0.46); termos.rotation.x = 0.1;
    const solja = ruka(mesh(valjak(0.12, 0.09, 0.16, 12), M('#fbf7ee'), 0, -0.52, 0.12));
    const c = person({ jacket: b, sleeve: b, pants: '#5a5f6b', collar: '#f3ecdc', shoes: '#8a2f2a', hat: 'pletena', hatColor: b, hair: '#8f877d', mustache: true, stomak: true, hold: solja, poza: [null, -1.15] });
    c.add(termos);
    v.set('dezurni', jedan(c, 1.06, { siri: 1.16, vrh: 2.3, skida: [termos] }));
  }
  // Specijalci: crni par pod „kornjačom“ od štitova, jedan sprijeda i jedan nad glavama
  {
    const b = BOJA_PROTIVNIKA.specijalci, celik = '#a9c3dc', stitovi = new THREE.Group();
    const stit = (w: number, h: number) => {
      const s = new THREE.Group();
      mesh(RB(w, h, 0.07, 0.03), M('#f4f7fa', { roughness: 0.3 }), 0, 0, 0, s);
      mesh(RB(w - 0.14, h - 0.14, 0.1, 0.03), M(celik, { roughness: 0.25, metalness: 0.15 }), 0, 0, 0, s);
      sitno(mesh(new THREE.PlaneGeometry(w * 0.72, w * 0.18), naljepnica(LBL.pol, '#1f2a3d'), 0, 0, 0.056, s));
      return s;
    };
    const napred = stit(1.5, 1.1); napred.position.set(0, 0.92, 0.52); napred.rotation.x = -0.08; stitovi.add(napred);
    const gore = stit(1.6, 1.15); gore.position.set(0, 2.08, 0.02); gore.rotation.x = -Math.PI / 2 + 0.16; stitovi.add(gore);
    const spec = () => person({ jacket: b, pants: '#1d2026', gloves: '#111214', hat: 'kaciga', hatColor: '#1a1c21', stern: true, poza: [-2.9, -2.9] });
    v.set('specijalci', par(spec(), spec(), { razmak: 0.4, skala: 1.02, vrh: 2.4, uz: stitovi }));
  }
  // Šef smjene: krupan, u dugom zelenom šinjelu sa zlatom, s hrpom papira pod rukom
  {
    const b = BOJA_PROTIVNIKA.sef, papiri = new THREE.Group();
    for (let k = 0; k < 5; k++) mesh(RB(0.52, 0.07, 0.4, 0.015), M(k % 2 ? '#fffdf6' : '#e9d9a8'), (k % 3) * 0.02, k * 0.075, 0, papiri).rotation.y = (k % 2 ? 1 : -1) * 0.09 * k;
    papiri.position.set(0, 1.02, 0.52);
    const c = person({ jacket: b, mantil: b, dugmad: true, pants: '#1c3b2b', siriti: true, hat: 'police', hatColor: b, band: '#e0b040', kapaVelika: 1.42, collar: '#f3ecdc', mustache: true, hair: '#d8d2c8', stomak: true, stern: true, poza: [-0.95, -0.95] });
    c.add(papiri);
    v.set('sef', jedan(c, 1.28, { siri: 1.12, vrh: 2.35, skida: [papiri] }));
  }
  // Komandir: skoro dvostruko veći od svih, crveni ogrtač i ogroman megafon
  {
    const b = BOJA_PROTIVNIKA.komandir, megafon = new THREE.Group();
    const lijevak = mesh(valjak(0.42, 0.09, 0.72, 20, 1, true), M('#f7f4ea', { side: THREE.DoubleSide, roughness: 0.4 }), 0, 0, 0.36, megafon); lijevak.rotation.x = Math.PI / 2;
    mesh(valjak(0.45, 0.42, 0.1, 20, 1, true), M(b, { side: THREE.DoubleSide, roughness: 0.4 }), 0, 0, 0.76, megafon).rotation.x = Math.PI / 2;
    mesh(valjak(0.1, 0.1, 0.2, 12), M(b), 0, 0, -0.08, megafon).rotation.x = Math.PI / 2;
    megafon.position.set(0.16, 1.5, 0.42); megafon.rotation.x = -0.12;
    const c = person({ ...FBIH, jacket: '#22356e', yoke: undefined, sleeve: '#22356e', hat: 'police', hatColor: b, band: '#e0b040', kapaVelika: 1.25, siriti: true, ogrtac: b, belt: true, mustache: true, stern: true, hair: '#4a3a2c', patch: P.FUP, poza: [null, -1.75] });
    c.add(megafon);
    v.set('komandir', jedan(c, 1.8, { siri: 1.08, vrh: 2.35 }));
  }

  // dron: četiri velika obruča oko elisa, pa se i odozgo vidi da nije golub
  {
    const g = new THREE.Group(), zg: Zglob[] = [], b = BOJA_PROTIVNIKA.dron;
    mesh(RB(0.6, 0.26, 0.78, 0.09), M('#f4f7fa', { roughness: 0.4 }), 0, 0, 0, g);
    mesh(RB(0.62, 0.08, 0.26, 0.03), M('#1d2230'), 0, 0.11, 0.06, g);
    mesh(kugla(0.15, 10, 8), rotacija('#ff3b30'), 0, 0.15, -0.2, g);
    sitno(mesh(kugla(0.12, 10, 8), staklo(), 0, -0.04, 0.34, g));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const k = mesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), M('#2b2f36'), x * 0.27, 0.03, z * 0.27, g); k.rotation.y = x * z > 0 ? -Math.PI / 4 : Math.PI / 4;
      mesh(obruc(0.3, 0.085, 8, 24), M(b, { roughness: 0.35 }), x * 0.48, 0.08, z * 0.48, g).rotation.x = Math.PI / 2;
      const e = new THREE.Group(); e.position.set(x * 0.48, 0.115, z * 0.48); g.add(e); zg.push({ o: e, dio: DIO.elisa });
      mesh(new THREE.BoxGeometry(0.5, 0.014, 0.07), M('#1d2230'), 0, 0, 0, e);
    }
    v.set('dron', vozilo(g, { zglobovi: zg, skala: 4.3, visina: 7, vrh: 0.7 }));
  }
  // helikopter
  {
    const g = new THREE.Group();
    const t = mesh(kugla(1, 24, 16), M(BOJA_PROTIVNIKA.helikopter, { roughness: 0.35 }), 0, 0, 0.3, g); t.scale.set(0.95, 0.85, 1.6);
    const st = sitno(mesh(kugla(1.012, 24, 8, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.2), M('#f4f7fa'), 0, 0, 0.3, g)); st.scale.set(0.95, 0.85, 1.6);
    const st2 = mesh(kugla(0.78, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), staklo(), 0, 0.12, 1.05, g); st2.rotation.x = 1.2;
    const rep = mesh(valjak(0.16, 0.3, 2.6, 12), M(BOJA_PROTIVNIKA.helikopter), 0, 0.25, -2.2, g); rep.rotation.x = Math.PI / 2 - 0.08;
    mesh(RB(0.1, 1.0, 0.7, 0.03), M('#f0b400'), 0, 0.7, -3.4, g);
    for (const sx of [-1, 1]) { mesh(valjak(0.05, 0.05, 2.6, 8), M('#2b2f36'), sx * 0.75, -0.95, 0.3, g).rotation.x = Math.PI / 2; mesh(valjak(0.04, 0.04, 0.4, 6), M('#2b2f36'), sx * 0.7, -0.75, 0.3, g); }
    natpis(g, 'POLICIJA', 1.5, 0.34, 0.975, 0.02, 0.3, '#f4f7fa', '#1f4fa8');
    mesh(valjak(0.1, 0.1, 0.5, 10), M('#2b2f36'), 0, 0.95, 0.3, g);
    mesh(kugla(0.12, 10, 8), rotacija('#2d7dff', true), 0, -0.85, 0.9, g);
    sitno(mesh(kugla(0.16, 10, 8), svijetli('#fff2cf', 2.4, KANAL.farovi), 0, -0.6, 1.6, g));
    const elisa = new THREE.Group(); elisa.position.set(0, 1.22, 0.3); g.add(elisa);
    for (const a of [0, Math.PI / 2]) { const k = mesh(new THREE.BoxGeometry(5.6, 0.04, 0.26), M('#e9edf2', { roughness: 0.5 }), 0, 0, 0, elisa); k.rotation.y = a; for (const sx of [-1, 1]) sitno(mesh(new THREE.BoxGeometry(0.7, 0.05, 0.28), M('#e01f2d'), Math.cos(a) * sx * 2.6, 0, -Math.sin(a) * sx * 2.6, elisa)).rotation.y = a; }
    sitno(mesh(valjak(2.8, 2.8, 0.01, 28), M('#c8d0da', { transparent: true, opacity: 0.13 }), 0, 1.2, 0.3, g));
    const repna = new THREE.Group(); repna.position.set(0.12, 0.85, -3.45); g.add(repna);
    for (const a of [0, Math.PI / 2]) mesh(new THREE.BoxGeometry(0.03, 1.1, 0.12), M('#2b2f36'), 0, 0, 0, repna).rotation.x = a;
    v.set('helikopter', vozilo(g, { zglobovi: [{ o: elisa, dio: DIO.elisa }, { o: repna, dio: DIO.tocak }], skala: 2.7, visina: 13, vrh: 2.2 }));
  }
  // Pauk (šlep-služba)
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    mesh(RB(2.2, 0.5, 7.0, 0.1), M('#3c4046'), 0, 0.8, 0, s);
    mesh(RB(2.3, 1.9, 2.0, 0.3), M('#f0b400', { roughness: 0.4 }), 0, 1.85, 2.45, s);
    mesh(RB(2.05, 0.75, 0.12, 0.05), staklo(), 0, 2.25, 3.42, s);
    for (const sx of [-1, 1]) mesh(RB(0.08, 0.6, 1.2, 0.03), staklo(), 1.13 * sx, 2.25, 2.4, s);
    const bed = mesh(RB(2.4, 0.22, 4.4, 0.05), M('#8c939b', { metalness: 0.5, roughness: 0.4 }), 0, 1.2, -1.1, s); bed.rotation.x = -0.05;
    mesh(RB(1.75, 0.75, 3.6, 0.35), M('#d23c34', { roughness: 0.35 }), 0, 1.75, -1.2, s);
    mesh(RB(1.5, 0.6, 1.9, 0.28), staklo(), 0, 2.3, -1.4, s);
    for (const [x, z] of [[-1.05, 2.4], [1.05, 2.4], [-1.05, -0.6], [1.05, -0.6], [-1.05, -2.3], [1.05, -2.3]]) tocak(s, x, z, 0.48);
    mesh(valjak(0.2, 0.24, 0.24, 14), rotacija('#ff8a1c'), 0, 2.92, 2.45, s);
    natpis(s, 'PAUK', 1.2, 0.36, 1.16, 1.55, 2.45, '#f0b400', '#1d1d1b');
    farovi(s, 0.75, 1.25, 3.47, -3.5);
    // kran s kukom
    const kran = mesh(RB(0.34, 0.34, 4.6, 0.05), M('#f0b400', { roughness: 0.4 }), 0, 3.7, -0.4, s); kran.rotation.x = 0.4;
    for (const u of [-1.5, -0.5, 0.5, 1.5]) sitno(mesh(new THREE.BoxGeometry(0.36, 0.36, 0.42), M('#1d1d1b'), 0, 0, u, kran));
    mesh(valjak(0.05, 0.05, 1.7, 6), M('#2b2f36'), 0, 3.6, -2.45, s);
    mesh(kugla(0.2, 10, 8), M('#d23c34'), 0, 2.75, -2.45, s);
    v.set('pauk', vozilo(g, { r: 0.48, vrh: 5, duzina: 7.1 }));
  }
  // Veliki pauk (boss): narandžast teški šlep na osam točkova, a umjesto krana nad platformom čuči pravi pauk.
  // Platforma je prazna: na nju prikaz stavi toranj koji je podigao (`parking.ts`)
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    const b = BOJA_PROTIVNIKA['veliki-pauk'], crna = () => M('#1b1720', { roughness: 0.35, metalness: 0.2 }), zuta = () => M('#ffd21f', { roughness: 0.4 });
    mesh(RB(2.5, 0.5, 8, 0.1), M('#33363d'), 0, 0.85, 0, s);
    mesh(RB(2.8, 2.1, 2.1, 0.35), M(b, { roughness: 0.38 }), 0, 2.05, 2.85, s);
    mesh(RB(2.5, 0.85, 0.12, 0.05), staklo(), 0, 2.45, 3.88, s);
    for (const sx of [-1, 1]) mesh(RB(0.08, 0.65, 1.3, 0.03), staklo(), 1.39 * sx, 2.45, 2.8, s);
    mesh(RB(2.7, 0.4, 0.3, 0.08), crna(), 0, 0.95, 4, s);
    // oči na krovu kabine: dva velika i dva mala svjetla
    for (const [x, r] of [[-0.42, 0.34], [0.42, 0.34], [-1.02, 0.2], [1.02, 0.2]]) mesh(kugla(r, 14, 10), rotacija('#fff06a', x > 0), x, 3.2, 3.35 - Math.abs(x) * 0.25, s);
    // platforma s prugama i niskom ogradom
    mesh(RB(2.8, 0.26, 5, 0.05), M('#8c939b', { metalness: 0.5, roughness: 0.4 }), 0, 1.28, -1.35, s);
    for (const sx of [-1, 1]) for (let k = 0; k < 8; k++) mesh(new THREE.BoxGeometry(0.16, 0.36, 0.625), k % 2 ? crna() : zuta(), sx * 1.38, 1.42, 0.84 - k * 0.625, s);
    for (const [x, z] of [[-1.15, 2.9], [1.15, 2.9], [-1.15, 0.2], [1.15, 0.2], [-1.15, -1.5], [1.15, -1.5], [-1.15, -3], [1.15, -3]]) tocak(s, x, z, 0.56);
    natpis(s, 'VELIKI PAUK', 1.8, 0.4, 1.42, 1.6, 2.85, b, '#fff6dc');
    farovi(s, 0.95, 1.3, 3.94, -4.02);
    // stub iza kabine nosi tijelo pauka, a noge s kukama vise oko platforme
    mesh(RB(0.5, 3.6, 0.5, 0.08), zuta(), 0, 3, 1.45, s);
    const krak = mesh(RB(0.46, 0.46, 2.9, 0.08), zuta(), 0, 4.75, 0.1, s); krak.rotation.x = 0.03;
    for (const z of [0.9, 0]) mesh(new THREE.BoxGeometry(0.48, 0.48, 0.4), crna(), 0, 4.76, z, s);
    mesh(kugla(0.72, 18, 12), crna(), 0, 4.85, -1.7, s).scale.y = 0.72;
    mesh(kugla(0.42, 14, 10), M(b), 0, 5.2, -1.75, s).scale.y = 0.6;
    for (const sx of [-1, 1]) for (const [k, z] of [-0.55, 0, 0.55].entries()) {
      const noga = new THREE.Group(); noga.position.set(sx * 0.5, 4.95, -1.7 + z * 0.7); noga.rotation.y = -sx * (k - 1) * 0.6; s.add(noga);
      mesh(RB(1.5, 0.2, 0.2, 0.06), crna(), sx * 0.62, 0.22, 0, noga).rotation.z = sx * 0.42;
      mesh(RB(0.17, 1.9, 0.17, 0.05), crna(), sx * 1.3, -0.4, 0, noga).rotation.z = sx * 0.06;
      mesh(kugla(0.17, 8, 6), zuta(), sx * 1.3, 0.52, 0, noga);
      mesh(kupa(0.17, 0.4, 8), M(b), sx * 1.24, -1.5, 0, noga).rotation.z = Math.PI;
    }
    v.set('veliki-pauk', vozilo(g, { r: 0.56, skala: SKALA_VOZILA * 1.28, vrh: 7.2, duzina: 8.1 }));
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
    v.set('marica', vozilo(g, { r: 0.45, vrh: 3.7, duzina: 5.3 }));
  }
  // Ministrova kolona: duga crna limuzina sa zlatnim ivicama i dvije velike zastave
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    const crna = M(BOJA_PROTIVNIKA.kolona, { roughness: 0.18, metalness: 0.4 }), zlato = () => M('#f0c040', { metalness: 0.45, roughness: 0.3 });
    mesh(RB(2.2, 0.9, 8.4, 0.3), crna, 0, 0.98, 0, s);
    mesh(RB(1.95, 0.8, 5.2, 0.3), staklo(), 0, 1.7, -0.5, s);
    mesh(RB(1.8, 0.14, 5.0, 0.05), crna, 0, 2.13, -0.5, s);
    for (const sx of [-1, 1]) { mesh(RB(0.12, 0.14, 5.0, 0.03), zlato(), sx * 0.9, 2.16, -0.5, s); mesh(RB(0.12, 0.14, 8.3, 0.03), zlato(), sx * 1.08, 1.32, 0, s); }
    for (const z of [2.02, -3.02]) mesh(RB(1.9, 0.14, 0.14, 0.03), zlato(), 0, 2.16, z, s);
    mesh(RB(1.5, 0.5, 0.1, 0.03), zlato(), 0, 0.95, 4.2, s);
    for (const [x, z] of [[-1.06, 2.9], [1.06, 2.9], [-1.06, -2.9], [1.06, -2.9]]) tocak(s, x, z, 0.45);
    mesh(valjak(0.26, 0.3, 0.3, 14), rotacija('#2d7dff'), 0, 2.32, 0.9, s);
    for (const sx of [-1, 1]) {
      mesh(valjak(0.035, 0.035, 1.5, 6), M('#e3e6ea', { metalness: 0.6 }), sx * 0.98, 2.1, 3.6, s);
      mesh(new THREE.BoxGeometry(0.04, 0.62, 1.0), M('#1238b0'), sx * 0.98, 2.52, 3.08, s);
      mesh(new THREE.BoxGeometry(0.06, 0.44, 0.42), M('#fecb00'), sx * 0.98, 2.56, 3.14, s);
    }
    farovi(s, 0.78, 1.05, 4.21, -4.21);
    v.set('kolona', vozilo(g, { r: 0.45, skala: SKALA_VOZILA * 1.12, vrh: 3.6, duzina: 8.5 }));
  }
  // džip pratnje: visok i četvrtast, siv, s krovnim nosačem i rezervnim točkom
  {
    const g = new THREE.Group(), s = new THREE.Group(); g.add(s);
    const siva = M(BOJA_PROTIVNIKA.dzip, { roughness: 0.4, metalness: 0.2 });
    mesh(RB(2.2, 1.4, 4.6, 0.12), siva, 0, 1.35, 0, s);
    mesh(RB(2.02, 0.95, 3.0, 0.1), staklo(), 0, 2.4, -0.6, s);
    mesh(RB(2.12, 0.16, 3.2, 0.05), siva, 0, 2.92, -0.6, s);
    for (const [x, z] of [[-1.05, 1.5], [1.05, 1.5], [-1.05, -1.5], [1.05, -1.5]]) tocak(s, x, z, 0.58);
    mesh(valjak(0.56, 0.56, 0.3, 16), M('#1b1b1d', { roughness: 0.85 }), 0, 1.6, -2.45, s).rotation.x = Math.PI / 2;
    mesh(RB(2.3, 0.2, 0.2, 0.05), M('#c9d1da', { metalness: 0.5 }), 0, 1.15, 2.45, s); mesh(RB(2.3, 0.2, 0.2, 0.05), M('#c9d1da', { metalness: 0.5 }), 0, 1.6, 2.45, s);
    mesh(RB(0.85, 0.26, 0.4, 0.05), rotacija('#2d7dff'), -0.5, 3.12, 0.4, s);
    mesh(RB(0.85, 0.26, 0.4, 0.05), rotacija('#ff3b30', true), 0.5, 3.12, 0.4, s);
    farovi(s, 0.75, 1.35, 2.32, -2.32);
    v.set('dzip', vozilo(g, { r: 0.58, vrh: 3.9, duzina: 5.1 }));
  }
  return v;
}

/** Modeli oklopa za punu opremu, po ključu iz `OPREMA`. */
export const napraviOpremu = (detalj = DETALJ_IGRE): Map<string, Model> => uzDetalj(detalj, () => {
  const celik = () => M('#56657c', { metalness: 0.4, roughness: 0.35 }), plavo = () => M('#2f8bff', { emissive: '#2f8bff', emissiveIntensity: 0.7 });
  const covjek = (x = 0, z = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    mesh(valjak(0.3, 0.325, 0.42, 18), celik(), 0, 1.08, 0, g).scale.z = 0.92;
    sitno(mesh(valjak(0.331, 0.336, 0.11, 18, 1, true), plavo(), 0, 1.04, 0, g)).scale.z = 0.92;
    for (const sx of [-1, 1]) {
      mesh(kugla(0.21, 14, 8), celik(), sx * 0.36, 1.36, 0, g).scale.y = 0.75;
      const r = mesh(obruc(0.205, 0.035, 6, 16), plavo(), sx * 0.37, 1.3, 0, g); r.rotation.x = Math.PI / 2;
    }
    return g;
  };
  const m = new Map<string, Model>(), gotovo = (k: keyof typeof OPREMA, ...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); m.set(OPREMA[k], spoji(g, { sitno: SITNO / SKALA_LJUDI })); };
  gotovo('covjek', covjek());
  gotovo('par', covjek(-0.36), covjek(0.36, -0.15));
  // Specijalci: plavi okvir oko štita nad glavama
  const okvir = new THREE.Group(); okvir.position.set(0, 2.1, 0.02); okvir.rotation.x = 0.16;
  for (const s of [-1, 1]) { mesh(RB(1.86, 0.16, 0.16, 0.05), plavo(), 0, 0, s * 0.62, okvir); mesh(RB(0.16, 0.16, 1.4, 0.05), plavo(), s * 0.85, 0, 0, okvir); }
  gotovo('specijalci', okvir, covjek(-0.4), covjek(0.4, -0.15));
  // vozilo: čelične ploče uokolo (dužina 1, razvuče se na dužinu vozila)
  const ploce = new THREE.Group();
  for (const s of [-1, 1]) {
    mesh(new THREE.BoxGeometry(0.14, 0.75, 1), celik(), s * 1.27, 0.95, 0, ploce); mesh(new THREE.BoxGeometry(0.16, 0.16, 1.01), plavo(), s * 1.28, 1.24, 0, ploce);
    mesh(new THREE.BoxGeometry(2.68, 0.75, 0.035), celik(), 0, 0.95, s * 0.5, ploce); mesh(new THREE.BoxGeometry(2.7, 0.16, 0.04), plavo(), 0, 1.24, s * 0.5, ploce);
  }
  gotovo('vozilo', ploce);
  return m;
});

/** Koji model crta protivnika. */
export function kljucModela(p: Protivnik): string {
  if (p.vrsta === 'patrola') return `patrola-${p.sluzba ?? 'KS'}`;
  return p.vrsta === 'sipa' && p.otkriven ? 'sipa-otkriven' : p.vrsta;
}

/** Ljudi hodaju (noge i ruke se njišu), vozila i leteći ne. */
export const HODA: Record<VrstaProtivnika, boolean> = {
  parking: true, patrola: true, saobracajac: true, sipa: true, dezurni: true, specijalci: true, sef: true, komandir: true,
  dron: false, helikopter: false, pauk: false, marica: false, kolona: false, dzip: false, 'veliki-pauk': false,
};
