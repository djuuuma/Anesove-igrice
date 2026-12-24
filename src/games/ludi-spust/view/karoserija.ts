import * as THREE from 'three';

/**
 * Alat za modele vozila (`vozila.ts`): karoserija se izvlači kroz poprečne presjeke uz dužinu, kabina
 * ima izrezane prozore, a točkovi, branici, svjetla i snijeg su posebni oblici. Naprijed je −z, tlo je
 * y = 0. Plohe se nigdje ne preklapaju u istoj ravni (rubovi prozora i spojevi vrata su dijelovi iste
 * mreže), pa ništa ne treperi.
 */

export type P3 = readonly [number, number, number];
/** Tačka u pogledu sa strane: [z, y]. */
export type ZY = readonly [number, number];
/** Lomljena linija uz dužinu vozila: [z, vrijednost]. */
export type Linija = readonly ZY[];

/** Trouglovi jedne boje; `LAK` i `LAK2` se zamijene bojama vozila. */
export interface Dio { boja: string; geo: THREE.BufferGeometry }
export const LAK = 'lak';
export const LAK2 = 'lak2';

export const BOJE = {
  staklo: '#1d2833', staklo2: '#344656', guma: '#1c1e22', crna: '#23262b', hrom: '#c9cfd6', celik: '#a4a9af', tamna: '#4b5057',
  far: '#f6f1df', stop: '#a81d1a', zmig: '#dd7f1c', bijela: '#eef0f0', snijeg: '#f7f6f2', plava: '#1f4fa0',
} as const;

const STEP = Math.PI / 180;
const stegni = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Vrijednost lomljene linije na `z` (izvan krajeva je ista kao na kraju). */
export function naLiniji(l: Linija, z: number): number {
  if (z <= l[0][0]) return l[0][1];
  for (let i = 1; i < l.length; i++) {
    const [z1, v1] = l[i], [z0, v0] = l[i - 1];
    if (z <= z1) return z1 === z0 ? v1 : v0 + ((v1 - v0) * (z - z0)) / (z1 - z0);
  }
  return l[l.length - 1][1];
}

/** Mnogougao smanjen za `m` sa svake strane (za gumu oko stakla). */
function uvuci(t: readonly ZY[], m: number): ZY[] {
  const n = t.length;
  let pov = 0;
  for (let i = 0; i < n; i++) pov += t[i][0] * t[(i + 1) % n][1] - t[(i + 1) % n][0] * t[i][1];
  const s = Math.sign(pov) * m;
  const prava = (i: number) => {
    const [ax, ay] = t[(i + n) % n], [bx, by] = t[(i + 1) % n], l = Math.hypot(bx - ax, by - ay);
    const nx = -(by - ay) / l, ny = (bx - ax) / l;
    return { nx, ny, d: nx * ax + ny * ay + s };
  };
  return t.map((_, i) => {
    const a = prava(i - 1), b = prava(i), det = a.nx * b.ny - a.ny * b.nx;
    return [(a.d * b.ny - b.d * a.ny) / det, (a.nx * b.d - b.nx * a.d) / det] as const;
  });
}

/** Mnogougao s odsječenim uglovima (zaobljeni prozori Fiće). */
export function zaobli(t: readonly ZY[], r: number): ZY[] {
  const n = t.length, o: ZY[] = [];
  t.forEach((b, i) => {
    for (const c of [t[(i + n - 1) % n], t[(i + 1) % n]]) {
      const l = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(0.45, r / l);
      o.push([b[0] + (c[0] - b[0]) * k, b[1] + (c[1] - b[1]) * k]);
    }
  });
  return o;
}

/** Osnovni oblici bez indeksa, s normalama (isti za sve modele). */
const bezIndeksa = (g: THREE.BufferGeometry) => g.toNonIndexed();
/** Kocka bez donje strane: vozila se uvijek gledaju odozgo. */
function kocka(): THREE.BufferGeometry {
  const g = bezIndeksa(new THREE.BoxGeometry(1, 1, 1)), o = new THREE.BufferGeometry();
  for (const n of ['position', 'normal']) {
    const a = Array.from(g.attributes[n].array);
    a.splice(18 * 3, 6 * 3);
    o.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
  }
  return o;
}
/** Tačke otvora za točak, kao dio njegovog poluprečnika. */
const LUK = [-1, -0.96, -0.62, 0, 0.62, 0.96, 1];

/** Redni brojevi strana kocke (po redu iz BoxGeometry, bez donje): +x, −x, +y, +z, −z. */
const [DESNO, LIJEVO, , NAZAD, NAPRIJED] = [0, 1, 2, 3, 4];
const OBLIK = {
  kocka: kocka(),
  valjak: bezIndeksa(new THREE.CylinderGeometry(1, 1, 1, 12)),
  cijev: bezIndeksa(new THREE.CylinderGeometry(1, 1, 1, 7)),
  lopta: bezIndeksa(new THREE.IcosahedronGeometry(1, 1)),
};

export interface Tocak {
  /** Prednja i zadnja osovina. */
  z: readonly number[];
  r: number;
  /** Poluprečnik otvora u blatobranu. */
  luk: number;
  /** Vanjska strana gume (x) i širina. */
  x: number;
  s: number;
  /** Naplatak: čelični s rupama ili s hromiranim poklopcem. */
  stil: 'celik' | 'hrom';
}

/** Donji dio karoserije: visine i širine uz dužinu. */
export interface Trup {
  /** Gornja ivica: poklopac motora, pojas ispod prozora, gepek. */
  gore: Linija;
  /** Pola širine. */
  sir: Linija;
  prag: number;
  /** Visina najšireg mjesta (nabor na bočnoj strani). */
  nabor: number;
  /** Koliko je zaobljen prelaz sa strane na poklopac. */
  obod?: number;
  tocak?: Tocak;
  /** Gdje su (uz dužinu) spojevi vrata. */
  vrata?: readonly number[];
  /** Boja bočne strane iznad nabora (zadano lak). */
  gornja?: string;
}

/** Kabina: vjetrobran od z0 (dolje) do z1 (gore), krov do z2, zadnje staklo do z3 (dolje). */
export interface Kabina {
  z: readonly [number, number, number, number];
  /** Visina ivice krova i koliko se krov diže iznad nje. */
  krov: number;
  ispup: number;
  /** Pola širine u dnu i na krovu. */
  dno: number;
  vrh: number;
  prozori: readonly (readonly ZY[])[];
  boja?: string;
  /** Rub oko prozora (zadano crna guma). */
  rub?: string;
  /** Okvir oko vjetrobrana i zadnjeg stakla: sa strane, dolje i gore (m). */
  okvir?: readonly [number, number, number];
}

/**
 * Skuplja trouglove po boji. Plohe se dodaju samo za desnu stranu (x ≥ 0), a `zatvori` ih preslika i
 * izračuna normale: glatko gdje je ugao između ploha mali, oštro na naborima.
 */
export class Lim {
  private dijelovi = new Map<string, { p: number[]; n: number[] }>();
  private p: number[] = [];
  private b: string[] = [];
  /** Sredina tijela za okretanje ploha prema van: visina i polovina dužine središnje ose. */
  srz: { x: number; y: number; z: number; pola: number } = { x: 0, y: 0.5, z: 0, pola: 1 };

  tri(boja: string, a: P3, b: P3, c: P3): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-12) return;
    const { x, y, z, pola } = this.srz;
    const mx = (a[0] + b[0] + c[0]) / 3 - x, my = (a[1] + b[1] + c[1]) / 3 - y, cz = (a[2] + b[2] + c[2]) / 3;
    const mz = cz - stegni(cz, z - pola, z + pola);
    if (nx * mx + ny * my + nz * mz >= 0) this.p.push(...a, ...b, ...c);
    else this.p.push(...a, ...c, ...b);
    this.b.push(boja);
  }

  cetvorka(boja: string, a: P3, b: P3, c: P3, d: P3): void {
    this.tri(boja, a, b, c);
    this.tri(boja, a, c, d);
  }

  /**
   * Završi plohu: preslikaj lijevu stranu, izračunaj normale (`nabor` u stepenima) i razdijeli po bojama.
   * `staklo` = sredina kabine [y, z]: normale stakala i njihovih okvira se malo saviju, da odsjaj sunca
   * bude mrlja, a ne cijelo staklo odjednom bijelo.
   */
  zatvori(nabor = 38, zrcalo = true, staklo?: readonly [number, number]): void {
    const p = this.p, boje = this.b;
    if (zrcalo) {
      const n = p.length;
      for (let i = 0; i < n; i += 9) {
        p.push(-p[i], p[i + 1], p[i + 2], -p[i + 6], p[i + 7], p[i + 8], -p[i + 3], p[i + 4], p[i + 5]);
      }
      boje.push(...boje);
    }
    const nt = p.length / 9, fn = new Float32Array(nt * 3), cos = Math.cos(nabor * STEP);
    const tacke = new Map<string, number[]>();
    const kljuc = (i: number) => `${Math.round(p[i] * 2000)},${Math.round(p[i + 1] * 2000)},${Math.round(p[i + 2] * 2000)}`;
    for (let t = 0; t < nt; t++) {
      const i = t * 9;
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2];
      const vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      fn[t * 3] = uy * vz - uz * vy;
      fn[t * 3 + 1] = uz * vx - ux * vz;
      fn[t * 3 + 2] = ux * vy - uy * vx;
      for (let k = 0; k < 3; k++) {
        const q = kljuc(i + k * 3), l = tacke.get(q);
        if (l) l.push(t);
        else tacke.set(q, [t]);
      }
    }
    const duz = (t: number) => Math.hypot(fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]);
    for (let t = 0; t < nt; t++) {
      const d = this.dio(boje[t]), i = t * 9, l = duz(t);
      for (let k = 0; k < 3; k++) {
        let x = 0, y = 0, z = 0;
        for (const s of tacke.get(kljuc(i + k * 3))!) {
          const sx = fn[s * 3], sy = fn[s * 3 + 1], sz = fn[s * 3 + 2];
          if (sx * fn[t * 3] + sy * fn[t * 3 + 1] + sz * fn[t * 3 + 2] < cos * l * duz(s) - 1e-9) continue;
          x += sx;
          y += sy;
          z += sz;
        }
        let m = Math.hypot(x, y, z) || 1;
        if (staklo && (boje[t] === BOJE.staklo || boje[t] === BOJE.staklo2 || Math.abs(z) > 0.45 * m)) {
          x = x / m + (Math.abs(x) < Math.abs(z) ? p[i + k * 3] * 0.55 : 0);
          y = y / m + (p[i + k * 3 + 1] - staklo[0]) * 1.1;
          z = z / m + (Math.abs(x) > 0.6 ? (p[i + k * 3 + 2] - staklo[1]) * 0.22 : 0);
          m = Math.hypot(x, y, z);
        }
        if (boje[t] === BOJE.guma) {
          // guma nije sjajna kao lak: normale vuku u stranu, pa gazni sloj ne hvata odsjaj
          x = x / m + Math.sign(p[i + k * 3]) * 1.2;
          y /= m;
          z /= m;
          m = Math.hypot(x, y, z);
        }
        d.p.push(p[i + k * 3], p[i + k * 3 + 1], p[i + k * 3 + 2]);
        d.n.push(x / m, y / m, z / m);
      }
    }
    this.p = [];
    this.b = [];
  }

  private dio(boja: string): { p: number[]; n: number[] } {
    let d = this.dijelovi.get(boja);
    if (!d) this.dijelovi.set(boja, (d = { p: [], n: [] }));
    return d;
  }

  /** Gotov oblik (kocka, valjak, cijev, lopta) na mjestu, s veličinom i okretom. */
  oblik(
    o: keyof typeof OBLIK, boja: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0,
  ): void {
    const g = OBLIK[o], a = g.attributes.position, n = g.attributes.normal, d = this.dio(boja);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz),
    );
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3();
    // strana tanke pločice koja gleda u vozilo se ne vidi, pa se i ne crta
    const skrivena = o !== 'kocka' ? -1
      : sz <= 0.08 && Math.abs(z) > 1.2 && Math.abs(ry) < 0.6 ? (z < 0 ? NAZAD : NAPRIJED)
        : sx <= 0.06 && Math.abs(x) > 0.5 && !ry ? (x > 0 ? LIJEVO : DESNO) : -1;
    for (let i = 0; i < a.count; i++) {
      if (Math.floor(i / 6) === skrivena) continue;
      v.fromBufferAttribute(a, i).applyMatrix4(m);
      d.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      d.n.push(v.x, v.y, v.z);
    }
  }

  kocka(boja: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): void {
    this.oblik('kocka', boja, x, y, z, sx, sy, sz, rx, ry, rz);
  }

  /** Ista kocka na obje strane vozila. */
  par(boja: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): void {
    this.kocka(boja, x, y, z, sx, sy, sz, rx, ry, rz);
    this.kocka(boja, -x, y, z, sx, sy, sz, rx, -ry, -rz);
  }

  /** Okruglo svjetlo okrenuto naprijed (`smjer` −1) ili nazad (1): obruč i staklo, na obje strane. */
  okruglo(boja: string, obruc: string, x: number, y: number, z: number, r: number, dub: number, smjer: number): void {
    const N = 8;
    for (const s of x ? [-1, 1] : [1]) {
      this.srz = { x: s * x, y, z: z - smjer * dub, pola: 0 };
      const krug = (rr: number, zz: number) => Array.from({ length: N }, (_, i): P3 => {
        const a = ((i + 0.5) / N) * Math.PI * 2;
        return [s * x + Math.cos(a) * rr, y + Math.sin(a) * rr, zz];
      });
      const a = krug(r, z - smjer * dub), b = krug(r, z), c = krug(r * 0.82, z + smjer * 0.012), o: P3 = [s * x, y, z + smjer * 0.03];
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        if (dub > 0.04) this.cetvorka(obruc, a[i], a[j], b[j], b[i]);
        this.cetvorka(obruc, b[i], b[j], c[j], c[i]);
        this.tri(boja, c[i], c[j], o);
      }
      this.zatvori(30, false);
    }
  }

  /** Mnogougao iz pogleda sa strane izvučen u širinu od x0 do x1 (`parno`: na obje strane). */
  prizma(boja: string, t: readonly ZY[], x0: number, x1: number, parno = false, nabor = 30): void {
    const cy = t.reduce((a, b) => a + b[1], 0) / t.length, cz = t.reduce((a, b) => a + b[0], 0) / t.length;
    this.srz = { x: (x0 + x1) / 2, y: cy, z: cz, pola: 0 };
    const sh = t.map(([z, y]) => new THREE.Vector2(z, y));
    for (const f of THREE.ShapeUtils.triangulateShape(sh, [])) {
      for (const x of [x0, x1]) this.tri(boja, [x, t[f[0]][1], t[f[0]][0]], [x, t[f[1]][1], t[f[1]][0]], [x, t[f[2]][1], t[f[2]][0]]);
    }
    let pov = 0;
    t.forEach(([z, y], i) => {
      const [z2, y2] = t[(i + 1) % t.length];
      pov += z * y2 - z2 * y;
    });
    // bočne plohe se okreću po smjeru obilaska, da valja i za udubljene likove
    t.forEach(([z, y], i) => {
      const [z2, y2] = t[(i + 1) % t.length], nz = (y2 - y) * Math.sign(pov), ny = -(z2 - z) * Math.sign(pov);
      this.srz = { x: (x0 + x1) / 2, y: (y + y2) / 2 - ny, z: (z + z2) / 2 - nz, pola: 0 };
      this.cetvorka(boja, [x0, y, z], [x1, y, z], [x1, y2, z2], [x0, y2, z2]);
    });
    this.zatvori(nabor, parno);
  }

  /** Točkovi na obje strane: gazni sloj, bok gume, naplatak i poklopac. */
  tockovi(t: Tocak, N = 10, boja: string = BOJE.celik, z: readonly number[] = t.z): void {
    for (const zc of z) {
      this.srz = { x: t.x - t.s * 0.5, y: t.r, z: zc, pola: 0 };
      const krug = (x: number, q: number) => Array.from({ length: N }, (_, i): P3 => {
        const a = ((i + 0.5) / N) * Math.PI * 2;
        return [x, t.r + Math.sin(a) * t.r * q, zc + Math.cos(a) * t.r * q];
      });
      const a = krug(t.x - t.s, 1), b = krug(t.x - 0.015, 1), c = krug(t.x, 0.68);
      const hrom = t.stil === 'hrom';
      const d = krug(t.x - 0.012, 0.42), o: P3 = [t.x + (hrom ? 0.014 : -0.05), t.r, zc];
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        this.cetvorka(BOJE.guma, a[i], a[j], b[j], b[i]);
        this.cetvorka(BOJE.guma, b[i], b[j], c[j], c[i]);
        if (hrom) {
          this.cetvorka(boja, c[i], c[j], d[j], d[i]);
          this.tri(BOJE.hrom, d[i], d[j], o);
        } else this.tri(i % 3 === 1 ? '#7a8087' : boja, c[i], c[j], o);
      }
      this.zatvori(32);
    }
  }

  /**
   * Donji dio karoserije s otvorima za točkove; ispod kabine nema gornje plohe. Tačke otvora ima samo
   * donji red (ispod nabora); red iznad ih spaja lepezom, pa nema ni pukotina ni suvišnih trouglova.
   */
  trup(t: Trup, k?: Kabina): void {
    const { tocak, obod = 0.045 } = t;
    const zs = new Set<number>([...t.gore.map((q) => q[0]), ...t.sir.map((q) => q[0])]);
    const crna = new Set<number>(), luk = new Set<number>();
    if (k) for (const z of [k.z[0], k.z[3]]) zs.add(z);
    if (tocak) for (const c of tocak.z) for (const d of LUK) luk.add(c + d * tocak.luk);
    for (const v of t.vrata ?? []) {
      zs.add(v - 0.008);
      zs.add(v + 0.008);
      crna.add(v - 0.008);
    }
    const z0 = t.gore[0][0], z1 = t.gore[t.gore.length - 1][0];
    const sredi = (l: Iterable<number>) =>
      [...l].filter((z) => z >= z0 - 1e-6 && z <= z1 + 1e-6).sort((a, b) => a - b).filter((z, i, a) => !i || z - a[i - 1] > 1e-4);
    const glavne = sredi(zs), sve = sredi([...zs, ...luk]);
    const dno = (z: number): number => {
      if (tocak) for (const c of tocak.z) {
        const d = Math.abs(z - c) / tocak.luk;
        if (d < 0.98) return tocak.r + Math.sqrt(1 - d * d) * tocak.luk;
      }
      return t.prag;
    };
    const red = (z: number): P3[] => {
      const w = naLiniji(t.sir, z), y = naLiniji(t.gore, z), y1 = Math.min(t.nabor, y - obod - 0.02), y0 = Math.min(dno(z), y1 - 0.01);
      const kut = obod * 0.75;
      return [[w * 0.965, y0, z], [w, y1, z], [w * 0.985, y - obod, z], [w * 0.985 - kut, y - obod * 0.12, z], [0, y + 0.02, z]];
    };
    this.srz = { x: 0, y: t.prag + 0.15, z: (z0 + z1) / 2, pola: (z1 - z0) / 2 - 0.35 };
    const gornja = t.gornja ?? LAK;
    const kapa = (r: P3[]) => {
      const o: P3 = [0, r[1][1], r[1][2]];
      this.cetvorka(LAK, [0, r[0][1], r[0][2]], r[0], r[1], o);
      for (let i = 1; i < 4; i++) this.tri(gornja, o, r[i], r[i + 1]);
    };
    kapa(red(glavne[0]));
    kapa(red(glavne[glavne.length - 1]));
    for (let i = 1; i < glavne.length; i++) {
      const za = glavne[i - 1], zb = glavne[i], a = red(za), b = red(zb), sr = (za + zb) / 2;
      const spoj = [...crna].some((z) => Math.abs(z - za) < 1e-6);
      const donja = spoj ? BOJE.crna : LAK, gor = spoj ? BOJE.crna : gornja;
      const izmedju = sve.filter((z) => z >= za - 1e-6 && z <= zb + 1e-6).map(red);
      for (let j = 1; j < izmedju.length; j++) {
        const c = izmedju[j - 1], d = izmedju[j];
        this.cetvorka(donja, c[0], d[0], d[1], c[1]);
        this.tri(gor, c[1], d[1], d[2][2] <= sr ? a[2] : b[2]);
        if (c[1][2] <= sr && d[1][2] > sr) this.tri(gor, c[1], b[2], a[2]);
      }
      this.cetvorka(gor, a[2], b[2], b[3], a[3]);
      if (!k || sr < k.z[0] || sr > k.z[3]) this.cetvorka(gornja, a[3], b[3], b[4], a[4]);
      else {
        // uska ploha između strane i kabine
        const u = k.dno - 0.012;
        this.cetvorka(gornja, a[3], b[3], [u, b[3][1], b[3][2]], [u, a[3][1], a[3][2]]);
      }
    }
    this.zatvori(34);
    // tamno podvozje, da se ne vidi kroz otvore za točkove
    if (!tocak) return;
    const w = naLiniji(t.sir, 0) - tocak.s - 0.05;
    const vrh = Math.min(t.nabor, naLiniji(t.gore, z0 + 0.12) - 0.05, naLiniji(t.gore, z1 - 0.12) - 0.05);
    this.kocka(BOJE.crna, 0, (t.prag * 0.8 + vrh) / 2, (z0 + z1) / 2, w * 2, vrh - t.prag * 0.8, z1 - z0 - 0.24);
    // unutrašnjost otvora: tamna traka od ruba do podvozja, da se kroz otvor ne vidi snijeg; normale su
    // joj postrance, da ne hvata odsjaj sunca
    const crn = this.dio(BOJE.crna);
    for (const c of tocak.z) {
      const x = naLiniji(t.sir, c) * 0.965, u = w - 0.02;
      for (let i = 1; i < LUK.length; i++) {
        const za = c + LUK[i - 1] * tocak.luk, zb = c + LUK[i] * tocak.luk, ya = dno(za), yb = dno(zb);
        for (const s of [-1, 1]) {
          const [z1, y1, z2, y2] = s > 0 ? [za, ya, zb, yb] : [zb, yb, za, ya];
          crn.p.push(s * x, y1, z1, s * x, y2, z2, s * u, y2, z2, s * x, y1, z1, s * u, y2, z2, s * u, y1, z1);
          for (let j = 0; j < 6; j++) crn.n.push(s, 0, 0);
        }
      }
    }
    this.tockovi(tocak);
  }

  /** Kabina iznad trupa: bočne strane s izrezanim prozorima, vjetrobran, zadnje staklo i krov. */
  kabina(k: Kabina, t: Trup): void {
    const [z0, z1, z2, z3] = k.z, boja = k.boja ?? LAK, rub = k.rub ?? BOJE.crna;
    const y0 = naLiniji(t.gore, z0) - 0.012, y3 = naLiniji(t.gore, z3) - 0.012;
    const sirina = (y: number) => k.dno + ((k.vrh - k.dno) * (y - y0)) / (k.krov - y0);
    this.srz = { x: 0, y: y0 - 0.5, z: (z0 + z3) / 2, pola: 0 };
    const okvir: ZY[] = [[z0, y0], [z1, k.krov], [z2, k.krov], [z3, y3]];
    for (const q of [...t.gore].reverse()) if (q[0] > z0 + 0.02 && q[0] < z3 - 0.02) okvir.push([q[0], q[1] - 0.012]);
    const na = ([z, y]: ZY): P3 => [sirina(y), y, z];
    const sve = [okvir, ...k.prozori].flat();
    const v2 = (l: readonly ZY[]) => l.map(([z, y]) => new THREE.Vector2(z, y));
    for (const f of THREE.ShapeUtils.triangulateShape(v2(okvir), k.prozori.map(v2))) this.tri(boja, na(sve[f[0]]), na(sve[f[1]]), na(sve[f[2]]));
    for (const w of k.prozori) {
      const u = uvuci(w, 0.018), n = w.length;
      for (let i = 0; i < n; i++) this.cetvorka(rub, na(w[i]), na(w[(i + 1) % n]), na(u[(i + 1) % n]), na(u[i]));
      // staklo: gornji dio je svjetliji (ogleda nebo)
      const lo = Math.min(...u.map((q) => q[1])), hi = Math.max(...u.map((q) => q[1])), sr = lo + (hi - lo) * 0.52;
      for (const [gore, b] of [[true, BOJE.staklo2], [false, BOJE.staklo]] as const) {
        const d = odsijeci(u, sr, gore);
        for (let i = 1; i < d.length - 1; i++) this.tri(b, na(d[0]), na(d[i]), na(d[i + 1]));
      }
    }
    const [os, od, og] = k.okvir ?? [0.075, 0.05, 0.055];
    this.celo(boja, rub, z0, y0, z1, k.krov, k.dno, k.vrh, os, od, og);
    this.celo(boja, rub, z3, y3, z2, k.krov, sirina(y3), k.vrh, os, od, og);
    // krov: dva koljena do ravnog vrha
    const prst = (u: number, d: number): P3[] => [[0, k.krov + d, z1 + u], [k.vrh - u, k.krov + d, z1 + u], [k.vrh - u, k.krov + d, z2 - u], [0, k.krov + d, z2 - u]];
    const r0 = prst(0, 0), r1 = prst(k.ispup * 0.7, k.ispup * 0.72), r2 = prst(k.ispup * 0.7 + 0.12, k.ispup);
    for (const [a, b] of [[r0, r1], [r1, r2]]) for (let i = 0; i < 3; i++) this.cetvorka(boja, a[i], a[i + 1], b[i + 1], b[i]);
    this.cetvorka(boja, r2[0], r2[1], r2[2], r2[3]);
    this.zatvori(42, true, [(y0 + k.krov) / 2, (z0 + z3) / 2]);
  }

  /** Vjetrobran ili zadnje staklo: okvir, guma i staklo od (zd, yd) dolje do (zg, yg) gore. */
  private celo(
    boja: string, rub: string, zd: number, yd: number, zg: number, yg: number, wd: number, wg: number, os: number, od: number, og: number,
  ): void {
    const vis = Math.hypot(zg - zd, yg - yd);
    const t = (u: number, v: number): P3 => [u * (wd + (wg - wd) * v), yd + (yg - yd) * v, zd + (zg - zd) * v];
    const kut = [0, 0.022].map((d) => [1 - (os + d) / wd, (od + d) / vis, 1 - (og + d) / vis]);
    const okvir = (b: string, [u0, d0, g0]: number[], [u1, d1, g1]: number[]) => {
      this.cetvorka(b, t(u0, d0), t(u0, g0), t(u1, g1), t(u1, d1));
      this.cetvorka(b, t(0, d0), t(u0, d0), t(u1, d1), t(0, d1));
      this.cetvorka(b, t(0, g0), t(u0, g0), t(u1, g1), t(0, g1));
    };
    okvir(boja, [1, 0, 1], kut[0]);
    okvir(rub, kut[0], kut[1]);
    const [u, d, g] = kut[1], m = d + (g - d) * 0.5;
    this.cetvorka(BOJE.staklo, t(0, d), t(u, d), t(u, m), t(0, m));
    this.cetvorka(BOJE.staklo2, t(0, m), t(u, m), t(u, g), t(0, g));
  }

  /** Jastuk snijega na poklopcu ili krovu: `f` je visina plohe ispod njega, `w` pola širine. */
  snijeg(z0: number, z1: number, w: number, f: (z: number) => number, deb: number, sjeme = 0): void {
    const kraj = Math.min(0.12, (z1 - z0) * 0.2), st: [number, number, number][] = [[z0, 0, 0.94], [z0 + kraj, 1, 1]];
    const n = Math.max(1, Math.round((z1 - z0 - 2 * kraj) / 0.8));
    for (let i = 1; i < n; i++) st.push([z0 + kraj + ((z1 - z0 - 2 * kraj) * i) / n, 1 + 0.12 * Math.sin(i * 5 + sjeme), 1 + 0.03 * Math.cos(i * 7 + sjeme)]);
    st.push([z1 - kraj, 1, 1], [z1, 0, 0.94]);
    const red = ([z, h, s]: [number, number, number]): P3[] => {
      const y = f(z) - 0.03, v = y + (deb + 0.03) * h;
      return [[w * s, y, z], [w * s - 0.085, v, z], [0, v + 0.015 * h, z]];
    };
    this.srz = { x: 0, y: f((z0 + z1) / 2) - 0.25, z: (z0 + z1) / 2, pola: (z1 - z0) / 2 };
    for (let i = 1; i < st.length; i++) {
      const a = red(st[i - 1]), b = red(st[i]);
      for (let j = 0; j < 2; j++) this.cetvorka(BOJE.snijeg, a[j], b[j], b[j + 1], a[j + 1]);
    }
    this.zatvori(78);
  }

  /** Obojena traka oko cijelog vozila koja prati njegovu širinu `sir`, 2 cm ispred lima. */
  pojas(boja: string, sir: Linija, y0: number, y1: number): void {
    const kraj = sir.length - 1, duze = 1 + 0.018 / sir[kraj][0];
    const st = sir.map(([z, w]): [number, number] => [w * 0.985 + 0.008, z * duze]);
    this.srz = { x: 0, y: y0 - 0.01, z: (st[0][1] + st[kraj][1]) / 2, pola: st[kraj][1] - 0.4 };
    st.unshift([0, st[0][1]]);
    st.push([0, st[st.length - 1][1]]);
    for (let i = 1; i < st.length; i++) {
      const [a, za] = st[i - 1], [b, zb] = st[i];
      this.cetvorka(boja, [a, y0, za], [b, y0, zb], [b, y1, zb], [a, y1, za]);
    }
    this.zatvori(40);
  }

  /** Branik u obliku slova U: prednja greda i kratki krajevi uz bokove. `z` je vanjska ivica. */
  branik(boja: string, z: number, y: number, w: number, vis: number, dub = 0.12): void {
    const s = Math.sign(z);
    this.kocka(boja, 0, y, z - (s * dub) / 2, w * 2 - 0.06, vis, dub);
    this.par(boja, w - 0.02, y, z - s * (dub * 0.35 + 0.17), 0.05, vis * 0.96, 0.34);
  }

  /** Registarska tablica BiH: plava traka lijevo i tamni znakovi (izmišljeni), okrenuta po `smjer`. */
  tablica(y: number, z: number, smjer: number, sir = 0.5): void {
    // sprijeda se ne vidi izbliza, pa su dovoljne četiri grupe znakova
    const h = sir * 0.22, k = sir / 0.5, q = (b: string, x0: number, x1: number, y0: number, y1: number) => {
      this.cetvorka(b, [smjer * x0 * k, y + y0 * h, z], [smjer * x1 * k, y + y0 * h, z], [smjer * x1 * k, y + y1 * h, z], [smjer * x0 * k, y + y1 * h, z]);
    };
    this.srz = { x: 0, y, z: z - smjer, pola: 0 };
    q(BOJE.plava, -0.25, -0.212, -0.5, 0.5);
    q(BOJE.bijela, -0.212, 0.25, -0.5, -0.28);
    q(BOJE.bijela, -0.212, 0.25, 0.28, 0.5);
    let x = -0.212;
    for (const [razmak, znak] of smjer < 0 ? [[0.03, 0.1], [0.036, 0.036], [0.036, 0.13]] : [[0.028, 0.034], [0.012, 0.022], [0.012, 0.034], [0.034, 0.034], [0.034, 0.034], [0.012, 0.022], [0.012, 0.034]]) {
      q(BOJE.bijela, x, x + razmak, -0.28, 0.28);
      q(BOJE.crna, x + razmak, x + razmak + znak, -0.28, 0.28);
      x += razmak + znak;
    }
    q(BOJE.bijela, x, 0.25, -0.28, 0.28);
    this.zatvori(10, false);
    this.kocka(BOJE.crna, 0, y, z - smjer * 0.026, sir + 0.02, h + 0.02, 0.02);
  }

  gotovo(): Dio[] {
    return [...this.dijelovi].map(([boja, d]) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
      return { boja, geo };
    });
  }
}

/** Dio konveksnog mnogougla iznad (ili ispod) visine `y`. */
function odsijeci(t: readonly ZY[], y: number, iznad: boolean): ZY[] {
  const o: ZY[] = [];
  t.forEach((a, i) => {
    const b = t[(i + 1) % t.length], ua = a[1] > y === iznad, ub = b[1] > y === iznad;
    if (ua) o.push(a);
    if (ua !== ub) o.push([a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y]);
  });
  return o;
}
