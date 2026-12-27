import * as THREE from 'three';
import type { MjestoId, MjestoScena, Signal } from '../../ugovor';
import type { Alat } from '../alat';
import type { Posao } from '../likovi/posao';
import { Doba, ZIMA, type Paleta } from './doba';
import type { Gradja } from './gradja';
import { napraviKolonu } from './kolona';
import { napraviDim, napraviKisu, napraviLisce, napraviNapolju, napraviNebo, napraviOdsjaj, napraviSnijeg, praviSum, type Cestice, type Napolju } from './napolju';
import { napraviProlaznike, type OpisPjesaka } from './prolaznici';
import { OKO, uSceni, X, Y } from './ravan';

type Tacka = readonly [number, number, number, number];
export type Vrijeme = MjestoScena['vrijeme'];

/** Nešto što se u pogledu miče samo (čamac, mačka), a ne u shaderu. */
export interface Zivo {
  grupa: THREE.Object3D;
  zivi(dt: number, t: number, sezona: number): void;
}

/** Sve što jedno mjesto kaže o svom pogledu; ostalo je zajedničko. */
export interface OpisPogleda {
  id: MjestoId;
  /** Slika terena koju predmeti dijele (`naslikaj`). */
  slika: THREE.Texture;
  /** Sve što stoji: jedna mreža. */
  gradi(g: Gradja): Posao<void>;
  g: Gradja;
  paleta?: Paleta;
  /** Paleta zime za mjesto koje mijenja sezonu. */
  zimi?: Paleta;
  /** Koliko čega pada: broj čestica. */
  snijeg?: number;
  kisa?: number;
  lisce?: { kom: number; boja: string; vel?: number };
  /** Dimnjaci i svjetla, [x, y, z, veličina] u ravni prozora. */
  dim?: readonly Tacka[];
  svjetla?: readonly Tacka[];
  prolaznici: readonly OpisPjesaka[];
  /** Koji prolaznik smije izaći u ovoj sezoni i po ovom vremenu. */
  smije?(i: number, v: Vrijeme, sezona: number): boolean;
  /** Vrijeme u trenutku `t` (s) od ulaska; upisuje u `v`. */
  vrijeme(v: Vrijeme, t: number, sezona: number): void;
  oblacno?: number;
  /** Duga (0–1), npr. poslije pljuska. */
  duga?(t: number): number;
  /** Dokle u ravni prozora seže magla kad je `v.magla` = 1 i kad je 0. */
  kotlina?: readonly [number, number];
  zivo?: (nap: Napolju) => Posao<Zivo[]>;
}

/** 0 → 1 → 0 između `od` i `kraj`, s postepenim početkom i krajem. */
export const talas = (t: number, od: number, kraj: number, rub: number) => Math.min(1, Math.max(0, Math.min((t - od) / rub, (kraj - t) / rub)));

/** Koliko sekundi traje prelaz između sezona. */
const PRELAZ = 5;

/** Sastavi pogled kroz prozor, korak po korak. */
export function* slozi(alat: Alat, o: OpisPogleda): Posao<MjestoScena> {
  const grupa = new THREE.Group();
  grupa.name = `mjesto-${o.id}`;
  yield* praviSum();
  yield;
  const nap = napraviNapolju(o.slika);
  const nebo = napraviNebo();
  yield* o.gradi(o.g);
  yield;
  const mreza = new THREE.Mesh(o.g.zavrsi(true), nap.materijal);
  mreza.raycast = () => {};
  yield;
  const plohaNeba = new THREE.Mesh(new THREE.PlaneGeometry(62, 26), nebo.materijal);
  plohaNeba.position.set(X(2.6, -50), Y(6.6, -50), -50);
  // Nebo se crta poslije svega neprovidnog, pa se boji samo ono što od njega viri.
  plohaNeba.renderOrder = 9;
  plohaNeba.raycast = () => {};
  grupa.add(plohaNeba, mreza);

  const kom = (n: number) => Math.round(alat.kvalitet > 0 ? n : n * 0.46);
  const cestice: { c: Cestice; koliko(): number }[] = [];
  const v: Vrijeme = { kisa: 0, snijeg: 0, magla: 0, vjetar: 0.2 };
  const dodaj = (c: Cestice, koliko: () => number) => {
    cestice.push({ c, koliko });
    grupa.add(c.o);
    return c;
  };
  const snijeg = o.snijeg ? dodaj(napraviSnijeg(kom(o.snijeg), -7, 12, -4, 11, -18.25, -30), () => (v.snijeg > 0.01 ? 1 : 0)) : null;
  const kisa = o.kisa ? napraviKisu(nap.materijal, kom(o.kisa)) : null;
  if (kisa) grupa.add(kisa.mreza);
  if (o.lisce) dodaj(napraviLisce(kom(o.lisce.kom), -7, 12, -2, 11, -18.3, -27, o.lisce.vel ?? 1, o.lisce.boja), () => (v.kisa > 0.5 ? 0 : 1));
  const dim = o.dim ? dodaj(napraviDim(uSceni(o.dim)), () => 1) : null;
  const svjetla = o.svjetla ? napraviOdsjaj(uSceni(o.svjetla)) : null;
  if (svjetla) grupa.add(svjetla.o);
  yield;

  let sezona = 0;
  const prolaznici = yield* napraviProlaznike(o.prolaznici, nap.materijal, OKO.x, (i) => o.smije?.(i, v, sezona) ?? true);
  yield;
  const kolona = napraviKolonu(nap.materijal, OKO.x, Y(1.62, -19.75), -19.75, !!o.snijeg);
  grupa.add(prolaznici.grupa, kolona.mreza);
  const zivo = o.zivo ? yield* o.zivo(nap) : [];
  for (const z of zivo) grupa.add(z.grupa);

  const doba = new Doba();
  const zimsko = new Doba();
  const ljeto = o.paleta ?? ZIMA;
  const svjetlo = {
    sunce: new THREE.Color(), jacina: 2.5, smjer: new THREE.Vector3(0, 1, 0),
    nebo: new THREE.Color(), tlo: new THREE.Color(), jacinaNeba: 0.75, magla: new THREE.Color(),
  };
  const bijela = new THREE.Color('#ffffff');
  const siva = new THREE.Color();
  const pod = new THREE.Color('#6b4a30');
  let sat = 11;
  /** Kiša i magla prigase sunce i posive nebo. */
  const sivilo = (c: THREE.Color, k: number) => c.lerp(siva.setScalar(c.r * 0.3 + c.g * 0.55 + c.b * 0.15).multiplyScalar(0.86), k);
  const postavi = () => {
    doba.postavi(sat, ljeto);
    if (o.zimi && sezona > 0) {
      zimsko.postavi(sat, o.zimi);
      doba.prema(zimsko, sezona);
    }
    const tmurno = Math.min(1, v.kisa * 0.85 + v.magla * 0.35);
    if (tmurno > 0) for (const k of ['gore', 'sredina', 'dolje', 'oblaci', 'nebo', 'magla'] as const) sivilo(doba[k], tmurno * 0.8);
    const sunca = 1 - tmurno * 0.72;
    nap.u.uSunce.value.copy(doba.sunce).multiplyScalar(doba.jako * sunca);
    nap.u.uSmjer.value.set(0.25 + doba.strana * 0.75, 0.35 + doba.visina * 0.5, 0.55).normalize();
    nap.u.uNebo.value.copy(doba.nebo).multiplyScalar(0.62 + tmurno * 0.08);
    nap.u.uTlo.value.copy(doba.tlo).multiplyScalar(0.55);
    nap.u.uMagla.value.copy(doba.magla);
    if (v.magla > 0) nap.u.uMagla.value.lerp(bijela, v.magla * 0.3 * Math.min(1, doba.jako));
    nap.u.uProzori.value = Math.min(1, doba.prozori + tmurno * 0.3);
    nap.u.uDaljina.value = 1 + v.kisa * 0.7;
    if (o.kotlina) nap.u.uKotlina.value.set(o.kotlina[1] + (o.kotlina[0] - o.kotlina[1]) * v.magla, 0.75, Math.min(0.96, v.magla * 1.5));
    if (svjetla) svjetla.u.uJako.value = Math.max(0, doba.prozori - 0.35) * 0.62;
    nebo.u.uGore.value.copy(doba.gore);
    nebo.u.uSredina.value.copy(doba.sredina);
    nebo.u.uDolje.value.copy(doba.dolje);
    nebo.u.uOblaci.value.copy(doba.oblaci);
    nebo.u.uOblacno.value = (o.oblacno ?? 0.35) + (0.95 - (o.oblacno ?? 0.35)) * tmurno;
    nebo.u.uZvijezde.value = doba.zvijezde * (1 - tmurno);
    nebo.u.uDisk.value.copy(doba.sunce).multiplyScalar(doba.disk * 0.55 * Math.max(0, 1 - tmurno * 1.5));
    // Sunce ide slijeva udesno iznad grebena; noću je tu mjesec.
    nebo.u.uGdje.value.set(0.5 + doba.strana * 0.13, doba.noc ? 0.8 : 0.6 + doba.visina * 0.16);
    snijeg?.u.uBoja.value.copy(doba.nebo).lerp(bijela, doba.noc ? 0.35 : 0.8);
    dim?.u.uBoja.value.copy(doba.nebo).lerp(bijela, 0.4).multiplyScalar(doba.noc ? 0.75 : 0.95);
    svjetlo.sunce.copy(doba.unutra);
    svjetlo.jacina = doba.jacina * (1 - tmurno * 0.6);
    svjetlo.jacinaNeba = doba.neba * (1 - tmurno * 0.12);
    svjetlo.smjer.set(0.35 + doba.strana * 0.6, 0.3 + doba.visina * 0.55, -0.72).normalize();
    svjetlo.nebo.copy(doba.nebo).lerp(bijela, 0.45);
    svjetlo.tlo.copy(pod).multiplyScalar(0.45 + 0.55 * Math.min(1, doba.neba / 0.75));
    svjetlo.magla.copy(doba.magla).lerp(pod, 0.35);
  };
  let t = 0;
  let cilj = 0;
  let prvi = true;
  o.vrijeme(v, 0, 0);
  postavi();
  let kisaPrije = v.kisa, maglaPrije = v.magla, sezonaPrije = sezona;

  return {
    id: o.id, grupa, svjetlo, vrijeme: v,
    primijeni(s) {
      if (!o.zimi) return;
      cilj = s.pravilo.neum?.sezona === 'zima' ? 1 : 0;
      // Pri ulasku se odmah vidi sezona koja je u toku.
      if (prvi) {
        sezona = cilj;
        postavi();
      }
      prvi = false;
    },
    doba(h) {
      sat = h;
      postavi();
    },
    zivi(dt) {
      t += dt;
      if (sezona !== cilj) sezona = cilj > sezona ? Math.min(cilj, sezona + dt / PRELAZ) : Math.max(cilj, sezona - dt / PRELAZ);
      o.vrijeme(v, t, sezona);
      // Boje se računaju samo dok se nešto mijenja.
      if (sezona !== sezonaPrije || Math.abs(v.kisa - kisaPrije) > 0.004 || Math.abs(v.magla - maglaPrije) > 0.004) {
        kisaPrije = v.kisa;
        maglaPrije = v.magla;
        sezonaPrije = sezona;
        postavi();
      }
      kolona.zivi(dt);
      // Dok se prozor ne vidi, teče samo vrijeme, jer od njega zavisi svjetlo u uredu.
      if (!grupa.visible) return;
      nap.u.uSat.value = nebo.u.uSat.value = t;
      nap.u.uSezona.value = sezona;
      nap.u.uVjetar.value = v.vjetar;
      kisa?.jako(v.kisa);
      if (o.duga) {
        // Duga je uvijek nasuprot suncu, pa sunce tada ostane iza oblaka.
        const d = (nebo.u.uDuga.value = o.duga(t) * Math.min(1, Math.max(0, doba.jako - 0.5) * 2));
        nebo.u.uDisk.value.copy(doba.sunce).multiplyScalar(doba.disk * 0.55 * (1 - Math.max(d, Math.min(1, v.kisa * 1.4))));
      }
      for (const { c, koliko } of cestice) {
        const k = koliko();
        c.o.visible = k > 0.01;
        c.u.uJako.value = Math.min(1, k * 1.4);
        c.u.uSat.value = t;
        c.u.uVjetar.value = c === dim ? v.vjetar : v.vjetar * 0.4;
      }
      for (const z of zivo) z.zivi(dt, t, sezona);
      if (!kolona.ide) prolaznici.zivi(dt);
      else prolaznici.skloni();
    },
    signal(s: Signal) {
      if (s.tip === 'dogadjaj' && s.id === 'kolona') kolona.pusti(s.faza === 'ponuda' || s.faza === 'pocetak');
    },
    unisti() {
      grupa.traverse((q) => (q as THREE.Mesh).geometry?.dispose());
      for (const m of [nap.materijal, nebo.materijal, svjetla?.o.material, ...cestice.map((q) => q.c.o.material)]) m?.dispose();
      grupa.removeFromParent();
    },
  };
}
