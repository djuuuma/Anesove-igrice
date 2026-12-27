/**
 * Crtanje zvuka u brojeve, bez Web Audija i bez DOM-a: zove ga radnik (`sinteza.radnik.ts`), pa ni najduža
 * petlja ne oduzme nijedan kadar. `zvuk.ts` ga zove direktno samo kad radnika nema ili se zvuk čeka odmah.
 */

const TAU = Math.PI * 2;
/** Petlje su tihe, pa im je dovoljna niska frekvencija. */
export const SR_PETLJE = 16000;

/* ───────────── crtanje zvuka ───────────── */

interface Sum {
  /** Pojas klizi do ove frekvencije. */
  u?: number;
  /** Prigušenje (s); bez njega oblik određuje `oblik`. */
  tau?: number;
  napad?: number;
  /** Glasnoća po dijelu trajanja 0–1. */
  oblik?: (p: number) => number;
  /** 0–1: koliko šum „pucketa“. */
  trza?: number;
}

const luk = (p: number): number => Math.sin(Math.PI * p);

/** Traka na koju se zvuk crta uzorak po uzorak. */
class Traka {
  readonly b: Float32Array<ArrayBuffer>;

  constructor(readonly sr: number, readonly trajanje: number) {
    this.b = new Float32Array(Math.ceil(sr * trajanje));
  }

  /** Prigušen ton koji klizi od `f` do `u`. */
  ton(t: number, f: number, a: number, tau: number, u = f, napad = 0.0012): this {
    const { b, sr } = this;
    const od = Math.floor(t * sr);
    const kraj = Math.min(b.length, od + Math.ceil(tau * 7 * sr));
    const pad = Math.exp(-1 / (tau * sr));
    const klizi = Math.exp(-1 / (tau * 0.6 * sr));
    let faza = 0;
    let e = a;
    let fr = f;
    for (let i = od; i < kraj; i++) {
      b[i]! += Math.sin(faza) * e * Math.min(1, (i - od) / (napad * sr));
      faza += (TAU * fr) / sr;
      e *= pad;
      fr = u + (fr - u) * klizi;
    }
    return this;
  }

  /** Šum kroz pojas oko `f`; `q` 0,6 je širok, a 8 skoro ton. */
  sum(t: number, trajanje: number, a: number, f: number, q: number, o: Sum = {}): this {
    const { b, sr } = this;
    const od = Math.floor(t * sr);
    const n = Math.min(b.length - od, Math.ceil(trajanje * sr));
    const { u = f, tau, napad = 0.0008, oblik, trza = 0 } = o;
    const k = 1 / q;
    let [z1, z2, a1, a2, a3] = [0, 0, 0, 0, 0];
    let trzaj = 1;
    for (let i = 0; i < n; i++) {
      const p = i / n;
      if (i % 24 === 0) {
        const g = Math.tan((Math.PI * Math.min(f * (u / f) ** p, sr * 0.45)) / sr);
        a1 = 1 / (1 + g * (g + k));
        a2 = g * a1;
        a3 = g * a2;
        if (trza && Math.random() < 0.16) trzaj = 1 - trza * Math.random();
      }
      const x = Math.random() * 2 - 1;
      const v3 = x - z2;
      const v1 = a1 * z1 + a2 * v3;
      const v2 = z2 + a2 * z1 + a3 * v3;
      z1 = 2 * v1 - z1;
      z2 = 2 * v2 - z2;
      const s = i / sr;
      const e = (oblik ? oblik(p) : Math.exp(-s / (tau ?? trajanje / 4))) * Math.min(1, s / napad) * trzaj;
      b[od + i]! += v1 * k * a * e;
    }
    return this;
  }

  /** Metal: nekoliko neskladnih tonova koji se gase svaki svojom brzinom. */
  zvono(t: number, f: number, a: number, tau: number, omjeri: readonly number[] = [1, 2.01, 2.99, 4.17, 5.43]): this {
    omjeri.forEach((m, n) => f * m < this.sr * 0.45 && this.ton(t, f * m, a / (1 + n * 1.1), tau / (1 + n * 0.7)));
    return this;
  }

  /** Harmonika: dva jezička malo razštimana, pa zvuk „diše“. `u` = klizanje do druge visine. */
  harmonika(t: number, f: number, trajanje: number, a: number, u = f): this {
    const { b, sr } = this;
    const od = Math.floor(t * sr);
    const n = Math.min(b.length - od, Math.ceil((trajanje + 0.07) * sr));
    for (const [cent, dio] of [[-5, 0.55], [6, 0.45]] as const) {
      let faza = 0;
      for (let i = 0; i < n; i++) {
        const s = i / sr;
        const e = Math.min(1, s / 0.022) * (s > trajanje ? Math.max(0, 1 - (s - trajanje) / 0.07) : 1) * (0.9 + 0.1 * Math.sin(TAU * 5.4 * s));
        let v = 0;
        for (let h = 1; h <= 7; h++) v += Math.sin(faza * h) * JEZICAK[h - 1]!;
        b[od + i]! += v * a * dio * e * 0.36;
        faza += (TAU * f * (u / f) ** Math.min(1, s / Math.max(0.01, trajanje)) * 2 ** (cent / 1200)) / sr;
      }
    }
    return this;
  }

  /** Blago zasićenje: udar postane gušći, a ne glasniji. */
  gusto(jako: number): this {
    for (let i = 0; i < this.b.length; i++) this.b[i] = Math.tanh(this.b[i]! * jako);
    return this;
  }

  /** Najveća vrijednost na `vrh` i mek kraj, da ništa ne pukne. */
  gotovo(vrh = 0.9): this {
    let m = 1e-6;
    for (const v of this.b) m = Math.max(m, Math.abs(v));
    const n = this.b.length;
    const kraj = Math.min(n, Math.ceil(this.sr * 0.006));
    for (let i = 0; i < n; i++) this.b[i] = (this.b[i]! / m) * vrh * Math.min(1, (n - 1 - i) / kraj);
    return this;
  }

  /** Kraj trake se pretopi u početak: za petlje. Traka je `preklop` sekundi duža od petlje. */
  petlja(preklop: number): Float32Array<ArrayBuffer> {
    const p = Math.floor(preklop * this.sr);
    const n = this.b.length - p;
    const o = this.b.slice(0, n);
    for (let i = 0; i < p; i++) {
      const u = i / p;
      o[i] = this.b[i]! * Math.sqrt(u) + this.b[n + i]! * Math.sqrt(1 - u);
    }
    return o;
  }
}

const JEZICAK = [1, 0.72, 0.6, 0.38, 0.3, 0.2, 0.12] as const;
/** Malo drugačije svaki put. */
const oko = (v: number, dio = 0.04): number => v * (1 + (Math.random() * 2 - 1) * dio);
export const nasumce = (od: number, do_: number): number => od + Math.random() * (do_ - od);

/* ───────────── pečat ───────────── */

/** Drveni, samomastilni, s datumom, mesingani, hidraulični. */
export type Pecat = 0 | 1 | 2 | 3 | 4;
export type Podloga = 'sto' | 'hrpa' | 'kalendar';

const TIJELO = [128, 152, 142, 96, 62] as const;
/** Koliko se čuje drvo stola, gdje guma pljesne i koliko dugo. */
const PODLOGA: Readonly<Record<Podloga, { drvo: number; guma: number; tau: number; papir: number }>> = {
  sto: { drvo: 1, guma: 1150, tau: 0.012, papir: 0.1 },
  hrpa: { drvo: 0.32, guma: 560, tau: 0.024, papir: 0.24 },
  kalendar: { drvo: 0.7, guma: 2300, tau: 0.01, papir: 0.16 },
};

function pecat(sr: number, vrsta: Pecat, podloga: Podloga): Traka {
  const t = new Traka(sr, vrsta === 4 ? 0.62 : vrsta === 3 ? 0.4 : 0.26);
  const f = TIJELO[vrsta];
  const p = PODLOGA[podloga];
  const tezak = vrsta > 2 ? 1.45 : 1;
  t.ton(0, oko(f * 1.9), 0.9, 0.034 * tezak, oko(f));
  for (const [m, a, tau] of [[1, 0.5, 0.055], [2.63, 0.34, 0.03], [4.2, 0.2, 0.017], [6.9, 0.1, 0.01]] as const) t.ton(0, oko(f * m), a * p.drvo, tau * tezak);
  // Guma pljesne, pa papir šušne pod njom.
  t.sum(0, 0.09, 1.5, oko(p.guma), 0.7, { tau: p.tau });
  t.sum(0, 0.03, 0.6, 4300, 0.6, { tau: 0.004 });
  t.sum(0.012, 0.14, p.papir * 1.6, 3600, 0.6, { tau: 0.036 });
  if (vrsta === 1 || vrsta === 2)
    // Opruga: klik nadolje i klik nazad.
    for (const [s, a] of [[0.004, 0.26], [0.066, 0.2]] as const) t.ton(s, oko(2350), a, 0.008).ton(s, oko(3720), a * 0.6, 0.006).sum(s, 0.02, a, 3000, 1.2, { tau: 0.004 });
  if (vrsta === 2) for (let i = 0; i < 4; i++) t.sum(0.09 + i * 0.017, 0.012, 0.42, 3300 + i * 190, 3, { tau: 0.003 });
  if (vrsta === 3) t.zvono(0.002, oko(1240, 0.015), 0.13, 0.1, [1, 1.83, 2.71, 3.9]);
  if (vrsta === 4) t.ton(0, 47, 0.9, 0.13).zvono(0.003, oko(640), 0.15, 0.07, [1, 2.3, 3.7]).sum(0.075, 0.5, 0.7, 5200, 0.6, { u: 2800, tau: 0.13, napad: 0.02 });
  return t.gusto(1.35).gotovo();
}

/* ───────────── ostali zvuci ───────────── */

/** Trajanje i crtež. Svaki zvuk ima do tri oblika, da ponavljanje ne zvuči kao mašina. */
const UZORCI = {
  /** Mokar otisak: ide preko običnog udarca. */
  mokro: [0.24, (t) => t.sum(0, 0.16, 1.4, 340, 1.6, { u: 980, tau: 0.045 }).ton(0, 240, 0.7, 0.05, 82).ton(0.05, 520, 0.18, 0.03, 940)],
  kapi: [0.4, (t) => t.ton(0, 430, 0.8, 0.045, 940).ton(0.13, 540, 0.7, 0.045, 1200)],
  jastucic: [0.34, (t) => {
    for (let i = 0; i < 4; i++) t.sum(i * 0.034, 0.1, 1.1 - i * 0.2, 480 + i * 130, 2.4, { u: 1300, tau: 0.024 });
    return t.ton(0, 170, 0.8, 0.05, 90);
  }],
  papir: [0.24, (t) => t.sum(0, 0.23, 1, 4300, 0.6, { u: 2500, oblik: (p) => luk(p) ** 1.4, trza: 0.85 }).sum(0.02, 0.16, 0.3, 900, 0.7, { oblik: luk })],
  fascikla: [0.26, (t) => t.sum(0, 0.17, 1.1, 820, 0.7, { u: 1800, oblik: (p) => p * luk(p) * 1.8, trza: 0.5 }).ton(0.15, 190, 0.8, 0.028, 120).sum(0.15, 0.06, 0.9, 620, 0.7, { tau: 0.014 })],
  /** Zaposlen: sitan novac na pultu. */
  kasica: [0.2, (t) => t.sum(0, 0.02, 0.8, 3600, 1, { tau: 0.004 }).zvono(0, oko(2650, 0.03), 0.4, 0.05, [1, 1.52, 2.4]).zvono(0.045, oko(3150, 0.03), 0.24, 0.04, [1, 1.52]).ton(0, 210, 0.3, 0.02)],
  /** Kupljeno: stara registar kasa. */
  kasa: [1, (t) => t.sum(0, 0.03, 1.4, 2200, 0.8, { tau: 0.006 }).ton(0, 180, 0.7, 0.03).zvono(0.06, 2093, 0.5, 0.36).zvono(0.063, 2637, 0.34, 0.32).sum(0.1, 0.18, 0.5, 1500, 0.8, { u: 700, oblik: luk, trza: 0.4 }).ton(0.27, 130, 0.8, 0.04).sum(0.27, 0.05, 0.9, 900, 0.7, { tau: 0.012 })],
  zvonce: [1.3, (t) => t.sum(0, 0.012, 0.9, 5000, 0.8, { tau: 0.003 }).zvono(0, 2217, 0.7, 0.42).ton(0, 2224, 0.3, 0.5)],
  roletna: [0.78, (t) => {
    let s = 0;
    for (let i = 0; i < 17; i++, s += 0.05 - i * 0.0014) t.sum(s, 0.03, nasumce(0.7, 1.1), nasumce(1500, 2700), 1.6, { tau: 0.006 }).ton(s, nasumce(420, 640), 0.18, 0.01);
    return t.ton(0.62, 120, 1.2, 0.05).sum(0.62, 0.08, 1.4, 760, 0.7, { tau: 0.02 });
  }],
  prag: [1.1, (t) => t.ton(0, 110, 0.9, 0.06, 70).zvono(0, 784, 0.5, 0.28).zvono(0.085, 988, 0.5, 0.28).zvono(0.17, 1175, 0.6, 0.36).zvono(0.17, 1568, 0.3, 0.3)],
  /** Pečat za uspjeh: kratak hidžaz na harmonici. */
  svirka: [1.75, (t) => {
    for (const [s, f, d] of [[0, 440, 0.1], [0.13, 466.2, 0.1], [0.26, 554.4, 0.1], [0.39, 587.3, 0.2], [0.66, 554.4, 0.09], [0.79, 587.3, 0.8]] as const) t.harmonika(s, f, d, 0.8);
    for (const f of [146.8, 293.7, 370, 440]) t.harmonika(0.79, f, 0.8, 0.42);
    return t.harmonika(0.39, 146.8, 0.18, 0.5);
  }],
  akord: [0.86, (t) => {
    for (const f of [277.2, 329.6, 440]) t.harmonika(0, f, 0.13, 0.5);
    for (const f of [146.8, 293.7, 370, 587.3]) t.harmonika(0.19, f, 0.52, 0.5);
    return t;
  }],
  telefon: [1.35, (t) => {
    for (const s of [0, 0.62]) for (let i = 0; i < 10; i++) t.zvono(s + i * 0.044, i % 2 ? 1290 : 1040, 0.4, i === 9 ? 0.16 : 0.06, [1, 2.4, 3.9]).sum(s + i * 0.044, 0.01, 0.3, 3200, 1, { tau: 0.003 });
    return t;
  }],
  kafa: [1.3, (t) => {
    for (let i = 0; i < 13; i++) {
      const f = nasumce(280, 640);
      t.ton(nasumce(0, 0.62), f, 0.4, 0.024, f * 1.7);
    }
    return t.sum(0, 0.8, 0.5, 5200, 0.6, { oblik: luk, trza: 0.5 }).zvono(0.78, 3140, 0.36, 0.12, [1, 1.7, 2.6]).zvono(0.94, 3080, 0.3, 0.14, [1, 1.7, 2.6]);
  }],
  /** Pao sistem: greška, pa struja klone. */
  padStruje: [1.25, (t) => {
    t.ton(0, 880, 0.34, 0.05).ton(0.13, 659, 0.36, 0.09);
    for (const h of [1, 2, 3, 5]) t.ton(0.3, 116 * h, 0.7 / h, 0.24, 26 * h, 0.01);
    return t.sum(0.3, 0.02, 1.2, 1900, 1, { tau: 0.005 });
  }],
  /** Neonka se upali iz trećeg puta. */
  paliNeonku: [0.72, (t) => {
    for (const [s, d] of [[0, 0.03], [0.16, 0.05], [0.36, 0.28]] as const) {
      t.zvono(s, 3300, 0.2, 0.03, [1, 1.6]).sum(s, 0.012, 0.8, 2600, 1, { tau: 0.004 });
      for (const h of [1, 2, 3, 4]) t.ton(s, 100 * h, 0.26 / h, d);
    }
    return t;
  }],
  trubica: [0.78, (t) => t.harmonika(0, 300, 0.16, 0.8, 470).harmonika(0.18, 470, 0.42, 0.9, 505)],
  laptop: [0.6, (t) => t.ton(0, 660, 0.5, 0.09, 660, 0.012).ton(0.12, 990, 0.5, 0.13, 990, 0.012)],
  mineralna: [0.95, (t) => {
    t.ton(0, 520, 0.9, 0.016, 170).sum(0.004, 0.7, 1.3, 6800, 0.6, { tau: 0.15 });
    for (let i = 0; i < 4; i++) t.ton(0.48 + i * 0.095, 330 + i * 45, 0.5, 0.03, 520 + i * 60);
    return t;
  }],
  /** Kolona pod prozorom: čuje se kroz staklo. */
  sirena: [1.5, (t) => {
    for (const s of [0, 0.5, 1]) t.ton(s, 560, 0.5, 0.2, 1180, 0.05).ton(s + 0.24, 1180, 0.4, 0.09, 560, 0.03);
    return t.sum(0, 1.4, 0.7, 150, 0.8, { oblik: luk });
  }],
  cijepanje: [0.4, (t) => t.sum(0, 0.36, 1.5, 2100, 0.7, { u: 5200, oblik: (p) => 0.35 + p * 0.65, trza: 1 })],
  /** Aparat „uzmi broj“. */
  aparat: [0.75, (t) => t.ton(0, 1046.5, 0.5, 0.16, 1046.5, 0.006).ton(0, 2093, 0.1, 0.08).ton(0.2, 784, 0.5, 0.17, 784, 0.006).ton(0.2, 1568, 0.1, 0.08)],
  okidac: [0.34, (t) => t.sum(0, 0.03, 1.4, 3100, 1.1, { tau: 0.005 }).sum(0.052, 0.04, 1.1, 2100, 1.1, { tau: 0.007 }).sum(0, 0.12, 0.4, 7400, 0.7, { tau: 0.03 }).ton(0.07, 1700, 0.07, 0.07, 3300, 0.02)],
  stolica: [0.5, (t) => t.sum(0, 0.17, 2.6, 640, 14, { u: 1080, oblik: luk, trza: 0.5 }).ton(0.22, 150, 1, 0.045, 96).sum(0.22, 0.06, 1, 800, 0.7, { tau: 0.014 })],
  kljuc: [0.44, (t) => {
    for (let i = 0; i < 8; i++) t.zvono(i * 0.031 + nasumce(0, 0.02), nasumce(2700, 5200), nasumce(0.2, 0.5), nasumce(0.03, 0.08), [1, 1.48, 2.1]);
    return t;
  }],
  /** Šarka i lim: vrata ormarića i natpis na lancu. */
  vrata: [0.5, (t) => t.sum(0, 0.24, 3, 360, 11, { u: 640, oblik: luk, trza: 0.9 }).zvono(0.25, 540, 0.42, 0.09, [1, 2.32, 3.85, 5.6]).sum(0.25, 0.03, 1, 1700, 0.8, { tau: 0.008 })],
  kolut: [0.16, (t) => {
    for (let i = 0; i < 4; i++) t.sum(i * 0.03, 0.014, 1, 2500 + i * 260, 2.6, { tau: 0.004 }).ton(i * 0.03, 860, 0.18, 0.007);
    return t;
  }],
  tipka: [0.14, (t) => t.sum(0, 0.03, 1.6, oko(2500, 0.1), 1, { tau: 0.005 }).ton(0, oko(320), 0.6, 0.014).zvono(0.002, oko(1900, 0.08), 0.2, 0.02, [1, 2.3]).sum(0.045, 0.02, 0.5, 1700, 1.2, { tau: 0.005 })],
  makaze: [0.24, (t) => t.sum(0, 0.1, 1.6, 4600, 1.3, { u: 7800, oblik: (p) => p }).zvono(0.095, 3900, 0.5, 0.045, [1, 1.62, 2.2]).sum(0.095, 0.03, 1, 2400, 0.9, { tau: 0.006 })],
  /** Nešto je stiglo na sto. */
  stvar: [0.4, (t) => t.ton(0, 210, 1, 0.034, 128).sum(0, 0.05, 1.1, 1000, 0.7, { tau: 0.012 }).zvono(0, 1750, 0.17, 0.05, [1, 1.9]).ton(0.14, 200, 0.4, 0.026, 130).sum(0.14, 0.03, 0.4, 1100, 0.7, { tau: 0.01 })],
  tup: [0.2, (t) => t.ton(0, 190, 0.9, 0.022, 120).sum(0, 0.03, 0.6, 700, 0.8, { tau: 0.009 }).ton(0.085, 170, 0.7, 0.022, 110).sum(0.085, 0.03, 0.4, 700, 0.8, { tau: 0.009 })],
  /** Iskopano: lopata udari u nešto što nije zemlja. */
  iskop: [1.1, (t) => t.sum(0, 0.2, 1.6, 900, 0.8, { u: 2100, oblik: luk, trza: 0.8 }).ton(0.2, 170, 0.8, 0.03, 110).zvono(0.2, 1320, 0.5, 0.1, [1, 1.7, 2.9]).zvono(0.42, 1568, 0.2, 0.4).zvono(0.52, 2093, 0.18, 0.4)],
  /** Brod trubne: počela je sezona. */
  brod: [1.5, (t) => t.harmonika(0, 146.8, 1.2, 0.8).harmonika(0, 185, 1.2, 0.6).sum(0, 1.3, 0.3, 300, 0.8, { oblik: luk })],
  /** Nalet koji zatvori suncobrane. */
  bura: [1.4, (t) => t.sum(0, 1.3, 1.4, 420, 1.2, { u: 1050, oblik: (p) => luk(p) ** 1.5 }).sum(0.1, 1.1, 0.8, 1100, 7, { u: 1500, oblik: (p) => luk(p) ** 2 }).ton(1.02, 150, 0.8, 0.05, 90).sum(1.02, 0.07, 0.9, 800, 0.7, { tau: 0.016 })],
  /** Drvena ladica: klizne i udari. */
  ladica: [0.42, (t) => t.sum(0, 0.2, 1.2, 620, 1.6, { u: 980, oblik: (p) => p * luk(p) * 2, trza: 0.6 }).ton(0.2, 132, 1, 0.045, 92).sum(0.2, 0.06, 1, 760, 0.7, { tau: 0.013 }).zvono(0.21, 2100, 0.1, 0.05, [1, 1.7])],
  /** Čep iz flaše i prvi gutljaj u čašu. */
  cep: [0.95, (t) => {
    t.ton(0, 380, 1, 0.022, 900).sum(0, 0.03, 0.9, 1500, 0.8, { tau: 0.006 });
    for (let i = 0; i < 6; i++) t.ton(0.3 + i * 0.09, 300 + i * 34, 0.4, 0.034, 520 + i * 50);
    return t;
  }],
  /** Motka u dno čamca: kratko i tačno, jer se po njoj pečatira. */
  motka: [0.3, (t) => t.ton(0, 196, 1, 0.05, 150).ton(0, 520, 0.4, 0.02, 470).sum(0, 0.02, 0.9, 1300, 0.9, { tau: 0.005 }).sum(0.02, 0.24, 0.35, 700, 0.8, { u: 1300, oblik: luk, trza: 0.6 })],
  /** Zamah u taktu: kap koja poskoči. */
  pljus: [0.3, (t) => t.ton(0, 520, 0.6, 0.05, 1040).sum(0, 0.2, 0.7, 1500, 0.8, { u: 2600, tau: 0.04 })],
  /** Mermerne stepenice: predmet ide sprat više. */
  koraci: [0.95, (t) => {
    for (let i = 0; i < 5; i++) t.ton(i * 0.16, 170 + i * 16, 0.7, 0.022, 110).sum(i * 0.16, 0.05, 1, 1500 + i * 160, 0.9, { tau: 0.01 }).sum(i * 0.16 + 0.03, 0.12, 0.2, 2200, 0.6, { tau: 0.05 });
    return t;
  }],
  /** Zvonce predsjedavajućeg: ručno, tri zamaha. */
  predsjedava: [1.5, (t) => {
    for (const [s, a] of [[0, 0.5], [0.075, 0.34], [0.21, 0.56], [0.29, 0.36], [0.43, 0.6]] as const) t.sum(s, 0.01, 0.5 * a, 5200, 0.9, { tau: 0.003 }).zvono(s, 1865, a, 0.26, [1, 2.02, 3.01, 4.6]).ton(s, 1873, a * 0.4, 0.34);
    return t;
  }],
  /** Zapeta: pero dodirne papir i povuče rep. */
  zapeta: [0.26, (t) => t.sum(0, 0.03, 1.2, 1900, 1, { tau: 0.006 }).ton(0, 260, 0.5, 0.014).sum(0.05, 0.17, 1.3, oko(4200), 1.6, { u: 1700, oblik: (p) => luk(p) ** 1.3, trza: 0.75 })],
  /** Listić padne kroz prorez u kutiju. */
  listic: [0.3, (t) => t.sum(0, 0.13, 1, oko(3300, 0.1), 0.8, { u: 5200, oblik: luk, trza: 0.6 }).ton(0.14, oko(230, 0.08), 0.8, 0.026, 150).sum(0.14, 0.05, 0.7, 760, 0.8, { tau: 0.012 })],
  /** Potpis nalivperom: tri zamaha i podvlačenje. */
  potpis: [1.1, (t) => {
    for (const [s, d, f, u] of [[0, 0.15, 3000, 4600], [0.19, 0.11, 4400, 2700], [0.33, 0.2, 2900, 4900], [0.62, 0.34, 3500, 2500]] as const) t.sum(s, d, 1.2, oko(f), 1.8, { u, oblik: (p) => luk(p) ** 0.7, trza: 0.8 });
    return t.ton(0.98, 420, 0.3, 0.012).sum(0.98, 0.02, 0.8, 1500, 1, { tau: 0.004 });
  }],
  /** Novine dolete vrteći se i padnu na sto. */
  novine: [1.1, (t) => {
    for (let i = 0; i < 7; i++) t.sum(i * 0.105, 0.13, 0.35 + i * 0.13, 900 + i * 130, 0.8, { u: 2300 + i * 160, oblik: luk, trza: 0.4 });
    return t.ton(0.79, 120, 1.1, 0.05, 82).sum(0.79, 0.12, 1.3, 1200, 0.6, { tau: 0.03 });
  }],
  /** Novi mandat: ista harmonika, ali cijelo kolo, da se zna da ide ispočetka. */
  mandat: [3.5, (t) => {
    const [e, takt] = [0.155, [146.8, 220]] as const;
    const kolo = [293.7, 311.1, 370, 392, 440, 392, 370, 311.1, 370, 392, 440, 466.2, 440, 392, 370, 311.1];
    kolo.forEach((f, n) => t.harmonika(n * e, f * 1.5, e * 0.8, 0.62));
    for (let n = 0; n < 8; n++) t.harmonika(n * 2 * e, takt[n % 2]!, 0.09, 0.5).harmonika((n * 2 + 1) * e, 293.7, 0.06, 0.26).harmonika((n * 2 + 1) * e, 370, 0.06, 0.26);
    for (const f of [146.8, 293.7, 370, 440, 587.3]) t.harmonika(16 * e, f, 0.12, 0.42).harmonika(17.5 * e, f, 0.6, 0.48);
    return t;
  }],
  uzdah: [0.6, (t) => t.sum(0, 0.55, 1, 980, 1, { u: 460, oblik: (p) => luk(Math.sqrt(p)) })],
} as const satisfies Record<string, readonly [number, (t: Traka) => Traka]>;

export type Ime = keyof typeof UZORCI;

/* ───────────── petlje ───────────── */

/** Naleti preko cijele petlje. Nikad ispod nule: stepen negativnog broja je NaN, a jedan NaN utiša cijeli izlaz. */
const nalet = (jako = 1) => (p: number): number =>
  Math.max(0.04, 0.46 + jako * (0.26 * Math.sin(TAU * p) + 0.18 * Math.sin(TAU * 3 * p + 1.7) + 0.1 * Math.sin(TAU * 7 * p + 0.4)));
/** `puta` udara raspoređenih po petlji, ali ne kao sat. */
const rasuto = (t: Traka, puta: number, f: (s: number, n: number) => void): void => {
  for (let n = 0; n < puta; n++) f(((n + nasumce(0.15, 0.7)) / puta) * (t.trajanje - 1.4), n);
};

const R1 = 0.972;
const R2 = 0.955;

/** Žamor iza stakla: čuju se slogovi, a riječi nema. Jedan glas po visini; `staklo` je koliko visokih tonova prođe. */
const zamor = (visine: readonly number[], staklo = 0.34) => (t: Traka): void => {
  const { b, sr } = t;
  for (const visina of visine) {
    // Dva formanta (rezonancije usta): `c` je položaj, `R` oštrina.
    let [faza, glas, jacina, cilj, c1, c2, doSloga, z1, z2, y1, y2] = [0, visina, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < b.length; i++) {
      if (doSloga-- <= 0) {
        // Slog od 90 do 240 ms; svaki četvrti je pauza, a rečenica pada prema kraju.
        doSloga = Math.floor(sr * nasumce(0.09, 0.24));
        cilj = Math.random() < 0.26 ? 0 : nasumce(0.45, 1);
        c1 = 2 * R1 * Math.cos((TAU * nasumce(320, 720)) / sr);
        c2 = 2 * R2 * Math.cos((TAU * nasumce(850, 1900)) / sr);
        glas = visina * nasumce(0.88, 1.16);
      }
      jacina += (cilj - jacina) * 0.0016;
      faza += glas / sr;
      if (faza >= 1) faza -= 1;
      const izvor = (1 - 2 * faza) * jacina + (Math.random() - 0.5) * 0.08 * jacina;
      const n1 = izvor + c1 * z1 - R1 * R1 * z2;
      z2 = z1;
      z1 = n1;
      const n2 = izvor + c2 * y1 - R2 * R2 * y2;
      y2 = y1;
      y1 = n2;
      b[i]! += n1 * 0.06 + n2 * 0.022;
    }
  }
  // Staklo i hodnik odnesu visoke tonove.
  let m = 0;
  for (let i = 0; i < b.length; i++) b[i] = m += (b[i]! - m) * staklo;
};
/** Šapat: slogovi od samog daha, bez glasa. */
const sapat = (t: Traka, s: number, a: number): void => {
  for (let n = 0, k = s; n < 4 + Math.random() * 4; n++, k += nasumce(0.1, 0.19)) t.sum(k, nasumce(0.07, 0.14), a, nasumce(1500, 4600), 1.5, { oblik: luk, trza: 0.3 });
};


/** Talas dođe na šljunak i povuče se. */
const talasi = (a: number, puta: number) => (t: Traka): void => {
  t.sum(0, t.trajanje, a, 520, 0.6, { u: 700, oblik: (p) => 0.16 + 0.84 * Math.max(0, Math.sin(TAU * puta * p)) ** 2.2 });
};
const galeb = (t: Traka, s: number, a: number): void => {
  const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) t.ton(s + i * 0.27, 1180, a, 0.1, 760, 0.035).ton(s + i * 0.27, 2360, a * 0.35, 0.07, 1520, 0.035);
};

/**
 * Pozadina je mali broj gotovih petlji: jedna za mjesto, žamor reda i kucanje susjednih šaltera. Ništa se ne
 * računa dok svira, a svaki sloj se crta u svom koraku, da se nijedan kadar ne oduži.
 */
const PETLJE: Readonly<Record<string, { traje: number; slojevi: readonly ((t: Traka) => unknown)[] }>> = {
  /** Podrum u Varešu: vjetar kroz loš prozor i cijev koja kaplje u kantu. */
  vares: { traje: 11, slojevi: [
    (t) => t.sum(0, t.trajanje, 1, 330, 0.8, { oblik: nalet() }),
    (t) => t.sum(0, t.trajanje, 0.9, 760, 7, { oblik: (p) => nalet()(p) ** 2.6 }),
    (t) => rasuto(t, 4, (s) => t.ton(s, 620, 0.5, 0.03, 1050).ton(s + 0.05, 880, 0.2, 0.05, 1240)),
  ] },
  /** Visoko: lopate i kamen dolje na iskopu, autobus na praznom hodu. */
  visoko: { traje: 13, slojevi: [
    (t) => t.sum(0, t.trajanje, 0.55, 150, 1.4, { oblik: (p) => 0.7 + 0.3 * Math.sin(TAU * 2 * p) }),
    (t) => rasuto(t, 7, (s, n) => (n % 3 === 2 ? t.zvono(s, oko(1500, 0.1), 0.34, 0.05, [1, 1.7, 2.6]) : t.sum(s, 0.3, 1.5, 900, 0.8, { u: 1900, oblik: luk, trza: 0.7 }).ton(s, 140, 0.4, 0.03))),
    (t) => rasuto(t, 3, (s) => t.sum(s, 0.7, 0.5, 2200, 0.7, { u: 900, oblik: luk, trza: 1 })),
  ] },
  /** Neum ljeti: more i galebovi. */
  ljeto: { traje: 15, slojevi: [
    talasi(1, 2),
    (t) => t.sum(0, t.trajanje, 0.3, 3200, 0.6, { oblik: (p) => 0.1 + 0.9 * Math.max(0, Math.sin(TAU * 2 * p - 0.7)) ** 3 }),
    (t) => rasuto(t, 3, (s) => galeb(t, s, nasumce(0.12, 0.26))),
  ] },
  /** Neum zimi: isto more, hladan vjetar i jedno uže koje lupa o jarbol. */
  zima: { traje: 12, slojevi: [
    talasi(0.6, 1),
    (t) => t.sum(0, t.trajanje, 1, 420, 0.9, { oblik: nalet(1.2) }),
    (t) => t.sum(0, t.trajanje, 1, 940, 8, { oblik: (p) => nalet(1.2)(p) ** 2.6 }),
    (t) => rasuto(t, 6, (s) => t.zvono(s, oko(1900, 0.02), 0.16, 0.12, [1, 2.4])),
  ] },
  /** Trebinje: cvrčci u platanima i lišće; pijacu nosi žamor. */
  trebinje: { traje: 12, slojevi: [
    (t) => t.sum(0, t.trajanje, 0.5, 4650, 9, { oblik: (p) => (0.55 + 0.45 * Math.sin(TAU * 2 * p)) * (0.25 + 0.75 * Math.max(0, Math.sin(TAU * 17 * t.trajanje * p)) ** 2) }),
    (t) => t.sum(0, t.trajanje, 0.4, 5300, 11, { oblik: (p) => (0.5 + 0.5 * Math.sin(TAU * 3 * p + 2)) * Math.max(0, Math.sin(TAU * 13 * t.trajanje * p)) ** 2 }),
    (t) => t.sum(0, t.trajanje, 0.5, 2300, 0.6, { oblik: (p) => nalet()(p) ** 2, trza: 0.5 }),
  ] },
  /** Banja Luka: rijeka pod prozorom. Motka nije ovdje: ona pada tačno na otkucaj. */
  'banja-luka': { traje: 12, slojevi: [
    (t) => t.sum(0, t.trajanje, 1, 620, 0.6, { oblik: (p) => 0.75 + 0.25 * Math.sin(TAU * 2 * p) }),
    (t) => rasuto(t, 34, (s) => t.ton(s, nasumce(330, 760), nasumce(0.05, 0.16), 0.03, nasumce(700, 1300))),
  ] },
  /** Sarajevo: kotlina bruji, tramvaj zvoni daleko dolje, golubovi pred zgradom. */
  sarajevo: { traje: 14, slojevi: [
    (t) => t.sum(0, t.trajanje, 0.9, 190, 0.9, { oblik: (p) => 0.7 + 0.3 * Math.sin(TAU * p + 1) }),
    (t) => t.sum(3, 5.5, 0.7, 320, 1.2, { u: 240, oblik: luk }).zvono(4.2, 1480, 0.17, 0.3, [1, 2.76]).zvono(4.62, 1480, 0.14, 0.34, [1, 2.76]),
    (t) => rasuto(t, 5, (s) => t.ton(s, 420, 0.13, 0.09, 330, 0.04).ton(s + 0.19, 440, 0.15, 0.13, 320, 0.05)),
  ] },
  /** Dvorana za sjednice: ventilacija, zidni sat i neko ko šapuće o zapeti. */
  dvorana: { traje: 12, slojevi: [
    (t) => t.sum(0, t.trajanje, 0.5, 170, 1, { oblik: (p) => 0.8 + 0.2 * Math.sin(TAU * p) }),
    (t) => {
      for (let s = 0; s + 0.5 < t.trajanje; s++) t.sum(s + 0.3, 0.02, 1, s % 2 ? 2100 : 2700, 2.2, { tau: 0.004 }).ton(s + 0.3, s % 2 ? 720 : 880, 0.24, 0.009);
    },
    (t) => rasuto(t, 4, (s) => sapat(t, s, nasumce(0.2, 0.42))),
  ] },
  /** Izborna noć: televizor u ćošku. Voditelj i gost govore uglas, mašina broji listiće. */
  izbori: { traje: 11, slojevi: [
    zamor([124, 196], 0.7),
    (t) => t.sum(0, t.trajanje, 0.05, 3400, 0.8, { oblik: () => 1 }),
    (t) => rasuto(t, 5, (s) => {
      for (let n = 0; n < 9; n++) t.sum(s + n * 0.052, 0.03, 0.26, oko(2600), 1.2, { tau: 0.007 });
    }),
  ] },
  zamor: { traje: 9, slojevi: [zamor([98, 116, 132, 188, 214])] },
  /** Tipke iz susjednih šaltera; koliko ih se čuje, zavisi od broja ljudi. */
  kucanje: { traje: 8, slojevi: [(t) => rasuto(t, 46, (s) => {
    const a = nasumce(0.35, 1);
    t.sum(s, 0.03, 1.2 * a, oko(1650, 0.2), 1.1, { tau: 0.005 }).ton(s, oko(240, 0.15), 0.4 * a, 0.01);
  })] },
};
export const PETLJE_IMENA = Object.keys(PETLJE);
const PREKLOP_S = 1;

/** Oblika po zvuku: kratki se ponavljaju često, pa ih imaju tri, a dugi jedan (memorija). */
export const oblika = (ime: Ime): number => (UZORCI[ime][0] > 0.6 ? 1 : 3);
export const UZORCI_IMENA = Object.keys(UZORCI) as Ime[];

/** Ključ kaže šta se crta: `petlja:neum`, `uzorak:kasa:0` ili `pecat:2:sto:1`. */
export function nacrtaj(kljuc: string, sr: number): Float32Array<ArrayBuffer> {
  const [sta, a, b] = kljuc.split(':') as [string, string, string | undefined];
  if (sta === 'petlja') {
    const { traje, slojevi } = PETLJE[a]!;
    const t = new Traka(SR_PETLJE, traje + PREKLOP_S);
    for (const sloj of slojevi) sloj(t);
    return t.gotovo(0.8).petlja(PREKLOP_S);
  }
  if (sta === 'pecat') return pecat(sr, Number(a) as Pecat, b as Podloga).b;
  const [traje, crtaj] = UZORCI[a as Ime];
  return crtaj(new Traka(sr, traje)).gotovo().b;
}
