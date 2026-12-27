import * as THREE from 'three';
import type { Signal } from '../../ugovor';
import { BROJ_KOSTIJU, K, RUKA } from './kosti';
import { glatko, mix, stegni } from './modelar';

const STRANE = [-1, 1] as const;

/** Kost ide od prve do druge tačke (niz −y), a x osa joj je osa pregiba. */
function okreniKost(b: THREE.Bone, ax: number, ay: number, az: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  Y.set(x0 - x1, y0 - y1, z0 - z1).normalize();
  X.set(ax, ay, az);
  Z.crossVectors(X, Y).normalize();
  X.crossVectors(Y, Z);
  b.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

/** Položaj šake: zglob, smjer prstiju i nadlanica. Zadaje se za desnu stranu slike (x > 0), a lijeva je ogledalo. */
export interface Poza {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  /** Savijenost kažiprsta i ostalih prstiju (0 = opušteno, 1,5 = šaka). */
  kaz: number;
  prst: number;
  /** Kuda gleda lakat. */
  lakat: THREE.Vector3;
}
type T3 = readonly [number, number, number];
export type Strana = -1 | 1;

const X = new THREE.Vector3();
const Y = new THREE.Vector3();
const Z = new THREE.Vector3();
const M = new THREE.Matrix4();
const D = new THREE.Vector3();
const L = new THREE.Vector3();
const N = new THREE.Vector3();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();

export function poza(s: Strana, p: T3, prsti: T3, nadlanica: T3, kaz = 0.12, prst = 0.12, lakat: T3 = [0.6, -0.85, -0.25]): Poza {
  Y.set(prsti[0] * s, prsti[1], prsti[2]).normalize().negate();
  Z.set(nadlanica[0] * s, nadlanica[1], nadlanica[2]);
  Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  X.crossVectors(Y, Z);
  return {
    p: new THREE.Vector3(p[0] * s, p[1], p[2]), q: new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)),
    kaz, prst, lakat: new THREE.Vector3(lakat[0] * s, lakat[1], lakat[2]).normalize(),
  };
}

/** Česte poze. */
export const naStolu = (s: Strana, x = 0.95, z = 1.42, ukoso = -0.3) => poza(s, [x, 0.17, z], [ukoso, -0.12, 1], [0, 1, 0.1], 0.05, 0.05);
export const uzTijelo = (s: Strana, x = 1.62) => poza(s, [x, -1.1, 0.25], [0.05, -1, 0.12], [1, 0, 0.35], 0.3, 0.4, [0.6, -0.3, -1]);

class Ruka {
  readonly p = new THREE.Vector3();
  readonly q = new THREE.Quaternion();
  readonly lakat = new THREE.Vector3();
  kaz = 0;
  prst = 0;
  cilj: Poza;
  /** Brzina praćenja (1/s). */
  k = 7;
  /** Kratak pomak preko poze (udarac, kucanje). */
  readonly pomak = new THREE.Vector3();
  uvrni = 0;
  constructor(readonly s: Strana, c: Poza) {
    this.cilj = c;
    this.p.copy(c.p);
    this.q.copy(c.q);
    this.lakat.copy(c.lakat);
  }
}

export interface OpisZivota {
  /** Koliko je lik niži od prosjeka (dm). */
  spusti: number;
  rameX: number;
  oko: { x: number; y: number; z: number };
  obrva: { y: number; z: number };
  /** Prirodna otvorenost kapaka (rad). */
  kapci: number;
  /** Prirodan nagib obrva (+ = ljutito). */
  obrveNagib: number;
  /** Nagib glave naprijed. */
  glavaNaprijed: number;
  /** Prirodan osmijeh −1…1. */
  osmijeh: number;
  /** Koliko su mu usta otvorena u osmijehu (zubi). */
  zubi: number;
  /** Koja ruka u hodu nosi stvar pred sobom umjesto da se njiše (lijeva, desna). */
  nosi?: readonly [boolean, boolean];
  /** Ono što mu leži na pultu pojavi se tek kad stane. */
  odlaze?: boolean;
  sjeme: number;
}

/**
 * Kosti i pokret jednog lika. Poslove (kucanje, kafa, pečat…) dodaje `posao`, koji svaki kadar bira
 * poze i pomake, a disanje, treptanje, pogled, izraz i ruke rade ovdje. U `zivi` se ništa ne pravi.
 */
export class Zivot {
  readonly kosti: THREE.Bone[] = [];
  readonly skelet: THREE.Skeleton;
  readonly ruke: readonly [Ruka, Ruka];
  t = 0;
  dt = 0;
  /** 0–1. */
  volja = 0.8;
  tempo = 1;
  san = 0;
  hod = false;
  /** Trenutna osjećanja koja se sama gase. */
  veselje = 0;
  iznenadjenje = 0;
  klimanje = 0;
  prica = 0;
  /** Šta mu je zadnji signal zadao i koliko je sekundi od toga; čita ga `posao`. */
  radnja = '';
  odRadnje = 0;
  /** Dodatni nagib glave koji zadaje posao. */
  readonly glavaCilj = { y: 0, x: 0, z: 0 };
  readonly tijeloCilj = { x: 0, z: 0, y: 0 };
  /** Kuda gledaju oči kad nema cilja (u uglovima). */
  readonly pogledPosla = { y: 0, x: 0, jacina: 0 };
  /** Koliko su kapci otvoreniji (+) ili spušteniji (−) nego inače; vrijedi jedan kadar. */
  kapciDodatak = 0;
  readonly izraz = { obrve: 0, visina: 0, osmijeh: 0, usta: 0 };
  readonly cilj = new THREE.Vector3();
  imaCilj = false;
  /** Raspoloženje razloženo na tri držanja (0–1): vedro, dosada (pogrbi se) i ljutnja (nagne se, crveni). */
  vedro = 0;
  dosada = 0;
  ljut = 0;
  posao: ((dt: number) => void) | null = null;
  /** Slučajan broj 0–1, isti niz za isti lik. */
  private sjeme: number;
  private volja_ = 0.8;
  private san_ = 0;
  private bezPosla = 0;
  private trepni = 1;
  private trep = 0;
  private gl = { y: 0, x: 0, z: 0 };
  private tj = { x: 0, z: 0, y: 0 };
  private okoC = { y: 0, x: 0 };
  private okoN = { y: 0, x: 0 };
  private okoSat = 0;
  private okolo = { y: 0, x: 0, sat: 0 };
  private hodK = 0;
  private budi = 0;

  constructor(readonly grupa: THREE.Group, readonly o: OpisZivota, poze: readonly [Poza, Poza]) {
    this.sjeme = o.sjeme * 7919 + 13;
    const inv: THREE.Matrix4[] = [];
    for (let i = 0; i < BROJ_KOSTIJU; i++) {
      this.kosti.push(new THREE.Bone());
      inv.push(new THREE.Matrix4());
    }
    inv[K.podlakticaL]!.makeTranslation(0, RUKA.nad, 0);
    inv[K.podlakticaD]!.makeTranslation(0, RUKA.nad, 0);
    for (const [i, x] of [[K.kaziprstL, 0.215], [K.kaziprstD, -0.215], [K.prstiL, 0], [K.prstiD, 0]] as const) {
      inv[i]!.makeTranslation(-x, 0.55, -0.03);
      this.kosti[i]!.position.set(x, -0.55, 0.03);
    }
    const dijete = (r: number, ...d: number[]) => d.forEach((i) => this.kosti[r]!.add(this.kosti[i]!));
    dijete(K.glava, K.okoL, K.okoD, K.kapakL, K.kapakD, K.donjiL, K.donjiD, K.obrvaL, K.obrvaD, K.ustaL, K.ustaD, K.usna);
    dijete(K.sakaL, K.kaziprstL, K.prstiL, K.uLijevoj);
    dijete(K.sakaD, K.kaziprstD, K.prstiD, K.uDesnoj);
    for (const b of this.kosti) if (!b.parent) grupa.add(b);
    for (const s of [-1, 1] as const) {
      const lijevo = s < 0;
      for (const i of lijevo ? [K.okoL, K.kapakL, K.donjiL] : [K.okoD, K.kapakD, K.donjiD]) this.kosti[i]!.position.set(s * o.oko.x, o.oko.y, o.oko.z);
      this.kosti[lijevo ? K.obrvaL : K.obrvaD]!.position.set(s * o.oko.x, o.obrva.y, o.obrva.z);
    }
    this.kosti[K.vrat]!.position.set(0, 2.55 - o.spusti, 0.02);
    this.skelet = new THREE.Skeleton(this.kosti, inv);
    this.ruke = [new Ruka(-1, poze[0]), new Ruka(1, poze[1])];
    this.zivi(0.001);
  }

  slucaj(): number {
    this.sjeme = (this.sjeme * 16807) % 2147483647;
    return this.sjeme / 2147483647;
  }

  ruka(s: Strana, p: Poza, k = 7): Ruka {
    const r = this.ruke[s < 0 ? 0 : 1];
    r.cilj = p;
    r.k = k;
    return r;
  }

  /** Šaka prati glavu (slušalica, naslonjen obraz). */
  uzGlavu(s: Strana) {
    const r = this.ruke[s < 0 ? 0 : 1];
    const g = this.kosti[K.glava]!;
    r.pomak.copy(r.cilj.p);
    r.pomak.y -= 4.35 - this.o.spusti;
    r.pomak.z -= 0.11;
    r.pomak.applyQuaternion(g.quaternion).add(g.position).sub(r.cilj.p);
  }

  signal(s: Signal) {
    if (s.tip === 'dogadjaj' && s.id === 'pao-sistem' && s.faza === 'pocetak') this.iznenadjenje = 1;
    else if (s.tip === 'dogadjaj' && s.faza === 'uspjeh') this.veselje = 1;
    else if (s.tip === 'celnik' && s.faza === 'dolazak') {
      this.iznenadjenje = 1;
      this.budi = 6;
    } else if (s.tip === 'uspjeh') this.veselje = 1.6;
  }

  hoda(da: boolean) {
    this.hod = da;
  }

  /** Trgne se iz drijemeža. */
  trgniSe() {
    this.iznenadjenje = 0.8;
  }

  /** Koliko je zaspao, 0–1. */
  get spava() {
    return this.san_;
  }

  probudi() {
    if (this.san_ > 0.4) this.iznenadjenje = 0.9;
    this.budi = 3;
  }

  zivi(dt: number) {
    const { kosti: k, o } = this;
    this.t += dt;
    this.dt = dt;
    const t = this.t + o.sjeme * 3.7;
    const prati = (b: number) => 1 - Math.exp(-b * dt);
    this.volja_ += (this.volja - this.volja_) * prati(2.5);
    this.vedro = glatko(0.62, 0.88, this.volja_);
    this.dosada = glatko(0.68, 0.5, this.volja_) * glatko(0.2, 0.36, this.volja_);
    this.ljut = glatko(0.38, 0.12, this.volja_);
    this.veselje = Math.max(0, this.veselje - dt * 0.55);
    this.iznenadjenje = Math.max(0, this.iznenadjenje - dt * 1.3);
    this.klimanje = Math.max(0, this.klimanje - dt * 1.4);
    this.prica = Math.max(0, this.prica - dt);
    this.budi = Math.max(0, this.budi - dt);
    this.odRadnje += dt;
    this.bezPosla = this.tempo < 0.02 && !this.budi ? this.bezPosla + dt : 0;
    this.san = this.bezPosla > 1.2 ? 1 : 0;
    this.san_ += (this.san - this.san_) * prati(this.san ? 0.9 : 7);
    const S = this.san_;

    const g = this.glavaCilj, tj = this.tijeloCilj, iz = this.izraz, pp = this.pogledPosla;
    g.x = g.y = g.z = tj.x = tj.y = tj.z = 0;
    iz.obrve = iz.visina = iz.osmijeh = iz.usta = 0;
    pp.jacina = 0;
    this.kapciDodatak = 0;
    for (const r of this.ruke) {
      r.pomak.set(0, 0, 0);
      r.uvrni = 0;
    }
    this.posao?.(dt);
    this.hodK += ((this.hod ? 1 : 0) - this.hodK) * prati(8);
    if (o.odlaze) k[K.naStolu]!.scale.setScalar(Math.max(0.001, 1 - this.hodK));

    /* tijelo */
    const dah = Math.sin(t * mix(1.7, 1.05, S)) * mix(0.022, 0.045, S);
    const h = this.hodK;
    const kor = t * 8.2;
    const budno = 1 - S;
    const ljut = this.ljut * budno, dos = this.dosada * budno, vedro = this.vedro * budno;
    this.tj.x += (tj.x + S * 0.12 + ljut * 0.17 + dos * 0.07 - vedro * 0.02 - this.tj.x) * prati(5);
    this.tj.z += (tj.z - this.tj.z) * prati(5);
    this.tj.y += (tj.y - this.tj.y) * prati(6);
    const poskok = this.veselje > 0 ? Math.abs(Math.sin(t * 9)) * 0.12 * Math.min(1, this.veselje) : 0;
    const by = -o.spusti + dah + this.tj.y + poskok + h * Math.abs(Math.sin(kor)) * 0.1 + this.iznenadjenje * 0.08 - S * 0.08 + vedro * 0.05 - dos * 0.2 + ljut * 0.06;
    // Ljut trupka nogom, pa se cijeli trese; veseo se lagano njiše.
    const trupka = ljut * 0.035 * Math.max(0, Math.sin(t * 15)) * (Math.sin(t * 1.9) > -0.3 ? 1 : 0);
    const grudi = k[K.grudi]!;
    grudi.position.set(h * Math.sin(kor) * 0.05, by + trupka, 0);
    grudi.rotation.set(this.tj.x, h * Math.sin(kor) * 0.05, this.tj.z + Math.sin(t * 0.42) * 0.008 + vedro * Math.sin(t * 1.25) * 0.018 + h * Math.sin(kor) * 0.025);
    k[K.trup]!.position.copy(grudi.position);

    /* pogled */
    this.okolo.sat -= dt;
    if (this.okolo.sat <= 0) {
      this.okolo.sat = 1.4 + this.slucaj() * 3.2;
      this.okolo.y = (this.slucaj() - 0.5) * 1.1;
      this.okolo.x = (this.slucaj() - 0.5) * 0.3;
    }
    let gy = this.okolo.y, gx = this.okolo.x;
    if (this.imaCilj) {
      L.copy(this.cilj);
      this.grupa.worldToLocal(L);
      L.y -= 4.4 - o.spusti;
      gy = Math.atan2(L.x, L.z);
      gx = -Math.atan2(L.y, Math.hypot(L.x, L.z));
      if (Math.abs(gy) > 1.5) gy = Math.sign(gy) * 1.5;
    }
    if (pp.jacina) {
      gy = mix(gy, pp.y, pp.jacina);
      gx = mix(gx, pp.x, pp.jacina);
    }
    const cy = stegni(gy * 0.62, -0.75, 0.75) * budno + g.y + ljut * 0.07 * Math.sin(t * 7.5) * glatko(0.35, 0.8, Math.sin(t * 0.9));
    const cx = stegni(gx * 0.55, -0.4, 0.42) * budno + g.x + o.glavaNaprijed + S * 0.52 + ljut * 0.1 + dos * 0.05 - vedro * 0.03;
    const kima = this.klimanje > 0 ? Math.sin(this.klimanje * 11) * 0.13 * Math.min(1, this.klimanje) : 0;
    this.gl.y += (cy - this.gl.y) * prati(5.5);
    this.gl.x += (cx - this.gl.x) * prati(S > 0.3 && this.san ? 1.6 : 6);
    this.gl.z += (g.z + S * 0.16 + dos * 0.13 * (o.sjeme % 2 ? 1 : -1) + vedro * 0.045 * Math.sin(t * 0.8) + Math.sin(t * 0.55) * 0.02 - this.gl.z) * prati(5);
    const glava = k[K.glava]!;
    const pr = this.prica > 0 ? Math.min(1, this.prica * 3) : 0;
    glava.rotation.set(
      this.gl.x + kima + pr * Math.sin(t * 5.3) * 0.035 - this.iznenadjenje * 0.1, this.gl.y + pr * Math.sin(t * 2.3) * 0.06,
      this.gl.z + pr * Math.sin(t * 3.1) * 0.03 + h * Math.sin(kor) * 0.02, 'YXZ',
    );
    // Glava stoji na vratu i prati nagib grudi.
    L.set(0, 3.25, 0.06).applyQuaternion(grudi.quaternion).add(grudi.position);
    N.set(0, 1.1 + S * -0.05, 0.05).applyEuler(E.set(glava.rotation.x * 0.55 + this.tj.x, 0, glava.rotation.z * 0.6 + this.tj.z));
    glava.position.copy(L).add(N);
    const vrat = k[K.vrat]!;
    vrat.position.set(0, 2.55, 0.02).applyQuaternion(grudi.quaternion).add(grudi.position);
    vrat.rotation.set(this.tj.x + glava.rotation.x * 0.45, 0, this.tj.z + glava.rotation.z * 0.5);

    /* oči */
    this.okoSat -= dt;
    if (this.okoSat <= 0) {
      this.okoSat = 0.35 + this.slucaj() * 1.5;
      this.okoN.y = (this.slucaj() - 0.5) * 0.1;
      this.okoN.x = (this.slucaj() - 0.5) * 0.07;
    }
    const oy = stegni(gy - this.gl.y, -0.5, 0.5) + this.okoN.y;
    const ox = stegni(gx + o.glavaNaprijed * 0 - (this.gl.x - o.glavaNaprijed), -0.3, 0.42) + this.okoN.x;
    this.okoC.y += (oy - this.okoC.y) * prati(22);
    this.okoC.x += (ox - this.okoC.x) * prati(22);
    this.trep -= dt;
    if (this.trep < -0.16) this.trep = 1.3 + this.slucaj() * 3.6;
    const zatv = this.trep < 0 ? Math.sin((-this.trep / 0.16) * Math.PI) : 0;
    this.trepni = zatv;
    const smijeh = stegni(o.osmijeh + (this.volja_ - 0.55) * 1.5 + vedro * 0.35 + this.veselje * 0.9 + iz.osmijeh - ljut * 0.6 - dos * 0.25, -1, 1) * (1 - S * 0.8);
    const sir = this.iznenadjenje * 0.32 + this.kapciDodatak - ljut * 0.13 - dos * 0.2 + vedro * 0.05 - Math.max(0, smijeh) * 0.05;
    const otv = mix(mix(o.kapci + sir - this.okoC.x * 0.36, -0.4, this.trepni), -0.42, glatko(0.15, 0.75, S));
    for (const s of STRANE) {
      const lijevo = s < 0;
      const oko = k[lijevo ? K.okoL : K.okoD]!;
      oko.rotation.set(this.okoC.x, this.okoC.y - s * 0.03, 0, 'YXZ');
      k[lijevo ? K.kapakL : K.kapakD]!.rotation.set(-otv, 0, s * (-0.07 + 0.2 * ljut - 0.07 * dos));
      k[lijevo ? K.donjiL : K.donjiD]!.rotation.set(0.42 - Math.max(0, smijeh) * 0.16 - ljut * 0.1 - this.trepni * 0.08 + this.iznenadjenje * 0.08 + S * -0.1, 0, s * 0.05);
      const ob = k[lijevo ? K.obrvaL : K.obrvaD]!;
      ob.position.y = o.obrva.y + this.iznenadjenje * 0.12 + iz.visina * 0.1 + Math.max(0, smijeh) * 0.02 - ljut * 0.085 + vedro * 0.05 - dos * 0.015 - this.trepni * 0.012 + S * 0.02;
      ob.rotation.z = s * (o.obrveNagib * (1 - vedro) - vedro * 0.17 + ljut * 0.52 + iz.obrve - S * 0.1 - dos * 0.2 - Math.max(0, -smijeh) * (1 - ljut) * 0.14);
    }

    /* usta */
    const slog = pr * (0.5 + 0.5 * Math.sin(t * 17)) * (0.55 + 0.45 * Math.sin(t * 6.1 + 1));
    const zijev = S * (0.35 + 0.25 * Math.sin(t * 1.05));
    // Ljut gunđa sebi u bradu.
    const gundja = ljut * (0.12 + 0.2 * Math.max(0, Math.sin(t * 13) * Math.sin(t * 2.1 + 1)));
    const otvori = stegni(slog * 0.7 + gundja + vedro * 0.1 + zijev * 0.35 + this.iznenadjenje * 0.6 + iz.usta + Math.max(0, smijeh - 0.25) * o.zubi + this.veselje * 0.35);
    k[K.usna]!.position.set(0, -0.17 * otvori, -0.03 * otvori);
    for (const s of STRANE) {
      const u = k[s < 0 ? K.ustaL : K.ustaD]!;
      const gor = smijeh > 0 ? smijeh * 0.105 : smijeh * 0.1;
      u.position.set(s * (Math.max(0, smijeh) * 0.05 - this.iznenadjenje * 0.05 - slog * 0.035 - ljut * 0.03) + dos * 0.03, gor - otvori * 0.04, -Math.max(0, smijeh) * 0.05);
    }

    /* ruke */
    for (const r of this.ruke) this.rijesiRuku(r, dt, kor, h);
  }

  private rijesiRuku(r: Ruka, dt: number, kor: number, hod: number) {
    const { kosti: k, o } = this;
    const h = o.nosi?.[r.s < 0 ? 0 : 1] ? 0 : hod;
    const c = r.cilj;
    const f = 1 - Math.exp(-r.k * dt);
    r.p.lerp(c.p, f);
    r.q.slerp(c.q, f);
    r.lakat.lerp(c.lakat, f);
    r.kaz += (c.kaz - r.kaz) * f;
    r.prst += (c.prst - r.prst) * f;
    const lijevo = r.s < 0;
    const grudi = k[K.grudi]!;
    // Rame ide s grudima, šaka stoji gdje je zadato.
    const S = X.set(r.s * o.rameX, RUKA.y, RUKA.z).applyQuaternion(grudi.quaternion).add(grudi.position);
    const T = D.copy(r.p).add(r.pomak);
    if (h > 0.01) {
      T.lerp(L.set(r.s * (o.rameX + 0.2), -1.0 - o.spusti, 0.2 + Math.sin(kor + (lijevo ? 0 : Math.PI)) * 0.55), h);
    }

    const smjer = T.sub(S);
    let d = smjer.length();
    const maks = RUKA.nad + RUKA.pod - 0.01;
    smjer.divideScalar(d);
    if (d > maks) d = maks;
    if (d < 0.35) d = 0.35;
    const ca = stegni((RUKA.nad * RUKA.nad + d * d - RUKA.pod * RUKA.pod) / (2 * RUKA.nad * d), -1, 1);
    const sa = Math.sqrt(1 - ca * ca);
    const P = L.copy(r.lakat).addScaledVector(smjer, -r.lakat.dot(smjer)).normalize();
    // lakat = rame + nad · (smjer·cosα + P·sinα)
    const nad = k[lijevo ? K.nadlakticaL : K.nadlakticaD]!;
    const pod = k[lijevo ? K.podlakticaL : K.podlakticaD]!;
    const saka = k[lijevo ? K.sakaL : K.sakaD]!;
    nad.position.copy(S);
    const osa = Z.crossVectors(smjer, P).normalize();
    const sx = S.x, sy = S.y, sz = S.z;
    const ex = sx + RUKA.nad * (smjer.x * ca + P.x * sa);
    const ey = sy + RUKA.nad * (smjer.y * ca + P.y * sa);
    const ez = sz + RUKA.nad * (smjer.z * ca + P.z * sa);
    const wx = sx + smjer.x * d, wy = sy + smjer.y * d, wz = sz + smjer.z * d;
    const ax = osa.x, ay = osa.y, az = osa.z;

    okreniKost(nad, ax, ay, az, sx, sy, sz, ex, ey, ez);
    pod.position.set(ex, ey, ez);
    okreniKost(pod, ax, ay, az, ex, ey, ez, wx, wy, wz);
    saka.position.set(wx, wy, wz);
    saka.quaternion.copy(r.q);
    if (r.uvrni) saka.quaternion.multiply(Q.setFromAxisAngle(Y.set(1, 0, 0), r.uvrni));
    if (h > 0.01) saka.quaternion.slerp(pod.quaternion, h);
    k[lijevo ? K.kaziprstL : K.kaziprstD]!.rotation.x = r.kaz;
    k[lijevo ? K.prstiL : K.prstiD]!.rotation.x = r.prst;
  }

  unisti() {
    this.skelet.dispose();
  }
}
