import * as THREE from 'three';
import { RASPORED, type MjestoId } from '../../ugovor';
import type { Gradnja, Oblik } from '../gradnja';
import { GREDA, visiSGrede } from '../prostor/zavicaj';
import { Predmet, type CrtajDio, type Okolnosti } from './lutka';
import { kafaU, type Kafa } from './zivo';

/** Ono što se u sobi miče zbog vjetra i pečata ili svijetli po danu, a nije pravilo mjesta. */

const PI = Math.PI;
const { PROZOR: P } = RASPORED;

/** Paprike, pojas, smokve, korpa ili fenjer: njišu se na propuhu i trznu kad pečat udari. */
class Visi extends Predmet {
  readonly dijelovi: readonly CrtajDio[];
  private njih = 0;
  private v = 0;
  private naprijed = 0;
  private vn = 0;

  constructor(mjesto: Exclude<MjestoId, 'vares'>, nivo: number) {
    super();
    this.dijelovi = [(g) => g.na(-GREDA.x, -GREDA.y, -GREDA.z, 0, () => visiSGrede(g, mjesto, nivo))];
  }

  crtaj(dt: number, t: number, { vjetar, udarac }: Okolnosti) {
    const d = Math.min(dt, 0.05);
    // Zapuh nije ravnomjeran: dva talasa različite dužine.
    const nalet = vjetar * vjetar * (0.6 + 0.4 * Math.sin(t * 0.9) * Math.sin(t * 2.3 + 1));
    this.v += (-this.njih * 14 - this.v * 0.9 + nalet * 3.4 + udarac * 9 * (Math.random() - 0.35)) * d;
    this.njih += this.v * d;
    this.vn += (-this.naprijed * 14 - this.vn * 1.1 + nalet * 1.6 * Math.sin(t * 1.7)) * d;
    this.naprijed += this.vn * d;
    this.postavi(0, GREDA.x, GREDA.y, GREDA.z, this.naprijed, Math.sin(t * 0.6) * (0.05 + vjetar * 0.25), this.njih + Math.sin(t * 1.1) * 0.012);
  }
}

/** Isječak luka: od poluprečnika `r0` do `r1`, od ugla `u0` do `u1`, licem prema sobi. */
function isjecak(r0: number, r1: number, u0: number, u1: number, n = 4): Oblik {
  const p: number[] = [];
  const i: number[] = [];
  for (let k = 0; k <= n; k++) {
    const u = u0 + ((u1 - u0) * k) / n;
    p.push(Math.cos(u) * r0, Math.sin(u) * r0, 0, Math.cos(u) * r1, Math.sin(u) * r1, 0);
    if (k) i.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2 - 1, k * 2 + 1, k * 2);
  }
  const m = p.length / 3;
  const o: Oblik = { p: new Float32Array(p), n: new Float32Array(p.length), u: new Float32Array(m * 2), i: new Uint32Array(i) };
  for (let k = 0; k < m; k++) o.n[k * 3 + 2] = 1;
  return o;
}

const STAKLA = ['#c2371f', '#e2951c', '#1f8a86', '#2a5fa8', '#d8b32c', '#2f8a4c', '#a32a5c'] as const;

/** Vitraž u lukovima sarajevskog prozora: danju gori, a noću ga jedva obasja ulica. */
class Vitraz extends Predmet {
  readonly dijelovi: readonly CrtajDio[] = [
    (g: Gradnja) => {
      const w = P.x1 - P.x0;
      const a = w / 4;
      const y = P.y1 - a;
      const polje = (x: number, r0: number, r1: number, u0: number, u1: number, boja: string) =>
        g.stavi('svijetli', isjecak(r0, r1, u0, u1), x, y, 0, { boja, tama: 0 });
      for (const s of [-1, 1]) {
        const x = (P.x0 + P.x1) / 2 + s * a;
        const u = [0, 0.52, 1.05, PI / 2, PI - 1.05, PI - 0.52, PI];
        for (let k = 0; k < 6; k++) {
          const [u0, u1] = [u[k]!, u[k + 1]!];
          const um = (u0 + u1) / 2;
          polje(x, 0.7, 1.28, u0, u1, STAKLA[(k * 2 + (s > 0 ? 1 : 0)) % 7]!);
          polje(x, 1.28, a, u0, um, STAKLA[(k * 3 + 2) % 7]!);
          polje(x, 1.28, a, um, u1, STAKLA[(k * 3 + 4) % 7]!);
        }
        polje(x, 0, 0.7, 0, PI, '#e9c25a');
      }
    },
  ];
  private b = new THREE.Color(-1, 0, 0);
  private b2 = new THREE.Color();

  crtaj(_dt: number, _t: number, { dan }: Okolnosti) {
    this.postavi(0, 0, 0, P.z + 0.1);
    // Ulična lampa ga malo osvijetli i noću.
    const b = this.b2.copy(dan).multiplyScalar(1.05).add(NOCU);
    if (Math.abs(b.r - this.b.r) + Math.abs(b.g - this.b.g) + Math.abs(b.b - this.b.b) > 0.03) this.boja(0, this.b.copy(b));
  }
}
const NOCU = new THREE.Color(0.16, 0.12, 0.08);

/** Površina kafe u fildžanu: zadrhti na svaki udarac pečata. */
class Kafica extends Predmet {
  readonly dijelovi: readonly CrtajDio[] = [(g) => g.stavi('sjaj', isjecak(0, 0.325, 0, PI * 2, 20), 0, 0, 0, { boja: '#2c1409', rx: -PI / 2, tama: 0, baca: false })];
  private trzaj = 0;

  constructor(private k: Kafa) {
    super();
  }

  crtaj(dt: number, t: number, { udarac }: Okolnosti) {
    const { x, y, z, v } = this.k;
    if (udarac) this.trzaj = 1;
    const q = (this.trzaj = Math.max(0, this.trzaj - dt * 2.4));
    this.postavi(0, x, y + 0.45 * v + Math.sin(t * 58) * 0.016 * q, z, Math.sin(t * 47) * 0.07 * q, 0, Math.cos(t * 41) * 0.07 * q, v);
  }
}

export function mjesni(mjesto: MjestoId, nivo: number): Predmet[] {
  // U vareškom podrumu nema kafe.
  if (mjesto === 'vares') return nivo ? [new Kafica(kafaU(mjesto))] : [];
  const svuda = [new Kafica(kafaU(mjesto)), new Visi(mjesto, nivo)];
  return mjesto === 'sarajevo' ? [...svuda, new Vitraz()] : svuda;
}
