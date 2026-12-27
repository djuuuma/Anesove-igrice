import { Crtac, Miks, nota, tacke, type Niz, type Snimak } from './alat';
import { sjemeOd } from './uzorci';

/**
 * Zvuci koji traju: klizanje, vjetar, sanke, pojačanja i okolina svakog svijeta. Nacrtani su kao
 * petlje bez šava; `mjesalica.ts` im u vožnji mijenja samo glasnoću, visinu i stranu, pa led zvuči
 * brže kad je Pahuljko brži, a telefon ne računa ništa novo.
 */

type Crtez = (m: Miks, c: Crtac, d: number) => Miks;

/** Vožnja ima i visoke tonove (šištanje leda), okolini je dovoljno manje. */
const SR_VOZNJE = 32000;
const SR_OKOLINE = 24000;

/** Drhtanje glasnoće kao kad oštrica ide preko neravnog leda. */
const hrapavo = (c: Crtac, hz: number, dubina: number): ((t: number) => number) => {
  const a = c.luta(hz), b = c.luta(hz * 0.23);
  return (t) => 1 - dubina + dubina * (0.65 * a(t) + 0.35 * b(t)) * 1.6;
};

const sloj = (c: Crtac, d: number, f: number, q: number, hz: number, dubina: number) => (): Niz =>
  c.oblik(c.filter(c.bijeli(d), 'pp', f, q), hrapavo(c, hz, dubina));

/** Predmet koji neprestano poskakuje po ledu: rezonancije pobuđene sitnim udarcima. */
const zvoni = (c: Crtac, d: number, gusto: number, modovi: readonly (readonly [number, number, number])[]) => (): Niz =>
  c.zrna(d, gusto, () => {
    const [f, a, tau] = modovi[Math.floor(c.r() * modovi.length)];
    return [c.oko(f, 0.012), a, tau];
  });

/** Ptica: kratki cvrkut, ton koji brzo sklizne. */
const cvrkut = (c: Crtac, m: Miks, t: number, f: number, koliko: number, a: number, s: number): void => {
  for (let i = 0; i < koliko; i++) {
    const g = f * c.izmedju(0.92, 1.1), u = c.izmedju(0.7, 1.35), d = c.izmedju(0.04, 0.09);
    m.dodaj(c.ton(d, (x) => g * (1 + (u - 1) * (x / d)), (x) => Math.sin((Math.PI * x) / d) ** 1.5), t + i * c.izmedju(0.09, 0.15), a * c.izmedju(0.5, 1), s);
  }
};

const PETLJE = {
  // ---------- klizanje ----------
  /** Polako: sanke krckaju preko zaleđenog snijega. */
  'led-sporo': [4, SR_VOZNJE, (m, c, d) => m
    .siroko(() => c.zrna(d, 420, () => [c.izmedju(500, 3400), 1, c.izmedju(0.001, 0.005)]), 0, 0.5)
    .siroko(sloj(c, d, 1100, 0.6, 22, 0.55), 0, 0.42)
    .siroko(sloj(c, d, 330, 1.2, 9, 0.5), 0, 0.4)],
  /** Brzo: led šišti, a ispod njega pjeva oštrica. */
  'led-brzo': [5, SR_VOZNJE, (m, c, d) => m
    .siroko(sloj(c, d, 2300, 0.6, 48, 0.5), 0, 0.5)
    .siroko(sloj(c, d, 5400, 0.8, 70, 0.55), 0, 0.2)
    .siroko(sloj(c, d, 720, 1.4, 31, 0.6), 0, 0.5)
    .siroko(sloj(c, d, 1870, 10, 13, 0.8), 0, 0.3)
    .siroko(() => c.zrna(d, 230, () => [c.izmedju(1200, 6800), 1, c.izmedju(0.0006, 0.0026)]), 0, 0.6)],
  /** Tutanj korita pod sankama. */
  tutanj: [4, SR_VOZNJE, (m, c, d) => m
    .siroko(() => c.oblik(c.filter(c.smedji(d), 'np', 190), hrapavo(c, 14, 0.6)), 0, 1.6, 0.4)
    .siroko(sloj(c, d, 240, 1.1, 26, 0.6), 0, 0.3)
    .siroko(() => c.zrna(d, 26, () => [c.izmedju(80, 210), 1, c.izmedju(0.012, 0.03)]), 0, 0.4, 0.5)],
  /** Oštro skretanje: sanke režu led i bacaju mlaz snijega. */
  rez: [3.2, SR_VOZNJE, (m, c, d) => {
    const zub = c.luta(7);
    m.siroko(() => c.oblik(c.filter(c.bijeli(d), 'pp', (t) => 1900 + 900 * zub(t), 0.8), (t) => 0.6 + 0.4 * Math.sin(t * 2 * Math.PI * 57 + 5 * zub(t))), 0, 0.7);
    return m.siroko(sloj(c, d, 5600, 0.7, 40, 0.5), 0, 0.5).siroko(() => c.zrna(d, 700, () => [c.izmedju(900, 5200), 1, c.izmedju(0.0008, 0.003)]), 0, 0.42);
  }],
  /** Uz nasip: mek snijeg koči. */
  nasip: [3, SR_VOZNJE, (m, c, d) => m
    .siroko(() => c.zrna(d, 1300, () => [c.izmedju(280, 2500), 1, c.izmedju(0.0015, 0.007)]), 0, 0.6)
    .siroko(sloj(c, d, 620, 0.7, 28, 0.6), 0, 0.7)],

  // ---------- vjetar ----------
  vjetar: [6, SR_VOZNJE, (m, c, d) => {
    const a = c.luta(1.4), b = c.luta(2.3);
    return m.siroko(() => c.oblik(c.filter(c.ruzicasti(d), 'pp', (t) => 420 + 420 * a(t), 0.9), (t) => 0.55 + 0.6 * b(t)), 0, 1.5, 1)
      .siroko(() => c.oblik(c.filter(c.ruzicasti(d), 'pp', (t) => 1300 + 900 * b(t), 1), (t) => 0.4 + 0.7 * a(t)), 0, 0.8, 1);
  }],
  /** Vjetar koji zvizne u ušima na velikoj brzini. */
  zvizduk: [6, SR_VOZNJE, (m, c, d) => {
    const a = c.luta(1.1), b = c.luta(2.9);
    return m.siroko(() => c.oblik(c.filter(c.bijeli(d), 'pp', (t) => 1150 + 750 * a(t), 11), (t) => 0.35 + 0.8 * b(t)), 0, 1.5, 1)
      .siroko(() => c.oblik(c.filter(c.ruzicasti(d), 'pp', 3000, 0.7), (t) => 0.4 + 0.7 * a(t)), 0, 0.7, 1);
  }],

  // ---------- pojačanja ----------
  /** Dok traje ubrzivač. */
  turbo: [2.4, SR_VOZNJE, (m, c, d) => {
    for (const [f, s] of [[146.8, -0.4], [220.3, 0.4], [294.4, 0]] as const) {
      m.dodaj(c.harmonici(d, f, 12, (k, t) => Math.exp(-Math.abs(k - 4 - 2.5 * Math.sin(t * 2 * Math.PI * 2.5)) * 0.45) / k ** 0.4, () => 1), 0, 0.3, s);
    }
    return m.siroko(sloj(c, d, 2600, 0.7, 34, 0.4), 0, 0.5);
  }],
  raketa: [2.6, SR_VOZNJE, (m, c, d) => m
    .siroko(() => c.oblik(c.filter(c.smedji(d), 'np', 1500), hrapavo(c, 34, 0.55)), 0, 2)
    .siroko(sloj(c, d, 1150, 0.6, 44, 0.6), 0, 0.7)
    .dodaj(c.ton(d, 880, () => 0.05, [1, 0.5]))
    .zasiti(1.6)],
  magnet: [2, SR_VOZNJE, (m, c, d) => {
    const puls = (t: number) => 0.55 + 0.45 * Math.sin(t * 2 * Math.PI * 4);
    m.dodaj(c.harmonici(d, 100, 14, (k) => 1 / k ** 0.4, puls), 0, 0.36).dodaj(c.harmonici(d, 100.5, 14, (k) => 1 / k ** 0.4, puls), 0, 0.3, 0.5);
    return m.siroko(() => c.zrna(d, 70, () => [c.izmedju(2400, 7000), 1, c.izmedju(0.0008, 0.004)]), 0, 0.3);
  }],
  /** Ćilim: platno leprša, a u njemu treperi nešto čarobno. */
  cilim: [3, SR_VOZNJE, (m, c, d) => {
    const zamah = (t: number) => 0.25 + 0.75 * Math.max(0, Math.sin(t * 2 * Math.PI * 5)) ** 2;
    m.siroko(() => c.oblik(c.filter(c.ruzicasti(d), 'np', 900), zamah), 0, 1.3);
    [5, 6, 9, 12].forEach((p, i) => m.dodaj(c.ton(d, nota(p + 12), (t) => 0.4 + 0.4 * Math.sin(t * 2 * Math.PI * (3 + i) + i * 2), [1, 0.12]), 0, 0.075, (i - 1.5) * 0.5));
    return m;
  }],
  /** Guma praćke na granici: drhti pred savršen start. */
  zategnuto: [2, SR_VOZNJE, (m, c, d) => m
    .dodaj(c.harmonici(d, 73.5, 16, (k, t) => (0.6 + 0.4 * Math.sin(t * 2 * Math.PI * 13 + k)) / k ** 0.7, (t) => 0.75 + 0.25 * Math.sin(t * 2 * Math.PI * 13)), 0, 0.5)
    .siroko(() => c.zrna(d, 34, () => [c.izmedju(600, 1700), 1, 0.006]), 0, 0.6)],

  // ---------- sanke: šta se čuje pod Pahuljkom ----------
  'sanke-najlon': [3, SR_VOZNJE, (m, c, d) => {
    const g = c.luta(11);
    return m.siroko(() => c.zrna(d, (t) => 1700 * g(t) ** 2, () => [c.izmedju(2300, 9500), 1, c.izmedju(0.0005, 0.002)]), 0, 0.8).siroko(sloj(c, d, 900, 0.8, 24, 0.7), 0, 0.2);
  }],
  'sanke-tepsija': [3, SR_VOZNJE, (m, c, d) => m
    .siroko(zvoni(c, d, 130, [[412, 0.8, 0.09], [688, 1, 0.12], [1130, 0.9, 0.1], [1717, 0.7, 0.07], [2540, 0.5, 0.05], [3820, 0.3, 0.03]]), 0, 0.5)],
  'sanke-lavor': [3, SR_VOZNJE, (m, c, d) => m
    .siroko(zvoni(c, d, 150, [[205, 1, 0.022], [348, 0.9, 0.02], [610, 0.9, 0.014], [990, 0.7, 0.01], [1650, 0.4, 0.006]]), 0, 0.6)
    .siroko(sloj(c, d, 480, 2.4, 20, 0.6), 0, 0.3)],
  'sanke-drvene': [3.6, SR_VOZNJE, (m, c, d) => {
    m.siroko(zvoni(c, d, 34, [[240, 1, 0.022], [410, 0.8, 0.018], [690, 0.6, 0.012], [1180, 0.35, 0.007]]), 0, 0.9);
    // dasaka zaškripi tu i tamo
    for (let t = 0.3; t < d - 0.4; t += c.izmedju(0.35, 0.8)) {
      const f = c.izmedju(520, 900);
      m.dodaj(c.zrna(0.16, 130, (x) => [f * (1 + x * 1.6), 1, 0.007]), t, 0.32, c.izmedju(-0.5, 0.5));
    }
    return m.siroko(sloj(c, d, 4200, 1, 36, 0.5), 0, 0.12);
  }],
  'sanke-guma': [3, SR_VOZNJE, (m, c, d) => m
    .siroko(sloj(c, d, 150, 2, 12, 0.7), 0, 0.8, 0.4)
    .siroko(sloj(c, d, 560, 3.5, 17, 0.8), 0, 0.9)
    .siroko(zvoni(c, d, 20, [[128, 1, 0.05], [196, 0.8, 0.04], [320, 0.5, 0.025]]), 0, 0.7)],
  'sanke-bob': [3, SR_VOZNJE, (m, c, d) => m
    .siroko(sloj(c, d, 210, 1, 18, 0.4), 0, 0.8, 0.5)
    .siroko(sloj(c, d, 1240, 14, 6, 0.4), 0, 0.34)
    .siroko(sloj(c, d, 2480, 16, 8, 0.5), 0, 0.16)],
  'sanke-raketa': [3, SR_VOZNJE, (m, c, d) => m
    .siroko(zvoni(c, d, 60, [[330, 1, 0.03], [920, 0.7, 0.03], [1810, 0.5, 0.02]]), 0, 0.5)
    .siroko(sloj(c, d, 1500, 0.6, 40, 0.6), 0, 0.2)
    .dodaj(c.ton(d, (t) => 620 + 8 * Math.sin(t * 2 * Math.PI * 3), () => 1, [1, 0.4, 0.2]), 0, 0.09)],

  // ---------- okolina svijeta ----------
  /** Mahala, jutro: vrapci, pijetao, pas u daljini i neko cijepa drva. */
  'svijet-1': [17, SR_OKOLINE, (m, c, d) => {
    for (let t = 0.4; t < d - 1.5; t += c.izmedju(0.7, 2.1)) cvrkut(c, m, t, c.izmedju(3000, 5200), 2 + Math.floor(c.r() * 5), 0.2, c.izmedju(-0.9, 0.9));
    const pijetao = tacke([0, 560], [0.14, 760], [0.2, 640], [0.34, 860], [0.42, 700], [0.6, 1010], [1.1, 930], [1.5, 560]);
    m.dodaj(c.glas(1.55, pijetao, [[0, 'u'], [0.2, 'i'], [0.42, 'u'], [0.6, 'i'], [1.5, 'u']], tacke([0, 0], [0.03, 0.8], [0.16, 0.7], [0.2, 0.2], [0.25, 0.8], [0.38, 0.7], [0.42, 0.2], [0.5, 1], [1.2, 0.8], [1.55, 0]), 1.3, 0.1), 4.6, 0.13, -0.6);
    for (const t of [9.2, 9.55, 10.6]) m.dodaj(c.glas(0.17, tacke([0, 330], [0.05, 460], [0.17, 260]), [[0, 'a'], [0.17, 'u']], (x) => Math.min(1, x / 0.01) * Math.exp(-x / 0.06), 1, 0.4), t, 0.24, 0.7);
    for (const t of [12.4, 13.7, 15]) m.dodaj(c.modovi(0.2, [[310, 1, 0.02], [720, 0.7, 0.014], [1430, 0.4, 0.007]]), t, 0.25, 0.35);
    const g = c.luta(0.4);
    return m.odjek(0.5, 1.5, { tama: 0.5, velicina: 1.4 }).siroko(() => c.oblik(c.filter(c.ruzicasti(d), 'pp', 480, 0.6), (t) => 0.4 + 0.6 * g(t)), 0, 0.09, 1);
  }],
  /** Čaršija, podne: žamor, kazandžije kuju bakar, golubovi i fildžani. */
  'svijet-2': [17, SR_OKOLINE, (m, c, d) => {
    for (let i = 0; i < 15; i++) {
      const f = c.izmedju(105, 235), s = c.izmedju(-1, 1), a = c.izmedju(0.03, 0.075);
      for (let t = c.r() * 1.5; t < d - 0.5;) {
        const n = 2 + Math.floor(c.r() * 6);
        for (let k = 0; k < n && t < d - 0.4; k++) {
          const u = c.izmedju(0.11, 0.24), V = ['a', 'e', 'i', 'o', 'u'] as const, v = V[Math.floor(c.r() * 5)], f1 = f * c.izmedju(0.88, 1.18);
          m.dodaj(c.glas(u, (x) => f1 * (1 - 0.4 * x), [[0, v], [u, V[Math.floor(c.r() * 5)]]], (x) => Math.sin((Math.PI * x) / u), f > 165 ? 1.15 : 1, 0.12), t, a, s);
          t += u * c.izmedju(0.85, 1.2);
        }
        t += c.izmedju(0.4, 2.4);
      }
    }
    // dva čekića po bakru, svaki svojim ritmom
    for (const [f, od, takt, s] of [[1830, 0.8, 0.31, -0.65], [2390, 7.4, 0.24, 0.7]] as const) {
      for (let i = 0; i < 15; i++) if (i % 5 !== 4) m.dodaj(c.modovi(0.4, [[f, 1, 0.05], [f * 1.47, 0.7, 0.04], [f * 2.31, 0.5, 0.025], [f * 3.2, 0.3, 0.015]]), od + i * takt + c.r() * 0.012, (i % 5 === 0 ? 0.13 : 0.08), s);
    }
    for (const t of [3.1, 11.9]) for (let i = 0; i < 3; i++) m.dodaj(c.ton(0.34, (x) => 330 + 90 * Math.sin((Math.PI * x) / 0.34), (x) => Math.sin((Math.PI * x) / 0.34) * (0.6 + 0.4 * Math.sin(x * 170)), [1, 0.2]), t + i * 0.42, 0.06, 0.4);
    for (const t of [5.6, 5.74, 13.2]) m.dodaj(c.zvono(0.3, c.izmedju(2700, 3400), 0.05, [1, 1.6, 2.5]), t, 0.08, -0.3);
    return m.odjek(0.4, 1.1, { tama: 0.5, velicina: 1.1 });
  }],
  /** Stari most, zalazak: Neretva pod ledom, čavke i lastavice. */
  'svijet-3': [15, SR_OKOLINE, (m, c, d) => {
    const g = c.luta(0.7);
    m.siroko(() => c.oblik(c.filter(c.ruzicasti(d), 'pp', 620, 0.5), (t) => 0.7 + 0.3 * g(t)), 0, 0.32, 1).siroko(() => c.filter(c.smedji(d), 'np', 260), 0, 0.3, 0.8);
    for (let i = 0; i < d * 34; i++) {
      const f = c.izmedju(380, 1900), u = c.izmedju(1.2, 1.9), b = c.izmedju(0.02, 0.07);
      m.dodaj(c.ton(b, (x) => f * (1 + (u - 1) * (x / b)), (x) => Math.sin((Math.PI * x) / b)), c.r() * (d - 0.1), 0.075 * c.r(), c.izmedju(-1, 1));
    }
    for (const [t, s] of [[2.2, -0.6], [2.7, -0.55], [8.4, 0.5], [9.05, 0.6]] as const) m.dodaj(c.glas(0.24, tacke([0, 720], [0.06, 900], [0.24, 610]), [[0, 'e'], [0.24, 'a']], (x) => Math.min(1, x / 0.01) * Math.exp(-x / 0.09), 1.5, 0.35), t, 0.07, s);
    for (let i = 0; i < 5; i++) cvrkut(c, m, c.izmedju(4, 13), c.izmedju(4200, 5600), 6, 0.045, c.izmedju(-0.9, 0.9));
    return m.odjek(0.3, 1.2, { tama: 0.5, velicina: 1.3 });
  }],
  /** Planina, veče: vjetar kroz jele, gavran i djetlić. */
  'svijet-4': [18, SR_OKOLINE, (m, c, d) => {
    const g = c.luta(0.35), h = c.luta(0.5);
    for (const [t, a] of [[3.4, 0.13], [3.95, 0.12], [12.1, 0.08], [12.6, 0.08], [13.1, 0.07]] as const) {
      m.dodaj(c.oblik(c.glas(0.36, tacke([0, 300], [0.1, 340], [0.36, 250]), [[0, 'a'], [0.36, 'a']], (x) => Math.min(1, x / 0.02) * Math.min(1, Math.max(0, (0.36 - x) / 0.12)), 1.25, 0.5), (x) => 0.5 + 0.5 * Math.sin(x * 2 * Math.PI * 62)), t, a, t < 9 ? -0.5 : 0.6);
    }
    for (const t0 of [7.2, 15.2]) for (let i = 0; i < 13; i++) m.dodaj(c.modovi(0.08, [[820, 1, 0.008], [1640, 0.5, 0.005]]), t0 + i * 0.052, 0.11 * Math.sin(((i + 1) / 14) * Math.PI), 0.3);
    m.odjek(0.6, 2, { tama: 0.45, velicina: 1.6 });
    return m.siroko(() => c.oblik(c.filter(c.ruzicasti(d), 'pp', (t) => 360 + 500 * g(t), 0.8), (t) => 0.15 + g(t) ** 1.5), 0, 0.42, 1)
      .siroko(() => c.oblik(c.filter(c.ruzicasti(d), 'pp', (t) => 2300 + 900 * h(t), 0.7), (t) => 0.1 + h(t) ** 2), 0, 0.13, 1);
  }],
  /** Bob-staza, noć: hladan vjetar, sova, neonke i raja sa zvonima u daljini. */
  'svijet-5': [18, SR_OKOLINE, (m, c, d) => {
    const g = c.luta(0.3);
    for (const [t, dd] of [[2.6, 0.24], [3.05, 0.7], [11.4, 0.24], [11.85, 0.7]] as const) m.dodaj(c.ton(dd, (x) => 390 - 34 * (x / dd), (x) => Math.sin((Math.PI * x) / dd) ** 0.8, [1, 0.1]), t, 0.13, -0.5);
    for (let i = 0; i < 26; i++) m.dodaj(c.modovi(0.5, [[c.oko(740, 0.1), 1, 0.05], [c.oko(1190, 0.1), 0.6, 0.04], [c.oko(1930, 0.1), 0.3, 0.025]]), 5.8 + i * 0.16 + c.r() * 0.05, 0.05 * Math.sin((i / 26) * Math.PI), c.izmedju(0.2, 0.9));
    m.odjek(0.7, 2.2, { tama: 0.5, velicina: 1.7 });
    m.dodaj(c.ton(d, 100, () => 1, [0.5, 1, 0.2, 0.5, 0.1, 0.2]), 0, 0.011, 0.6);
    return m.siroko(() => c.oblik(c.filter(c.ruzicasti(d), 'pp', (t) => 260 + 330 * g(t), 1.2), (t) => 0.25 + 0.9 * g(t)), 0, 0.4, 1);
  }],
} satisfies Record<string, readonly [number, number, Crtez]>;

export type Petlja = keyof typeof PETLJE;
export const PETLJE_IMENA = Object.keys(PETLJE) as Petlja[];
const PREKLOP = 0.4;

export function nacrtajPetlju(ime: Petlja): Snimak {
  const [traje, sr, crtez] = PETLJE[ime] as readonly [number, number, Crtez];
  const c = new Crtac(sr, sjemeOd(ime));
  return crtez(new Miks(c, traje + PREKLOP), c, traje + PREKLOP).petlja(PREKLOP);
}

