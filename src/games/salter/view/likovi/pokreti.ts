import * as THREE from 'three';
import { K } from './kosti';
import { glatko } from './modelar';
import { poza, type Poza, type Strana, type Zivot } from './zivot';

/** Zajednički pokreti: čekanje pred šalterom, pisanje, pogled u posao. */

export type Navika = 'nista' | 'sat' | 'uzdah' | 'bubnja' | 'osvrt';

/**
 * Stranka koja čeka. Što je nestrpljivija, to češće gleda na sat, uzdiše i bubnja prstima.
 * `ruka` je slobodna šaka na pultu (ili 0 ako su obje zauzete); `mirna` je njena poza.
 */
export function cekanje(z: Zivot, ruka: Strana | 0, mirna: Poza | null, navike: readonly Navika[] = ['sat', 'uzdah', 'bubnja', 'osvrt']) {
  const sat = ruka ? poza(ruka, [0.45, 2.15, 1.55], [-0.95, 0.12, 0.25], [0.15, 0.75, -0.7], 0.5, 0.55, [0.9, -0.5, 0.2]) : null;
  // Dosada: obraz na dlanu, lakat na pultu. Ljutnja: šaka lupa o pult.
  const obraz = ruka ? poza(ruka, [0.88, 3.1, 0.86], [-0.28, 0.9, -0.2], [0.95, 0.12, 0.35], 0.55, 0.7, [0.75, -0.8, 0.35]) : null;
  const saka = ruka ? poza(ruka, [1.02, 0.36, 1.5], [-0.2, -0.08, 1], [0.92, 0.38, 0.05], 1.4, 1.45, [0.95, -0.35, 0]) : null;
  let sada: Navika = 'nista';
  let ostalo = 2.5 + z.slucaj() * 2;
  let traje = 1;
  return (dt: number): Navika => {
    ostalo -= dt;
    const v = z.volja;
    if (ostalo <= 0) {
      if (sada !== 'nista' || v > 0.72) {
        sada = 'nista';
        ostalo = 1.2 + v * 4 + z.slucaj() * 2;
      } else {
        sada = navike[Math.floor(z.slucaj() * navike.length)]!;
        if ((sada === 'sat' || sada === 'bubnja') && !ruka) sada = 'uzdah';
        ostalo = sada === 'uzdah' ? 1.7 : sada === 'sat' ? 2.3 : 2.8;
      }
      traje = ostalo;
    }
    const k = 1 - ostalo / traje;
    const luk = Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
    if (ruka && mirna) {
      if (z.ljut > 0.45) {
        const u = (z.t % 2.3) / 2.3;
        const zamah = u < 0.5 ? Math.abs(Math.sin(u * Math.PI * 6)) : 0;
        z.ruka(ruka, saka!, 11).pomak.y = zamah * 0.55 * z.ljut;
        if (u < 0.5) z.tijeloCilj.y = 0.05 * zamah;
        return sada;
      }
      if (z.dosada > 0.5 && sada !== 'sat') {
        z.ruka(ruka, obraz!, 5);
        z.uzGlavu(ruka);
        z.glavaCilj.z += -ruka * 0.1;
        return sada;
      }
      z.ruka(ruka, mirna);
    }
    if (sada === 'sat' && ruka && sat) {
      z.ruka(ruka, sat, 6);
      z.pogledPosla.y = ruka * 0.12;
      z.pogledPosla.x = 0.75;
      z.pogledPosla.jacina = glatko(0.05, 0.25, k) * glatko(1, 0.85, k);
      z.izraz.visina = -0.3;
      z.glavaCilj.x = 0.1;
    } else if (sada === 'uzdah') {
      // Udahne, pa se spusti i ispuhne.
      z.tijeloCilj.y = k < 0.4 ? 0.16 * glatko(0, 0.4, k) : -0.1 * glatko(0.4, 0.7, k);
      z.glavaCilj.x = k < 0.4 ? -0.12 : 0.1;
      z.glavaCilj.z = luk * 0.08;
      z.izraz.usta = k > 0.42 && k < 0.8 ? 0.35 : 0;
      z.izraz.osmijeh = -0.4 * luk;
      z.pogledPosla.x = k < 0.5 ? -0.45 : 0.2;
      z.pogledPosla.jacina = luk;
    } else if (sada === 'bubnja' && ruka) {
      const r = z.ruka(ruka, mirna!, 9);
      r.kaz = 0.05 - 0.35 * Math.max(0, Math.sin(z.t * 13));
      r.prst = 0.05 - 0.3 * Math.max(0, Math.sin(z.t * 13 - 1.6));
      z.glavaCilj.z = -ruka * 0.07;
    } else if (sada === 'osvrt') {
      z.pogledPosla.y = Math.sin(Math.PI * 2 * k) * 1.2;
      z.pogledPosla.x = -0.05;
      z.pogledPosla.jacina = luk;
    }
    return sada;
  };
}

/** Pogled u posao, s povremenim pogledom gore prema stranci. */
export function gledaPosao(z: Zivot, y: number, x: number, jacina = 1) {
  const gore = Math.sin(z.t * 0.63 + z.o.sjeme) > 0.82 ? 0.15 : 1;
  z.pogledPosla.y = y;
  z.pogledPosla.x = x;
  z.pogledPosla.jacina = jacina * gore;
}

/** Šaka s olovkom iznad papira. */
export const pisanje = (s: Strana, x = 0.42, z = 1.32) => poza(s, [x, 0.52, z], [-0.05, -0.42, 1], [0.42, 0.85, 0.35], 0.55, 0.85, [0.9, -0.5, -0.2]);

/** Pomak šake dok piše: sitna slova slijeva udesno, pa novi red. */
export function pisi(z: Zivot, s: Strana, brzina: number, sirina = 0.55) {
  const r = z.ruke[s < 0 ? 0 : 1];
  const red = (z.t * 0.42 * brzina) % 1;
  const nazad = red > 0.9;
  const x = nazad ? 1 - (red - 0.9) * 10 : red / 0.9;
  r.pomak.x = (x - 0.5) * sirina;
  r.pomak.y = nazad ? 0.09 : 0.012 * Math.abs(Math.sin(z.t * 23));
  r.pomak.z = nazad ? 0 : 0.035 * Math.sin(z.t * 21 * Math.max(0.5, brzina));
}

const A = new THREE.Vector3();
const B = new THREE.Quaternion();
const C = new THREE.Quaternion();
const NAGIB = new THREE.Euler();

/**
 * Predmet koji stoji na stolu, a ruka ga uzme i poslije vrati. Kost mu je odvojena od šake, pa isti
 * predmet može i stajati i biti u ruci. Uzme se tek kad je šaka blizu.
 */
export class Stvar {
  private drzi = 0;
  private readonly sto = new THREE.Vector3();
  private readonly stoQ = new THREE.Quaternion();
  private readonly uSaci = new THREE.Vector3();
  private readonly uSaciQ = new THREE.Quaternion();
  private readonly k: THREE.Bone;
  private readonly saka: THREE.Bone;

  /**
   * @param sto gdje stoji na stolu
   * @param uSaci mjesto u šaci (prsti su prema −y, dlan prema −z)
   * @param uspravno čaša i šoljica ostaju uspravne ma kako da je šaka okrenuta; `nagib` ih nagne
   */
  constructor(z: Zivot, kost: number, s: Strana, sto: THREE.Matrix4, uSaci: THREE.Matrix4, private readonly uspravno = false) {
    this.k = z.kosti[kost]!;
    this.saka = z.kosti[s < 0 ? K.sakaL : K.sakaD]!;
    z.grupa.add(this.k);
    sto.decompose(this.sto, this.stoQ, A);
    uSaci.decompose(this.uSaci, this.uSaciQ, A);
  }

  get uRuci() {
    return this.drzi > 0.5;
  }

  /** `nagib` = koliko je čaša nagnuta prema ustima, a olovka okrenuta na drugi kraj (rad). */
  zivi(uzmi: boolean, dt: number, nagib = 0) {
    const { k, saka } = this;
    if (this.uspravno) B.setFromEuler(NAGIB.set(-nagib, 0, 0));
    else {
      B.copy(saka.quaternion).multiply(this.uSaciQ);
      if (nagib) B.multiply(C.setFromEuler(NAGIB.set(0, 0, nagib)));
    }
    A.copy(this.uSaci).applyQuaternion(saka.quaternion).add(saka.position);
    const cilj = uzmi && (this.drzi > 0.5 || A.distanceToSquared(this.sto) < 1) ? 1 : 0;
    this.drzi += (cilj - this.drzi) * (1 - Math.exp(-(cilj ? 15 : 9) * dt));
    k.position.lerpVectors(this.sto, A, this.drzi);
    k.quaternion.slerpQuaternions(this.stoQ, B, this.drzi);
  }
}

/**
 * Otpije gutljaj: `c` = sekunde od početka, cijelo traje `SRK`. Vraća false kad je gotovo.
 * Čaša je u sredini šake, pa pozu uz usta i pozu uz sto zadaje onaj ko pije.
 */
export const SRK = 3.7;
export function srkne(z: Zivot, s: Strana, casa: Stvar, uzSto: Poza, uzUsta: Poza, c: number, dt: number): boolean {
  const pije = c >= 0 && c < SRK;
  const gore = c > 0.55 && c < 2.55;
  const guta = pije ? glatko(1.1, 1.5, c) * glatko(2.5, 2.1, c) : 0;
  casa.zivi(pije && c > 0.3 && c < 3.1, dt, 0.62 * guta);
  if (!pije) return false;
  z.ruka(s, gore ? uzUsta : uzSto, gore ? 6 : 7);
  if (gore) z.uzGlavu(s);
  z.glavaCilj.x = -0.13 * guta;
  z.kapciDodatak = -0.3 * guta;
  z.pogledPosla.x = 0.45;
  z.pogledPosla.y = s * 0.2;
  z.pogledPosla.jacina = c < 2.4 ? 0.8 * glatko(0, 0.3, c) : 0;
  return true;
}
