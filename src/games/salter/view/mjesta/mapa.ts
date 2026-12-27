import * as THREE from 'three';
import { MJESTA, type Mapa, type MjestoId } from '../../ugovor';
import type { Alat } from '../alat';
import type { Posao } from '../likovi/posao';
import { Gradja } from './gradja';
import { igla, MAKETA_R, napraviMaketu, VISINA } from './makete';
import { napraviNapolju, napraviOdsjaj } from './napolju';
import { napraviReljef, PLOCA, ploca, sto, X, Z } from './reljef';

/** Geografska dužina i širina gradova. */
export const GDJE: Readonly<Record<MjestoId, readonly [number, number]>> = {
  vares: [18.328, 44.164], visoko: [18.179, 43.989], neum: [17.616, 42.923], trebinje: [18.344, 42.711], 'banja-luka': [17.191, 44.772], sarajevo: [18.413, 43.856],
};
/**
 * Vareš, Visoko i Sarajevo su na stvarnoj karti preblizu za prst i maketu. Zato makete stoje malo sa
 * strane, a mesingana žica vodi do igle zabodene na tačno mjesto grada.
 */
const STOJI: Readonly<Record<MjestoId, readonly [number, number]>> = {
  vares: [1.75, -1.95], visoko: [-0.3, -0.42], neum: [-1.75, 3.1], trebinje: [2.95, 2.75], 'banja-luka': [-1.5, -2.45], sarajevo: [2.5, 0.35],
};
const TREPNI = 2.6;
/** Makete su veće nego što bi bile po karti, i zabačene unazad da im se vidi lice, a ne krov. */
const VEL = 1.3;
const NAGIB = -0.5;

interface Mjesto {
  id: MjestoId;
  mreza: THREE.Mesh;
  u: ReturnType<typeof napraviNapolju>['u'];
  dno: number;
  /** 0 = spava, 1 = može se u njega, 2 = završeno. */
  stanje: 0 | 1 | 2;
  /** Izdignuto (0–1) i brzina opruge. */
  dig: number;
  brzina: number;
  budno: number;
  sjaj: number;
}

export function* mapaBiH(alat: Alat): Posao<Mapa> {
  const scena = new THREE.Scene();
  scena.background = new THREE.Color('#1d120b');
  const kamera = new THREE.PerspectiveCamera(27, 0.5, 4, 90);

  // Svjetlo stone lampe s gornje lijeve strane: isto za sve, da reljef i makete bace istu sjenu.
  const materijal = (slika: THREE.Texture) => {
    const n = napraviNapolju(slika);
    n.u.uSunce.value.set('#ffe0b4').multiplyScalar(1.42);
    n.u.uSmjer.value.set(-0.62, 0.66, 0.1).normalize();
    n.u.uNebo.value.set('#b4bccb').multiplyScalar(0.66);
    n.u.uTlo.value.set('#8a6a4a').multiplyScalar(0.42);
    n.u.uProzori.value = 0;
    return n;
  };
  const drvoStola = (alat.uzmi('sto') as THREE.MeshPhysicalMaterial).map!;
  yield;
  const drvoPloce = (alat.uzmi('lamperija') as THREE.MeshPhysicalMaterial).map!;
  yield;
  const zemlja = materijal(drvoPloce);
  const stol = materijal(drvoStola);

  const g = new Gradja();
  ploca(g);
  yield;
  const reljef = yield* napraviReljef(g, MJESTA.map((m) => ({ x: STOJI[m][0], z: STOJI[m][1], r: MAKETA_R * VEL * 1.08 })));
  yield;
  // Žice od makete do prave tačke na karti, i igla na njoj.
  const dna = {} as Record<MjestoId, number>;
  for (const m of MJESTA) {
    const [px, pz] = STOJI[m];
    let naj = 0;
    for (let k = 0; k < 12; k++) naj = Math.max(naj, reljef.tlo(px + Math.sin(k) * MAKETA_R * VEL, pz + Math.cos(k * 1.7) * MAKETA_R * VEL));
    dna[m] = Math.max(0.42, naj + 0.3);
    const gx = X(GDJE[m][0]), gz = Z(GDJE[m][1]), gy = reljef.tlo(gx, gz);
    const vrh = Math.max(gy + 0.2, 0.3);
    g.obrtno(gx, gy - 0.02, gz, [[0.012, 0, '#c9a15a'], [0.012, vrh - gy, '#e8c67c']], 5, undefined, true);
    g.sjaj = 2.8;
    g.obrtno(gx, vrh - 0.03, gz, [[0, 0, '#a3241b'], [0.045, 0.045, '#a3241b'], [0, 0.09, '#b8382c']], 8, undefined, true);
    g.sjaj = 0;
    const a = new THREE.Vector3(gx, vrh, gz), b = new THREE.Vector3(px, dna[m] - 0.08, pz);
    const d = b.clone().sub(a);
    if (d.length() > MAKETA_R * VEL) {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
      g.obrtno(0, 0, 0, [[0.011, 0, '#e8c67c'], [0.011, d.length() - MAKETA_R * VEL, '#e8c67c']], 4, new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1)), true);
    }
    // Drvena nožica makete.
    g.obrtno(px, reljef.tlo(px, pz) - 0.02, pz, [[0.26, 0, '#4a2f1d'], [0.2, Math.max(0.05, dna[m] - 0.15 - reljef.tlo(px, pz)), '#5d3b24']], 10, undefined, true);
  }
  yield;
  const mreza = new THREE.Mesh(g.zavrsi(), zemlja.materijal);
  yield;
  const gs = new Gradja();
  sto(gs);
  const plohaStola = new THREE.Mesh(gs.zavrsi(), stol.materijal);
  scena.add(plohaStola, mreza);
  yield;

  const mjesta: Mjesto[] = [];
  for (const id of MJESTA) {
    const gm = new Gradja();
    napraviMaketu(gm, id);
    const n = materijal(drvoPloce);
    const o = new THREE.Mesh(gm.zavrsi(), n.materijal);
    o.name = `mapa-${id}`;
    o.position.set(STOJI[id][0], dna[id], STOJI[id][1]);
    o.rotation.x = NAGIB;
    scena.add(o);
    mjesta.push({ id, mreza: o, u: n.u, dno: dna[id], stanje: 0, dig: 0, brzina: 0, budno: 0, sjaj: 0 });
    yield;
  }
  const gi = new Gradja();
  igla(gi);
  const ig = materijal(drvoPloce);
  ig.u.uStanje.value.y = 0.25;
  const pin = new THREE.Mesh(gi.zavrsi(), ig.materijal);
  scena.add(pin);
  const sjaj = napraviOdsjaj(mjesta.map((m) => [m.mreza.position.x, m.dno + 0.2, m.mreza.position.z, 0] as const));
  sjaj.o.material.depthTest = false;
  sjaj.u.uJako.value = 0.6;
  scena.add(sjaj.o);
  const velicine = sjaj.o.geometry.getAttribute('faza') as THREE.BufferAttribute;

  let t = 0;
  let w = 1, h = 1, px = 1;
  let ovdjeId: MjestoId = 'vares';
  let izabranoId: MjestoId | null = null;
  const v = new THREE.Vector3();
  const uPx = (x: number, y: number, z: number) => {
    v.set(x, y, z).project(kamera);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  };
  const nadji = (m: MjestoId) => mjesta[MJESTA.indexOf(m)]!;
  const uglovi: THREE.Vector3[] = [];
  for (const x of [-PLOCA.x + 0.14, PLOCA.x - 0.14]) for (const [y, z] of [[0.35, -PLOCA.z], [0.1, PLOCA.z]] as const) uglovi.push(new THREE.Vector3(x, y, z));

  /** Tačka iznad vrha nagnute makete. */
  const V = new THREE.Vector3();
  const vrh = (m: Mjesto, iznad: number) => {
    const y = VISINA[m.id] * m.mreza.scale.x;
    return V.set(m.mreza.position.x, m.dno + m.dig * 0.3 + y * Math.cos(NAGIB) + iznad, m.mreza.position.z + y * Math.sin(NAGIB));
  };

  const pomjeri = (m: Mjesto) => {
    // Otvoreno mjesto svakih nekoliko sekundi poskoči; ostala miruju.
    const f = (t + MJESTA.indexOf(m.id) * 0.45) % TREPNI;
    const skok = m.stanje === 1 && m.id !== izabranoId ? Math.max(0, Math.sin((f / 0.62) * Math.PI)) * (f < 0.62 ? 0.17 : f < 1.24 ? 0 : 0) : 0;
    m.mreza.position.y = m.dno + skok + m.dig * 0.3;
    const s = VEL * (m.stanje === 0 ? 0.92 : 1) * (1 + m.dig * 0.2);
    m.mreza.scale.set(s, s * (1 - skok * 0.25), s);
  };

  const mapa: Mapa = {
    scena, kamera,
    primijeni(k, dostupna, ovdje, izabrano) {
      ovdjeId = ovdje;
      izabranoId = izabrano;
      for (const m of mjesta) m.stanje = k.pecati[m.id]?.includes('zeleni') ? 2 : dostupna.includes(m.id) || m.id === ovdje ? 1 : 0;
    },
    velicina(sirina, visina, rub) {
      w = sirina;
      h = visina;
      px = Math.min(2, globalThis.devicePixelRatio || 1);
      kamera.aspect = w / h;
      kamera.clearViewOffset();
      const slobodno = Math.max(120, h - rub.gore - rub.dolje);
      const nagib = 1.06;
      let a = 8, b = 80;
      let gore = 0, dolje = 0;
      // Najbliža udaljenost s koje cijela ploča stane u širinu i u visinu koju okvir ne pokriva.
      for (let q = 0; q < 22; q++) {
        const d = (a + b) / 2;
        kamera.position.set(0, Math.sin(nagib) * d, Math.cos(nagib) * d);
        kamera.lookAt(0, 0, 0);
        kamera.updateMatrixWorld();
        kamera.updateProjectionMatrix();
        let sx = 0;
        gore = 1e9;
        dolje = -1e9;
        for (const c of uglovi) {
          const p = uPx(c.x, c.y, c.z);
          sx = Math.max(sx, Math.abs(p.x - w / 2));
          gore = Math.min(gore, p.y);
          dolje = Math.max(dolje, p.y);
        }
        if (sx * 2 > w - 4 || dolje - gore > slobodno - 8) a = d;
        else b = d;
      }
      const pomak = (gore + dolje) / 2 - (rub.gore + slobodno / 2);
      kamera.setViewOffset(w, h, 0, pomak, w, h);
      kamera.updateProjectionMatrix();
    },
    tacka(id) {
      const m = nadji(id);
      const v = vrh(m, id === ovdjeId ? 0.46 : 0.04);
      return uPx(v.x, v.y, v.z);
    },
    pogodak(x, y) {
      let naj: MjestoId | null = null;
      let d = Math.max(38, w * 0.09);
      for (const m of mjesta) {
        const p = uPx(m.mreza.position.x, m.dno + 0.25, m.mreza.position.z + 0.12);
        const r = Math.hypot(p.x - x, p.y - y);
        if (r < d) [naj, d] = [m.id, r];
      }
      return naj;
    },
    zivi(dt) {
      t += dt;
      zemlja.u.uSat.value = t;
      const f = Math.min(1, dt * 5);
      mjesta.forEach((m, i) => {
        // Opruga izdigne izabranu maketu.
        const cilj = m.id === izabranoId ? 1 : 0;
        const korak = Math.min(dt, 0.05);
        m.brzina += ((cilj - m.dig) * 130 - m.brzina * 15) * korak;
        m.dig += m.brzina * korak;
        m.budno += ((m.stanje ? 1 : 0) - m.budno) * f;
        const puls = 0.5 + 0.5 * Math.sin(t * 2.4 + i);
        m.sjaj += ((m.stanje === 2 ? 1 : m.stanje === 1 ? 0.25 + 0.4 * puls : 0) - m.sjaj) * f;
        m.u.uSat.value += dt * m.budno;
        m.u.uStanje.value.set((1 - m.budno) * 0.92, m.stanje === 2 ? 0.09 * m.sjaj : 0.1 * m.sjaj);
        m.u.uProzori.value = m.stanje === 2 ? m.sjaj : 0;
        pomjeri(m);
        velicine.setY(i, (m.sjaj * (m.stanje === 2 ? 3.3 : 2.4) * h * px) / 840);
      });
      velicine.needsUpdate = true;
      const o = nadji(ovdjeId);
      pin.position.copy(vrh(o, 0.02 + 0.05 * Math.sin(t * 2.6)));
      pin.rotation.y = Math.sin(t * 0.9) * 0.5;
    },
    unisti() {
      scena.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      for (const m of [zemlja.materijal, stol.materijal, ig.materijal, sjaj.o.material, ...mjesta.map((q) => q.mreza.material as THREE.Material)]) m.dispose();
    },
  };
  mapa.zivi(0);
  return mapa;
}
