import * as THREE from 'three';
import { RASPORED, type MjestoId, type NabavkaId } from '../../ugovor';
import { cijev as cijevGeo } from '../alat';
import { Atlas, Gradnja, izGeometrije } from '../gradnja';
import { izSusjeda } from '../kamera';
import type { Materijali } from '../materijali';
import { cedulja, displej, dopis, emajl, plakat } from '../natpisi';
import {
  M, ajvar, fikus, fildzan, heftalica, kaktus, kanta, kucica, kutijaArhive, lampa, okvirSlike, olovke, pehar, plocica, polica, radijator,
  redRegistratora, registrator, termos, zastava, zidniKalendar, zidniSat,
} from '../predmeti';
import { JASTUCIC, kutijaJastucica } from '../sto/jastucic';
import { stalci, type Postava } from '../sto/pravila';
import { TACNA, kafaU, tacna } from '../sto/zivo';
import { crtajZastavu, nivoStila } from './crtezi';
import { izgled, jePodrum, type Izgled } from './izgledi';
import { kupljeno } from './nabavka';
import { gornjiDioProzora, naZidu, odsjajFenjera, srednjiStub, stub, zastor } from './zavicaj';
import { materijalOdsjaja, stilZa, zid, type Rupa, type Stil } from './zidovi';

const { PROZOR: P, PULT_Z } = RASPORED;
const ISPOD_TABLE = new THREE.Color('#ffe9bd').multiplyScalar(1.4);
const ODSJAJ_TABLE = new THREE.Color('#ffb45c').multiplyScalar(0.3);
/** Sredina i nagib podloge za pisanje. */
export const PODLOGA = { x: -0.85, y: 0.74, z: 2.15, nagib: 0.22 } as const;

export interface UlazUreda {
  mjesto: MjestoId;
  /** Predmeti pravila na stolu. */
  postava: Postava;
  /** Broj otvorenih šaltera, najmanje 1. */
  n: number;
  nabavka: ReadonlySet<NabavkaId>;
  stolicaZaOstale: boolean;
}

export interface Ured {
  grupa: THREE.Group;
  atlas: Atlas;
}

/** U Varešu je uvijek zima: snijeg se nahvatao uz staklo i po prečkama. */
function snijegNaDasci(g: Gradnja, r: Rupa) {
  const w = r.x1 - r.x0;
  const op = { boja: '#eef4ff', tama: 0.12, baca: false } as const;
  for (let k = 0; k < 9; k++) {
    const q = (k + 0.5) / 9;
    const h = 0.34 + 0.2 * Math.abs(q - 0.45) * 2 + (k % 3) * 0.07;
    g.kugla('sat', 1, r.x0 + q * w, r.y0 + 0.02, P.z - 0.15, { ...op, s: [w / 14, h, 0.4] }, 12);
  }
}

/** Ono po čemu se dijelovi sobe razlikuju. */
interface Soba {
  mjesto: MjestoId;
  stil: Stil;
  /** Koliko je uređena (0–4). */
  nivo: number;
  podrum: boolean;
  i: Izgled;
}

const soba = (mjesto: MjestoId, stil: Stil): Soba => ({ mjesto, stil, nivo: nivoStila(stil), podrum: jePodrum(mjesto, stil), i: izgled(mjesto, stil) });

/**
 * Sve nepomično oko stola igrača: hodnik, prozor, pregrada, sto i sitnice. Kad se nešto kupi ili otvori,
 * gradi se nova soba po komadima (`yield`), a stara stoji dok nova nije gotova.
 */
export function* gradiUred(mat: Materijali, u: UlazUreda): Generator<void, Ured> {
  const s = soba(u.mjesto, stilZa(u.n));
  const { podrum, stil } = s;
  const atlas = new Atlas(1024, 1024, mat.alat.kvalitet === 0 ? 0.6 : 1);
  const g = new Gradnja(mat, atlas);
  const grupa = new THREE.Group();
  // U podrumu je otvoren samo visoki prozorčić; kasnije se zid raskopa do pravog prozora.
  const rupa: Rupa = podrum ? { x0: 0.4, x1: 7, y0: 3.6, y1: 7.6 } : { x0: P.x0, x1: P.x1, y0: P.y0, y1: P.y1 };
  grupa.add(zid(mat, u.mjesto, stil, -15, 17, -8, 13, P.z, [rupa]));

  yield;
  g.uDaljini(true);
  prozor(g, s, rupa);
  yield;
  yield* hodnik(g, u, s);
  g.uDaljini(false);
  yield;
  yield* pregrada(g, s, u.nabavka);
  yield;
  yield* sto(g, u, s);
  yield;
  yield* kupljeno(g, u.nabavka, podrum);

  grupa.add(yield* g.slozi(true, [izSusjeda(1, 4.6, PULT_Z)]));
  if (!podrum) {
    const od = new THREE.Mesh(new THREE.PlaneGeometry(8.9, 8.2), materijalOdsjaja(mat));
    od.position.set(0, 4.5, PULT_Z + 0.03);
    od.renderOrder = 5;
    grupa.add(od);
  }
  return { grupa, atlas };
}

function prozor(g: Gradnja, s: Soba, r: Rupa) {
  const { i: o, mjesto, stil } = s;
  const z = P.z + 0.2;
  const sx = (r.x0 + r.x1) / 2;
  const sy = (r.y0 + r.y1) / 2;
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const op = { boja: o.okvir, ivica: 0.06, baca: false } as const;
  for (const y of [r.y0 - 0.1, r.y1 + 0.1]) g.kut('sjaj', w + 0.8, 0.42, 0.55, sx, y, z, op);
  for (const x of [r.x0 - 0.14, r.x1 + 0.14]) g.kut('sjaj', 0.42, h + 0.4, 0.55, x, sy, z, op);
  if (s.podrum) {
    snijegNaDasci(g, r);
    // Rešetke, debela kamena niša i snijeg koji viri preko daske.
    for (let i = 0; i < 6; i++) g.valj('metal', 0.09, 0.09, h, r.x0 + (w * (i + 0.5)) / 6, sy, z - 0.1, { boja: '#5d5348', baca: false }, 8);
    g.valj('metal', 0.08, 0.08, w, sx, sy + 0.3, z - 0.1, { boja: '#5d5348', rz: Math.PI / 2, baca: false }, 8);
    g.kut('mat', w + 1.6, 0.5, 1.5, sx, r.y0 - 0.35, z + 0.5, { boja: '#8d8a78', baca: false });
    for (let i = 0; i < 7; i++) g.kugla('mat', 0.6, r.x0 + 0.4 + i * 1, r.y0 - 0.02, z - 0.35, { boja: '#f4f8fb', s: [1.25, 0.3 + (i % 3) * 0.14, 0.7], tama: 0.1, baca: false }, 10);
    return;
  }
  const y = mjesto === 'vares' ? r.y0 + h * 0.7 : gornjiDioProzora(g, mjesto, r, o);
  const doVrha = mjesto === 'vares' || mjesto === 'neum' || mjesto === 'visoko' ? r.y1 : y;
  if (mjesto === 'vares' || !srednjiStub(g, mjesto, r, y, o)) g.kut('sjaj', 0.36, doVrha - r.y0, 0.45, sx, (r.y0 + doVrha) / 2, z, op);
  g.kut('sjaj', w, 0.2, 0.4, sx, y, z, op);
  // Unutrašnji okviri krila i kvake.
  if (mjesto !== 'sarajevo') for (const q of [-1, 1]) {
    g.kut('sjaj', 0.12, y - r.y0 - 0.14, 0.12, sx + q * 0.42, (r.y0 + y) / 2, z + 0.2, op);
    g.kut('metal', 0.1, 0.5, 0.16, sx + q * 0.22, sy - 0.8, z + 0.3, { boja: M.mesing, tama: 0, baca: false });
  }
  if (mjesto !== 'vares') zastor(g, mjesto, r);
  else snijegNaDasci(g, r);
  g.kut('sjaj', w + 1.8, 0.3, 1.5, sx, r.y0 - 0.36, z + 0.5, op);
  // Tamna fuga između zida i okvira daje dubinu.
  for (const q of [-1, 1]) g.kut('mat', 0.1, h + 0.9, 0.1, sx + q * (w / 2 + 0.4), sy, P.z + 0.08, { boja: '#3a2c20', tama: 0, baca: false });
  if (stil === 'uprava' || stil === 'palata') {
    // Teške zavjese.
    const b = o.zavjesa;
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++)
        g.valj('tkanina', 0.24, 0.3 + (i % 2) * 0.1, h + 1.6, sx + s * (w / 2 + 0.1 + i * 0.34), sy + 0.2, z + 0.55 + (i % 2) * 0.12, { boja: b, tama: 0.45, baca: false }, 10);
    g.kut('metal', w + 5, 0.2, 0.2, sx, r.y1 + 0.95, z + 0.7, { boja: M.mesing, tama: 0, baca: false });
  }
}

function* hodnik(g: Gradnja, u: UlazUreda, { stil, mjesto, podrum }: Soba): Generator<void> {
  const z = P.z;
  const n = u.n;
  if (podrum) {
    // Cijevi duž zida, ventil, elektroormarić i zaboravljene stvari iz arhive.
    const c = (t: readonly (readonly [number, number, number])[], r: number, boja: string) =>
      g.stavi('sat', izGeometrije(cijevGeo(t, r, 40, 9)), 0, 0, 0, { boja, tama: 0.2, baca: false });
    c([[-15, 6.6, z + 0.6], [-9, 6.55, z + 0.6], [-6.8, 6.5, z + 0.6], [-6.4, 6.1, z + 0.6], [-6.4, 3, z + 0.6], [-6.4, -8, z + 0.6]], 0.3, '#8a5c44');
    c([[-15, 5.5, z + 0.5], [-5.4, 5.5, z + 0.5], [-5, 5.9, z + 0.5], [-4.8, 9, z + 0.5]], 0.2, '#6e7b72');
    for (const y of [3.8, 0.6]) g.valj('metal', 0.4, 0.4, 0.3, -6.4, y, z + 0.6, { boja: '#8d7a62', tama: 0, baca: false }, 14);
    g.obruc('sat', 0.5, 0.09, -6.4, 2.2, z + 1.15, { boja: '#a3271e', tama: 0, baca: false }, 18, 6);
    for (let i = 0; i < 3; i++) g.kut('sat', 0.94, 0.09, 0.08, -6.4, 2.2, z + 1.15, { boja: '#a3271e', rz: (i * Math.PI) / 3, tama: 0, baca: false, ivica: 0.02 });
    g.kut('sat', 1.9, 2.5, 0.6, -3.4, 4.7, z + 0.4, { boja: '#6f7a72', baca: false });
    g.slika('visoki-napon', 90, 90, (k, w) => {
      k.fillStyle = '#c9a53a';
      k.fillRect(0, 0, w, w);
      k.fillStyle = '#231d1a';
      k.beginPath();
      k.moveTo(52, 8);
      k.lineTo(26, 50);
      k.lineTo(44, 50);
      k.lineTo(36, 84);
      k.lineTo(66, 38);
      k.lineTo(48, 38);
      k.fill();
    }, 0.8, 0.8, -3.4, 5, z + 0.73, { rz: 0.785, tama: 0 });
    g.slika('ne-diraj', 160, 90, cedulja(['NE DIRAJ', 'radi'], '#231d1a', '#e3d6b5', true), 1.3, 0.72, -3.4, 3.85, z + 0.74, { rz: -0.05, tama: 0 });
    c([[-3.4, 5.9, z + 0.3], [-3.3, 7.4, z + 0.2], [-2, 8.6, z + 0.2]], 0.06, '#241d18');
    yield;
    // Stara polica s kutijama desno ispod prozorčića.
    g.na(5.3, -4.6, z + 1.2, 0, () => {
      const y = polica(g, 5, 7, 1.8, 3, 'staro');
      kutijaArhive(g, '1974.', 2, 1.5, 1.4);
      g.na(1.25, y[2]!, 0, 0.06, () => kutijaArhive(g, '1981. NE BACAJ', 2.1, 1.3, 1.4, '#a5815a'));
      g.na(-1.2, y[2]!, 0, -0.1, () => kutijaArhive(g, 'RAZNO', 1.9, 1.5, 1.4));
      g.na(-1.2, 7.1, 0, 0.12, () => kutijaArhive(g, 'HITNO 1987.', 2, 1.3, 1.4));
    });
    return;
  }

  const fondovi = u.nabavka.has('fondovi');
  // Peti šalter: arhiva je pojela i oglasnu tablu, pa se do gornjih registratora ide ljestvama.
  const puna = (n === 5 || n === 6) && !fondovi;
  if (puna) {
    g.na(-5.5, -6, z + 1.0, 0, () => {
      const y = polica(g, 5, 15, 1.7, 7, 'lamperija');
      y.forEach((v, i) => g.na(0, v, 0.05, 0, () => {
        if (i === 4) {
          kutijaArhive(g, '1974.', 2.1, 1.35, 1.3);
          g.na(-1.6, 0, 0.1, 0.12, () => kutijaArhive(g, 'RAZNO', 1.3, 1.1, 1.2, '#a5815a'));
        } else redRegistratora(g, 4.5, 1.75, 1.4, 11 + i * 3);
      }));
      // Papiri na vrhu, do stropa.
      for (const [x, h] of [[-1.5, 0.7], [0.2, 0.45], [1.6, 0.85]] as const) g.kut('mat', 1.3, h, 1.3, x, 15 + h / 2, 0, { boja: '#d9cba6', ry: x * 0.1, baca: false });
    });
    yield;
    g.na(-7.1, -4.8, z + 3, 0, () => {
      for (const s of [-0.62, 0.62]) g.kut('orah', 0.17, 13.2, 0.26, s, 6.4, 0, { rx: -0.1, ivica: 0.03, baca: false });
      for (let i = 0; i < 9; i++) g.valj('orah', 0.08, 0.08, 1.2, 0, 1.2 + i * 1.35, 0.52 - i * 0.135, { rz: Math.PI / 2, tama: 0, baca: false }, 8);
    });
  }
  // Oglasna tabla lijevo od prozora; kasnije je zakloni arhiva ili tabla projekta.
  if (mjesto !== 'vares') {
    if (n <= 4 && !fondovi) naZidu(g, mjesto);
  } else if (!fondovi && !puna) g.na(-5.6, 3.3, z + 0.12, 0, () => {
    g.kut('mat', 4.1, 3.5, 0.12, 0, 0, 0, { boja: '#96683a', tama: 0.1, baca: false });
    okvirSlike(g, 4.1, 3.5);
    const l: readonly [string, number, number, number, number, number][] = [
      ['OBAVIJEST', -1.2, 0.7, 1.2, 1.55, 0.04], ['RASPORED', 0.25, 0.8, 1.25, 1.5, -0.05], ['KONKURS', 1.35, 0.35, 1, 1.35, 0.08],
      ['PRAVILNIK', -1.1, -0.95, 1.3, 1.25, -0.06], ['ISPRAVKA', 0.3, -0.85, 1.05, 1.35, 0.05],
    ];
    l.forEach(([t, x, y, w, h, rz], i) => {
      g.slika(`dopis-${t}`, 130, 168, dopis(t, i), w, h, x, y, 0.09 + i * 0.014, { rz, tama: 0, boja: '#d8d0c0' });
      g.kugla('sat', 0.07, x, y + h / 2 - 0.1, 0.17 + i * 0.014, { boja: ['#b3261e', '#2f5d8c', '#d9a520'][i % 3], tama: 0, baca: false }, 6);
    });
  });
  yield;
  if (n <= 6 && (puna || mjesto === 'vares')) g.na(-5.6, 6.35, z + (puna ? 1.96 : 0.2), 0, () => zidniSat(g, 9, 52, 0.95));
  if (n <= 3 && mjesto === 'vares') {
    // Kućište neonke; cijev svijetli i treperi u `Zivo`.
    g.kut('sat', 5.2, 0.34, 0.5, -5.4, 8.25, z + 0.55, { boja: '#d9d5c4', ivica: 0.06, baca: false });
    for (const s of [-1, 1]) g.kut('sat', 0.18, 0.5, 0.34, -5.4 + s * 2.5, 7.98, z + 0.6, { boja: '#8f8c80', baca: false });
  }
  yield;
  // Radijator ispod prozora i čarape koje se suše.
  g.na(2.6, -2.6, z + 1.3, 0, () => {
    radijator(g, 13, 2.7);
    if (n <= 3) for (const x of [-1.5, -0.7]) g.kut('tkanina', 0.5, 1.1, 0.16, x, 2.3, 0.42, { boja: '#8c4a3a', ivica: 0.07, baca: false });
  });
  if (n <= 3) g.na(9.2, 3.7, z + 0.1, 0, () => zidniKalendar(g, 2.1));
  yield;
  if (n >= 3) g.na(-8.6, -4.8, z + 2.2, 0.4, () => fikus(g, 6.4, 40));
  yield;
  if (n >= 4) {
    // Arhiva do stropa lijevo od prozora (desno bi je krila pregrada).
    for (const [x, w, s] of [[-9.8, 3.6, 0]] as const)
      g.na(x, -6, z + 1.1, 0, () => {
        const y = polica(g, w, 15, 1.7, 7, stil === 'arhiva' ? 'lamperija' : 'orah');
        y.forEach((v, i) => g.na(0, v, 0.05, 0, () => redRegistratora(g, w - 0.5, 1.75, 1.4, s + i * 5)));
      });
    yield;
    // Displej s brojem koji niko nema.
    g.na(-1.6, 6.9, -9.4, 0, () => {
      g.kut('sat', 3.7, 1.3, 0.5, 0, 0, 0, { boja: '#2b2d2e', ivica: 0.08 });
      g.slika('displej', 260, 84, displej('847 → 3'), 3.35, 1.05, 0, 0, 0.266, { tama: 0 });
      for (const s of [-1.4, 1.4]) g.valj('metal', 0.06, 0.06, 6, s, 3.5, 0, { boja: M.celik, tama: 0, baca: false }, 6);
    });
  }
  yield;
  if (n >= 6) {
    // Uska vitrina s protokolarnim poklonima, uz desnu ivicu prozora (dalje desno je krije pregrada).
    g.na(7.35, -5.4, -12.4, -0.35, () => {
      const y = polica(g, 1.9, 12.4, 1.5, 5, 'orah');
      y.forEach((v, i) => {
        if (i < 2) return;
        g.na(0, v, 0, 0, () => (i % 2 ? kucica(g, 1.1, 0.9, 0.8) : pehar(g, 1.15)));
      });
      g.kut('staklo', 1.8, 12, 0.04, 0, 6.1, 0.8);
    });
    yield;
    // Čuvar: kapa i jakna na stalku, on je na pauzi.
    g.na(-7.4, -4.8, -12, 0.35, () => {
      g.kut('orah', 0.4, 8.4, 0.4, 0, 4.2, 0, { ivica: 0.06 });
      g.kut('tkanina', 2.4, 3.2, 0.8, 0, 6.2, 0.4, { boja: '#22344d', ivica: 0.3 });
      for (const s of [-1, 1]) g.kut('tkanina', 0.7, 3, 0.7, s * 1.35, 5.9, 0.4, { boja: '#22344d', ivica: 0.24, rz: s * 0.1 });
      g.tok('tkanina', [[0.95, 8.2], [1, 8.5], [1.15, 8.85], [0.9, 9.05], [0, 9.1]], 0, 0, 0.3, { boja: '#1b2a40' }, 20, 2);
      g.kut('sat', 1.5, 0.08, 0.7, 0, 8.26, 1.15, { boja: '#14100e', rx: 0.2, ivica: 0.03 });
      g.slika('cuvar', 170, 70, emajl(['ČUVAR', 'odmah se vraćam'], '#22344d'), 1.9, 0.8, 0, 6.5, 0.83, { tama: 0 });
    });
  }
  yield;
  if (n >= 7 && !fondovi) {
    // Projektor pokazuje napredak.
    g.na(-5.6, 6.6, z + 0.16, 0, () => {
      g.slika('projekcija', 260, 100, (c, w, h) => {
        c.fillStyle = '#eef4fa';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#1f4676';
        c.font = '700 20px Arial';
        c.fillText('NAPREDAK 2019–2031', 10, 24);
        [22, 20, 24, 19, 21, 23, 60].forEach((v, i) => {
          c.fillStyle = i === 6 ? '#b3261e' : '#5f7a68';
          c.fillRect(14 + i * 34, h - 8 - v, 24, v);
        });
      }, 4.6, 1.75, 0, 0, 0.05, { tama: 0 });
      okvirSlike(g, 4.6, 1.75);
    });
  }
  if (n >= 8) g.na(-2.6, 1.6, z + 1.6, 0.15, () => zastava(g, 'bih', zastavaBiH, 2.3, 4.6));
}

/** Zastava BiH za uspravno vješanje: cijelo polje je zakrenuto za četvrtinu kruga. */
export const zastavaBiH: Parameters<Gradnja['slika']>[3] = (c, w, h) => {
  c.save();
  c.translate(w, 0);
  c.rotate(Math.PI / 2);
  crtajZastavu(c, h, w);
  c.restore();
};

/** Pult, stubovi, nadvratnik i staklo. Podrum ima samo grub drveni okvir. */
function* pregrada(g: Gradnja, so: Soba, ima: ReadonlySet<NabavkaId>): Generator<void> {
  const { i: o, mjesto, stil, podrum } = so;
  const [drvo, bojaDrveta] = o.drvo;
  const d = { boja: bojaDrveta } as const;
  const z = PULT_Z;
  // Pult na kojem stranka drži ruke.
  g.kut(drvo, 14, 0.42, 2.5, 0, 0.21, z - 0.55, { ...d, ivica: 0.08 });
  if (stil === 'arhiva' || stil === 'uprava' || stil === 'palata') g.kut('metal', 14, 0.09, 0.06, 0, 0.4, z + 0.73, { boja: o.metal, tama: 0, ivica: 0.02 });
  if (stil === 'palata') g.kut('sjaj', 11, 0.06, 2, 0, 0.45, z - 0.6, { boja: '#d9d2c4', tama: 0, ivica: 0.02 });
  for (const s of [-1, 1]) {
    const x = s * 5.75;
    if (podrum) {
      // Zidani stub s otpalim malterom.
      g.kut('mat', 2.4, 14, 1.3, x + s * 0.2, 6.4, z, { boja: '#8f8c78', ivica: 0.12, tama: 0.35 });
      for (let i = 0; i < 13; i++) {
        if (i % 5 === 4) continue;
        g.kut('mat', 0.86, 0.36, 0.2, x - s * (0.62 - (i % 2) * 0.2), 0.9 + i * 0.44, z + 0.6, { boja: ['#8c4a34', '#7a3c2a', '#9a5a40'][i % 3], ivica: 0.05, tama: 0.1 });
      }
      g.kut('staro', 0.5, 13, 0.7, s * 4.52, 6.4, z + 0.1, { ...d, ivica: 0.06 });
    } else {
      if (o.stub === 'drvo') {
        g.kut(drvo, 2.2, 14, 0.9, x, 6.4, z, { ...d, ivica: 0.12 });
        for (const q of [-0.45, 0, 0.45]) g.kut(drvo, 0.16, 11, 0.1, x + q, 6.6, z + 0.46, { ...d, ivica: 0.05 });
      } else stub(g, o.stub, s, so.nivo);
      g.kut(o.letva[0], 0.26, 13, 1.1, s * 4.55, 6.4, z + 0.02, { boja: o.letva[1], ivica: 0.06 });
      g.kut(drvo, 2.4, 0.5, 1.15, x, 0.68, z + 0.02, { ...d, ivica: 0.1 });
      if (stil === 'uprava' || stil === 'palata') {
        g.kut('metal', 2.3, 0.12, 1.12, x, 1.06, z + 0.02, { boja: M.mesing, tama: 0, ivica: 0.03 });
        g.kut('metal', 0.07, 12, 0.07, s * 4.4, 6.4, z + 0.3, { boja: M.mesing, tama: 0, ivica: 0.02 });
      }
    }
  }
  yield;
  g.kut(drvo, 13.6, 2.2, 1, 0, 9.7, z, { ...d, ivica: 0.1 });
  // „Nova zgrada“ preko grede stavi mermer, pa tabla pređe na njega.
  if (mjesto === 'sarajevo') odsjajFenjera(g);
  tabla(g, so, z + (!podrum && ima.has('nova-zgrada') ? 0.76 : 0.5));

  if (podrum) {
    // Okvir bez stakla: letva i kartonska tabla na kanapu.
    g.kut('staro', 9, 0.34, 0.7, 0, 0.6, z + 0.2, { ...d, ivica: 0.05 });
    g.na(3.05, 2.2, z + 0.5, 0, () => {
      g.kut('mat', 2.1, 1.25, 0.08, 0, 0, 0, { boja: M.karton, rz: 0.05, tama: 0 });
      g.slika('salter1-karton', 200, 120, (c, w, h) => {
        c.fillStyle = '#b08a5c';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#231d1a';
        c.textAlign = 'center';
        c.font = '700 38px "Segoe Print","Bradley Hand",cursive';
        c.fillText('ŠALTER 1', w / 2, 56, w - 26);
        c.font = '700 21px "Segoe Print","Bradley Hand",cursive';
        c.fillText('privremeno (1996.)', w / 2, 92, w - 26);
      }, 2, 1.17, 0, 0, 0.06, { rz: 0.05, tama: 0 });
      for (const s of [-1, 1]) g.valj('mat', 0.025, 0.025, 6, s * 0.8, 3.5, 0, { boja: '#a8966c', tama: 0, baca: false }, 5);
    });
    // Cijev uz stub koja kaplje u kantu na stolu.
    g.cijev('sat', [[-7, 7.3, z + 1], [-5.2, 7.2, z + 1], [-4.5, 7.1, z + 1.1], [-4.25, 6.7, z + 1.15], [-4.25, 5.9, z + 1.15]], 0.24, { boja: '#8a5c44', tama: 0.1 }, 30, 10);
    g.valj('metal', 0.32, 0.32, 0.34, -4.25, 6, z + 1.15, { boja: '#a08a6c', tama: 0 }, 6);
    g.kut('tkanina', 0.62, 0.5, 0.62, -4.6, 7.08, z + 1.1, { boja: '#b9ab8c', ivica: 0.2 });
    return;
  }
  yield;
  // Mesingani govornik na staklu.
  g.obruc('metal', 0.66, 0.09, -3.05, 2.35, z + 0.06, { boja: M.mesing, tama: 0 }, 24, 5);
  for (let i = 0; i < 13; i++) {
    const a = i * 0.5236;
    const r = i === 12 ? 0 : 0.38;
    g.krug('sat', 0.055, -3.05 + Math.cos(a) * r, 2.35 + Math.sin(a) * r, z + 0.1, { boja: '#1d1715', tama: 0, baca: false }, 7);
  }
  // Cedulja se skloni kad ispod nje dođe ekran e-uprave.
  const [px0, py0] = ima.has('e-uprava') ? [3.72, 4.85] : [3.35, 3.2];
  g.slika('pauza', 170, 120, cedulja(['PAUZA', '10–10:30'], '#a3271e', '#eee2c4'), ima.has('e-uprava') ? 1.2 : 1.45, ima.has('e-uprava') ? 0.85 : 1.02, px0, py0, z + 0.08, { rz: 0.05, tama: 0 });
  if (stil === 'ured' && !ima.has('klima')) {
    // Naslijeđeno staklo je puklo i zalijepljeno: pukotine idu iz jedne tačke, a drži ih traka u iksu.
    const px = 3.62;
    const py = 7.35;
    const zraci = [[0.1, 0.8], [0.85, 1.05], [1.6, 0.75], [2.3, 1.2], [3.05, 1.35], [3.9, 1.0], [4.75, 1.3], [5.5, 0.85]] as const;
    zraci.forEach(([u0, d0], i) => {
      const [u1, d1] = zraci[(i + 1) % zraci.length]!;
      g.kut('svijetli', d0, 0.016, 0.01, px + (Math.cos(u0) * d0) / 2, py + (Math.sin(u0) * d0) / 2, z + 0.05, { boja: '#a9b8c0', rz: u0, tama: 0, ivica: 0.002, baca: false });
      if (i % 3 === 1) return;
      const ax = Math.cos(u0) * d0 * 0.42;
      const ay = Math.sin(u0) * d0 * 0.42;
      const bx = Math.cos(u1) * d1 * 0.36;
      const by = Math.sin(u1) * d1 * 0.36;
      g.kut('svijetli', Math.hypot(bx - ax, by - ay), 0.012, 0.01, px + (ax + bx) / 2, py + (ay + by) / 2, z + 0.05, { boja: '#8fa0a9', rz: Math.atan2(by - ay, bx - ax), tama: 0, ivica: 0.002, baca: false });
    });
    for (const r of [0.62, -0.85]) g.kut('svijetli', 1.75, 0.2, 0.012, px, py, z + (r > 0 ? 0.07 : 0.085), { boja: r > 0 ? '#8f7c52' : '#99865a', rz: r, tama: 0, ivica: 0.002, baca: false });
  } else {
    g.kut('metal', 9, 0.07, 0.09, 0, 1.02, z + 0.05, { boja: o.metal, tama: 0, ivica: 0.02 });
  }
}

/** Emajlirana tabla na nadvratniku, s lampicom koja je obasja. U podrumu je stara i bez broja (broj je na kartonu). */
function tabla(g: Gradnja, { stil, podrum }: Soba, z: number) {
  const y = 9.32;
  const m = podrum ? '#6b6f66' : stil === 'uprava' || stil === 'palata' ? M.mesing : M.celik;
  const w = podrum ? 4.6 : 6.7;
  g.kut('metal', w + 0.22, 1.2, 0.1, 0, y, z + 0.04, { boja: m, tama: 0, ivica: 0.04 });
  g.slika('tabla-stola', podrum ? 430 : 620, 100, emajl([podrum ? 'PISARNICA' : 'ŠALTER 1 · PISARNICA'], podrum ? '#3d4a4a' : '#1f4676'), w, 1.06, 0, y, z + 0.1, { tama: 0 });
  // Lampica nad tablom: poklopac i cijev.
  g.kut('metal', 2.9, 0.12, 0.3, 0, y + 0.82, z + 0.5, { boja: m, tama: 0, baca: false, ivica: 0.03 });
  g.valj('svijetli', 0.06, 0.06, 2.6, 0, y + 0.73, z + 0.5, { boja: ISPOD_TABLE, rz: Math.PI / 2, baca: false }, 6);
  g.ravan('sjaji', 7.4, 2.3, 0, y + 0.15, z + 0.14, { boja: ODSJAJ_TABLE });
}

/** Ploča stola i sitnice na njoj. Pečat, papir, mačka i jastučić su posebni jer se miču. */
/** Koliko se mačka i registratori pomaknu udesno kad je uz njih ormarić s ladicama. */
export const macka = (ladica: number): number => (ladica > 1 ? 0.55 : ladica ? 0.2 : 0);

function* sto(g: Gradnja, u: UlazUreda, { i, podrum, stil, mjesto }: Soba): Generator<void> {
  const n = u.n;
  const { ladica } = u.postava;
  g.kut(i.sto[0], 14.4, 0.5, 13.4, 0, -0.25, 3.45, { boja: i.sto[1], ivica: 0.1, sara: 0.9, tama: 0 });
  g.sjena(0, 0, PULT_Z + 0.95, 15, 1.5);
  podloga(g, i, podrum);
  // Dodirne sjene hrpa.
  g.sjena(-4.7, 0, -0.5, 4.1, 4.7);
  g.sjena(4.55, 0, -0.45, 4, 4.6);
  g.sjena(JASTUCIC.x, 0, JASTUCIC.z, JASTUCIC.w * 1.55, JASTUCIC.d * 1.6);
  g.na(JASTUCIC.x, 0, JASTUCIC.z, JASTUCIC.ry, () => kutijaJastucica(g, u.nabavka.has('jastucic')));

  yield;
  if (podrum) {
    g.na(-3.9, 0, PULT_Z + 1.15, 0.2, () => kanta(g));
    g.na(3.15, 0, -2.5, -0.12, () => {
      registrator(g, '#6b6a58', '1974–1991');
      g.na(0.1, 0.63, 0, 0.1, () => registrator(g, '#7a5a3a', 'NEMA NIČEGA', 2.7));
    });
    g.na(0.35, 0, -2.75, -0.1, () => heftalica(g, '#5d6a72', true));
  } else {
    if (stil !== 'podrum') g.na(-3.55, 0, -2.75, 0, () => lampa(g, i.lampa));
    const kafa = kafaU(mjesto);
    g.cijev('sat', [[-4.1, 0.06, -3], [-5, 0.05, -2.2], [-5.6, 0.05, -2.9], [-6.6, 0.06, -3.2]], 0.045, { boja: '#241d18', tama: 0, baca: false }, 18, 5);
    if (kafa.tacna) g.na(TACNA.x, 0, TACNA.z, 0, () => tacna(g));
    else g.na(kafa.x, kafa.y, kafa.z, 0.4, () => fildzan(g), kafa.v);
    yield;
    // Registratori ispod mačke; tri ladice ih malo odguraju.
    g.na(3.25 + macka(ladica), 0, -2.35, -0.12, () => {
      registrator(g, '#27425f', 'HITNO 1998.');
      g.na(0, 0.64, 0, -0.09, () => registrator(g, '#7b2e2a', 'NERIJEŠENO'));
    });
    if (!ladica) g.na(1.2, 0, -2.85, 0.2, () => olovke(g));
    if (n >= 2) g.na(5.5, 0, -2.6, -0.4, () => termos(g));
    if (n >= 3) g.na(-5.9, 0, -2.4, 0.3, () => ajvar(g));
  }
  yield;
  // Kaktus raste s kancelarijom.
  g.na(podrum ? 1.75 : 0.2, podrum ? 0 : 0.42, podrum ? -2.8 : PULT_Z + 0.45, 0.4, () => kaktus(g, 0.55 + n * 0.07));
  if (n >= 2) g.na(5.2, 0, 5.2, 0.35, () => heftalica(g, '#8c1f18', true));
  if (n >= 5) {
    if (kafaU(mjesto).tacna) g.na(-1.3, 0.34, -2.75, 0.1, () => plocica(g, 'VIŠI REFERENT', 1.7, 0.42), 1, -0.35);
    else g.na(0.75, 0.24, 6.35, -0.06, () => plocica(g, 'VIŠI REFERENT', 1.7, 0.42), 1, -0.45);
  }
  stalci(g, mjesto, u.postava, i);
  if (u.stolicaZaOstale) stolicaOstalih(g);
}

/** Stolica koju je neko „zaboravio“ predvidjeti: žuta, u hodniku, s emajliranom tablicom. */
function stolicaOstalih(g: Gradnja) {
  g.na(-4.6, 0.7, -9.6, 0.45, () => {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.valj('metal', 0.09, 0.09, 5, x, -2.5, z, { boja: M.mesing, tama: 0 }, 8);
    g.kut('tkanina', 2.6, 0.5, 2.5, 0, 0.2, 0, { boja: '#d9a520', ivica: 0.2 });
    g.kut('tkanina', 2.5, 2.6, 0.42, 0, 2.2, -1.1, { boja: '#d9a520', ivica: 0.18, rx: -0.08 });
    g.slika('ostali', 170, 66, emajl(['OSTALI'], '#1f5a41'), 1.7, 0.66, 0, 2.6, -0.84, { rx: -0.08, tama: 0 });
  });
}

/** Kosa podloga za pisanje: koža, drveni klin i mesingani uglovi. */
export function podloga(g: Gradnja, i: Pick<Izgled, 'letva' | 'podloga'>, podrum: boolean) {
  const [letva, bojaLetve] = i.letva;
  const { x, y, z, nagib } = PODLOGA;
  const w = 5.3;
  const d = 6.35;
  g.na(x, y, z, 0, () => {
    if (podrum) {
      // Daska umjesto podloge; papir drži štipaljka.
      g.kut('staro', w, 0.16, d, 0, -0.1, 0, { boja: '#d0a679', ivica: 0.04, tama: 0 });
      g.kut('metal', 1.5, 0.12, 0.3, 0, 0.05, -d / 2 + 0.16, { boja: M.celik, tama: 0 });
    } else {
      g.kut(letva, w + 0.3, 0.18, d + 0.24, 0, -0.13, 0, { boja: bojaLetve, ivica: 0.07, tama: 0 });
      g.kut('tkanina', w, 0.1, d - 0.05, 0, -0.045, 0, { boja: i.podloga, ivica: 0.03, tama: 0 });
      g.kut('metal', w - 0.36, 0.014, 0.035, 0, 0.012, -d / 2 + 0.26, { boja: M.mesing, tama: 0, ivica: 0.004, baca: false });
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        g.kut('metal', 0.62, 0.1, 0.62, sx * (w / 2 - 0.12), -0.01, sz * (d / 2 - 0.1), { boja: M.mesing, tama: 0, ivica: 0.03 });
    }
    // Letvica dole drži papir.
    g.kut(podrum ? 'staro' : letva, w, 0.22, 0.16, 0, 0.05, d / 2 + 0.02, { boja: podrum ? '#ffffff' : bojaLetve, ivica: 0.05, tama: 0 });
  }, 1, nagib);
  // Klin ispod podloge.
  g.kut(podrum ? 'mat' : letva, 4.6, 1.1, 0.5, x, 0.5, z - 2.35, { boja: podrum ? '#5a4a3a' : bojaLetve });
  g.sjena(x + 0.1, 0, z + 0.05, 7.4, 8.2);
}

/** Vrata, plakat i vješalica lijevo od stola (vide se samo na širokom ekranu). */
export function* gradiLijevoKrilo(mat: Materijali, mjesto: MjestoId, stil: Stil): Generator<void, Ured> {
  const atlas = new Atlas(512, 512, 1);
  const g = new Gradnja(mat, atlas);
  const grupa = new THREE.Group();
  const { i: o, podrum } = soba(mjesto, stil);
  const [drvo, boja] = o.drvo;
  const z = PULT_Z;
  grupa.add(zid(mat, mjesto, stil, -34, -6.8, -8, 13, z - 0.3));
  g.kut(drvo, 5.6, 14, 0.5, -13.5, -0.8, z, { boja });
  g.kut(podrum ? 'staro' : o.letva[0], 4.6, 12.8, 0.4, -13.5, -1, z + 0.2, { boja: podrum ? '#ffffff' : o.letva[1], ivica: 0.1 });
  for (const y of [2.6, -3.4]) g.kut(drvo, 3.4, 4.4, 0.16, -13.5, y, z + 0.42, { boja, ivica: 0.08 });
  g.kugla('metal', 0.24, -11.7, -0.6, z + 0.65, { boja: M.mesing }, 14);
  g.slika('izlaz', 220, 80, emajl(['ULAZ', 'izlaz je na drugom ulazu']), 3, 1.1, -13.5, 7.2, z + 0.3, { tama: 0 });
  yield;
  g.na(-19.5, 2.2, z - 0.25, 0, () => {
    g.slika('plakat-red', 220, 300, plakat('ČEKAJTE RED', 'red ne čeka vas', '#7a2b22', (c) => {
      c.fillStyle = '#fdf6e4';
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(-66 + i * 44, -20 + i * 6, 14, 0, 7);
        c.fill();
        c.fillRect(-80 + i * 44, -2 + i * 6, 28, 52);
      }
    }), 3.3, 4.5, 0, 0, 0.05, { tama: 0 });
    okvirSlike(g, 3.3, 4.5);
  });
  yield;
  if (!podrum) g.na(-9, -4.2, z + 2, 0.3, () => fikus(g, 7, 40));
  yield;
  g.kut('orah', 4.6, 0.4, 0.2, -24.5, 5, z - 0.1, { ivica: 0.05 });
  for (let i = 0; i < 4; i++) {
    const x = -26.2 + i * 1.15;
    g.cijev('metal', [[x, 5, z], [x, 4.8, z + 0.4], [x, 5.1, z + 0.5]], 0.05, { boja: M.mesing, tama: 0 }, 8, 5);
    if (i !== 2) g.kut('tkanina', 1, 4.6, 0.7, x, 2.4, z + 0.4, { boja: ['#4d5d69', '#6e3a49', '', '#6f6340'][i], ivica: 0.3 });
  }
  grupa.add(yield* g.slozi());
  return { grupa, atlas };
}
