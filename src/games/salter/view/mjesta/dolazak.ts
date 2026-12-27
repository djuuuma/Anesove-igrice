import * as THREE from 'three';
import type { Dolazak, MjestoId } from '../../ugovor';
import type { Alat } from '../alat';
import type { Posao } from '../likovi/posao';
import { Doba } from './doba';
import { Gradja } from './gradja';
import { napraviDim, napraviNapolju, napraviNebo, napraviOdsjaj, napraviSnijeg, praviSum } from './napolju';
import { napraviPjesaka } from './prolaznici';
import { naslikaj } from './slike';
import { dodajGrb, LIST, natpisi, V, ZASTAVA, type OpisDolaska, type T3 } from './uprava';
import { tocak } from './vozila';

/**
 * Dolazak u mjesto: vozilo stane pred zgradu uprave, a kamera preko ceste uđe na ulaz i utone u svjetlo
 * hodnika. Isti je za sva mjesta; zgrada, okolina i svjetlo dolaze iz `uprava-<mjesto>.ts`.
 */
const TRAJE = 4.2;
const STANE = 1.5;

/** Krilo ulaznih vrata: bijeli okvir, donja ploča i šipka. Šarka je na x = 0. */
function krilo(s: number, o: OpisDolaska['vrata'], papir: boolean) {
  const g = new Gradja();
  const w = 1.33;
  for (const x of [0.06, w - 0.06]) g.kutija(s * x, 0, 0, 0.12, 2.42, 0.08, o.boja);
  for (const [y, h] of [[0, 0.42], [2.3, 0.12], [1.02, 0.1]] as const) g.kutija(s * w / 2, y, 0, w, h, 0.07, o.boja);
  g.kutija(s * (w - 0.2), 0.85, 0.07, 0.05, 0.62, 0.05, o.kvaka ?? '#c39a4a');
  if (papir) g.slika([[s * 0.66 - 0.24, 1.3, 0.045], [s * 0.66 + 0.24, 1.3, 0.045], [s * 0.66 + 0.24, 1.94, 0.045], [s * 0.66 - 0.24, 1.94, 0.045]], LIST);
  return g.zavrsi();
}

const polako = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Platno visi sa štapa i malo se talasa. */
function zastava(g: Gradja, x: number, y: number, z: number, s: 1 | -1, nagib: number, l: number) {
  const m = new THREE.Matrix4().makeRotationZ(-s * nagib).setPosition(x, y, z);
  g.obrtno(0, 0, 0, [[0.035, 0, '#c9ced2'], [0.03, l, '#c9ced2'], [0.07, l + 0.02, '#d8b25a'], [0, l + 0.16, '#d8b25a']], 6, m, true);
  const q = (u: number, v: number): T3 => {
    const h = l - 0.1 - v * 1.05;
    return [x + s * Math.sin(nagib) * h + s * u * 1.5, y + Math.cos(nagib) * h - u * 0.42 - u * u * 0.2, z + 0.12 * Math.sin(u * 7 + v * 2 + s) * u];
  };
  const [u0, v0, u1, v1] = ZASTAVA, d = u1 - u0;
  for (let i = 0; i < 6; i++) {
    const a = i / 6, b = (i + 1) / 6;
    const lice: [T3, T3, T3, T3] = s > 0 ? [q(a, 1), q(b, 1), q(b, 0), q(a, 0)] : [q(b, 1), q(a, 1), q(a, 0), q(b, 0)];
    g.slika(lice, s > 0 ? [u0 + d * a, v0, u0 + d * b, v1] : [u0 + d * b, v0, u0 + d * a, v1]);
  }
}

export function* dolazakU(id: MjestoId, alat: Alat, o: OpisDolaska, grb: string | null): Posao<Dolazak> {
  const scena = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(52, 0.5, 0.1, 260);
  const doba = new Doba();
  doba.postavi(o.sat, o.paleta);

  yield* praviSum();
  const brda = napraviNapolju(yield* naslikaj(alat, ...o.slika));
  const atlas = yield* naslikaj(alat, `dolazak-${id}`, V, V, natpisi(o.natpisi));
  if (grb) dodajGrb(atlas, grb, !!o.natpisi.stub);
  const nap = napraviNapolju(atlas);
  const nebo = napraviNebo();
  for (const { u } of [brda, nap]) {
    u.uSunce.value.copy(doba.sunce).multiplyScalar(doba.jako);
    u.uSmjer.value.set(...o.smjer).normalize();
    u.uNebo.value.copy(doba.nebo);
    u.uTlo.value.copy(doba.tlo);
    u.uMagla.value.copy(doba.magla);
    u.uProzori.value = o.prozori;
    o.boji?.(u);
  }
  nebo.u.uGore.value.copy(doba.gore);
  nebo.u.uSredina.value.copy(doba.sredina);
  nebo.u.uDolje.value.copy(doba.dolje);
  nebo.u.uOblaci.value.copy(doba.oblaci);
  nebo.u.uZvijezde.value = o.zvijezde ?? 0;
  if (o.oblacno !== undefined) nebo.u.uOblacno.value = o.oblacno;
  scena.background = nap.u.uMagla.value;

  const mreza = (g: THREE.BufferGeometry, m: THREE.Material, roditelj: THREE.Object3D = scena) => {
    const q = new THREE.Mesh(g, m);
    roditelj.add(q);
    return q;
  };
  const plohaNeba = mreza(new THREE.PlaneGeometry(260, 130), nebo.materijal);
  plohaNeba.position.set(0, 48, -100);
  // Crta se zadnje od neprovidnog, pa ne boji ono što je iza zgrade.
  plohaNeba.renderOrder = 1;
  const gb = new Gradja();
  yield* o.pozadina(gb);
  yield;
  mreza(gb.zavrsi(true), brda.materijal);
  yield;
  const gz = new Gradja();
  yield* o.zgrada(gz);
  yield;
  mreza(gz.zavrsi(true), nap.materijal);
  yield;

  const { vozilo } = o;
  const vozi = new THREE.Group();
  const gv = new Gradja();
  yield* vozilo.tijelo(gv);
  mreza(gv.zavrsi(), nap.materijal, vozi);
  const gt = tocak();
  const tockovi = vozilo.tockovi.map((x) => {
    const t = mreza(gt, nap.materijal, vozi);
    t.position.set(x, 0.5, 0.98);
    return t;
  });
  const [vx, vy, vz, vw] = vozilo.vrata;
  const vrataVozila = ([-1, 1] as const).map((s) => {
    const v = mreza(vozilo.krilo(s === 1 ? -1 : 1), nap.materijal, vozi);
    v.position.set(vx + s * vw, vy, vz);
    return v;
  });
  vozi.position.z = vozilo.z;
  scena.add(vozi);
  yield;

  const krila = ([-1, 1] as const).map((s) => {
    const k = mreza(krilo(-s, o.vrata, s > 0 && !!o.vrata.papir), nap.materijal);
    k.position.set(s * 1.33, o.pod + 0.03, (o.vrata.z ?? 0) - 0.05);
    return k;
  });
  const gf = new Gradja();
  for (const z of o.zastave) zastava(gf, ...z);
  const zastave = mreza(gf.zavrsi(), nap.materijal);
  yield;

  const ljudi: { p: ReturnType<typeof napraviPjesaka>; o: OpisDolaska['ljudi'][number] }[] = [];
  for (const l of o.ljudi) {
    const p = napraviPjesaka(l.opis, nap.materijal);
    p.g.position.set(l.x, 0, l.z);
    // Pješak gleda prema +x.
    p.g.rotation.y = l.okret ?? Math.atan2(-l.vz, l.vx);
    scena.add(p.g);
    ljudi.push({ p, o: l });
    yield;
  }

  const satovi: THREE.IUniform<number>[] = [brda.u.uSat, nap.u.uSat, nebo.u.uSat];
  const dodaj = (c: ReturnType<typeof napraviDim>, roditelj: THREE.Object3D = scena) => {
    roditelj.add(c.o);
    satovi.push(c.u.uSat);
    return c;
  };
  if (o.snijeg) dodaj(napraviSnijeg(alat.kvalitet > 0 ? 420 : 200, -16, 16, 0, 20, 30, -8, 0.42)).u.uBoja.value.set('#e6edf6');
  if (o.odsjaj) dodaj(napraviOdsjaj(o.odsjaj)).u.uJako.value = 0.38;
  dodaj(napraviOdsjaj(vozilo.farovi), vozi).u.uJako.value = 0.8 * Math.min(1, o.prozori + 0.25);
  const bojaDima = doba.nebo.clone().lerp(new THREE.Color('#ffffff'), 0.45);
  if (o.dim) dodaj(napraviDim(o.dim)).u.uBoja.value.copy(bojaDima);
  const auspuh = vozilo.auspuh ? napraviDim([[0, 0, 0, 0.9]], 12) : null;
  if (auspuh) {
    auspuh.o.position.set(...vozilo.auspuh!);
    auspuh.u.uBoja.value.copy(bojaDima);
    vozi.add(auspuh.o);
  }

  // Na kraju kadar utone u toplo svjetlo hodnika.
  const zavjesa = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ color: '#e8c48c', transparent: true, opacity: 0, depthTest: false, toneMapped: false }));
  zavjesa.position.z = -1;
  zavjesa.renderOrder = 9;
  kamera.add(zavjesa);
  scena.add(kamera);

  const kriva = (t: readonly T3[]) => new THREE.CatmullRomCurve3(t.map((a) => new THREE.Vector3(...a)), false, 'catmullrom', 0.5);
  const put = kriva(o.put);
  const cilj = kriva(o.cilj);
  const P = new THREE.Vector3();
  const C = new THREE.Vector3();

  const postavi = (t: number) => {
    const v = 1 - Math.min(1, t / STANE);
    const x = vozilo.x - 15 * v * v;
    vozi.position.x = x;
    // Kad stane, malo se nagne naprijed pa se vrati.
    const n = t - STANE;
    vozi.rotation.z = n > -0.35 ? -0.012 * Math.sin((n + 0.35) * 9) * Math.exp(-Math.max(0, n + 0.35) * 3.4) : 0;
    vozi.position.y = 0.02 * Math.sin(x * 2.1) * Math.min(1, v * 3);
    for (const k of tockovi) k.rotation.z = -x / 0.5;
    const ob = polako((t - STANE - 0.05) / 0.35);
    vrataVozila.forEach((k, i) => (k.rotation.y = (i ? 1 : -1) * ob * -1.45));
    const oz = polako((t - 2.75) / 0.6);
    krila.forEach((k, i) => (k.rotation.y = (i ? 1 : -1) * oz * -1.5));
    // Prvo se gleda vozilo, pa se krene ka ulazu.
    const f = 0.16 * polako(t / 1.6) + 0.84 * polako((t - 1.35) / (TRAJE - 1.45));
    put.getPoint(f, P);
    cilj.getPoint(f, C);
    kamera.position.copy(P);
    kamera.position.y += 0.035 * Math.sin(t * 9) * polako((t - 1.6) * 2) * (1 - polako((t - 3.5) * 2));
    kamera.lookAt(C);
    zavjesa.material.opacity = polako((t - TRAJE + 0.45) / 0.45);
    zavjesa.visible = zavjesa.material.opacity > 0;
    for (const { p, o: l } of ljudi) {
      if (l.kopa) {
        p.korak(Math.sin(t * 3.2) * 0.6, 0.12);
        p.g.rotation.z = 0.1 * Math.sin(t * 3.2);
      } else {
        p.g.position.set(l.x + t * l.vx, 0, l.z + t * l.vz);
        p.korak(t * 5.2);
      }
    }
    zastave.rotation.y = 0.025 * Math.sin(t * 2.4);
    if (o.izmaglica) brda.u.uDaljina.value = nap.u.uDaljina.value = o.izmaglica[0] + (o.izmaglica[1] - o.izmaglica[0]) * polako(t / 3);
    for (const s of satovi) s.value = t + 40;
    if (auspuh) auspuh.u.uSat.value = (t + 40) * 2.2;
  };
  postavi(0);

  return {
    scena, kamera, trajanje: TRAJE, postavi,
    unisti() {
      scena.traverse((q) => {
        const m = q as THREE.Mesh;
        m.geometry?.dispose();
        // Materijali su samo ovog dolaska; teksture ostaju u alatu.
        (m.material as THREE.Material | undefined)?.dispose();
      });
      scena.clear();
    },
  };
}
