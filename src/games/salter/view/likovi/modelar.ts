import * as THREE from 'three';

/**
 * Modelar lika: sve se crta u nekoliko velikih mreža (jedna po materijalu), a pokretni dijelovi su
 * kosti. Zato cijeli lik s glavom, kapcima, obrvama, ustima i prstima troši 4–8 poziva crtanja.
 * Boja, sjena u naborima i rumenilo su upisani u tačke.
 */
export type ImeMat =
  | 'koza' | 'tkanina' | 'pletivo' | 'leder' | 'sjaj' | 'kosa' | 'metal' | 'staklo' | 'papir' | 'uzorak' | 'uzorak2';

export interface Tocka { x: number; y: number; z: number }

/** Funkcija plohe: upiše tačku za (u, v) ∈ [0, 1]². */
export type Ploha = (u: number, v: number, o: Tocka) => void;
export type Bojar = (p: Tocka, n: Tocka, c: THREE.Color, u: number, v: number) => void;
/** Upiše do tri para [kost, težina]. */
export type Tezine = (p: Tocka, u: number, v: number, w: number[]) => void;

export interface OpisPlohe {
  boja: string;
  /** Mijenja osnovnu boju po tački (sjena, rumenilo, šare). */
  bojar?: Bojar;
  kost?: number | Tezine;
  /** u = 1 se spaja s u = 0 (bez vidljivog šava). */
  zatvoren?: boolean;
  /** Koliko se tekstura ponavlja po u i v. */
  uv?: readonly [number, number];
  m?: THREE.Matrix4;
  /** Obrni lice plohe. */
  okreni?: boolean;
  /** Trouglovi čije su sve tri tačke skrivene (npr. lobanja pod kosom) se ne prave. */
  skriveno?: (p: Tocka) => boolean;
  /** Dozvoljeno odstupanje u laganom modelu, u odnosu na uobičajeno (posebno po u i v); 0 = u laganom ga nema. */
  lako?: number | readonly [number, number];
}

/** Nizovi jednog materijala; rastu udvajanjem, a na kraju se odrežu na mjeru. */
class Dio {
  /** Broj tačaka i broj indeksa. */
  kom = 0;
  ind = 0;
  p = new Float32Array(0);
  n = new Float32Array(0);
  c = new Float32Array(0);
  uv = new Float32Array(0);
  k = new Uint8Array(0);
  t = new Float32Array(0);
  i = new Uint16Array(0);

  /** Mjesto za još `tacaka` i `indeksa`; vraća redni broj prve nove tačke. */
  dodaj(tacaka: number, indeksa: number): number {
    const od = this.kom;
    this.kom += tacaka;
    if (this.kom * 3 > this.p.length) {
      const v = Math.max(this.kom, 256, (this.p.length / 3) * 2);
      this.p = rasti(this.p, v * 3);
      this.n = rasti(this.n, v * 3);
      this.c = rasti(this.c, v * 3);
      this.uv = rasti(this.uv, v * 2);
      this.t = rasti(this.t, v * 4);
      const k = new Uint8Array(v * 4);
      k.set(this.k);
      this.k = k;
    }
    if (this.ind + indeksa > this.i.length) {
      const i = new Uint16Array(Math.max(this.ind + indeksa, 1024, this.i.length * 2));
      i.set(this.i);
      this.i = i;
    }
    return od;
  }

  lice(a: number, b: number, c: number) {
    this.i[this.ind++] = a;
    this.i[this.ind++] = b;
    this.i[this.ind++] = c;
  }
}
const rasti = (a: Float32Array<ArrayBuffer>, n: number) => {
  const b = new Float32Array(n);
  b.set(a);
  return b;
};

/** Gotova građa: nizovi se čuvaju, pa se isti lik drugi put napravi gotovo besplatno. */
export interface Gradja {
  mat: ImeMat;
  p: Float32Array;
  n: Float32Array;
  c: Float32Array;
  uv: Float32Array;
  k: Uint8Array;
  t: Float32Array;
  i: Uint16Array;
}

/* ───────────── lagani model ───────────── */

/**
 * Lagani model je ista ploha sa manje redova i stupaca: izbacuju se oni bez kojih se površina, boja,
 * osvjetljenje i savijanje oko kosti jedva mijenjaju. Preostale tačke su iste, pa je i lik isti.
 */
const ODSTUPANJE = 0.048;
/** Sitnije od ovoga (dm) se iz reda ne vidi. */
const SITNO = 0.1;
const TEZ_BOJE = 0.13;
const TEZ_NORMALE = 0.028;
const TEZ_KOSTI = 0.55;
/** Manje materijala, manje poziva: iz reda se ne razlikuju. */
const SPOJI: Readonly<Partial<Record<ImeMat, ImeMat>>> = { metal: 'sjaj', papir: 'tkanina' };
/** Ovi se spoje samo kad ih je malo (kragna, korice, kaiš); cijeli džemper i kožna jakna ostaju svoji. */
const SPOJI_MALO: readonly (readonly [ImeMat, ImeMat])[] = [['pletivo', 'tkanina'], ['leder', 'sjaj']];
/** Metal bez odsjaja okoline je tamniji od lakirane površine iste boje. */
const METAL = 0.7;
/** Površina (dm²) do koje je „malo“. */
const MALO = 12;

/** Redovi koji ostaju od 0…n. `greska(a, b)` = najveće odstupanje onoga između a i b. */
function proredi(n: number, najmanje: number, prag: number, greska: (a: number, b: number) => number): number[] {
  const l: number[] = [];
  const c: number[] = [];
  for (let i = 0; i <= n; i++) {
    l.push(i);
    c.push(i > 0 && i < n ? greska(i - 1, i + 1) : Infinity);
  }
  while (l.length > najmanje) {
    let k = 0;
    for (let i = 1; i < l.length - 1; i++) if (c[i]! < c[k]!) k = i;
    if (!(c[k]! <= prag)) break;
    l.splice(k, 1);
    c.splice(k, 1);
    if (k > 1) c[k - 1] = greska(l[k - 2]!, l[k]!);
    if (k < l.length - 1) c[k] = greska(l[k - 1]!, l[k + 1]!);
  }
  return l;
}

const boje = new Map<string, THREE.Color>();
export function bojaHex(hex: string): THREE.Color {
  let c = boje.get(hex);
  if (!c) boje.set(hex, (c = new THREE.Color(hex)));
  return c;
}

export class Modelar {
  private dijelovi = new Map<ImeMat, Dio>();
  private laki = new Map<ImeMat, Dio>();
  /**
   * Krojenje samo zapiše šta treba napraviti, a pravi se redom u `radi()`: tako se jedan lik može
   * podijeliti na više kadrova, i to usred iste plohe.
   */
  private red: (() => Generator<void, void> | void)[] = [];

  /** @param dno ispod ove visine trup se u laganom modelu ne pravi (radnike krije pult). */
  constructor(private dno = -Infinity) {}

  private dio(m: ImeMat, iz = this.dijelovi): Dio {
    let d = iz.get(m);
    if (!d) iz.set(m, (d = new Dio()));
    return d;
  }

  /** Upiše u lagani model prorijeđenu plohu koja je upravo dodata na kraj dijela `d` (od tačke `od`). */
  private lagano(mat: ImeMat, d: Dio, od: number, nu: number, nv: number, skriveno: Uint8Array | null, obrnuto: boolean, o: OpisPlohe) {
    const m = SPOJI[mat] ?? mat;
    const [mu, mv] = typeof o.lako === 'object' ? o.lako : [o.lako ?? 1, o.lako ?? 1];
    // Staklo naočala se izdaleka ne vidi, a traži svoj poziv.
    if (mat === 'staklo' || !mu) return;
    const s = nu + 1;
    const { p, n, c, k, t } = d;
    let velik = 0;
    for (let x = 0; x < 3; x++) {
      let a = Infinity, b = -Infinity;
      for (let i = od * 3 + x; i < d.kom * 3; i += 3) {
        if (p[i]! < a) a = p[i]!;
        if (p[i]! > b) b = p[i]!;
      }
      velik = Math.max(velik, b - a);
    }
    if (velik < SITNO * Math.min(1, mu)) return;
    /** Koliko tačka R odstupa od duži A–B: položaj, boja, normala i težina kosti. */
    const tocka = (A: number, B: number, R: number) => {
      const a = A * 3, b = B * 3, r = R * 3;
      const dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, dz = p[b + 2]! - p[a + 2]!;
      const l = dx * dx + dy * dy + dz * dz;
      const f = l > 1e-9 ? stegni(((p[r]! - p[a]!) * dx + (p[r + 1]! - p[a + 1]!) * dy + (p[r + 2]! - p[a + 2]!) * dz) / l) : 0.5;
      let e = 0, bo = 0, no = 0;
      for (let x = 0; x < 3; x++) {
        const q = p[r + x]! - mix(p[a + x]!, p[b + x]!, f);
        const w = c[r + x]! - mix(c[a + x]!, c[b + x]!, f);
        const z = n[r + x]! - mix(n[a + x]!, n[b + x]!, f);
        e += q * q;
        bo += w * w;
        no += z * z;
      }
      let ko = 0;
      if (typeof o.kost === 'function')
        for (let x = 0; x < 3; x++) {
          const g = k[R * 4 + x]!;
          let wa = 0, wb = 0, wr = 0;
          for (let y = 0; y < 3; y++) {
            if (k[A * 4 + y] === g) wa += t[A * 4 + y]!;
            if (k[B * 4 + y] === g) wb += t[B * 4 + y]!;
            if (k[R * 4 + y] === g) wr += t[R * 4 + y]!;
          }
          ko = Math.max(ko, Math.abs(wr - mix(wa, wb, f)));
        }
      return Math.sqrt(e) + Math.min(1, Math.sqrt(bo)) * TEZ_BOJE + Math.sqrt(no) * TEZ_NORMALE + ko * TEZ_KOSTI;
    };
    const najveca = (a: number, b: number, duz: number, prag: number, ind: (i: number, j: number) => number) => {
      let e = 0;
      for (let r = a + 1; r < b; r++)
        for (let j = 0; j <= duz; j++) {
          e = Math.max(e, tocka(ind(a, j), ind(b, j), ind(r, j)));
          if (e > prag) return e;
        }
      return e;
    };
    const pu = ODSTUPANJE * mu, pv = ODSTUPANJE * mv;
    const redovi = proredi(nv, 2, pv, (a, b) => najveca(a, b, nu, pv, (r, i) => od + r * s + i));
    const stupci = proredi(nu, o.zatvoren ? 4 : 2, pu, (a, b) => najveca(a, b, nv, pu, (r, j) => od + j * s + r));
    const e = this.dio(m, this.laki);
    const w = stupci.length;
    const od2 = e.dodaj(redovi.length * w, (redovi.length - 1) * (w - 1) * 6);
    const kc = mat === 'metal' ? METAL : 1;
    let b = od2;
    for (const j of redovi)
      for (const i of stupci) {
        const a = od + j * s + i;
        for (let x = 0; x < 3; x++) {
          e.p[b * 3 + x] = p[a * 3 + x]!;
          e.n[b * 3 + x] = n[a * 3 + x]!;
          e.c[b * 3 + x] = c[a * 3 + x]! * kc;
        }
        e.uv[b * 2] = d.uv[a * 2]!;
        e.uv[b * 2 + 1] = d.uv[a * 2 + 1]!;
        for (let x = 0; x < 4; x++) {
          e.k[b * 4 + x] = k[a * 4 + x]!;
          e.t[b * 4 + x] = t[a * 4 + x]!;
        }
        b++;
      }
    const kriv = o.kost === 1 && this.dno > -Infinity;
    /** Cijelo polje je pokriveno (kosom, pultom), a ne samo njegovi uglovi. */
    const pokriveno = (j: number, i: number) => {
      if (kriv && Math.max(p[(od + redovi[j]! * s + stupci[i]!) * 3 + 1]!, p[(od + redovi[j + 1]! * s + stupci[i]!) * 3 + 1]!) < this.dno) return true;
      if (!skriveno) return false;
      for (let y = redovi[j]!; y <= redovi[j + 1]!; y++)
        for (let x = stupci[i]!; x <= stupci[i + 1]!; x++) if (!skriveno[y * s + x]) return false;
      return true;
    };
    const lice = (A: number, B: number, C: number) => {
      const a = (od2 + A) * 3, b = (od2 + B) * 3, q = (od2 + C) * 3;
      const ux = e.p[b]! - e.p[a]!, uy = e.p[b + 1]! - e.p[a + 1]!, uz = e.p[b + 2]! - e.p[a + 2]!;
      const vx = e.p[q]! - e.p[a]!, vy = e.p[q + 1]! - e.p[a + 1]!, vz = e.p[q + 2]! - e.p[a + 2]!;
      if ((uy * vz - uz * vy) ** 2 + (uz * vx - ux * vz) ** 2 + (ux * vy - uy * vx) ** 2 > 1e-14) e.lice(od2 + A, od2 + B, od2 + C);
    };
    for (let j = 0; j < redovi.length - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        if (pokriveno(j, i)) continue;
        const A = j * w + i, B = A + 1, C = A + w, D = C + 1;
        if (obrnuto) {
          lice(A, C, B);
          lice(B, C, D);
        } else {
          lice(A, B, C);
          lice(B, D, C);
        }
      }
  }

  /** Mreža nu × nv kroz `f`; normale su glatke, a polovi i šav uredni. */
  ploha(mat: ImeMat, nu: number, nv: number, f: Ploha, o: OpisPlohe) {
    this.red.push(() => this.napraviPlohu(mat, nu, nv, f, o));
  }

  private *napraviPlohu(mat: ImeMat, nu: number, nv: number, f: Ploha, o: OpisPlohe): Generator<void, void> {
    const d = this.dio(mat);
    const s = nu + 1;
    const broj = s * (nv + 1);
    const od = d.dodaj(broj, nu * nv * 6);
    const P = new Float64Array(broj * 3);
    const N = new Float64Array(broj * 3);
    const q: Tocka = { x: 0, y: 0, z: 0 };
    const e = o.m?.elements;
    for (let j = 0, a = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++, a += 3) {
        f(i / nu, j / nv, q);
        if (e) {
          P[a] = e[0]! * q.x + e[4]! * q.y + e[8]! * q.z + e[12]!;
          P[a + 1] = e[1]! * q.x + e[5]! * q.y + e[9]! * q.z + e[13]!;
          P[a + 2] = e[2]! * q.x + e[6]! * q.y + e[10]! * q.z + e[14]!;
        } else {
          P[a] = q.x;
          P[a + 1] = q.y;
          P[a + 2] = q.z;
        }
      }
      yield;
    }
    let skriveno: Uint8Array | null = null;
    if (o.skriveno) {
      skriveno = new Uint8Array(broj);
      for (let i = 0; i < broj; i++) {
        q.x = P[i * 3]!;
        q.y = P[i * 3 + 1]!;
        q.z = P[i * 3 + 2]!;
        skriveno[i] = o.skriveno(q) ? 1 : 0;
      }
    }
    const obrnuto = !!o.okreni !== (!!o.m && o.m.determinant() < 0);
    const lice = (A: number, B: number, C: number) => {
      const a = A * 3;
      const b = B * 3;
      const c = C * 3;
      const ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!;
      const vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * nx + ny * ny + nz * nz < 1e-16) return;
      for (const w of [a, b, c]) {
        N[w]! += nx;
        N[w + 1]! += ny;
        N[w + 2]! += nz;
      }
      if (skriveno && skriveno[A] && skriveno[B] && skriveno[C]) return;
      d.lice(od + A, od + B, od + C);
    };
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const A = j * s + i;
        const B = A + 1;
        const C = A + s;
        const D = C + 1;
        if (obrnuto) {
          lice(A, C, B);
          lice(B, C, D);
        } else {
          lice(A, B, C);
          lice(B, D, C);
        }
      }
    const spoji = (A: number, B: number) => {
      for (let k = 0; k < 3; k++) N[A * 3 + k] = N[B * 3 + k] = N[A * 3 + k]! + N[B * 3 + k]!;
    };
    if (o.zatvoren) for (let j = 0; j <= nv; j++) spoji(j * s, j * s + nu);
    for (const red of [0, nv]) {
      const a = red * s * 3;
      const b = a + Math.floor(nu / 2) * 3;
      const c = a + Math.floor(nu / 4) * 3;
      const isti = Math.abs(P[a]! - P[b]!) + Math.abs(P[a + 1]! - P[b + 1]!) + Math.abs(P[a + 2]! - P[b + 2]!)
        + Math.abs(P[a]! - P[c]!) + Math.abs(P[a + 1]! - P[c + 1]!) + Math.abs(P[a + 2]! - P[c + 2]!);
      if (isti > 1e-5) continue;
      let x = 0, y = 0, z = 0;
      for (let i = 0; i <= nu; i++) {
        x += N[a + i * 3]!;
        y += N[a + i * 3 + 1]!;
        z += N[a + i * 3 + 2]!;
      }
      for (let i = 0; i <= nu; i++) {
        N[a + i * 3] = x;
        N[a + i * 3 + 1] = y;
        N[a + i * 3 + 2] = z;
      }
    }
    const osnova = bojaHex(o.boja);
    const c = new THREE.Color();
    const n: Tocka = { x: 0, y: 0, z: 0 };
    const w: number[] = [0, 1, 0, 0, 0, 0];
    const [su, sv] = o.uv ?? [1, 1];
    for (let j = 0, a = 0, r = od; j <= nv; j++) {
      for (let i = 0; i <= nu; i++, a += 3, r++) {
        const l = Math.hypot(N[a]!, N[a + 1]!, N[a + 2]!) || 1;
        q.x = P[a]!;
        q.y = P[a + 1]!;
        q.z = P[a + 2]!;
        n.x = N[a]! / l;
        n.y = N[a + 1]! / l;
        n.z = N[a + 2]! / l;
        c.copy(osnova);
        o.bojar?.(q, n, c, i / nu, j / nv);
        d.p[r * 3] = q.x;
        d.p[r * 3 + 1] = q.y;
        d.p[r * 3 + 2] = q.z;
        d.n[r * 3] = n.x;
        d.n[r * 3 + 1] = n.y;
        d.n[r * 3 + 2] = n.z;
        d.c[r * 3] = c.r;
        d.c[r * 3 + 1] = c.g;
        d.c[r * 3 + 2] = c.b;
        d.uv[r * 2] = (i / nu) * su;
        d.uv[r * 2 + 1] = (j / nv) * sv;
        if (typeof o.kost === 'function') {
          w[0] = w[2] = w[4] = 0;
          w[1] = 1;
          w[3] = w[5] = 0;
          o.kost(q, i / nu, j / nv, w);
          for (let x = 0; x < 3; x++) {
            d.k[r * 4 + x] = w[x * 2]!;
            d.t[r * 4 + x] = w[x * 2 + 1]!;
          }
        } else {
          d.k[r * 4] = o.kost ?? 0;
          d.t[r * 4] = 1;
        }
      }
      yield;
    }
    this.lagano(mat, d, od, nu, nv, skriveno, obrnuto, o);
  }

  /** Elipsoid oko (x, y, z). `na`, `do`: isječak po visini (0 = vrh, 1 = dno). */
  elipsoid(
    mat: ImeMat, x: number, y: number, z: number, rx: number, ry: number, rz: number, nu: number, nv: number,
    o: OpisPlohe, od = 0, doo = 1,
  ) {
    this.ploha(mat, nu, nv, (u, v, q) => {
      const a = u * Math.PI * 2;
      const b = (od + (doo - od) * v) * Math.PI;
      q.x = x + Math.sin(b) * Math.cos(a) * rx;
      q.y = y + Math.cos(b) * ry;
      q.z = z + Math.sin(b) * Math.sin(a) * rz;
    }, { ...o, zatvoren: true });
  }

  /** Obrtno tijelo oko y: profil [poluprečnik, visina] odozgo prema dolje. */
  tokareno(mat: ImeMat, profil: readonly (readonly [number, number])[], nu: number, o: OpisPlohe) {
    const nv = profil.length - 1;
    this.ploha(mat, nu, nv, (u, v, q) => {
      const p = profil[Math.round(v * nv)]!;
      const a = u * Math.PI * 2;
      q.x = Math.cos(a) * p[0];
      q.y = p[1];
      q.z = Math.sin(a) * p[0];
    }, { ...o, zatvoren: true });
  }

  /**
   * Cijev kroz tačke (Catmull–Rom). `r` je broj ili funkcija dužine 0–1; `spljosti` = [širina, debljina]
   * presjeka, gdje je širina okomita na `gore`.
   */
  cijev(
    mat: ImeMat, tacke: readonly (readonly [number, number, number])[], r: number | ((t: number) => number),
    duz: number, krug: number, o: OpisPlohe, spljosti: readonly [number, number] = [1, 1], gore: readonly [number, number, number] = [0, 1, 0],
    /** Zaobljen kraj (prsti, drške): zadnja dva reda se skupe u kupolu. */
    kupola = false,
  ) {
    const kr = Kriva.kroz(tacke);
    const t: Tocka = { x: 0, y: 0, z: 0 };
    const s: Tocka = { x: 0, y: 0, z: 0 };
    let red = -1;
    let ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0, R = 0;
    this.ploha(mat, krug, duz, (u, v, q) => {
      if (v !== red) {
        red = v;
        let k = v;
        let suzi = 1;
        if (kupola) {
          const c = 1 - 2 / duz;
          k = v <= c ? (v / c) * 0.88 : 0.88 + 0.12 * Math.sin(((v - c) / (1 - c)) * Math.PI * 0.5);
          suzi = k <= 0.88 ? 1 : Math.sqrt(Math.max(0, 1 - ((k - 0.88) / 0.12) ** 2));
        }
        kr.tacka(k, t);
        kr.smjer(k, s);
        // a = gore × smjer, b = smjer × a
        ax = gore[1] * s.z - gore[2] * s.y;
        ay = gore[2] * s.x - gore[0] * s.z;
        az = gore[0] * s.y - gore[1] * s.x;
        let l = Math.hypot(ax, ay, az);
        if (l < 1e-4) {
          ax = s.y;
          ay = -s.x;
          az = 0;
          l = Math.hypot(ax, ay) || ((ax = 1), 1);
        }
        ax /= l;
        ay /= l;
        az /= l;
        bx = s.y * az - s.z * ay;
        by = s.z * ax - s.x * az;
        bz = s.x * ay - s.y * ax;
        R = (typeof r === 'number' ? r : r(k)) * suzi;
      }
      const a = u * Math.PI * 2;
      const ca = Math.cos(a) * R * spljosti[0];
      const sa = Math.sin(a) * R * spljosti[1];
      q.x = t.x + ax * ca + bx * sa;
      q.y = t.y + ay * ca + by * sa;
      q.z = t.z + az * ca + bz * sa;
    }, { ...o, zatvoren: true });
  }

  /** Prsten (torus) u ravni xy, u lokalnim koordinatama matrice `m`. */
  prsten(mat: ImeMat, r: number, debljina: number, duz: number, krug: number, o: OpisPlohe, rx = 1, ry = 1) {
    this.ploha(mat, krug, duz, (u, v, q) => {
      const a = v * Math.PI * 2;
      const b = u * Math.PI * 2;
      const R = r + Math.cos(b) * debljina;
      q.x = Math.cos(a) * R * rx;
      q.y = Math.sin(a) * R * ry;
      q.z = -Math.sin(b) * debljina;
    }, { ...o, zatvoren: true });
  }

  /** Kutija zakošenih ivica (44 trougla), sredina u ishodištu matrice. */
  kvadar(mat: ImeMat, w: number, h: number, dub: number, r: number, o: OpisPlohe) {
    this.red.push(() => this.napraviKvadar(mat, w, h, dub, r, o));
  }

  private napraviKvadar(mat: ImeMat, w: number, h: number, dub: number, r: number, o: OpisPlohe) {
    const d = this.dio(mat);
    const od = d.dodaj(24, 44 * 3);
    let e = od;
    const W = w / 2, H = h / 2, D = dub / 2;
    const R = Math.min(r, W, H, D);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    const nm = o.m ? new THREE.Matrix3().getNormalMatrix(o.m) : null;
    const c = new THREE.Color();
    // 8 uglova × 3 tačke; na svakoj je jedna osa puna, a druge dvije uvučene.
    const idx = (sx: number, sy: number, sz: number, osa: number) => od + ((sx > 0 ? 4 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 1 : 0)) * 3 + osa;
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        for (const sz of [-1, 1])
          for (let osa = 0; osa < 3; osa++) {
            v.set(sx * (W - (osa === 0 ? 0 : R)), sy * (H - (osa === 1 ? 0 : R)), sz * (D - (osa === 2 ? 0 : R)));
            n.set(osa === 0 ? sx : 0, osa === 1 ? sy : 0, osa === 2 ? sz : 0);
            const uu = osa === 0 ? v.z / dub + 0.5 : v.x / w + 0.5;
            const vv = osa === 1 ? 0.5 - v.z / dub : v.y / h + 0.5;
            if (o.m) v.applyMatrix4(o.m);
            if (nm) n.applyMatrix3(nm).normalize();
            c.copy(bojaHex(o.boja));
            o.bojar?.(v, n, c, uu, vv);
            v.toArray(d.p, e * 3);
            n.toArray(d.n, e * 3);
            c.toArray(d.c, e * 3);
            d.uv[e * 2] = uu * (o.uv?.[0] ?? 1);
            d.uv[e * 2 + 1] = vv * (o.uv?.[1] ?? 1);
            d.k[e * 4] = typeof o.kost === 'number' ? o.kost : 0;
            d.t[e * 4] = 1;
            e++;
          }
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    const uzmi = (k: number, t: THREE.Vector3) => t.set(d.p[k * 3]!, d.p[k * 3 + 1]!, d.p[k * 3 + 2]!);
    const sred = new THREE.Vector3();
    for (let k = od; k < od + 24; k++) sred.add(uzmi(k, A));
    sred.divideScalar(24);
    /** Trougao uvijek okrenut prema van. */
    const tri = (a: number, b: number, e: number) => {
      uzmi(a, A);
      uzmi(b, B);
      uzmi(e, C);
      const nx = (B.y - A.y) * (C.z - A.z) - (B.z - A.z) * (C.y - A.y);
      const ny = (B.z - A.z) * (C.x - A.x) - (B.x - A.x) * (C.z - A.z);
      const nz = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
      const van = nx * (A.x - sred.x) + ny * (A.y - sred.y) + nz * (A.z - sred.z) > 0;
      if (van) d.lice(a, b, e);
      else d.lice(a, e, b);
    };
    const cetiri = (a: number, b: number, e: number, f: number) => {
      tri(a, b, e);
      tri(b, f, e);
    };
    for (const s of [-1, 1]) {
      cetiri(idx(s, -1, -1, 0), idx(s, 1, -1, 0), idx(s, -1, 1, 0), idx(s, 1, 1, 0));
      cetiri(idx(-1, s, -1, 1), idx(1, s, -1, 1), idx(-1, s, 1, 1), idx(1, s, 1, 1));
      cetiri(idx(-1, -1, s, 2), idx(1, -1, s, 2), idx(-1, 1, s, 2), idx(1, 1, s, 2));
    }
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        cetiri(idx(a, b, -1, 0), idx(a, b, -1, 1), idx(a, b, 1, 0), idx(a, b, 1, 1));
        cetiri(idx(a, -1, b, 0), idx(a, -1, b, 2), idx(a, 1, b, 0), idx(a, 1, b, 2));
        cetiri(idx(-1, a, b, 1), idx(-1, a, b, 2), idx(1, a, b, 1), idx(1, a, b, 2));
        for (const e of [-1, 1]) tri(idx(a, b, e, 0), idx(a, b, e, 1), idx(a, b, e, 2));
      }
    this.kutija(mat, d, od, W, H, D, o);
  }

  /** Ista kutija u laganom modelu: šest ravnih strana (12 trouglova). */
  private kutija(mat: ImeMat, d: Dio, od: number, W: number, H: number, D: number, o: OpisPlohe) {
    const m = SPOJI[mat] ?? mat;
    if (o.lako === 0) return;
    const v = new THREE.Vector3();
    v.set(W, H, D);
    if (o.m) v.multiplyScalar(o.m.getMaxScaleOnAxis());
    if (Math.max(v.x, v.y, v.z) * 2 < SITNO) return;
    const e = this.dio(m, this.laki);
    const od2 = e.dodaj(24, 36);
    // Tačke su istim redom kao u punoj kutiji, samo bez uvlačenja.
    for (let i = 0; i < 24; i++) {
      const u = Math.floor(i / 3);
      v.set(u & 4 ? W : -W, u & 2 ? H : -H, u & 1 ? D : -D);
      if (o.m) v.applyMatrix4(o.m);
      const a = od + i, b = od2 + i;
      v.toArray(e.p, b * 3);
      for (let x = 0; x < 3; x++) {
        e.n[b * 3 + x] = d.n[a * 3 + x]!;
        e.c[b * 3 + x] = d.c[a * 3 + x]! * (mat === 'metal' ? METAL : 1);
      }
      e.uv[b * 2] = d.uv[a * 2]!;
      e.uv[b * 2 + 1] = d.uv[a * 2 + 1]!;
      e.k[b * 4] = d.k[a * 4]!;
      e.t[b * 4] = d.t[a * 4]!;
    }
    // Trouglovi šest strana su prvih 12 trouglova pune kutije.
    const od3 = d.ind - 44 * 3;
    for (let i = 0; i < 36; i++) e.i[e.ind++] = d.i[od3 + i]! - od + od2;
  }

  /** Lagani model nema stakla naočala; umjesto njega su oči iza njih malo blijeđe. */
  izaStakla(kosti: readonly number[]) {
    this.red.push(() => {
      const d = this.laki.get('sjaj');
      if (!d) return;
      for (let i = 0; i < d.kom; i++)
        if (kosti.includes(d.k[i * 4]!)) for (let x = 0; x < 3; x++) d.c[i * 3 + x] = d.c[i * 3 + x]! * 0.86 + 0.045;
    });
  }

  /** Male dijelove prebaci u srodan materijal, da ne traže svoj poziv. */
  private spojiMalo() {
    for (const [iz, u] of SPOJI_MALO) {
      const d = this.laki.get(iz);
      const e = this.laki.get(u);
      if (!d || !e) continue;
      let P = 0;
      for (let i = 0; i < d.ind; i += 3) {
        const a = d.i[i]! * 3, b = d.i[i + 1]! * 3, c = d.i[i + 2]! * 3;
        const ux = d.p[b]! - d.p[a]!, uy = d.p[b + 1]! - d.p[a + 1]!, uz = d.p[b + 2]! - d.p[a + 2]!;
        const vx = d.p[c]! - d.p[a]!, vy = d.p[c + 1]! - d.p[a + 1]!, vz = d.p[c + 2]! - d.p[a + 2]!;
        P += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
      }
      if (P > MALO) continue;
      const od = e.dodaj(d.kom, d.ind);
      for (const [x, n] of [['p', 3], ['n', 3], ['c', 3], ['uv', 2], ['k', 4], ['t', 4]] as const) e[x].set(d[x].subarray(0, d.kom * n), od * n);
      for (let i = 0; i < d.ind; i++) e.i[e.ind++] = d.i[i]! + od;
      this.laki.delete(iz);
    }
  }

  /** Napravi sve što je skrojeno; stane poslije svakog reda tačaka. */
  *radi(): Generator<void, void> {
    for (const posao of this.red) {
      const p = posao();
      if (p) yield* p;
      else yield;
    }
    this.red.length = 0;
    this.spojiMalo();
  }

  /** Gotovi nizovi; zove se poslije `radi()`. */
  *zavrsi(lagani = false): Generator<Gradja, void> {
    for (const [mat, d] of lagani ? this.laki : this.dijelovi)
      yield {
        mat, p: d.p.slice(0, d.kom * 3), n: d.n.slice(0, d.kom * 3), c: d.c.slice(0, d.kom * 3), uv: d.uv.slice(0, d.kom * 2),
        k: d.k.slice(0, d.kom * 4), t: d.t.slice(0, d.kom * 4), i: d.i.slice(0, d.ind),
      };
  }
}

/** Glatka kriva kroz tačke, bez pravljenja objekata po tački (three.Curve ih pravi). */
export class Kriva {
  private constructor(private t: readonly (readonly [number, number, number])[]) {}
  static kroz(t: readonly (readonly [number, number, number])[]) {
    return new Kriva(t);
  }
  private uzmi(i: number, k: number): number {
    const t = this.t;
    const n = t.length - 1;
    if (i < 0) return 2 * t[0]![k]! - t[Math.min(1, n)]![k]!;
    if (i > n) return 2 * t[n]![k]! - t[Math.max(0, n - 1)]![k]!;
    return t[i]![k]!;
  }
  private osa(v: number, k: number, izvod: boolean): number {
    const n = this.t.length - 1;
    const x = Math.min(0.999999, Math.max(0, v)) * n;
    const i = Math.floor(x);
    const f = x - i;
    const a = this.uzmi(i - 1, k), b = this.uzmi(i, k), c = this.uzmi(i + 1, k), d = this.uzmi(i + 2, k);
    const m0 = (c - a) / 2, m1 = (d - b) / 2;
    const A = 2 * b - 2 * c + m0 + m1, B = -3 * b + 3 * c - 2 * m0 - m1;
    return izvod ? (3 * A * f + 2 * B) * f + m0 : ((A * f + B) * f + m0) * f + b;
  }
  tacka(v: number, o: Tocka) {
    o.x = this.osa(v, 0, false);
    o.y = this.osa(v, 1, false);
    o.z = this.osa(v, 2, false);
  }
  smjer(v: number, o: Tocka) {
    const x = this.osa(v, 0, true), y = this.osa(v, 1, true), z = this.osa(v, 2, true);
    const l = Math.hypot(x, y, z) || 1;
    o.x = x / l;
    o.y = y / l;
    o.z = z / l;
  }
}

/* ───────────── sitni matematički pomoćnici ───────────── */

export const stegni = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const glatko = (a: number, b: number, x: number) => {
  const t = stegni((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Zvono oko nule. */
export const zvono = (x: number, sirina: number) => Math.exp(-(x * x) / (sirina * sirina));
/** Jeftin gladak šum u [−1, 1], uvijek isti za iste ulaze. */
export const talas = (x: number, y: number, z = 0) =>
  (Math.sin(x * 1.7 + y * 2.3 + z * 1.1) + Math.sin(x * 2.9 - y * 1.3 + z * 2.1 + 1.7) + Math.sin(-x * 1.1 + y * 3.1 - z * 2.7 + 4.2)) / 3;

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
/** Matrica: položaj, uglovi (rad) i veličina. */
export const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
