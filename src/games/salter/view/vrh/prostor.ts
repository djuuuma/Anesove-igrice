import * as THREE from 'three';
import type { FazaVrha, Lik, LiderId, LikId, Pogodak, Signal, Stanje, TackaScene } from '../../ugovor';
import type { Alat } from '../alat';
import type { Cestice } from '../cestice';
import type { Atlas } from '../gradnja';
import type { Grijanje } from '../grijanje';
import { pojeftiniSve } from '../jeftino';
import type { Kadar } from '../kamera';
import { komadiLika, napraviLika, SVI } from '../likovi';
import type { Materijali } from '../materijali';
import type { Komadi } from '../poslovi';
import { sjenaLika } from '../red';
import type { Hrpe } from '../sto/hrpe';
import type { Papiri } from '../sto/papir';
import type { Pecat } from '../sto/pecat';
import type { Lampa } from '../svjetlo';

/** Šta prostor vrha mandata dobije od scene. */
export interface OkoVrha {
  mat: Materijali;
  alat: Alat;
  cestice: Cestice;
  grijanje: Grijanje;
  papiri: Papiri;
  hrpe: Hrpe;
  pecat: Pecat;
  /** Mjesto otiska na papiru (u svijetu). */
  otisak: THREE.Vector3;
  /** Otisak s punom tintom na list koji leži. */
  svecaniPecat(): void;
}

/** Svjetla prostora bez prozora. Ista su kao u kancelariji (broj svjetala je dio svakog programa), samo drugdje stoje. */
export interface SvjetloProstora {
  kljucno: { boja: string; jacina: number; smjer: readonly [number, number, number] };
  nebo: { gore: string; dolje: string; jacina: number };
  lampa: Lampa;
  lice: { p: THREE.Vector3; c: THREE.Vector3; boja: string; jacina: number; ugao: number };
  /** Koliko se svijetla vidi u mesingu i laku. */
  odrazi: number;
}

/**
 * Prostor jedne faze vrha mandata. Napravi se unaprijed (`gradi`), a u jednom kadru zamijeni kancelariju
 * (`kancelarija` = false) ili joj doda svoje stvari.
 */
export interface ProstorVrha {
  readonly faza: FazaVrha;
  readonly grupa: THREE.Group;
  /** Kancelarija ostaje, a ovo je samo dodatak. */
  readonly kancelarija: boolean;
  /** Papir i pečat su naprijed. */
  readonly sto: boolean;
  /** `null` = kadar stola. */
  readonly kadar: Kadar | null;
  readonly svjetlo: SvjetloProstora | null;
  /** Samo u kancelariji: koliko televizor svijetli po sobi (0–1). */
  readonly sjaj?: number;
  /** Nešto se miče brzo, pa treba punih 60 kadrova. */
  readonly miceSe: boolean;
  gradi(): Komadi;
  /** Igrač je upravo ušao (`s.vrh` je već ova faza) ili izlazi. */
  udji(s: Stanje): void;
  izadji(): void;
  primijeni(s: Stanje): void;
  signal(s: Signal): void;
  crtaj(dt: number, t: number): void;
  /** Ono što je pod prstom, osim papira. */
  pogodak(r: THREE.Ray): Pogodak | null;
  /** Upiše tačku u svijetu; false = toga ovdje nema. */
  tacka(sta: TackaScene, v: THREE.Vector3): boolean;
  /** Samo pregovori: koga igrač gleda i koga je izabrao. */
  izabrani?(gleda: LiderId | null, lideri: readonly LiderId[]): void;
  unisti(): void;
}

/** Dok C ne napravi pravog lika, na njegovom mjestu sjedi neko u odijelu. */
const ZAMJENE: readonly LikId[] = ['celnik-vares', 'celnik-visoko', 'celnik-neum', 'celnik-trebinje', 'celnik-banja-luka', 'celnik-sarajevo'];

/** Lik spreman za prvi kadar: programi, slike i mreže su već na kartici. */
export function* dovedi(o: OkoVrha, id: LikId, n: number, puni: boolean): Generator<boolean | void, Lik> {
  const ko = SVI.includes(id) ? id : ZAMJENE[n % ZAMJENE.length]!;
  yield* komadiLika(ko, o.alat);
  const lik = napraviLika(ko, o.alat);
  let gotov = false;
  try {
    pojeftiniSve(lik.grupa);
    sjenaLika(lik.grupa, false);
    lik.detalj(puni);
    yield true;
    yield* o.grijanje.zagrij(lik.grupa) as Generator<boolean | void>;
    gotov = true;
  } finally {
    if (!gotov) lik.unisti();
  }
  return lik;
}

/** Ugasi mreže i sličice prostora; materijali su zajednički i ostaju. */
export function pocisti(mat: Materijali, grupa: THREE.Group, atlasi: readonly Atlas[]) {
  grupa.removeFromParent();
  grupa.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
  });
  for (const a of atlasi) mat.zaboravi(a);
}

export const glatko = (x: number) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};
export const izmedju = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
