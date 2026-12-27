import * as THREE from 'three';
import { Gradja, hex } from './gradja';

/**
 * Prolaznici: cijeli ljudi na pločniku, dovoljno daleko da im se vide kapa, kaput i ono što nose.
 * Glave reda zaklone donju polovinu prozora, pa su visine da im glava i ramena uvijek provire iznad.
 * U dolasku su isti ljudi, još dalje.
 */
const TLO = 0.66;
const Z = -19.35;
const VEL = 0.47;
/** Visina kuka i zamah noge u koraku. */
const KUK = 5.1;
const ZAMAH = 0.33;

export interface OpisPjesaka {
  kaput: string;
  rub: string;
  hlace: string;
  cizme: string;
  /** Gdje se kaput (ili haljina) završava, visina od tla. */
  dno: number;
  nosi: 'kesa' | 'lopata' | 'torba' | 'kisobran' | 'guma' | 'korpa' | 'kesteni' | 'kristal' | 'suncobran' | 'ruksak' | 'nista';
  /** Jedinica u sekundi. */
  brzina: number;
  /** `kaput` je za hladno, `kosulja` i `haljina` imaju kratke rukave. */
  odjeca?: 'kaput' | 'kosulja' | 'haljina';
  noge?: 'cizme' | 'cipele' | 'gole';
  glava?: 'kapa' | 'sesir' | 'kosa' | 'marama' | 'kacket';
  kosa?: string;
  koza?: string;
}

/** Vareš: zimski kaputi, kese i lopata za snijeg. */
export const ZIMSKI: readonly OpisPjesaka[] = [
  { kaput: '#7a2632', rub: '#d9c6a0', hlace: '#33313c', cizme: '#5a3a26', dno: 2.75, nosi: 'kesa', brzina: 1.5 },
  { kaput: '#3a5077', rub: '#2a3a58', hlace: '#4a5661', cizme: '#33302d', dno: 4.0, nosi: 'lopata', brzina: 1.75 },
  { kaput: '#5a6a44', rub: '#9a7843', hlace: '#6a543d', cizme: '#8a5628', dno: 3.2, nosi: 'torba', brzina: 1.2 },
];

const KOZA = '#e3b494';
const tamnije = (h: string, k: number) => `#${hex(h).clone().multiplyScalar(k).getHexString()}`;

function noga(o: OpisPjesaka) {
  const g = new Gradja();
  // Ishodište je kuk; noga visi prema dolje, stopalo gleda prema +x.
  const h = KUK, t = tamnije(o.hlace, 0.62), k = tamnije(o.cizme, 0.6);
  const vrsta = o.noge ?? 'cizme';
  if (vrsta !== 'cizme') {
    const koza = o.koza ?? KOZA, gole = vrsta === 'gole';
    if (gole) g.obrtno(0, -h, 0, [[0.2, 0.25, koza], [0.22, 0.7, koza], [0.33, 1.7, koza], [0.27, 2.5, koza], [0.36, 3.3, koza], [0.42, 3.4, koza]], 12, undefined, true);
    g.obrtno(0, -h, 0, gole ? [[0.5, 3.2, t], [0.52, 3.3, o.hlace], [0.52, 4.2, o.hlace], [0.46, h, t]] : [[0.4, 0.34, t], [0.42, 0.5, o.hlace], [0.4, 2.3, o.hlace], [0.44, 3.0, o.hlace], [0.5, 4.2, o.hlace], [0.46, h, t]], 12, undefined, true);
    // Cipela, ili sandala sa jednim kaišem.
    const st = new THREE.Matrix4().makeScale(1.75, 1, 0.86).setPosition(0.28, -h + 0.1, 0);
    g.obrtno(0, 0, 0, gole ? [[0.36, 0.02, koza], [0.38, 0.14, koza], [0.2, 0.34, koza], [0, 0.36, koza]] : [[0.4, 0, k], [0.42, 0.14, o.cizme], [0.3, 0.36, o.cizme], [0, 0.46, o.cizme]], 12, st, true);
    if (gole) g.obrtno(0, 0, 0, [[0.4, 0.17, o.cizme], [0.33, 0.27, o.cizme]], 10, st, true);
    const dj = new THREE.Matrix4().makeScale(1.8, 1, 0.92).setPosition(0.28, -h, 0);
    g.obrtno(0, 0, 0, [[0.42, 0, '#17130f'], [0.43, 0.12, '#2a241e'], [0.36, 0.13, '#2a241e']], 12, dj, true);
    return g.zavrsi();
  }
  // Hlače s naborima iznad čizme.
  g.obrtno(0, -h, 0, [
    [0.4, 1.72, t], [0.47, 1.86, o.hlace], [0.4, 2.02, t], [0.45, 2.18, o.hlace], [0.4, 2.36, o.hlace], [0.43, 3.0, o.hlace], [0.5, 4.2, o.hlace], [0.46, h, t],
  ], 12, undefined, true);
  // Čizma: glatka sara, krzneni rub, zaobljen vrh i đon.
  g.obrtno(0, -h, 0, [[0.4, 0.3, k], [0.36, 0.62, o.cizme], [0.37, 1.1, o.cizme], [0.44, 1.62, o.cizme], [0.5, 1.64, o.rub], [0.53, 1.76, o.rub], [0.49, 1.88, o.rub], [0.38, 1.9, o.rub]], 12, undefined, true);
  const stopalo = new THREE.Matrix4().makeScale(1.75, 1, 0.92).setPosition(0.3, -h + 0.16, 0);
  g.obrtno(0, 0, 0, [[0.44, 0, k], [0.46, 0.16, o.cizme], [0.36, 0.4, o.cizme], [0.18, 0.56, o.cizme], [0, 0.6, o.cizme]], 14, stopalo, true);
  const djon = new THREE.Matrix4().makeScale(1.8, 1, 0.98).setPosition(0.3, -h, 0);
  g.obrtno(0, 0, 0, [[0.46, 0, '#17130f'], [0.47, 0.16, '#2a241e'], [0.4, 0.17, '#2a241e']], 14, djon, true);
  g.kutija(-0.26, -h, 0, 0.42, 0.34, 0.62, '#1d1814');
  // Snijeg na vrhu čizme.
  const s = new THREE.Matrix4().makeScale(1.5, 1, 0.9).setPosition(0.62, -h + 0.52, 0);
  g.obrtno(0, 0, 0, [[0.24, 0, '#dbe6ef'], [0.18, 0.08, '#fafcfe'], [0, 0.12, '#fafcfe']], 10, s, true);
  return g.zavrsi();
}

function kaput(o: OpisPjesaka) {
  const g = new Gradja();
  const d = o.dno, vrh = 8.7;
  const osnova = hex(o.kaput), sjena = hex(o.kaput).clone().multiplyScalar(0.5), rub = hex(o.rub);
  const vrsta = o.odjeca ?? 'kaput', koza = o.koza ?? KOZA;
  const siri = vrsta === 'kosulja' ? 0.05 : vrsta === 'haljina' ? 0.42 : 0.34;
  // Prema dnu se širi i pada u nabore.
  g.polje(28, 9, (u, v, q) => {
    const a = u * Math.PI * 2, y = vrh + (d - vrh) * v, dolje = Math.max(0, (v - 0.35) / 0.65);
    const r = (0.86 - (vrsta === 'haljina' ? 0.16 : 0.08) * Math.sin(Math.PI * Math.min(1, v * 1.6)) + siri * dolje) * (1 + 0.075 * dolje * Math.sin(a * 7 + 0.6));
    q.set(Math.sin(a) * r * (1.06 + 0.16 * dolje), y + (v === 1 ? 0.05 * Math.sin(a * 7) : 0), Math.cos(a) * r * 0.86);
  }, (u, v, _p, c) => {
    if (v > 0.94) c.copy(rub);
    else c.copy(osnova).lerp(sjena, 0.42 * Math.max(0, (v - 0.3) / 0.7) * (0.5 - 0.5 * Math.sin(u * Math.PI * 14 + 0.6)));
    // Haljina na tufne.
    if (vrsta === 'haljina' && v < 0.94 && Math.sin(u * 60) * Math.sin(v * 34) > 0.55) c.lerp(rub, 0.8);
  });
  const RZ = 0.98;
  if (vrsta === 'kaput') {
    g.kutija(0.12, 5.15, 0.76, 0.62, 0.14, 0.12, tamnije(o.kaput, 0.7));
    // Rukav s rukavicom.
    g.obrtno(0.05, 4.35, RZ, [[0, 0, '#241a16'], [0.2, 0.06, '#33251e'], [0.27, 0.3, '#33251e'], [0.24, 0.52, '#33251e'], [0.33, 0.56, o.rub], [0.34, 0.8, o.rub], [0.31, 0.84, o.kaput], [0.36, 2.2, o.kaput], [0.42, 4.2, o.kaput]], 10, undefined, true);
  } else {
    if (vrsta === 'kosulja') g.obrtno(0, d - 0.16, 0, [[0.93, 0, '#3a2a20'], [0.93, 0.22, '#3a2a20']], 14, new THREE.Matrix4().makeScale(1.06, 1, 0.86), true);
    // Kratak rukav i gola ruka.
    g.obrtno(0.05, 4.35, RZ, [[0, 0, koza], [0.2, 0.08, koza], [0.24, 0.34, koza], [0.17, 0.6, koza], [0.24, 1.6, koza], [0.27, 2.6, koza], [0.4, 2.62, o.rub], [0.42, 2.76, o.kaput], [0.44, 4.2, o.kaput]], 10, undefined, true);
  }
  if (o.nosi === 'kesa') {
    // Platnena kesa: puna, trbušasta, iz nje viri poriluk i hljeb.
    g.polje(16, 6, (u, v, q) => {
      const a = u * Math.PI * 2, y = 3.75 - v * 1.75, r = 0.55 + 0.16 * Math.sin(Math.PI * v) - (v > 0.9 ? 0.12 : 0);
      q.set(0.05 + Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.7) * r * 1.15, y, RZ + 0.12 + Math.cos(a) * r * 0.5);
    }, (u, v, _p, c) => {
      const naprijed = Math.cos(u * Math.PI * 2) > 0.55 && v > 0.3 && v < 0.72;
      c.set(naprijed ? '#b3261e' : '#ece4d0').multiplyScalar(0.82 + 0.18 * (1 - v));
    });
    for (const s of [-1, 1]) g.kutija(0.05 + s * 0.34, 3.7, RZ + 0.14, 0.07, 0.78, 0.05, '#d8cdb2', new THREE.Matrix4().makeRotationZ(0));
    g.obrtno(-0.34, 3.6, RZ + 0.1, [[0.1, 0, '#eef0dc'], [0.09, 0.55, '#b6ca86'], [0.2, 1.05, '#4d7a3a'], [0.05, 1.35, '#3f6a30']], 7, undefined, true);
    const hljeb = new THREE.Matrix4().makeRotationZ(-0.35).setPosition(0.36, 3.5, RZ + 0.1);
    g.obrtno(0, 0, 0, [[0.16, 0, '#a86a32'], [0.18, 0.5, '#c08040'], [0.13, 0.85, '#d09a58'], [0, 0.95, '#d09a58']], 9, hljeb, true);
  } else if (o.nosi === 'lopata') {
    const m = new THREE.Matrix4().makeRotationZ(-0.62).setPosition(0.05, 4.55, RZ + 0.12);
    g.obrtno(0, -2.9, 0, [[0.075, 0, '#a5794a'], [0.075, 6.6, '#b98c5a']], 7, m, true);
    g.kutija(0, -4.15, 0, 1.15, 1.35, 0.09, '#8a959b', m, { bez: '' });
    g.obrtno(0, -4.1, 0.1, [[0.5, 0, '#dbe6ef'], [0.42, 0.5, '#f7fafc'], [0, 0.85, '#f7fafc']], 9, m, true);
  } else if (o.nosi === 'kisobran') {
    // Otvoren kišobran iznad glave: osam polja u dvije boje.
    g.obrtno(0.42, 7.6, RZ, [[0.07, 0, '#3a2a1e'], [0.05, 6.1, '#c9ced2']], 6, undefined, true);
    const n = 8, R = 3.3;
    const q = (i: number, f: number, y: number): [number, number, number] => [0.42 + Math.sin((i / n) * Math.PI * 2) * R * f, y, RZ + Math.cos((i / n) * Math.PI * 2) * R * f];
    for (let i = 0; i < n; i++) {
      const b = i % 2 ? o.kaput : o.rub;
      g.lice([q(i, 1, 12.4), q(i + 1, 1, 12.4), q(i + 1, 0.62, 13.3), q(i, 0.62, 13.3)], b);
      g.lice([q(i, 0.62, 13.3), q(i + 1, 0.62, 13.3), [0.42, 13.75, RZ]], b);
      g.lice([q(i + 1, 1, 12.4), q(i, 1, 12.4), [0.42, 13.2, RZ]], tamnije(b, 0.45));
    }
  } else if (o.nosi === 'guma') {
    // Guma za plivanje oko pasa.
    const T = 18;
    for (let i = 0; i < T; i++) {
      const m = new THREE.Matrix4().makeRotationY((i / T) * Math.PI * 2);
      g.polje(1, 7, (u, v, p) => {
        const a = v * Math.PI * 2, e = ((u - 0.5) * Math.PI * 2) / T, r = 1.62 + 0.52 * Math.cos(a);
        p.set(Math.sin(e) * r, 5.7 + 0.52 * Math.sin(a), Math.cos(e) * r).applyMatrix4(m);
      }, (_u, _v, _p, c) => c.set(i % 3 ? '#f6f3ea' : '#e0442f'));
    }
  } else if (o.nosi === 'suncobran') {
    const m = new THREE.Matrix4().makeRotationZ(-1.18).setPosition(-0.6, 8.7, RZ);
    g.obrtno(0, -3.4, 0, [[0.09, 0, '#e9e4d8'], [0.09, 1.2, '#e9e4d8'], [0.2, 1.25, o.kaput], [0.36, 3.2, o.kaput], [0.3, 4.6, o.rub], [0.12, 6.4, o.kaput], [0.04, 6.7, '#e9e4d8']], 9, m, true);
  } else if (o.nosi === 'korpa' || o.nosi === 'kristal') {
    g.obrtno(0.1, 3.0, RZ + 0.35, [[0.62, 0, '#8a5f32'], [0.78, 0.5, '#b07f45'], [0.86, 0.95, '#a06f3a'], [0.8, 0.97, '#7a522a'], [0.1, 0.8, '#5b3c1e']], 14, undefined, true);
    const kom = o.nosi === 'korpa' ? 9 : 5;
    for (let i = 0; i < kom; i++) {
      const x = 0.1 + Math.sin(i * 2.4) * 0.46, z = RZ + 0.35 + Math.cos(i * 2.4) * 0.46;
      if (o.nosi === 'korpa') g.obrtno(x, 3.8, z, [[0, 0, '#a02a22'], [0.24, 0.2, ['#c23a2a', '#e0902c', '#6d8f34'][i % 3]!], [0.1, 0.46, ['#d8563c', '#f0b04a', '#8fb04a'][i % 3]!], [0, 0.48, '#4f6a2a']], 7, undefined, true);
      else g.obrtno(x, 3.7, z, [[0.16, 0, '#8a5fc0'], [0.2, 0.7, '#b48be0'], [0, 1.15, '#e8d6ff']], 6, undefined, false, i);
    }
    g.obrtno(0.1, 3.9, RZ + 0.35, [[0.05, 0, '#7a522a'], [0.05, 0.9, '#7a522a']], 5, undefined, true);
  } else if (o.nosi === 'kesteni') {
    // Fišek pečenog kestenja u ruci ispred sebe.
    const m = new THREE.Matrix4().makeRotationZ(-0.25).setPosition(1.0, 6.3, 0.75);
    g.obrtno(0, 0, 0, [[0.03, 0, '#d9c9a4'], [0.42, 1.2, '#efe3c4'], [0.36, 1.18, '#8a7a58'], [0, 1.1, '#5b3018']], 9, m, true);
    for (let i = 0; i < 5; i++) g.obrtno(Math.sin(i * 1.3) * 0.2, 1.1, Math.cos(i * 1.3) * 0.2, [[0.12, 0, '#4a2512'], [0.13, 0.12, '#6d381c'], [0, 0.26, '#8a4a26']], 6, m, true);
  } else if (o.nosi === 'ruksak') {
    g.kutija(-1.0, 5.7, 0, 0.85, 2.7, 1.25, o.rub);
    g.kutija(-1.35, 5.9, 0, 0.4, 1.2, 0.95, tamnije(o.rub, 0.75));
    g.kutija(-1.0, 8.4, 0, 0.7, 0.42, 1.35, tamnije(o.rub, 1.2));
  } else if (o.nosi === 'torba') {
    // Kožna torba s preklopom i kopčom.
    g.kutija(0.05, 2.75, RZ + 0.12, 1.5, 1.2, 0.46, '#5d3a22');
    g.kutija(0.05, 3.3, RZ + 0.14, 1.56, 0.68, 0.48, '#7a5030');
    g.kutija(0.05, 3.2, RZ + 0.4, 0.22, 0.28, 0.05, '#d8b25a');
    for (const s of [-1, 1]) g.kutija(0.05 + s * 0.3, 3.95, RZ + 0.1, 0.08, 0.5, 0.08, '#4a2c18');
  }
  // Ramena, druga ruka, okovratnik i glava.
  g.obrtno(0, 0, 0, vrsta === 'kaput'
    ? [[0.86, vrh, o.kaput], [0.7, 8.95, o.kaput], [0.36, 9.15, o.kaput], [0.4, 9.2, o.rub], [0.44, 9.45, o.rub], [0.3, 9.55, o.rub]]
    : [[0.86, vrh, o.kaput], [0.7, 8.95, o.kaput], [0.4, 9.12, o.rub], [0.3, 9.14, koza], [0.3, 9.5, koza]], 12, undefined, true);
  g.obrtno(0.05, 4.7, -RZ, vrsta === 'kaput'
    ? [[0.26, 0, '#3a2a22'], [0.3, 0.4, '#3a2a22'], [0.32, 0.6, o.kaput], [0.4, 3.6, o.kaput], [0.2, 4.0, o.kaput]]
    : [[0.2, 0, koza], [0.24, 2.2, koza], [0.4, 2.25, o.kaput], [0.4, 3.6, o.kaput], [0.2, 4.0, o.kaput]], 8, undefined, true);
  g.obrtno(0.05, 8.5, RZ, [[0.42, 0, o.kaput], [0.2, 0.36, o.kaput], [0, 0.4, o.kaput]], 8, undefined, true);
  // Glava je malo veća od prave, kao i kod likova u uredu.
  const GL = new THREE.Matrix4().makeScale(1.32, 1.32, 1.32).setPosition(-0.02, -9.45 * 0.32, 0);
  const kosa = o.kosa ?? '#4a3324', pokriva = o.glava ?? 'kapa';
  g.obrtno(0.06, 9.4, 0, [[0.4, 0, tamnije(koza, 0.94)], [0.66, 0.35, koza], [0.7, 0.8, koza], [0.6, 1.2, koza]], 12, GL, true);
  g.obrtno(0.74, 9.98, 0, [[0.02, 0, '#d68f76'], [0.14, 0.08, '#d68f76'], [0.02, 0.24, '#d68f76']], 6, GL, true);
  // Oči i kosa, da se zna kuda gleda.
  for (const s of [-1, 1]) g.kutija(0.5, 10.12, s * 0.46, 0.12, 0.16, 0.1, '#231815', GL);
  g.obrtno(-0.16, 9.72, 0, [[0.58, 0, kosa], [0.68, 0.3, kosa], [0.66, 0.6, kosa]], 10, GL, true);
  if (pokriva === 'kapa') g.obrtno(0.0, 10.25, 0, [[0.76, 0, o.rub], [0.78, 0.3, o.rub], [0.7, 0.32, o.kaput], [0.55, 0.75, o.kaput], [0.12, 0.98, o.kaput], [0.18, 1.0, o.rub], [0.2, 1.15, o.rub], [0, 1.25, o.rub]], 12, GL, true);
  else if (pokriva === 'sesir') {
    g.obrtno(0, 10.36, 0, [[0.4, -0.02, '#a88850'], [1.32, 0, '#e2c98c'], [1.3, 0.06, '#efdcaa'], [0.68, 0.1, '#e2c98c'], [0.68, 0.12, o.rub], [0.68, 0.3, o.rub], [0.66, 0.32, '#efdcaa'], [0.52, 0.72, '#e8d09a'], [0, 0.78, '#e8d09a']], 16, GL, true);
  } else {
    // Kosa do čela; marama i kačket idu preko nje.
    const b = pokriva === 'marama' ? o.rub : pokriva === 'kacket' ? o.rub : kosa;
    g.obrtno(-0.06, 10.2, 0, [[0.76, 0, b], [0.78, 0.25, b], [0.6, 0.72, b], [0.3, 0.92, b], [0, 0.97, b]], 13, GL, true);
    if (pokriva === 'marama') {
      g.obrtno(-0.12, 9.3, 0, [[0.62, 0, tamnije(b, 0.75)], [0.72, 0.5, b], [0.77, 0.95, b]], 12, GL, true);
      g.kutija(-0.75, 9.0, 0, 0.12, 0.6, 0.5, tamnije(b, 0.85), GL);
    } else if (pokriva === 'kacket') g.kutija(0.78, 10.3, 0, 0.62, 0.08, 0.95, tamnije(b, 0.8), GL);
    else if (vrsta === 'haljina') g.obrtno(-0.5, 9.0, 0, [[0.2, 0, kosa], [0.46, 0.4, kosa], [0.42, 1.3, kosa], [0, 1.4, kosa]], 9, GL, true);
  }
  return g.zavrsi();
}

interface Pjesak {
  g: THREE.Group;
  /** `f` je faza koraka (2π = dva koraka). */
  korak(f: number, zamah?: number): void;
}

function pjesak(o: OpisPjesaka, materijal: THREE.Material): Pjesak {
  const g = new THREE.Group();
  const n = noga(o);
  const L = new THREE.Mesh(n, materijal), D = new THREE.Mesh(n, materijal), K = new THREE.Mesh(kaput(o), materijal);
  for (const m of [L, D, K]) {
    m.raycast = () => {};
    g.add(m);
  }
  return {
    g,
    korak(f, zamah = ZAMAH) {
      const a = Math.sin(f) * zamah, naprijed = Math.cos(f);
      // Kuk se spusti kad su noge raširene, a noga koja ide naprijed se malo digne.
      const kuk = KUK * Math.cos(a);
      L.position.set(0, kuk + 0.26 * Math.max(0, naprijed) * (zamah / ZAMAH), -0.4);
      D.position.set(0, kuk + 0.26 * Math.max(0, -naprijed) * (zamah / ZAMAH), 0.4);
      L.rotation.z = a;
      D.rotation.z = -a;
      K.position.y = kuk - KUK;
      K.rotation.z = -0.025 + 0.02 * Math.sin(f * 2);
    },
  };
}

/** Pješak u metrima, za dolazak: korača u mjestu, a pomjera ga scena. */
export function napraviPjesaka(o: OpisPjesaka, materijal: THREE.Material): Pjesak {
  const p = pjesak(o, materijal);
  p.g.scale.setScalar(0.155);
  return p;
}

/** Prolaznici ispred prozora; u kadru je uvijek najviše jedan. `smije(i)` bira ko sada izlazi (ljeti ili zimi). */
export function* napraviProlaznike(opisi: readonly OpisPjesaka[], materijal: THREE.Material, sredina: number, smije: (i: number) => boolean = () => true) {
  const grupa = new THREE.Group();
  const ljudi: Pjesak[] = [];
  for (const o of opisi) {
    const p = pjesak(o, materijal);
    p.g.visible = false;
    p.g.scale.setScalar(VEL);
    grupa.add(p.g);
    ljudi.push(p);
    yield;
  }
  /** Izvan ovoga ga krije zid pored prozora. */
  const RUB = 7.4;
  let sada = -1;
  let zadnji = 1;
  let ceka = 5;
  let x = 0;
  let smjer = 1;
  let f = 0;
  let sjeme = 11;
  const n = () => (sjeme = (sjeme * 16807) % 2147483647) / 2147483647;
  return {
    grupa,
    /** Ulica se prazni (prolazi kolona). */
    skloni() {
      if (sada >= 0) ljudi[sada]!.g.visible = false;
      sada = -1;
      ceka = 4;
    },
    zivi(dt: number) {
      if (sada < 0) {
        ceka -= dt;
        if (ceka > 0) return;
        let i = (zadnji + 1 + Math.floor(n() * 2)) % ljudi.length;
        for (let k = 0; k < ljudi.length && !smije(i); k++) i = (i + 1) % ljudi.length;
        if (!smije(i)) {
          ceka = 5;
          return;
        }
        sada = zadnji = i;
        smjer = n() > 0.5 ? 1 : -1;
        x = -RUB * smjer;
        ljudi[sada]!.g.visible = true;
        ljudi[sada]!.g.rotation.y = smjer > 0 ? 0 : Math.PI;
      }
      const p = ljudi[sada]!, v = opisi[sada]!.brzina;
      x += v * dt * smjer;
      // Stopalo ne kliže: faza prati pređeni put.
      f += (v * dt * Math.PI) / (2 * KUK * VEL * Math.sin(ZAMAH));
      p.korak(f);
      p.g.position.set(sredina + x, TLO, Z);
      if (x * smjer > RUB) {
        p.g.visible = false;
        sada = -1;
        ceka = 10 + n() * 14;
      }
    },
  };
}
