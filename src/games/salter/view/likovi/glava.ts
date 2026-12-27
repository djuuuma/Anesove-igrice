import type { Slucaj } from '../alat';
import { K } from './kosti';
import { bojaHex, glatko, mat, mix, stegni, talas, zvono, type ImeMat, type Modelar, type Tocka } from './modelar';

/**
 * Glava: oblik je zbir mekih tijela (lobanja, vilica, obrazi, nos, duplje), a mreža se „omota“ oko
 * njega zracima iz sredine. Zato nos i obrazi izrastaju iz lica umjesto da budu zalijepljeni.
 * Koordinate: sredina glave je ishodište, lice gleda prema +z, vrh lobanje je oko y = 1,35.
 */
export interface OpisGlave {
  koza: string;
  /** Širina, visina i dubina lobanje (1 = prosjek). */
  oblik?: readonly [number, number, number];
  vilica?: number;
  /** Koliko brada strši. */
  brada?: number;
  obrazi?: number;
  podbradak?: number;
  /** duz: koliko silazi, sir: širina, vrh: krupnoća vrha, van: koliko strši, grba: izbočina na korijenu. */
  nos?: { duz?: number; sir?: number; vrh?: number; van?: number; grba?: number };
  /** 0 = bez ušiju (marama, kosa preko ušiju). */
  usi?: number;
  /** Ćelav: potiljak se vidi, pa se crta cijela lobanja. */
  celav?: boolean;
  oci?: { razmak?: number; y?: number; r?: number; boja?: string; trepavice?: number; sjenilo?: string };
  obrve?: { boja: string; debljina?: number; duzina?: number; luk?: number; visina?: number };
  usta?: { y?: number; sirina?: number; debljina?: number; boja?: string };
  /** 0 = mlado lice, 1 = duboke bore. */
  godine?: number;
  rumen?: number;
  /** Neobrijana brada: jačina i boja. */
  cekinje?: number;
  pjege?: number;
}

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const elipsa = (x: number, y: number, z: number, a: number, b: number, c: number) => {
  const p = x / a, q = y / b, r = z / c;
  const k0 = Math.sqrt(p * p + q * q + r * r);
  if (k0 < 1e-6) return -Math.min(a, b, c);
  return (k0 * (k0 - 1)) / duz(p / a, q / b, r / c);
};
/**
 * smin(d, elipsa(…), k), ali bez računa kad je elipsoid toliko daleko da ništa ne mijenja: vrijednost je
 * tada sigurno veća od (k0 − 1) · najmanja poluosa. Rezultat je isti, a glava se omota dvostruko brže.
 */
const spoji = (d: number, x: number, y: number, z: number, a: number, b: number, c: number, k: number) => {
  const g = 1 + (d + k) / Math.min(a, b, c);
  const p = x / a, q = y / b, r = z / c;
  return g >= 1 && p * p + q * q + r * r >= g * g ? d : smin(d, elipsa(x, y, z, a, b, c), k);
};
const duz = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
const kapsula = (x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb: number) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = stegni(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz));
  return duz(x - ax - dx * h, y - ay - dy * h, z - az - dz * h) - ra - (rb - ra) * h;
};

const NU = 38;
const NV = 28;
/** Uglovi mreže su gušći oko nosa i usta. `u`, `v` ∈ [0, 1]. */
const ugaoA = (u: number) => {
  const t = 1 - 2 * u;
  return Math.PI * (0.5 * t + 0.5 * t * t * t);
};
const ugaoB = (v: number) => Math.PI * v + 0.42 * Math.sin(2 * Math.PI * v) + 0.1 * Math.sin(Math.PI * v);
const obrnuto = (f: (x: number) => number, y: number) => {
  let a = 0, b = 1;
  const raste = f(1) > f(0);
  for (let i = 0; i < 22; i++) {
    const s = (a + b) / 2;
    if (f(s) < y === raste) a = s;
    else b = s;
  }
  return (a + b) / 2;
};

export class Glava {
  readonly oko: { x: number; y: number; z: number; r: number };
  readonly ustaY: number;
  private readonly S: number;
  private readonly V: number;
  private readonly D: number;
  private readonly n: Required<NonNullable<OpisGlave['nos']>>;

  constructor(readonly o: OpisGlave) {
    [this.S, this.V, this.D] = o.oblik ?? [1, 1, 1];
    this.n = { duz: 1, sir: 1, vrh: 1, van: 1, grba: 0, ...o.nos };
    const r = o.oci?.r ?? 0.27;
    this.oko = { x: o.oci?.razmak ?? 0.41, y: o.oci?.y ?? 0.08, z: 0, r };
    this.ustaY = o.usta?.y ?? -0.72;
    // Oko sjedi tako da mu prednja strana malo proviri iz duplje.
    this.oko.z = this.naLicu(this.oko.x, this.oko.y) - r * 0.6;
  }

  /** Udaljenost do površine; `gola` = bez nosa i duplji (za kosu, kape i marame). */
  sdf(px: number, y: number, z: number, gola = false): number {
    const { S, V, D, o, n } = this;
    const x = Math.abs(px);
    const vil = o.vilica ?? 1;
    const obr = o.obrazi ?? 1;
    let d = elipsa(x, y - 0.3, z + 0.12, 1.06 * S, 1.06 * V, 1.12 * D);
    d = spoji(d, x, y + 0.36, z - 0.1, 0.83 * S * vil, 0.86 * V, 0.86, 0.32);
    if (o.podbradak) d = spoji(d, x, y + 1.02, z - 0.2, 0.62 * vil, 0.26 + o.podbradak * 0.14, 0.62, 0.24);
    if (gola) return d;
    d = spoji(d, x - 0.5 * S, y + 0.36, z - 0.6, 0.34 * obr, 0.32 * obr, 0.3 * obr, 0.2);
    const br = o.brada ?? 1;
    d = spoji(d, x, y + 1.02 * V, z - 0.66 - (br - 1) * 0.12, 0.27 * vil, 0.2, 0.22 * br, 0.24);
    d = spoji(d, x, y - this.ustaY, z - 0.74, 0.42, 0.24, 0.24, 0.2);
    d = smin(d, kapsula(x, y, z, 0.14, 0.42, 0.98 * D, 0.62 * S, 0.4, 0.74 * D, 0.1, 0.11), 0.2);
    const ox = this.oko.x, oy = this.oko.y;
    d = -spoji(-d, x - ox, y - oy, z - 1.16 * D, 0.31, 0.24, 0.3, 0.16);
    // Nos i brazda su samo sprijeda; iza ove ravni ne mijenjaju ništa.
    if (z < 0.4) return d;
    const vy = -0.1 - 0.2 * n.duz;
    const vz = 0.98 * D + 0.24 * n.van;
    d = smin(d, kapsula(x, y, z, 0, 0.24, 0.93 * D + n.grba * 0.05, 0, vy + 0.06, vz - 0.02, 0.1 + 0.02 * n.sir, 0.15 * n.vrh), 0.12);
    if (n.grba) d = spoji(d, x, y - 0.02, z - 1.04 * D - 0.06 * n.van, 0.1, 0.17, 0.1 + 0.05 * n.grba, 0.1);
    d = spoji(d, x, y - vy, z - vz, 0.17 * n.vrh * n.sir, 0.155 * n.vrh, 0.17 * n.vrh, 0.07);
    d = spoji(d, x - 0.165 * n.sir, y - vy + 0.045, z - vz + 0.13, 0.1 * n.sir, 0.095, 0.13, 0.06);
    // Brazda od nosa do ugla usana.
    d = smax(d, -kapsula(x, y, z, 0.3 * n.sir, vy + 0.0, 1.13 * D, 0.52, this.ustaY + 0.02, 0.98 * D, 0.03, 0.02), 0.12);
    return d;
  }

  /** Poluprečnik površine u smjeru (jedinični vektor). */
  zrak(dx: number, dy: number, dz: number, gola = false, od = 1.75): number {
    let t = od;
    for (let i = 0; i < 14; i++) {
      const d = this.sdf(dx * t, dy * t, dz * t, gola);
      t -= d * 0.92;
      if (Math.abs(d) < 0.0015) break;
    }
    return t;
  }

  /** z površine lica na (x, y), gledano sprijeda. */
  naLicu(x: number, y: number, gola = false): number {
    let z = 1.75;
    for (let i = 0; i < 24; i++) {
      const d = this.sdf(x, y, z, gola);
      z -= d * 0.9;
      if (d < 0.002) break;
    }
    return z;
  }

  normala(x: number, y: number, z: number, n: Tocka) {
    const e = 0.02;
    n.x = this.sdf(x + e, y, z) - this.sdf(x - e, y, z);
    n.y = this.sdf(x, y + e, z) - this.sdf(x, y - e, z);
    n.z = this.sdf(x, y, z + e) - this.sdf(x, y, z - e);
    const l = Math.hypot(n.x, n.y, n.z) || 1;
    n.x /= l;
    n.y /= l;
    n.z /= l;
  }

  /** Mjesto tačke lica na slici kože (0–1). */
  private uv(x: number, y: number): [number, number] {
    const z = this.naLicu(x, y);
    const r = Math.hypot(x, y, z);
    return [obrnuto(ugaoA, Math.atan2(x, z)), obrnuto(ugaoB, Math.acos(y / r))];
  }

  /**
   * Slika kože: bore, neobrijanost, pjegice. Osnovna boja i sjene su u tačkama mreže. Crta se dio po
   * dio, da jedan lik ne zaustavi igru.
   */
  *slikaj(g: CanvasRenderingContext2D, w: number, h: number, r: Slucaj): Generator<void, void> {
    const { o } = this;
    const god = o.godine ?? 0;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    // Blage toplije i hladnije mrlje, da koža ne bude plastika.
    for (let i = 0; i < 70; i++) {
      const x = r.n() * w, y = r.n() * h, R = r.od(14, 60);
      const s = g.createRadialGradient(x, y, 1, x, y, R);
      const boja = r.n() > 0.5 ? '214,96,66' : '150,120,96';
      s.addColorStop(0, `rgba(${boja},${r.od(0.02, 0.055)})`);
      s.addColorStop(1, `rgba(${boja},0)`);
      g.fillStyle = s;
      g.fillRect(x - R, y - R, 2 * R, 2 * R);
      if (i % 10 === 9) yield;
    }
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r.n() > 0.5 ? 'rgba(120,60,40,.05)' : 'rgba(255,255,255,.09)';
      g.fillRect(r.n() * w, r.n() * h, r.od(0.8, 2), r.od(0.8, 2.4));
      if (i % 650 === 649) yield;
    }
    const put = (t: readonly (readonly [number, number])[], sir: number, jac: number, boja = '122,52,32') => {
      const p = t.map(([x, y]) => this.uv(x, y)).map(([u, v]) => [u * w, (1 - v) * h] as const);
      for (const [deb, a, pom, c] of [[sir * 4.5, jac * 0.12, 0, boja], [sir * 2.2, jac * 0.16, 0, boja], [sir * 0.8, jac * 0.3, 0, boja], [sir * 1.4, jac * 0.4, sir * 1.6, '255,255,255']] as const) {
        g.strokeStyle = `rgba(${c},${a})`;
        g.lineWidth = deb;
        g.lineCap = 'round';
        g.beginPath();
        p.forEach(([x, y], i) => {
          const z = p[i + 1];
          if (i === 0) g.moveTo(x, y + pom);
          else if (z) g.quadraticCurveTo(x, y + pom, (x + z[0]) / 2, (y + z[1]) / 2 + pom);
          else g.lineTo(x, y + pom);
        });
        g.stroke();
      }
    };
    const { x: ox, y: oy } = this.oko;
    const uy = this.ustaY;
    if (god > 0.12)
      for (let i = 0; i < (god > 0.55 ? 3 : 2); i++) {
        const y = 0.62 + i * 0.13;
        const d = 0.5 - i * 0.05;
        put([[-d, y - 0.02], [-d / 2, y + 0.03], [0, y + 0.005], [d / 2, y + 0.03], [d, y - 0.02]], 2.2, god * 0.8);
        yield;
      }
    for (const s of [-1, 1]) {
      put([[s * 0.24, -0.26], [s * 0.38, -0.42], [s * 0.47, uy + 0.1], [s * 0.48, uy - 0.04]], 2.4, 0.2 + god * 0.6);
      yield;
      if (god > 0.2) {
        put([[s * (ox - 0.2), oy - 0.27], [s * ox, oy - 0.36], [s * (ox + 0.22), oy - 0.27]], 2.2, god * 0.75);
        if (god > 0.6) put([[s * (ox - 0.12), oy - 0.38], [s * ox, oy - 0.44], [s * (ox + 0.16), oy - 0.38]], 1.8, god * 0.5);
        yield;
        for (const [a, b] of [[0.1, 0.09], [0.0, 0.0], [-0.1, -0.1]] as const)
          put([[s * (ox + 0.29), oy + a * 0.7], [s * (ox + 0.4), oy + b + a * 0.6]], 1.8, god * 0.7);
        yield;
        put([[s * 0.07, 0.34], [s * 0.085, 0.46]], 2, god * 0.6);
        put([[s * 0.42, uy - 0.08], [s * 0.45, uy - 0.24]], 2, god * 0.45);
        yield;
      }
    }
    if (o.pjege) {
      for (let i = 0; i < 70 * o.pjege; i++) {
        const x = (r.n() + r.n() - 1) * 0.85, y = -0.22 + (r.n() + r.n() - 1) * 0.3;
        const [u, v] = this.uv(x, y);
        g.fillStyle = `rgba(150,78,44,${r.od(0.18, 0.42)})`;
        g.beginPath();
        g.ellipse(u * w, (1 - v) * h, r.od(1, 2.3), r.od(1, 2.6), 0, 0, 7);
        g.fill();
        if (i % 8 === 7) yield;
      }
    }
    if (o.cekinje) {
      for (let i = 0; i < 5200; i++) {
        if (i % 400 === 399) yield;
        const u = r.n(), v = r.od(0.45, 1);
        const a = ugaoA(u), b = ugaoB(v);
        const j = this.maskaBrade(Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a));
        if (r.n() > j) continue;
        g.fillStyle = `rgba(60,46,42,${o.cekinje * r.od(0.12, 0.42)})`;
        g.fillRect(u * w, (1 - v) * h, 0.8, r.od(0.8, 1.5));
      }
    }
  }

  /** Gdje raste brada (smjer iz sredine glave): 0–1. Zalisci, vilica i brkovi, bez usana. */
  maskaBrade(x: number, y: number, z: number, visina = 0): number {
    const ax = Math.abs(x);
    const l = Math.hypot(x, y, z) || 1;
    const Y = (y / l) * 1.15, X = (ax / l) * 1.15, Z = z / l;
    // Gornja granica: od zaliska pada prema uglu usana.
    const granica = mix(-0.42, 0.1, glatko(0.45, 0.98, X)) + visina;
    let m = glatko(granica + 0.05, granica - 0.09, Y) * glatko(-0.25, 0.02, Z);
    const usne = zvono(X / 0.3, 1) * zvono((Y - this.ustaY * 0.93) / 0.1, 1);
    m *= 1 - glatko(0.35, 0.75, usne);
    m = Math.max(m, zvono((Y + 0.5) / 0.09, 1) * glatko(0.42, 0.3, X) * (Z > 0 ? 1 : 0) * 0.95);
    return m;
  }

  /** Lice, uši, oči, kapci, obrve i usta. `mk` = materijal kože (sa slikom). */
  napravi(m: Modelar, mk: ImeMat) {
    this.lobanja(m, mk);
    this.uho(m, mk);
    this.oci(m, mk);
    this.usta(m, mk);
  }

  private lobanja(m: Modelar, mk: ImeMat) {
    const { o } = this;
    const rum = o.rumen ?? 0.5;
    const crvena = bojaHex('#cf4a34');
    const mrak = bojaHex(o.koza).clone().multiplyScalar(0.4).lerp(bojaHex('#7a2f22'), 0.35);
    const siva = bojaHex('#5c5550');
    const vy = -0.1 - 0.2 * this.n.duz;
    let zadnji = 1.5;
    m.ploha(mk, NU, NV, (u, v, q) => {
      const a = ugaoA(u), b = ugaoB(v);
      const s = Math.sin(b);
      const dx = s * Math.sin(a), dy = Math.cos(b), dz = s * Math.cos(a);
      const r = this.zrak(dx, dy, dz, false, u === 0 ? 1.75 : Math.min(1.75, zadnji + 0.22));
      zadnji = r;
      q.x = dx * r;
      q.y = dy * r;
      q.z = dz * r;
    }, {
      boja: o.koza, zatvoren: true, kost: K.glava, lako: 1.15,
      skriveno: o.celav ? undefined : (p) => p.y > 0.12 - Math.max(0, p.z + 0.35) * 1.4 && p.z < 0.42 && p.y + p.z * 0.2 > -0.1,
      bojar: (p, n, c) => {
        // Sjena u udubljenjima: koliko je vazduha ispred površine.
        const e = 0.16;
        const ao = stegni(this.sdf(p.x + n.x * e, p.y + n.y * e, p.z + n.z * e) / e);
        const x = Math.abs(p.x);
        const cr = rum * (
          0.42 * zvono(Math.hypot(x - 0.56, p.y + 0.34) / 0.3, 1) * (p.z > 0 ? 1 : 0)
          + 0.4 * zvono(Math.hypot(p.x, p.y - vy + 0.02) / 0.2, 1) * glatko(0.9, 1.15, p.z)
          + 0.16 * zvono((p.y + 1.05) / 0.2, 1) * zvono(p.x / 0.3, 1));
        c.lerp(crvena, Math.min(0.5, cr));
        if (o.cekinje) c.lerp(siva, this.maskaBrade(p.x, p.y, p.z) * 0.34 * o.cekinje);
        const duplja = zvono(Math.hypot((x - this.oko.x) / 0.34, (p.y - this.oko.y) / 0.27), 1) * (p.z > 0 ? 1 : 0);
        c.lerp(mrak, Math.pow(1 - ao, 1.3) * 0.42 + duplja * 0.14 + glatko(-0.86, -1.3, p.y) * 0.3 * glatko(0.9, 0.2, p.z));
        c.multiplyScalar(1 + 0.05 * glatko(0.3, 1, p.y));
      },
    });
  }

  private uho(m: Modelar, mk: ImeMat) {
    const v = this.o.usi ?? 1;
    if (!v) return;
    const tamna = bojaHex('#a3402c');
    for (const s of [-1, 1]) {
      const x = this.zrak(s * 0.995, 0.0, -0.1, true) * 0.965;
      const M = mat(s * x, -0.03, -0.1, 0.05, s * -0.42, s * 0.12, v * s, v, v);
      m.ploha(mk, 13, 7, (u, w, q) => {
        const a = u * Math.PI * 2;
        const c = Math.cos(a), si = Math.sin(a);
        // Obris školjke: šira gore, uža resica.
        const R = 0.3 * (1 + 0.16 * si) * (1 - 0.12 * c);
        const k = [0, 0.42, 0.72, 0.9, 1, 0.98, 0.8, 0.45][Math.round(w * 7)]!;
        const van = [0.06, 0.02, 0.05, 0.17, 0.16, 0.08, 0.0, -0.12][Math.round(w * 7)]!;
        q.z = -c * R * k * 0.72 - 0.03;
        q.y = si * R * k;
        q.x = van + (si < -0.6 ? 0.02 : 0);
      }, {
        boja: this.o.koza, zatvoren: true, okreni: true, kost: K.glava, m: M, uv: [0, 0],
        bojar: (_p, _n, c, _u, w) => c.lerp(tamna, w < 0.35 ? 0.42 : w < 0.6 ? 0.2 : 0.14),
      });
    }
  }

  private oci(m: Modelar, mk: ImeMat) {
    const { o, oko } = this;
    const R = oko.r;
    const duz = bojaHex(o.oci?.boja ?? '#5b3a20');
    const tre = o.oci?.trepavice ?? 0.25;
    const kapak = o.oci?.sjenilo ?? o.koza;
    const prsteni = [0, 0.27, 0.27, 0.4, 0.55, 0.62, 0.62, 0.9, 1.35, 1.7];
    const bjel = bojaHex('#f7efe2');
    for (const s of [-1, 1]) {
      const L = s < 0;
      m.ploha('sjaj', 12, prsteni.length - 1, (u, v, q) => {
        const a = u * Math.PI * 2;
        const b = prsteni[Math.round(v * (prsteni.length - 1))]!;
        // Rožnjača je malo ispupčena.
        const r = R * (b < 0.63 ? 1.02 : 1);
        q.x = Math.sin(b) * Math.cos(a) * r;
        q.y = Math.sin(b) * Math.sin(a) * r;
        q.z = Math.cos(b) * r;
      }, {
        boja: '#000000', kost: L ? K.okoL : K.okoD, zatvoren: true, okreni: true, lako: 0.6,
        bojar: (p, _n, c, u, v) => {
          const i = Math.round(v * (prsteni.length - 1));
          if (i < 2) c.setRGB(0.006, 0.004, 0.004);
          else if (i < 6) {
            c.copy(duz).multiplyScalar((i === 5 ? 0.32 : i === 4 ? 0.95 : 0.7) * (1 + 0.28 * Math.sin(u * 40)));
            if (p.y < 0) c.multiplyScalar(1 + 0.7 * stegni(-p.y / (R * 0.5)));
          } else {
            c.copy(bjel);
            // Sjena gornjeg kapka i topli uglovi.
            c.multiplyScalar(1 - 0.34 * glatko(0.1, 0.9, p.y / R));
            c.r *= 1;
            c.g *= 1 - 0.12 * glatko(0.5, 1, Math.abs(p.x) / R);
            c.b *= 1 - 0.16 * glatko(0.5, 1, Math.abs(p.x) / R);
          }
        },
      });
      // Odsjaj svjetla: stoji s glavom, ne s okom.
      m.ploha('sjaj', 12, 2, (u, v, q) => {
        const a = u * Math.PI * 2;
        q.x = s * oko.x - 0.07 + Math.cos(a) * 0.036 * v;
        q.y = oko.y + 0.085 + Math.sin(a) * 0.041 * v;
        q.z = oko.z + R * 0.985 + 0.012 * (1 - v * v);
      }, { boja: '#ffffff', kost: K.glava, zatvoren: true, okreni: true, lako: 0.7, bojar: (_p, _n, c) => c.setRGB(3, 2.9, 2.7) });
      const rk = R * 1.1;
      const ivica = bojaHex('#2a1712');
      const kap = bojaHex(kapak);
      const sjenaK = bojaHex(o.koza).clone().lerp(bojaHex('#7a2c1e'), 0.4);
      /** Kapak: rotira oko x ose oka, polovi su u uglovima oka, pa je otvor bademast. */
      const kapakPloha = (gornji: boolean) => {
        const uglovi = gornji ? [0, 0, 0.16, 0.5, 1.05, 1.7, 2.4] : [0, 0, 0.2, 0.7, 1.5];
        const nv = uglovi.length - 1;
        m.ploha(mk, 12, nv, (u, v, q) => {
          const red = Math.round(v * nv);
          const a = (gornji ? 1 : -1) * uglovi[red]!;
          const b = Math.PI * (0.03 + 0.94 * u);
          const r = red === 0 ? rk * 0.92 : red === 1 ? rk * 1.0 : red === 2 ? rk * 1.045 : rk * 1.02;
          const ring = Math.sin(b) * r;
          q.x = -Math.cos(b) * r * 1.04;
          q.y = Math.sin(a) * ring;
          q.z = Math.cos(a) * ring;
        }, {
          boja: o.koza, kost: gornji ? (L ? K.kapakL : K.kapakD) : L ? K.donjiL : K.donjiD, okreni: !gornji, uv: [0, 0], lako: 0.6,
          bojar: (_p, _n, c, u, v) => {
            const red = Math.round(v * nv);
            if (gornji) c.copy(kap);
            if (red <= 1) c.lerp(ivica, gornji ? 0.72 + tre * 0.25 : 0.32);
            else if (red === 2 && gornji) c.lerp(ivica, tre * 0.3);
            else c.lerp(sjenaK, 0.16 + 0.3 * glatko(0.5, 1, v) + 0.14 * Math.abs(u - 0.5));
          },
        });
      };
      kapakPloha(true);
      kapakPloha(false);
      if (tre > 0.5)
        // Trepavice na vanjskom uglu.
        for (const k of [0, 1, 2]) {
          const u0 = 0.7 + k * 0.09;
          const b = Math.PI * (s > 0 ? u0 : 1 - u0);
          const x0 = -Math.cos(b) * rk, z0 = Math.sin(b) * rk;
          m.cijev('kosa', [[x0, 0.0, z0], [x0 * 1.12, 0.02, z0 + 0.05], [x0 * 1.22, 0.075, z0 + 0.055]], (t) => 0.02 * (1 - t * 0.85), 3, 4, {
            boja: '#1c1210', kost: L ? K.kapakL : K.kapakD,
          });
        }
      const ob = o.obrve;
      if (ob) {
        const d = ob.duzina ?? 1;
        const y0 = oko.y + 0.4 + (ob.visina ?? 0);
        const luk = ob.luk ?? 0.08;
        const pt = (x: number, y: number, van: number): [number, number, number] => {
          const z = this.naLicu(x, y);
          return [s * (x - oko.x), y - y0, z + van - this.obrvaZ()];
        };
        const deb = 0.075 * (ob.debljina ?? 1);
        m.cijev('kosa', [pt(oko.x - 0.27 * d, y0 - 0.03, 0.02), pt(oko.x - 0.05, y0 + luk, 0.035), pt(oko.x + 0.17 * d, y0 + luk * 0.8, 0.03), pt(oko.x + 0.36 * d, y0 - 0.07, 0)],
          (t) => deb * (0.55 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 0.75 + 0.2))) * (1 - 0.72 * glatko(0.62, 1, t)) * (1 + 0.04 * Math.sin(t * 30)), 9, 6,
          {
            boja: ob.boja, kost: L ? K.obrvaL : K.obrvaD, uv: [1, 3],
            bojar: (_p, _n, c, u, v) => c.multiplyScalar(0.8 + 0.4 * Math.abs(Math.sin(v * 23 + u * 9))),
          }, [0.62, 1]);
      }
    }
  }

  /** Osnovni položaj kosti obrve. */
  obrvaY() {
    return this.oko.y + 0.4 + (this.o.obrve?.visina ?? 0);
  }
  obrvaZ() {
    return this.naLicu(this.oko.x, this.obrvaY());
  }

  private usta(m: Modelar, mk: ImeMat) {
    const { o } = this;
    const us = o.usta ?? {};
    const w = (us.sirina ?? 1) * 0.34;
    const deb = us.debljina ?? 1;
    const y0 = this.ustaY;
    const boja = us.boja ?? '#b2654d';
    const mrak = bojaHex('#3b120e');
    const crta = (s: number) => y0 + 0.045 * s * s - 0.02 * zvono(s / 0.16, 1);
    const tez = (gornja: boolean) => (_p: Tocka, u: number, _v: number, t: number[]) => {
      const s = u * 2 - 1;
      const k = glatko(0.3, 1, Math.abs(s));
      t[0] = s < 0 ? K.ustaL : K.ustaD;
      t[1] = k;
      t[2] = gornja ? K.glava : K.usna;
      t[3] = 1 - k;
    };
    const usna = (gornja: boolean) => {
      const nv = 4;
      m.ploha(mk, 14, nv, (u, v, q) => {
        const s = u * 2 - 1;
        const kraj = Math.pow(Math.max(0, 1 - s * s), 0.55);
        const h = gornja
          ? 0.1 * deb * kraj * (1 - 0.22 * zvono(s / 0.13, 1) + 0.12 * zvono((Math.abs(s) - 0.25) / 0.16, 1)) + 0.008
          : 0.135 * deb * kraj + 0.008;
        q.x = s * w;
        const y = crta(s) + (gornja ? 1 : -1) * h * v;
        q.y = y;
        const isp = Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.14)) * h * (gornja ? 0.62 : 0.8);
        q.z = this.naLicu(q.x, y) + isp + 0.022 * (1 - v) - (v > 0.99 ? 0.012 : 0);
      }, {
        boja, kost: tez(gornja), okreni: !gornja, uv: [0, 0], lako: 0.2,
        bojar: (_p, _n, c, u, v) => {
          c.lerp(mrak, 0.62 * (1 - glatko(0, 0.3, v)) + 0.18 * Math.abs(u * 2 - 1));
          c.lerp(bojaHex(o.koza), 0.6 * glatko(0.72, 1, v));
          if (!gornja) c.multiplyScalar(1 + 0.16 * zvono((v - 0.5) / 0.25, 1));
        },
      });
    };
    usna(true);
    usna(false);
    // Unutrašnjost i zubi: vide se tek kad se donja usna spusti.
    m.ploha(mk, 10, 2, (u, v, q) => {
      const s = (u * 2 - 1) * 0.94;
      q.x = s * w;
      q.y = crta(s) + 0.012 - v * 0.03;
      q.z = this.naLicu(q.x, q.y) + 0.012;
    }, {
      boja: '#2c0c0b', uv: [0, 0], okreni: true, lako: 0.2,
      kost: (_p, u, v, t) => {
        const s = (u * 2 - 1) * 0.94;
        const k = glatko(0.3, 1, Math.abs(s));
        t[0] = s < 0 ? K.ustaL : K.ustaD;
        t[1] = k;
        t[2] = K.usna;
        t[3] = (1 - k) * v;
        t[4] = K.glava;
        t[5] = (1 - k) * (1 - v);
      },
    });
    m.ploha('sjaj', 8, 1, (u, v, q) => {
      const s = (u * 2 - 1) * 0.62;
      q.x = s * w;
      q.y = crta(s) + 0.004 - v * 0.068;
      q.z = this.naLicu(q.x, crta(s)) + 0.02;
    }, {
      boja: '#efe6d2', okreni: true, lako: 0.2, bojar: (_p, _n, c, u) => c.multiplyScalar(0.72 - 0.25 * Math.abs(u * 2 - 1)),
      kost: (_p, u, _v, t) => {
        const s = (u * 2 - 1) * 0.62;
        const k = glatko(0.3, 1, Math.abs(s));
        t[0] = s < 0 ? K.ustaL : K.ustaD;
        t[1] = k;
        t[2] = K.glava;
        t[3] = 1 - k;
      },
    });
  }
}

/* ───────────── kosa, brada, brkovi ───────────── */

export interface OpisKape {
  /** Koliko je tjeme nagnuto nazad (rad). */
  nagib?: number;
  /** Rub i debljina po uglu oko tjemena: [ugao° od lica prema potiljku, dužina (rad od tjemena), debljina]. */
  rub: readonly (readonly [number, number, number])[];
  /** Debljina na tjemenu. */
  vrh: number;
  /** Od kog dijela dužine kosa počinje (za ćelave: vijenac). */
  od?: number;
  pramenova?: number;
  dubina?: number;
  /** Kovrče: visina i broj po krugu. */
  kovrce?: readonly [number, number];
  /** Razdjeljak: puni se više na jednu stranu (−1…1). */
  strana?: number;
  boja: string;
  /** Boja zalizaka i krajeva (sijede). */
  boja2?: string;
  /** Gdje počinje `boja2` po dužini (0–1). */
  prelaz?: number;
  mreza?: readonly [number, number];
  mat?: ImeMat;
  uv?: readonly [number, number];
  /** Dodatak poluprečniku po smjeru (za nabore marame, obode…). */
  dodatak?: (ugao: number, t: number) => number;
  ivica?: number;
}

/** Vrijednost sa liste [ugao, a, b] uz glatko umetanje; simetrično lijevo i desno. */
function saListe(l: readonly (readonly [number, number, number])[], ugao: number, k: 1 | 2): number {
  const x = (Math.abs(ugao) * 180) / Math.PI;
  for (let i = 1; i < l.length; i++) if (x <= l[i]![0]) return mix(l[i - 1]![k], l[i]![k], glatko(l[i - 1]![0], l[i]![0], x));
  return l[l.length - 1]![k];
}

/** Kosa, kapa ili marama kao debela kora oko lobanje; pramenovi idu od tjemena prema rubu. */
export function kora(m: Modelar, g: Glava, o: OpisKape) {
  const t0 = o.nagib ?? 0.35;
  const ct = Math.cos(t0), st = Math.sin(t0);
  const [nu, nv] = o.mreza ?? [32, 9];
  const od = o.od ?? 0;
  const c2 = o.boja2 ? bojaHex(o.boja2) : null;
  const n = o.pramenova ?? 0;
  m.ploha(o.mat ?? 'kosa', nu, nv, (u, v, q) => {
    const th = (u * 2 - 1) * Math.PI;
    const doo = saListe(o.rub, th, 1);
    const t = od + (1 - od) * v;
    const b = doo * t;
    const sb = Math.sin(b), cb = Math.cos(b);
    const fx = Math.sin(th) * sb, ff = Math.cos(th) * sb;
    const dx = fx, dy = cb * ct + ff * st, dz = -cb * st + ff * ct;
    let d = mix(o.vrh, saListe(o.rub, th, 2), glatko(0.1, 0.75, t));
    if (o.strana) d += o.strana * Math.sin(th) * 0.09 * (1 - t * 0.6);
    if (n) d += (o.dubina ?? 0.03) * (Math.sin(th * n + Math.sin(t * 5) * 0.7) * 0.7 + Math.sin(th * n * 0.41 + 1.3) * 0.5) * glatko(0.05, 0.5, t);
    if (o.kovrce) {
      const [vis, k] = o.kovrce;
      d += vis * (Math.sin(th * k * Math.max(0.3, sb) + Math.sin(b * 7) * 1.4) * Math.sin(b * k * 0.95 + Math.sin(th * 3) * 1.1) * 0.8 + 0.25 * talas(dx * 5, dy * 5, dz * 5));
    }
    d += o.dodatak?.(th, t) ?? 0;
    const iv = o.ivica ?? 0.045;
    // Rub se zaobli i uvuče ispod površine.
    const kraj = Math.pow(glatko(0.8, 1, v), 1.6);
    const poc = od > 0 ? Math.pow(1 - glatko(0, 0.25, v), 1.5) : 0;
    d = mix(d, -iv, Math.max(kraj, poc));
    const r = g.zrak(dx, dy, dz, true) + d;
    q.x = dx * r;
    q.y = dy * r;
    q.z = dz * r;
  }, {
    boja: o.boja, kost: K.glava, zatvoren: true, uv: o.uv ?? [10, 1.6], okreni: true, lako: o.kovrce ? 2.2 : 1.25,
    bojar: (_p, no, c, u, v) => {
      if (c2) c.lerp(c2, glatko((o.prelaz ?? 0.5) - 0.2, (o.prelaz ?? 0.5) + 0.2, v + 0.1 * Math.sin(u * 60)));
      if ((o.mat ?? 'kosa') === 'kosa') {
        c.multiplyScalar(0.88 + 0.2 * Math.sin(u * Math.PI * 2 * 17 + 2 * Math.sin(v * 4)) * 0.6 + 0.12 * Math.sin(u * 131));
        c.multiplyScalar(0.8 + 0.28 * glatko(-0.6, 0.9, no.y));
      }
      c.multiplyScalar(1 - 0.25 * glatko(0.8, 1, v));
    },
  });
}

/** Jedan pramen: spljoštena cijev koja se stanjuje. */
export function pramen(
  m: Modelar, t: readonly (readonly [number, number, number])[], r: number, boja: string,
  o: { kost?: number; duz?: number; krug?: number; ravno?: number; gore?: readonly [number, number, number]; kraj?: number; lako?: number } = {},
) {
  m.cijev('kosa', t, (x) => r * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, x * 0.7 + 0.22))) * (1 - (1 - (o.kraj ?? 0.08)) * Math.pow(x, 2.6)), o.duz ?? 6, o.krug ?? 6, {
    boja, kost: o.kost ?? K.glava, uv: [2, 1.5], lako: o.lako ?? 2,
    bojar: (_p, n, c, u, v) => {
      c.multiplyScalar(0.82 + 0.22 * Math.sin(u * Math.PI * 6 + v * 2) + 0.2 * glatko(-0.4, 0.9, n.y));
    },
  }, [1, o.ravno ?? 0.6], o.gore ?? [0, 0, 1]);
}

/** Kratka uredna brada: zalisci, vilica i podbradak u jednom komadu, a brkovi posebno. */
export function brada(m: Modelar, g: Glava, boja: string, debljina: number, o: { boja2?: string } = {}) {
  const c2 = o.boja2 ? bojaHex(o.boja2) : null;
  const koza = bojaHex(g.o.koza);
  const uy = g.ustaY;
  /** Ugao od tjemena na kome je površina na visini `y`. */
  const ugao = (a: number, y: number) => {
    let R = 1;
    let b = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      b = Math.acos(stegni(y / R, -0.98, 0.98));
      R = g.zrak(Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a));
    }
    return b;
  };
  const kora_ = (nu: number, nv: number, A: number, gore: (a: number) => number, dolje: (a: number) => number, deb: number) => {
    const b0: number[] = [], b1: number[] = [];
    for (let i = 0; i <= nu; i++) {
      const a = mix(-A, A, i / nu);
      b0.push(ugao(a, gore(a)));
      b1.push(ugao(a, dolje(a)));
    }
    m.ploha('kosa', nu, nv, (u, v, q) => {
      const a = mix(-A, A, u);
      const i = Math.round(u * nu);
      const b = mix(b0[i]!, b1[i]!, v);
      const s = Math.sin(b);
      const dx = s * Math.sin(a), dy = Math.cos(b), dz = s * Math.cos(a);
      const rub = glatko(0, 0.3, v) * glatko(1, 0.8, v) * glatko(0, 0.1, Math.min(u, 1 - u));
      const r = g.zrak(dx, dy, dz) + mix(-0.012, deb * (1 + 0.14 * Math.sin(a * 31 + b * 9)), rub);
      q.x = dx * r;
      q.y = dy * r;
      q.z = dz * r;
    }, {
      boja, kost: K.glava, okreni: true, uv: [A * 6, 1.6],
      bojar: (p, n, c, u, v) => {
        if (c2) c.lerp(c2, 0.6 * zvono(p.x / 0.35, 1));
        c.multiplyScalar(0.84 + 0.14 * Math.sin(u * 113) * Math.sin(v * 9 + u * 40) + 0.2 * glatko(-0.8, 0.6, n.y));
        // Uz ivicu se kroz dlake vidi koža.
        c.lerp(koza, 0.55 * glatko(0.2, 0, v));
      },
    });
  };
  kora_(30, 7, 1.6, (a) => {
    const x = Math.abs(a);
    return x < 0.5 ? mix(uy - 0.2, uy + 0.08, glatko(0.3, 0.5, x)) : mix(uy + 0.08, 0.2, Math.pow((x - 0.5) / 1.1, 1.7));
  }, (a) => mix(uy - 0.62, -0.62, glatko(0.5, 1.5, Math.abs(a))), debljina);
  kora_(16, 4, 0.52, (a) => uy + 0.26 - 0.16 * Math.pow(Math.abs(a) / 0.52, 2), (a) => uy + 0.075 - 0.13 * Math.pow(Math.abs(a) / 0.52, 2), debljina * 0.95);
}

/** Brkovi: dva krila iz više pramenova. `oblik`: spušteni, ravni ili uvijeni krajevi. */
export function brkovi(m: Modelar, g: Glava, boja: string, o: { sirina?: number; debljina?: number; krajevi?: number; boja2?: string } = {}) {
  const w = o.sirina ?? 1;
  const d = o.debljina ?? 1;
  const k = o.krajevi ?? -0.12;
  const y0 = g.ustaY + 0.16;
  const pt = (s: number, x: number, y: number, van: number): [number, number, number] => [s * x, y, g.naLicu(Math.abs(x), y) + van];
  for (const s of [-1, 1]) {
    const kost = (_p: Tocka, _u: number, v: number, t: number[]) => {
      t[0] = s < 0 ? K.ustaL : K.ustaD;
      t[1] = v * 0.6;
      t[2] = K.glava;
      t[3] = 1 - v * 0.6;
    };
    for (const [dy, r, sir, van] of [[0.0, 0.12, 1.06, 0.045], [0.06, 0.095, 0.88, 0.075]] as const) {
      const W = w * sir;
      m.cijev('kosa', [
        pt(s, -0.07, y0 + dy - 0.01, van - 0.02), pt(s, 0.17 * W, y0 + dy + 0.015, van + 0.03),
        pt(s, 0.36 * W, y0 + dy - 0.06 + k * 0.25, van + 0.02), pt(s, 0.54 * W, y0 + dy - 0.1 + k, van - 0.01),
      ], (t) => r * d * (0.35 + 0.85 * Math.sin(Math.PI * Math.min(1, t * 0.76 + 0.1))) * (1 - 0.88 * Math.pow(t, 2.4)) * mix(0.1, 1, glatko(0, 0.14, t)), 9, 6, {
        boja: r < 0.1 && o.boja2 ? o.boja2 : boja, kost, uv: [3, 1.4],
        bojar: (_p, n, c, u, v) => c.multiplyScalar(0.78 + 0.2 * Math.sin(u * Math.PI * 8 + v * 3) + 0.22 * glatko(-0.5, 0.9, n.y)),
      }, [1, 0.72]);
    }
  }
}

/* ───────────── naočale ───────────── */

export interface OpisNaocala {
  boja: string;
  mat?: 'sjaj' | 'metal';
  /** Poluprečnik okvira po x i y. */
  rx?: number;
  ry?: number;
  /** 2 = krug, više = četvrtasto. */
  uglasto?: number;
  debljina?: number;
  /** Spuštene na nos. */
  y?: number;
  /** „Mačje oči“: podignut vanjski ugao. */
  macka?: number;
  staklo?: boolean;
  tamna?: boolean;
}

export function naocale(m: Modelar, g: Glava, o: OpisNaocala) {
  const { x: ox, y: oy } = g.oko;
  const rx = o.rx ?? 0.36, ry = o.ry ?? 0.34, d = o.debljina ?? 0.032;
  const y0 = oy + (o.y ?? 0);
  const z0 = g.oko.z + g.oko.r + 0.15 + (o.y ? -o.y * 0.35 : 0);
  const mt = o.mat ?? 'sjaj';
  const e = 2 / (o.uglasto ?? 2);
  if (o.staklo !== false && !o.tamna) m.izaStakla([K.okoL, K.okoD]);
  const rub = (a: number): [number, number] => {
    const c = Math.cos(a), s = Math.sin(a);
    const X = Math.sign(c) * Math.pow(Math.abs(c), e), Y = Math.sign(s) * Math.pow(Math.abs(s), e);
    return [X * rx, Y * ry + (o.macka ?? 0) * Math.max(0, X) * Math.max(0, Y + 0.4)];
  };
  for (const s of [-1, 1]) {
    const M = mat(s * (ox + 0.02), y0, z0, 0, s * 0.2, 0, s, 1, 1);
    m.ploha(mt, 5, 20, (u, v, q) => {
      const a = v * Math.PI * 2, b = u * Math.PI * 2;
      const [x, y] = rub(a);
      const [x2, y2] = rub(a + 0.01);
      const tx = x2 - x, ty = y2 - y, l = Math.hypot(tx, ty) || 1;
      q.x = x + (ty / l) * Math.cos(b) * d;
      q.y = y - (tx / l) * Math.cos(b) * d;
      q.z = -Math.sin(b) * d;
    }, { boja: o.boja, zatvoren: true, kost: K.glava, m: M, lako: [0.2, 0.7] });
    if (o.staklo !== false)
      m.ploha('staklo', 16, 1, (u, v, q) => {
        const [x, y] = rub(u * Math.PI * 2);
        q.x = x * (1 - v);
        q.y = y * (1 - v);
        q.z = 0.03 * v;
      }, { boja: o.tamna ? '#20242a' : '#ffffff', zatvoren: true, kost: K.glava, m: M });
    const ux = g.zrak(s * 0.995, 0.02, -0.1, true);
    m.cijev(mt, g.o.usi === 0
      ? [[s * (ox + rx * 1.0), y0 + ry * 0.25, z0 - 0.06], [s * (ux - 0.02), y0 + ry * 0.2, z0 - 0.4], [s * (ux - 0.12), 0.1, 0.1]]
      : [
        [s * (ox + rx * 1.0), y0 + ry * 0.25, z0 - 0.06], [s * (ux + 0.03), y0 + ry * 0.2, z0 - 0.45],
        [s * (ux + 0.05), 0.12, 0.05], [s * (ux + 0.04), 0.02, -0.2],
      ], d * 0.85, 5, 4, { boja: o.boja, kost: K.glava });
  }
  m.cijev(mt, [[-(ox - rx * 0.86), y0 + ry * 0.2, z0 + 0.0], [0, y0 + ry * 0.36, z0 + 0.05], [ox - rx * 0.86, y0 + ry * 0.2, z0 + 0.0]], d * 0.95, 6, 5, { boja: o.boja, kost: K.glava });
}
