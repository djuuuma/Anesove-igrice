import * as THREE from 'three';

/**
 * Graditelj predmeta napolju: kuće, smreke, brda. Sve ide u jednu mrežu s ravnim plohama, bojom u
 * tačkama i dva dodatna broja po tački: `x` = koliko je daleko u izmaglici, `y` = vrsta površine
 * (staklo prozora, voda, sjena krošnje; vidi `napolju.ts`).
 */
const c = new THREE.Color();
const v = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const N = new THREE.Vector3();
const _m = new THREE.Matrix4();
/** Tačke jednog lica i jednog polja; dijele ih svi, jer se troše odmah. */
const L = new Float64Array(64 * 3);
let P = new Float64Array(0);
type T = readonly [number, number, number];

const boje = new Map<string, THREE.Color>();
export const hex = (h: string) => {
  let b = boje.get(h);
  if (!b) boje.set(h, (b = new THREE.Color(h)));
  return b;
};

/** Brojevi po tački: položaj 3, normala 3, boja 3, dodatno 2, uv 2, osa 4. */
const KORAK = 17;
const DIJELOVI = [['position', 3], ['normal', 3], ['color', 3], ['dodatno', 2], ['uv', 2], ['osa', 4]] as const;

export class Gradja {
  private t = new Float32Array(KORAK * 2048);
  private kom = 0;
  private ind = new Uint32Array(6144);
  private indeksa = 0;
  private miceSe = false;
  private osa: [number, number, number, number] = [0, 0, 0, 1];
  /** Izmaglica 0–1 za sve što se doda poslije. */
  magla = 0;
  /** Vrsta površine za sve što se doda poslije (0 = obična, 0–1 = staklo prozora). */
  sjaj = 0;
  /** Mjesto i veličina za sve što se doda poslije. */
  M = new THREE.Matrix4();

  get trouglova() {
    return this.indeksa / 3;
  }

  /**
   * Sve što `f` doda miče se u shaderu: `vrsta` je iz `napolju.ts`, (x, y, z) tačka oko koje se miče
   * (ili put, za `PUTUJE`), a `faza` 0–1 kad je na redu.
   */
  mice(vrsta: number, x: number, y: number, z: number, faza: number, f: () => void, m?: THREE.Matrix4) {
    const prije = this.osa;
    const M = m ? _m.multiplyMatrices(this.M, m) : this.M;
    v.set(x, y, z).applyMatrix4(M);
    // Put je vektor, pa se ne pomjera zajedno s predmetom.
    if (vrsta >= 6 && vrsta < 9) v.sub(A.setFromMatrixPosition(M));
    this.osa = [v.x, v.y, v.z, vrsta + Math.min(0.999, Math.max(0, faza % 1))];
    this.miceSe = true;
    f();
    this.osa = prije;
  }

  /** Jedna tačka vlastite mreže; vraća redni broj za `trougao`. */
  tacka(x: number, y: number, z: number, n: THREE.Vector3, boja: THREE.Color, u = -1, w = -1) {
    let t = this.t;
    let k = this.kom * KORAK;
    if (k + KORAK > t.length) {
      this.t = new Float32Array(t.length * 2);
      this.t.set(t);
      t = this.t;
    }
    t[k++] = x; t[k++] = y; t[k++] = z;
    t[k++] = n.x; t[k++] = n.y; t[k++] = n.z;
    t[k++] = boja.r; t[k++] = boja.g; t[k++] = boja.b;
    t[k++] = this.magla; t[k++] = this.sjaj;
    t[k++] = u; t[k++] = w;
    const o = this.osa;
    t[k++] = o[0]; t[k++] = o[1]; t[k++] = o[2]; t[k] = o[3];
    return this.kom++;
  }

  trougao(a: number, b: number, d: number) {
    if (this.indeksa + 3 > this.ind.length) {
      const i = new Uint32Array(this.ind.length * 2);
      i.set(this.ind);
      this.ind = i;
    }
    this.ind[this.indeksa++] = a;
    this.ind[this.indeksa++] = b;
    this.ind[this.indeksa++] = d;
  }

  /** Ravan mnogougao (redoslijed suprotno od kazaljke, gledano spolja). `boje` = jedna ili po tački. */
  lice(t: readonly T[], boja: string | readonly string[], m?: THREE.Matrix4) {
    const n = t.length;
    const M = m ? _m.multiplyMatrices(this.M, m) : this.M;
    for (let k = 0; k < n; k++) {
      const q = t[k]!;
      v.set(q[0], q[1], q[2]).applyMatrix4(M);
      L[k * 3] = v.x; L[k * 3 + 1] = v.y; L[k * 3 + 2] = v.z;
    }
    N.set(0, 0, 0);
    for (let k = 1; k < n - 1; k++) {
      const a = k * 3, b = a + 3;
      A.set(L[a]! - L[0]!, L[a + 1]! - L[1]!, L[a + 2]! - L[2]!);
      B.set(L[b]! - L[0]!, L[b + 1]! - L[1]!, L[b + 2]! - L[2]!);
      N.add(C.crossVectors(A, B));
    }
    N.normalize();
    const od = this.kom;
    for (let k = 0; k < n; k++) this.tacka(L[k * 3]!, L[k * 3 + 1]!, L[k * 3 + 2]!, N, hex(typeof boja === 'string' ? boja : boja[k]!));
    for (let k = 1; k < n - 1; k++) this.trougao(od, od + k, od + k + 1);
  }

  /** Slika iz atlasa na četverouglu (dolje lijevo, dolje desno, gore desno, gore lijevo). `r` = [u0, v0, u1, v1]. */
  slika(t: readonly [T, T, T, T], r: readonly [number, number, number, number], m?: THREE.Matrix4, boja = '#ffffff') {
    const od = this.kom;
    this.lice(t, boja, m);
    const [u0, v0, u1, v1] = r;
    [u0, v0, u1, v0, u1, v1, u0, v1].forEach((x, k) => {
      this.t[(od + (k >> 1)) * KORAK + 11 + (k & 1)] = x;
    });
  }

  /** Kutija: sredina dna u (x, y, z). `bez` = strane koje se ne vide. */
  kutija(x: number, y: number, z: number, w: number, h: number, d: number, boja: string, m?: THREE.Matrix4, o: { vrh?: string; bez?: string } = {}) {
    const X = w / 2, Z = d / 2, bez = o.bez ?? 'd';
    const q = (sx: number, sy: number, sz: number): T => [x + sx * X, y + sy * h, z + sz * Z];
    if (!bez.includes('n')) this.lice([q(-1, 0, 1), q(1, 0, 1), q(1, 1, 1), q(-1, 1, 1)], boja, m);
    if (!bez.includes('z')) this.lice([q(1, 0, -1), q(-1, 0, -1), q(-1, 1, -1), q(1, 1, -1)], boja, m);
    if (!bez.includes('l')) this.lice([q(-1, 0, -1), q(-1, 0, 1), q(-1, 1, 1), q(-1, 1, -1)], boja, m);
    if (!bez.includes('r')) this.lice([q(1, 0, 1), q(1, 0, -1), q(1, 1, -1), q(1, 1, 1)], boja, m);
    if (!bez.includes('g')) this.lice([q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)], o.vrh ?? boja, m);
    if (!bez.includes('d')) this.lice([q(-1, 0, -1), q(1, 0, -1), q(1, 0, 1), q(-1, 0, 1)], boja, m);
  }

  /** Obrtno tijelo s ravnim ili glatkim stranama; profil [r, y, boja] odozdo prema gore. */
  obrtno(x: number, y: number, z: number, profil: readonly (readonly [number, number, string])[], strana: number, m?: THREE.Matrix4, glatko = false, okret = 0) {
    for (let k = 0; k < profil.length - 1; k++) {
      const [r0, y0, b0] = profil[k]!;
      const [r1, y1, b1] = profil[k + 1]!;
      for (let i = 0; i < strana; i++) {
        const a0 = okret + (i / strana) * Math.PI * 2, a1 = okret + ((i + 1) / strana) * Math.PI * 2;
        const q = (r: number, a: number, h: number): T => [x + Math.sin(a) * r, y + h, z + Math.cos(a) * r];
        if (!glatko) {
          if (r1 < 1e-4) this.lice([q(r0, a0, y0), q(r0, a1, y0), q(0, 0, y1)], [b0, b0, b1], m);
          else if (r0 < 1e-4) this.lice([q(0, 0, y0), q(r1, a1, y1), q(r1, a0, y1)], [b0, b1, b1], m);
          else this.lice([q(r0, a0, y0), q(r0, a1, y0), q(r1, a1, y1), q(r1, a0, y1)], [b0, b0, b1, b1], m);
        }
      }
      if (glatko) {
        const od = this.kom;
        const nag = Math.atan2(r0 - r1, y1 - y0);
        for (const [r, h, b] of [[r0, y0, b0], [r1, y1, b1]] as const) {
          for (let i = 0; i <= strana; i++) {
            const a = okret + (i / strana) * Math.PI * 2;
            v.set(x + Math.sin(a) * r, y + h, z + Math.cos(a) * r);
            N.set(Math.sin(a) * Math.cos(nag), Math.sin(nag), Math.cos(a) * Math.cos(nag));
            if (m) {
              v.applyMatrix4(m);
              N.transformDirection(m);
            }
            v.applyMatrix4(this.M);
            N.transformDirection(this.M);
            this.tacka(v.x, v.y, v.z, N, hex(b));
          }
        }
        const n = strana + 1;
        for (let i = od; i < od + strana; i++) {
          this.trougao(i, i + 1, i + n + 1);
          this.trougao(i, i + n + 1, i + n);
        }
      }
    }
  }

  /** Glatka mreža nu × nv: `f` upiše tačku, `boji` boju; normale se računaju iz mreže. */
  polje(nu: number, nv: number, f: (u: number, w: number, o: THREE.Vector3) => void, boji: (u: number, w: number, p: THREE.Vector3, b: THREE.Color) => void, uv?: (u: number, w: number) => readonly [number, number]) {
    const s = nu + 1;
    if (P.length < s * (nv + 1) * 3) P = new Float64Array(s * (nv + 1) * 3);
    for (let j = 0, k = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        v.set(0, 0, 0);
        f(i / nu, j / nv, v);
        v.applyMatrix4(this.M);
        P[k++] = v.x; P[k++] = v.y; P[k++] = v.z;
      }
    const od = this.kom;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const e = (j * s + Math.min(nu, i + 1)) * 3, w = (j * s + Math.max(0, i - 1)) * 3;
        const g = (Math.max(0, j - 1) * s + i) * 3, d = (Math.min(nv, j + 1) * s + i) * 3, q = (j * s + i) * 3;
        A.set(P[e]! - P[w]!, P[e + 1]! - P[w + 1]!, P[e + 2]! - P[w + 2]!);
        B.set(P[g]! - P[d]!, P[g + 1]! - P[d + 1]!, P[g + 2]! - P[d + 2]!);
        N.crossVectors(A, B).normalize();
        v.set(P[q]!, P[q + 1]!, P[q + 2]!);
        boji(i / nu, j / nv, v, c);
        const t = uv?.(i / nu, j / nv);
        this.tacka(v.x, v.y, v.z, N, c, t?.[0], t?.[1]);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = od + j * s + i;
        this.trougao(a + s, a + s + 1, a + 1);
        this.trougao(a + s, a + 1, a);
      }
  }

  /** `blizuPrvo`: obrni redoslijed, jer se mjesta slažu od daljine prema blizini; ono iza se tada ni ne boji. */
  zavrsi(blizuPrvo = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const n = this.kom;
    let od = 0;
    for (const [ime, k] of DIJELOVI) {
      if (ime !== 'osa' || this.miceSe) {
        const a = new Float32Array(n * k);
        for (let i = 0, q = od, z = 0; i < n; i++, q += KORAK) for (let j = 0; j < k; j++) a[z++] = this.t[q + j]!;
        g.setAttribute(ime, new THREE.BufferAttribute(a, k));
      }
      od += k;
    }
    if (blizuPrvo) for (let a = 0, b = this.indeksa - 3; a < b; a += 3, b -= 3) for (let k = 0; k < 3; k++) [this.ind[a + k], this.ind[b + k]] = [this.ind[b + k]!, this.ind[a + k]!];
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.ind.slice(0, this.indeksa) : new Uint16Array(this.ind.subarray(0, this.indeksa)), 1));
    return g;
  }
}

/* ───────────── gotovi predmeti (mjera: 1 = jedan sprat) ───────────── */

const SNIJEG = '#eef4f8';
const SNIJEG_SJENA = '#c3d3e2';

export interface OpisKuce {
  w: number;
  h: number;
  d: number;
  zid: string;
  krov: string;
  /** Visina krova. */
  k?: number;
  /** Krov na četiri vode. */
  cetiri?: boolean;
  /** Koliko krova pokriva snijeg (0–1, od sljemena); 0 = bez snijega. */
  snijeg?: number;
  prozori?: readonly [number, number];
  /** Sljeme ide prema gledaocu (zabat se vidi sprijeda). */
  zabat?: boolean;
  dimnjak?: number;
  vrata?: boolean;
  /** Blizu smo: valovita ivica snijega na krovu, ledenice, balkon i snijeg uz zid. */
  blizu?: boolean;
}

/** Kuća s krovom pod snijegom, prozorima i dimnjakom. Ishodište je sredina dna. */
export function kuca(g: Gradja, o: OpisKuce, m: THREE.Matrix4) {
  const { w, h, d, zid, krov } = o;
  const k = o.k ?? Math.min(w, d) * 0.42;
  g.kutija(0, 0, 0, w, h, d, zid, m, { bez: 'dgz' });
  // Kamena osnova i snijeg uz zid.
  g.kutija(0, 0, 0, w * 1.02, h * 0.08, d * 1.02, '#8d8a86', m, { bez: 'dzg' });
  const e = 0.12 * Math.min(w, d);
  const X = w / 2 + e, Z = d / 2 + e;
  const sn = o.snijeg ?? 0.72;
  const deb = 0.05 * Math.min(w, d);
  /** Kosina: četiri ugla (dolje lijevo, dolje desno, gore desno, gore lijevo); dolje viri crijep, gore je snijeg. */
  const kosina = (a: T, b: T, cc: T, dd: T) => {
    const mj = (p: T, q: T, t: number, up = 0): T => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + up, p[2] + (q[2] - p[2]) * t];
    g.lice([a, b, cc, dd], krov, m);
    if (sn <= 0) return;
    const s0 = 1 - sn;
    const n = o.blizu ? 9 : 1;
    // Ivica snijega: ravna na dalekim krovovima, a na bliskim se topi nejednako.
    const t0 = (f: number) => (n === 1 ? s0 : Math.max(0.03, s0 + 0.1 * Math.sin(f * 9.4 + w * 3) + 0.05 * Math.sin(f * 23 + w)));
    for (let i = 0; i < n; i++) {
      const f0 = i / n, f1 = (i + 1) / n;
      const na = (f: number, t: number, up: number) => mj(mj(a, b, f), mj(dd, cc, f), t, up);
      const p0 = na(f0, t0(f0), deb), p1 = na(f1, t0(f1), deb);
      g.lice([p0, p1, na(f1, 1, deb * 1.3), na(f0, 1, deb * 1.3)], [SNIJEG_SJENA, SNIJEG_SJENA, SNIJEG, SNIJEG], m);
      g.lice([na(f0, t0(f0), 0), na(f1, t0(f1), 0), p1, p0], SNIJEG_SJENA, m);
    }
  };
  if (o.cetiri) {
    const s = Math.max(0, w - d) / 2;
    kosina([-X, h, Z], [X, h, Z], [s, h + k, 0], [-s, h + k, 0]);
    kosina([X, h, Z], [X, h, -Z], [s, h + k, 0], [s, h + k, 0]);
    kosina([-X, h, -Z], [-X, h, Z], [-s, h + k, 0], [-s, h + k, 0]);
  } else if (o.zabat) {
    g.lice([[-w / 2, h, d / 2], [w / 2, h, d / 2], [0, h + k * 0.94, d / 2]], zid, m);
    kosina([X, h - k * 0.12, Z], [X, h - k * 0.12, -Z], [0, h + k, -Z], [0, h + k, Z]);
    kosina([-X, h - k * 0.12, -Z], [-X, h - k * 0.12, Z], [0, h + k, Z], [0, h + k, -Z]);
  } else {
    for (const s of [-1, 1]) g.lice(s > 0 ? [[w / 2, h, d / 2], [w / 2, h, -d / 2], [w / 2, h + k * 0.94, 0]] : [[-w / 2, h, -d / 2], [-w / 2, h, d / 2], [-w / 2, h + k * 0.94, 0]], zid, m);
    kosina([-X, h - k * 0.12, Z], [X, h - k * 0.12, Z], [X, h + k, 0], [-X, h + k, 0]);
  }
  if (o.blizu) {
    // Snijeg uz temelj, balkon i ledenice.
    if (sn > 0) g.kutija(0, -0.02, 0.06 * d, w * 1.1, h * 0.1, d * 1.16, '#dfe9f2', m, { vrh: SNIJEG });
    if (!o.zabat) {
      const z = d / 2;
      const y = h * 0.5;
      g.kutija(-w * 0.24, y, z + 0.13, w * 0.42, 0.05, 0.26, '#6a4c36', m, { bez: 'z' });
      g.kutija(-w * 0.24, y + 0.22, z + 0.24, w * 0.44, 0.045, 0.05, '#6a4c36', m, { bez: 'z', vrh: sn > 0 ? SNIJEG : '#7d5a40' });
      for (let i = 0; i <= 8; i++) g.kutija(-w * 0.45 + (i / 8) * w * 0.42, y + 0.05, z + 0.24, 0.03, 0.17, 0.03, '#7d5a40', m, { bez: 'dgz' });
    }
    for (let i = 0; i < 9 && sn > 0; i++) {
      const x = -w / 2 + ((i + 0.5 + 0.3 * Math.sin(i * 5)) / 9) * w;
      if (!o.zabat) g.obrtno(x, h - k * 0.12, Z, [[0, -0.12 - 0.12 * Math.abs(Math.sin(i * 7.3)), '#eef7fc'], [0.028, 0, '#cfe2ee']], 4, m);
    }
  }
  // Strehe bacaju sjenu na zid.
  g.kutija(0, h * 0.93, 0, w * 1.005, h * 0.06, d * 1.005, '#8b8580', m, { bez: 'dgz' });
  if (o.prozori) prozori(g, o.prozori[0], o.prozori[1], w, h, d / 2, m, o.vrata);
  if (o.dimnjak !== undefined) {
    g.kutija(o.dimnjak * w, h + k * 0.35, -d * 0.12, w * 0.09, k * 0.95, w * 0.09, '#8a4a38', m, { bez: 'd' });
    g.kutija(o.dimnjak * w, h + k * 1.3, -d * 0.12, w * 0.12, k * 0.1, w * 0.12, sn > 0 ? SNIJEG : '#5f4a40', m, { bez: 'd' });
  }
}

/** Mreža prozora na prednjem zidu: okvir, staklo i snijeg na dasci. */
export function prozori(g: Gradja, nx: number, ny: number, w: number, h: number, z: number, m: THREE.Matrix4, vrata = false, y0 = 0.14, y1 = 0.9) {
  const pw = (w / nx) * 0.42, ph = ((h * (y1 - y0)) / ny) * 0.58;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) / nx - 0.5) * w * 0.94;
      const y = h * (y0 + ((j + 0.5) / ny) * (y1 - y0));
      const X = pw / 2, Y = ph / 2;
      if (vrata && j === 0 && i === Math.floor(nx / 2)) {
        g.lice([[x - X * 0.9, h * 0.04, z + 0.012 * w], [x + X * 0.9, h * 0.04, z + 0.012 * w], [x + X * 0.9, y + Y, z + 0.012 * w], [x - X * 0.9, y + Y, z + 0.012 * w]], '#5a3a26', m);
        continue;
      }
      const f = 0.2 * pw;
      g.lice([[x - X - f, y - Y - f, z + 0.008 * w], [x + X + f, y - Y - f, z + 0.008 * w], [x + X + f, y + Y + f, z + 0.008 * w], [x - X - f, y + Y + f, z + 0.008 * w]], '#f3ede0', m);
      g.sjaj = 0.45 + 0.55 * (((i * 7 + j * 13 + Math.round(w * 10)) % 5) / 4);
      if ((i * 5 + j * 3 + Math.round(w * 7)) % 4 === 0) g.sjaj = 0.02;
      g.lice([[x - X, y - Y, z + 0.014 * w], [x + X, y - Y, z + 0.014 * w], [x + X, y + Y, z + 0.014 * w], [x - X, y + Y, z + 0.014 * w]], '#46586a', m);
      g.sjaj = 0;
    }
}

/** Smreka: 2–4 kata grana sa snijegom na vrhovima. Visina 1. */
export function smreka(g: Gradja, x: number, y: number, z: number, h: number, sir: number, okret: number, katova = 3, strana = 6, sn = 0.6, m?: THREE.Matrix4) {
  const tamna = okret % 1 > 0.5 ? '#24423a' : '#1c3830';
  const srednja = '#3f6456';
  if (katova > 2) g.obrtno(x, y, z, [[0.035 * h, 0, '#4a3426'], [0.03 * h, 0.16 * h, '#4a3426']], 4, m);
  for (let k = 0; k < katova; k++) {
    const t = k / katova;
    const y0 = (0.1 + t * 0.78) * h, y1 = Math.min(1, 0.1 + t * 0.78 + 1.15 / katova) * h;
    const r = sir * h * (1 - t * 0.78);
    // Donja ivica je tamna, a prema vrhu kata leži snijeg.
    g.obrtno(x, y, z, sn > 0 ? [[r, y0, tamna], [r * 0.55, y0 + (y1 - y0) * 0.42, srednja], [0, y1, sn > 0.3 ? SNIJEG : '#8fb0a8']] : [[r, y0, tamna], [0, y1, srednja]], strana, m, false, okret + k * 0.6);
  }
}
