/**
 * Alat za crtanje zvuka u brojeve, bez Web Audija i bez DOM-a (zove ga radnik, van glavne niti).
 * `Crtac` pravi jednokanalne slojeve (šum, udarci, žice, trube, glas), a `Miks` ih slaže u stereo
 * snimak, doda odjek i zasićenje. Sve ide iz sjemena, pa je isti zvuk uvijek isti.
 */

export type Niz = Float32Array<ArrayBuffer>;
/** Broj, ili vrijednost koja se mijenja s vremenom (s). */
export type Kriva = number | ((t: number) => number);

const TAU = Math.PI * 2;

export function slucajno(sjeme: number): () => number {
  let a = sjeme | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kriva kroz tačke [vrijeme, vrijednost], s mekim prelazima. */
export function tacke(...p: readonly (readonly [number, number])[]): (t: number) => number {
  return (t) => {
    if (t <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) {
      if (t > p[i][0]) continue;
      const [t0, v0] = p[i - 1], [t1, v1] = p[i];
      const u = (t - t0) / (t1 - t0 || 1);
      return v0 + (v1 - v0) * u * u * (3 - 2 * u);
    }
    return p[p.length - 1][1];
  };
}

/** Zvono oko `vrh` (s): raste `prije` sekundi, gasi se `poslije` sekundi. */
export const val = (vrh: number, prije: number, poslije: number) => (t: number): number =>
  t < vrh ? Math.exp(-(((t - vrh) / prije) ** 2) * 2.5) : Math.exp(-(((t - vrh) / poslije) ** 2) * 2.5);

/** Nota u Hz po broju polutonova od A4. */
export const nota = (polutona: number): number => 440 * 2 ** (polutona / 12);

/** Samoglasnici: tri formanta (Hz) odraslog glasa. */
const GLAS = {
  i: [300, 2300, 3100], u: [330, 780, 2300], a: [780, 1250, 2600], o: [480, 880, 2500], e: [440, 1900, 2600],
} as const;
export type Slovo = keyof typeof GLAS;
/** Svaki uzorak se svede na ovu glasnoću (LUFS); jačine u `zvuk.ts` su odatle u decibelima. */
export const GLASNOCA = -20;

const FORMANT_A = [1, 0.62, 0.3] as const;

export class Crtac {
  readonly r: () => number;
  readonly sr: number;

  constructor(sr: number, sjeme: number) {
    this.sr = sr;
    this.r = slucajno(sjeme);
  }

  tisina(d: number): Niz {
    return new Float32Array(Math.max(1, Math.round(d * this.sr)));
  }

  izmedju(od: number, do_: number): number {
    return od + this.r() * (do_ - od);
  }

  /** Malo drugačije svaki put. */
  oko(v: number, dio = 0.04): number {
    return v * (1 + (this.r() * 2 - 1) * dio);
  }

  // ---------- šum ----------

  bijeli(d: number): Niz {
    const b = this.tisina(d);
    for (let i = 0; i < b.length; i++) b[i] = this.r() * 2 - 1;
    return b;
  }

  /** Ružičasti šum: ravnomjeran po oktavama, zvuči kao zrak i voda. */
  ruzicasti(d: number): Niz {
    const b = this.tisina(d);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < b.length; i++) {
      const w = this.r() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      b[i] = (b0 + b1 + b2 + w * 0.1848) * 0.28;
    }
    return b;
  }

  /** Smeđi šum: dubok tutanj. */
  smedji(d: number): Niz {
    const b = this.tisina(d);
    let v = 0;
    for (let i = 0; i < b.length; i++) {
      v = v * 0.996 + (this.r() * 2 - 1) * 0.09;
      b[i] = v;
    }
    return b;
  }

  /** Polagano lutanje između 0 i 1, `hz` puta u sekundi mijenja smjer. */
  luta(hz: number): (t: number) => number {
    const v: number[] = [];
    return (t) => {
      const p = t * hz, i = Math.floor(p), u = p - i;
      while (v.length < i + 2) v.push(this.r());
      return v[i] + (v[i + 1] - v[i]) * u * u * (3 - 2 * u);
    };
  }

  // ---------- obrada (mijenja niz na mjestu) ----------

  /** Filter: `np` propušta ispod `f`, `vp` iznad, `pp` samo pojas oko `f` (veći `q` = uži). */
  filter(b: Niz, vrsta: 'np' | 'vp' | 'pp', f: Kriva, q = 0.707): Niz {
    const { sr } = this;
    const k = 1 / q;
    let z1 = 0, z2 = 0, a1 = 0, a2 = 0, a3 = 0;
    for (let i = 0; i < b.length; i++) {
      if (i === 0 || (typeof f === 'function' && i % 16 === 0)) {
        const fr = Math.min(sr * 0.45, Math.max(10, typeof f === 'function' ? f(i / sr) : f));
        const g = Math.tan((Math.PI * fr) / sr);
        a1 = 1 / (1 + g * (g + k));
        a2 = g * a1;
        a3 = g * a2;
      }
      const x = b[i], v3 = x - z2, v1 = a1 * z1 + a2 * v3, v2 = z2 + a2 * z1 + a3 * v3;
      z1 = 2 * v1 - z1;
      z2 = 2 * v2 - z2;
      b[i] = vrsta === 'np' ? v2 : vrsta === 'pp' ? v1 * k : x - k * v1 - v2;
    }
    return b;
  }

  oblik(b: Niz, e: (t: number) => number): Niz {
    for (let i = 0; i < b.length; i++) b[i] *= e(i / this.sr);
    return b;
  }

  /** Udarac: nagli početak i gašenje s konstantom `tau` (s). */
  gasi(b: Niz, tau: number, napad = 0.001): Niz {
    const p = Math.exp(-1 / (tau * this.sr)), n = Math.max(1, napad * this.sr);
    let e = 1;
    for (let i = 0; i < b.length; i++) {
      b[i] *= e * Math.min(1, i / n);
      e *= p;
    }
    return b;
  }

  /** Sloj koji na kraju još zvuči ne smije se naglo prekinuti. */
  private mekKraj(b: Niz): Niz {
    const n = Math.min(b.length, Math.ceil(this.sr * 0.01));
    for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n;
    return b;
  }

  // ---------- tonovi ----------

  /** Ton s harmonicima: `h` su jačine (prva je osnovni ton), `f` visina, `e` glasnoća po vremenu. */
  ton(d: number, f: Kriva, e: (t: number) => number, h: readonly number[] = [1]): Niz {
    return this.harmonici(d, f, h.length, (k) => h[k - 1], e);
  }

  /**
   * Zbir `n` harmonika čija se jačina mijenja s vremenom (`a(k, t)`), pa može biti i truba i glas.
   * Harmonici preko granice frekvencije se preskaču.
   */
  harmonici(d: number, f: Kriva, n: number, a: (k: number, t: number, f: number) => number, e: (t: number) => number): Niz {
    const { sr } = this;
    const b = this.tisina(d);
    const sad = new Float64Array(n + 1), korak = new Float64Array(n + 1);
    const KOM = 64;
    let faza = this.r() * 0.2, fr = 0, m = 0;
    for (let i = 0; i < b.length; i++) {
      if (i % KOM === 0) {
        const t = i / sr;
        fr = typeof f === 'function' ? f(t) : f;
        m = Math.min(n, Math.max(1, Math.floor((sr * 0.45) / fr)));
        for (let k = 1; k <= n; k++) {
          const cilj = k <= m ? a(k, t + KOM / sr, fr) : 0;
          if (i === 0) sad[k] = k <= m ? a(k, 0, fr) : 0;
          korak[k] = (cilj - sad[k]) / KOM;
        }
      }
      faza += fr / sr;
      if (faza > 1) faza -= 1;
      // sin(kθ) iz prethodna dva, bez računanja sinusa za svaki harmonik
      const x = TAU * faza, c2 = 2 * Math.cos(x);
      let s0 = 0, s1 = Math.sin(x), v = 0;
      for (let k = 1; k <= m; k++) {
        v += s1 * sad[k];
        const s2 = c2 * s1 - s0;
        s0 = s1;
        s1 = s2;
      }
      for (let k = 1; k <= n; k++) sad[k] += korak[k];
      b[i] = v * e(i / sr);
    }
    return this.mekKraj(b);
  }

  /** Udarac koji tone: sinus od `f0` do `f1`, za doskok, eksploziju i bubanj. */
  udar(d: number, f0: number, f1: number, tau: number, brzo = 0.03): Niz {
    return this.ton(d, (t) => f1 + (f0 - f1) * Math.exp(-t / brzo), (t) => Math.exp(-t / tau) * Math.min(1, t / 0.0015), [1, 0.22, 0.08]);
  }

  /** Udaren predmet: zbir prigušenih tonova [frekvencija, jačina, trajanje τ]. */
  modovi(d: number, m: readonly (readonly [number, number, number])[]): Niz {
    const { sr } = this;
    const b = this.tisina(d);
    for (const [f, a, tau] of m) {
      if (f >= sr * 0.45) continue;
      const w = (TAU * f) / sr, p = Math.exp(-1 / (tau * sr)), k = 2 * p * Math.cos(w), p2 = p * p;
      const n = Math.min(b.length, Math.ceil(tau * 8 * sr));
      // y[i] = a · pⁱ · sin(w · i)
      let y0 = 0, y1 = a * p * Math.sin(w);
      for (let i = 1; i < n; i++) {
        b[i] += y1;
        const y2 = k * y1 - p2 * y0;
        y0 = y1;
        y1 = y2;
      }
    }
    return this.mekKraj(b);
  }

  /** Metal: neskladni tonovi, viši se gase brže. */
  zvono(d: number, f: number, tau: number, omjeri: readonly number[] = [1, 2.01, 2.76, 4.07, 5.4, 6.8]): Niz {
    return this.modovi(d, omjeri.map((o, n) => [f * o, 1 / (1 + n * 0.9), tau / (1 + n * 0.65)] as const));
  }

  /** Žica saza: trzaj koji kruži kroz kratko kašnjenje i sam se gasi. */
  zica(d: number, f: number, sjaj = 0.5, traje = 1.2): Niz {
    const { sr } = this;
    const b = this.tisina(d);
    const L = sr / f - 0.5, n = Math.floor(L), dio = L - n, ap = (1 - dio) / (1 + dio);
    const red = new Float32Array(n);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      lp += (this.r() * 2 - 1 - lp) * (0.25 + sjaj * 0.7);
      red[i] = lp;
    }
    // trzaj blizu mosta: oduzme se isti trzaj malo kasnije
    const most = Math.max(1, Math.floor(n * 0.13));
    for (let i = n - 1; i >= most; i--) red[i] -= red[i - most] * 0.85;
    const g = 0.001 ** (1 / (f * traje)), mek = 0.5 - sjaj * 0.36;
    let p = 0, x1 = 0, ax = 0, ay = 0;
    for (let i = 0; i < b.length; i++) {
      const x = red[p];
      const y = g * ((1 - mek) * x + mek * x1);
      x1 = x;
      const z = ap * (y - ay) + ax;
      ax = y;
      ay = z;
      red[p] = z;
      p = p + 1 === n ? 0 : p + 1;
      b[i] = x;
    }
    return this.mekKraj(b);
  }

  /** Truba: što je jača, to je svjetlija; početak malo zahvati odozdo. */
  truba(d: number, f: number, jako = 1, drhti = 0.006): Niz {
    const kraj = d - 0.05;
    const e = (t: number) => Math.min(1, t / 0.022) * (0.82 + 0.18 * Math.exp(-t / 0.07)) * (t > kraj ? Math.max(0, 1 - (t - kraj) / 0.05) : 1);
    const razv = this.izmedju(-0.003, 0.003);
    return this.harmonici(
      d,
      (t) => f * (1 + razv - 0.045 * Math.exp(-t / 0.018) + drhti * Math.sin(TAU * 5.6 * t) * Math.min(1, Math.max(0, (t - 0.16) / 0.2))),
      18,
      (k, t) => Math.exp(-(k - 1) * (0.52 - 0.3 * jako * e(t))) * (k === 1 ? 0.7 : 1) * 0.42,
      e,
    );
  }

  /** Harmonika: dva jezička malo razštimana, pa zvuk treperi. */
  harmonika(d: number, f: Kriva, a = 1): Niz {
    const kraj = d - 0.06;
    const e = (t: number) => a * Math.min(1, t / 0.025) * (t > kraj ? Math.max(0, 1 - (t - kraj) / 0.06) : 1);
    const J = [1, 0.72, 0.6, 0.38, 0.3, 0.2, 0.12, 0.08];
    const fr = (m: number) => (t: number) => (typeof f === 'function' ? f(t) : f) * m;
    const x = this.ton(d, fr(0.9968), e, J), y = this.ton(d, fr(1.0036), e, J);
    for (let i = 0; i < x.length; i++) x[i] = (x[i] + y[i]) * 0.22;
    return x;
  }

  /**
   * Glas: harmonici grkljana propušteni kroz formante samoglasnika. `rijec` = [vrijeme, slovo], a između
   * slova usta klize. `vel` > 1 = manje grlo (Pahuljko), pa su formanti viši.
   */
  glas(d: number, f: (t: number) => number, rijec: readonly (readonly [number, Slovo])[], e: (t: number) => number, vel = 1, dah = 0.05): Niz {
    const F = [0, 1, 2].map((n) => tacke(...rijec.map(([t, s]) => [t, GLAS[s][n] * vel] as const)));
    const luta = this.luta(9);
    const visina = (t: number) => f(t) * (1 + 0.012 * Math.sin(TAU * 6.2 * t) + 0.02 * (luta(t) - 0.5));
    const b = this.harmonici(d, visina, 26, (k, t, f0) => {
      const fk = k * f0;
      let g = 0.035;
      for (let n = 0; n < 3; n++) {
        const s = (110 + n * 70) * vel;
        g += FORMANT_A[n] / (1 + ((fk - F[n](t)) / s) ** 2);
      }
      return g / k ** 0.55 / (1 + (fk / 5200) ** 4);
    }, e);
    if (dah > 0) {
      const h = this.filter(this.bijeli(d), 'pp', (t) => F[1](t), 1.6);
      for (let i = 0; i < b.length; i++) b[i] += h[i] * dah * e(i / this.sr);
    }
    return b;
  }

  /**
   * Zrna: mnogo sitnih udaraca (snijeg, led, staklo, lišće). `koliko(t)` = zrna u sekundi, a `zrno`
   * vraća [frekvencija, jačina, τ] svakog. Jačina je uvijek nepravilna, kao kod pravog snijega.
   */
  zrna(d: number, koliko: Kriva, zrno: (t: number) => readonly [number, number, number]): Niz {
    const { sr } = this;
    const b = this.tisina(d);
    let t = 0;
    while (t < d) {
      const g = typeof koliko === 'function' ? koliko(t) : koliko;
      if (g < 1) {
        t += 0.01;
        continue;
      }
      t += -Math.log(1 - this.r()) / g;
      const i0 = Math.floor(t * sr);
      if (i0 >= b.length) break;
      const [f, jac, tau] = zrno(t);
      const a = jac * (0.25 + 0.75 * this.r() ** 3);
      const w = (TAU * Math.min(f, sr * 0.44)) / sr, p = Math.exp(-1 / (tau * sr));
      const n = Math.min(b.length - i0, Math.ceil(tau * 6 * sr));
      const k = 2 * Math.cos(w), f0 = this.r() * TAU;
      let s1 = Math.sin(f0), s0 = Math.sin(f0 - w), e = a;
      const nap = Math.min(n, 6);
      for (let i = 0; i < n; i++) {
        b[i0 + i] += s1 * e * (i < nap ? i / nap : 1);
        const s2 = k * s1 - s0;
        s0 = s1;
        s1 = s2;
        e *= p;
      }
    }
    return b;
  }
}

export interface Snimak {
  l: Niz;
  d: Niz;
  sr: number;
}

/**
 * Koliko je zvuk stvarno glasan (LUFS, K-filter): najjačih 0,2 s, koliko uho otprilike sabira. Za
 * `telefon` bez svega ispod 450 Hz, kao na malom zvučniku.
 */
export function glasnoca({ l, d, sr }: Snimak, telefon = false, prozor = 0.2): number {
  const c = new Crtac(sr, 1);
  const [x, y] = [l, d].map((b) => {
    const k = b.slice(), v = c.filter(b.slice(), 'vp', 1500);
    for (let i = 0; i < k.length; i++) k[i] += v[i] * 0.585;
    c.filter(k, 'vp', 38);
    return telefon ? c.filter(c.filter(k, 'vp', 450), 'vp', 450) : k;
  });
  const n = Math.round(prozor * sr), hop = Math.round(sr * 0.02);
  let naj = 0;
  for (let i = 0; i === 0 || i + n <= x.length; i += hop) {
    let z = 0;
    for (let j = i; j < Math.min(x.length, i + n); j++) z += x[j] * x[j] + y[j] * y[j];
    naj = Math.max(naj, z);
  }
  return -0.691 + 10 * Math.log10(naj / n + 1e-12);
}

export class Miks {
  l: Niz;
  d: Niz;
  readonly c: Crtac;

  constructor(c: Crtac, trajanje: number) {
    this.c = c;
    this.l = c.tisina(trajanje);
    this.d = c.tisina(trajanje);
  }

  /** Dodaj sloj od `t` (s), jačine `a`; `strana` −1 lijevo … 1 desno. */
  dodaj(x: Niz, t = 0, a = 1, strana = 0): this {
    const od = Math.round(t * this.c.sr), n = Math.min(x.length, this.l.length - od);
    const u = ((strana + 1) * Math.PI) / 4, gl = Math.cos(u) * Math.SQRT2 * a, gd = Math.sin(u) * Math.SQRT2 * a;
    for (let i = 0; i < n; i++) {
      this.l[od + i] += x[i] * gl;
      this.d[od + i] += x[i] * gd;
    }
    return this;
  }

  /** Isti sloj nacrtan dvaput, za svako uho drugačiji: šum tada okruži slušaoca. */
  siroko(napravi: () => Niz, t = 0, a = 1, sirina = 0.8): this {
    const x = napravi(), y = napravi();
    const od = Math.round(t * this.c.sr), n = Math.min(x.length, this.l.length - od);
    const u = ((1 - sirina) * Math.PI) / 4, m = Math.cos(u), s = Math.sin(u);
    for (let i = 0; i < n; i++) {
      this.l[od + i] += (x[i] * m + y[i] * s) * a;
      this.d[od + i] += (y[i] * m + x[i] * s) * a;
    }
    return this;
  }

  /**
   * Odjek prostora, ucrtan u zvuk (zato u igri ne troši ništa): osam kašnjenja koja se međusobno
   * miješaju. `traje` = za koliko utihne (s), `tama` 0–1 = koliko se visoki tonovi brže gube.
   */
  odjek(mokro: number, traje: number, { tama = 0.4, velicina = 1, predah = 0.012 } = {}): this {
    const { sr } = this.c;
    const D = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0599, 0.0677, 0.0731].map((s) => Math.floor(s * velicina * sr));
    const red = D.map((n) => new Float32Array(n));
    const g = D.map((n) => 10 ** ((-3 * n) / sr / traje));
    const p = new Int32Array(8), lp = new Float64Array(8), x = new Float64Array(8);
    const pre = Math.floor(predah * sr), L = this.l, R = this.d, n = L.length;
    const ul = L.slice(), ud = R.slice();
    for (let i = 0; i < n; i++) {
      const a = i >= pre ? ul[i - pre] : 0, b = i >= pre ? ud[i - pre] : 0;
      let zbir = 0;
      for (let k = 0; k < 8; k++) {
        const y = red[k][p[k]];
        lp[k] = y + (lp[k] - y) * tama;
        x[k] = lp[k] * g[k];
        zbir += x[k];
      }
      zbir *= 0.25;
      for (let k = 0; k < 8; k++) {
        red[k][p[k]] = x[k] - zbir + (k & 1 ? b : a) * 0.5;
        p[k] = p[k] + 1 === D[k] ? 0 : p[k] + 1;
      }
      L[i] += (x[0] - x[2] + x[4] - x[6] + x[1] * 0.4) * mokro;
      R[i] += (x[1] - x[3] + x[5] - x[7] + x[0] * 0.4) * mokro;
    }
    return this;
  }

  /** Meko zasićenje: udarac postane gušći i topliji, a ne glasniji. */
  zasiti(jako: number): this {
    const n = Math.tanh(jako);
    for (const b of [this.l, this.d]) for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * jako) / n;
    return this;
  }

  /** Bez istosmjernog i predubokog dijela koji zvučnik ne može odsvirati, a troši glasnoću. */
  ocisti(f = 28): this {
    this.c.filter(this.l, 'vp', f);
    this.c.filter(this.d, 'vp', f);
    return this;
  }

  private naGlasnocu(): void {
    const g = 10 ** ((GLASNOCA - glasnoca({ l: this.l, d: this.d, sr: this.c.sr })) / 20);
    for (const b of [this.l, this.d]) for (let i = 0; i < b.length; i++) b[i] *= g;
  }

  /** Jednokratni zvuk: na jednakoj glasnoći, tišina na kraju odsječena, krajevi bez pucanja. */
  gotovo(): Snimak {
    this.ocisti();
    this.naGlasnocu();
    const { sr } = this.c;
    let n = this.l.length;
    while (n > 64 && Math.abs(this.l[n - 1]) < 0.0012 && Math.abs(this.d[n - 1]) < 0.0012) n--;
    const kraj = Math.min(n, Math.ceil(sr * 0.012)), poc = Math.ceil(sr * 0.0006);
    const out = [this.l, this.d].map((b) => {
      const o = b.slice(0, n);
      for (let i = 0; i < kraj; i++) o[n - 1 - i] *= i / kraj;
      for (let i = 0; i < Math.min(poc, n); i++) o[i] *= i / poc;
      return o;
    });
    return { l: out[0], d: out[1], sr };
  }

  /** Petlja: kraj (dug `preklop` s) se pretopi u početak, pa se šav ne čuje. */
  petlja(preklop: number): Snimak {
    this.ocisti();
    const { sr } = this.c;
    const p = Math.floor(preklop * sr), n = this.l.length - p;
    const spoji = (b: Niz): Niz => {
      const o = b.slice(0, n);
      for (let i = 0; i < p; i++) {
        const u = i / p;
        o[i] = b[i] * Math.sqrt(u) + b[n + i] * Math.sqrt(1 - u);
      }
      return o;
    };
    this.l = spoji(this.l);
    this.d = spoji(this.d);
    this.naGlasnocu();
    return { l: this.l, d: this.d, sr };
  }
}
