import { Crtac, Miks, nota, tacke, val, type Niz, type Snimak } from './alat';

/**
 * Jednokratni zvuci igre. Svaki je [broj oblika, trajanje (s), crtež]; oblici su isti zvuk malo
 * drugačije, da ponavljanje ne zvuči kao mašina (kod kovanica i sanki su oblici različite note i
 * različita sanjkala). Sva muzika je u D: kovanice idu pentatonikom, a ćilim i saz hidžazom.
 */

type Crtez = (m: Miks, c: Crtac, n: number) => Miks;

/** Kovanice zaredom: A5 H5 D6 E6 Fis6 A6 H6 D7 E7 Fis7. */
const NIZ_KOVANICA = [12, 14, 17, 19, 21, 24, 26, 29, 31, 33];
export const KOVANICA_NOTA = NIZ_KOVANICA.length;

// ---------- slojevi koje dijeli više zvukova ----------

/** Snijeg koji krcne: gusto pa rjeđe sitnih zrna. */
const krc = (c: Crtac, d: number, gusto: number, od = 600, do_ = 4600): Niz =>
  c.zrna(d, (t) => gusto * Math.exp(-t / (d * 0.32)), () => [c.izmedju(od, do_), 1, c.izmedju(0.0008, 0.004)]);

/** Zrak koji prošišti: šum kroz pojas koji klizi, glasnoća `e`. */
const zrak = (c: Crtac, d: number, f: (t: number) => number, e: (t: number) => number, q = 0.9) => (): Niz =>
  c.oblik(c.filter(c.ruzicasti(d), 'pp', f, q), e);

/** Drvo: daska koja kucne ili pukne. */
const drvo = (c: Crtac, f: number, tau = 0.02): Niz =>
  c.modovi(tau * 9, [[f, 1, tau], [c.oko(f * 1.71), 0.6, tau * 0.7], [c.oko(f * 2.9), 0.4, tau * 0.5], [c.oko(f * 4.6), 0.22, tau * 0.3]]);

/** Lim koji se zgužva: mnogo neskladnih tonova. */
const lim = (c: Crtac, d: number, od: number, do_: number, tau: number, koliko = 14): Niz =>
  c.modovi(d, Array.from({ length: koliko }, () => {
    const f = od * (do_ / od) ** c.r();
    return [f, c.izmedju(0.3, 1) * (od / f) ** 0.35, tau * c.izmedju(0.3, 1.2) * (od / f) ** 0.25] as const;
  }));

/** Srča: sitni visoki zvončići koji se prosipaju. */
const srca = (c: Crtac, d: number, gusto: number): Niz =>
  c.zrna(d, (t) => gusto * Math.exp(-t / (d * 0.35)), () => [c.izmedju(2600, 8800), 1, c.izmedju(0.008, 0.045)]);

/** Zvončić s mekim tijelom, za nagrade. */
const zvoncic = (c: Crtac, f: number, tau = 0.3, d = tau * 6.5): Niz => {
  const z = c.modovi(d, [[f, 1, tau], [f * 2, 0.4, tau * 0.6], [f * 3.01, 0.2, tau * 0.35], [f * 4.2, 0.12, tau * 0.2], [f * 6.3, 0.07, tau * 0.1]]);
  for (let i = 0; i < Math.min(z.length, 40); i++) z[i] *= i / 40;
  return z;
};

/** Iskrice: visoke note D-dura razbacane po vremenu. */
const iskrice = (c: Crtac, m: Miks, od: number, traje: number, koliko: number, a: number): Miks => {
  const N = [29, 33, 36, 38, 41, 45];
  for (let i = 0; i < koliko; i++) {
    m.dodaj(zvoncic(c, nota(N[Math.floor(c.r() * N.length)]), c.izmedju(0.05, 0.14)), od + (traje * (i + c.r() * 0.7)) / koliko, a * c.izmedju(0.4, 1), c.izmedju(-0.8, 0.8));
  }
  return m;
};

/** Tapan (veliki bubanj trubača). */
const tapan = (c: Crtac, jako = 1): Niz => {
  const b = c.udar(0.4, 170, 62, 0.11 * jako, 0.02);
  const k = c.gasi(c.filter(c.bijeli(0.05), 'pp', 1900, 0.8), 0.008);
  for (let i = 0; i < k.length; i++) b[i] += k[i] * 0.5;
  return b;
};

/** Trubači: dvije trube malo razštimane, po strana svaka. */
const trube = (c: Crtac, m: Miks, t: number, d: number, polutonovi: readonly number[], a = 0.5): Miks => {
  polutonovi.forEach((p, i) => {
    const s = (i / Math.max(1, polutonovi.length - 1) - 0.5) * 1.1;
    m.dodaj(c.truba(d, nota(p)), t + c.izmedju(0, 0.008), a, s).dodaj(c.truba(d, nota(p) * 1.004, 0.8), t + c.izmedju(0.004, 0.014), a * 0.6, -s);
  });
  return m;
};

/** Tijelo svakog velikog udarca: dubok udar koji se čuje i na malom zvučniku. */
const tresak = (c: Crtac, m: Miks, a = 1): Miks =>
  m.dodaj(c.udar(0.6, 190, 42, 0.12), 0, a).dodaj(c.gasi(c.filter(c.bijeli(0.16), 'np', 1500), 0.026), 0, a * 1.1);

/** Pahuljkova usta su manja od ljudskih. */
const PAH = 1.45;

/** Udarac svakog sanjkala, redom kao u SLEDS: najlon, tepsija, lavor, drvene, guma, bob, raketa. */
const UDAR_SANKI: readonly ((m: Miks, c: Crtac) => Miks)[] = [
  (m, c) => m.siroko(() => c.zrna(0.42, (t) => 900 * val(0.08, 0.07, 0.17)(t), () => [c.izmedju(1800, 8000), 1, c.izmedju(0.0006, 0.003)]), 0, 1),
  (m, c) => m.dodaj(c.modovi(1.1, [[412, 1, 0.2], [688, 0.8, 0.26], [1130, 0.7, 0.22], [1717, 0.5, 0.16], [2540, 0.4, 0.1], [3820, 0.25, 0.06]]), 0, 0.7).dodaj(c.gasi(c.bijeli(0.03), 0.004), 0, 0.5),
  (m, c) => m.dodaj(c.modovi(0.4, [[205, 0.8, 0.05], [348, 0.8, 0.045], [610, 0.8, 0.035], [990, 0.6, 0.022], [1720, 0.3, 0.012]]), 0, 1).dodaj(c.modovi(0.4, [[228, 0.7, 0.04], [390, 0.5, 0.03]]), 0.09, 0.7),
  (m, c) => m.dodaj(drvo(c, 330, 0.03), 0, 1).dodaj(drvo(c, 420, 0.026), 0.085, 0.8, 0.2).dodaj(drvo(c, 290, 0.03), 0.17, 0.5, -0.2),
  (m, c) => m.dodaj(c.ton(0.6, (t) => 128 + 46 * Math.exp(-t / 0.14) * Math.sin(t * 62), (t) => Math.exp(-t / 0.13) * Math.min(1, t / 0.003), [1, 0.8, 0.7, 0.6, 0.45, 0.35, 0.25, 0.15]), 0, 0.9),
  (m, c) => m.dodaj(c.udar(0.4, 210, 88, 0.07), 0, 1).siroko(zrak(c, 0.5, (t) => 700 + t * 3000, val(0.12, 0.08, 0.2)), 0.02, 0.8),
  (m, c) => m.dodaj(drvo(c, 360, 0.022), 0, 0.7).siroko(zrak(c, 0.7, (t) => 500 + t * 1800, val(0.16, 0.09, 0.3), 0.6), 0.05, 1.3).dodaj(c.ton(0.6, (t) => 500 + 900 * t, val(0.2, 0.12, 0.2)), 0.05, 0.12),
];

const UZORCI = {
  // ---------- dugmad i ekrani ----------
  dugme: [2, 0.2, (m, c, n) => m.dodaj(drvo(c, 520 + n * 60, 0.014), 0, 0.8).dodaj(c.modovi(0.16, [[nota(5 + n * 2), 1, 0.03], [nota(17 + n * 2), 0.3, 0.018]]), 0.002, 0.5)],
  nivo: [1, 0.9, (m, c) => {
    m.dodaj(c.zica(0.8, nota(-7), 0.7, 0.9), 0, 0.7, -0.15).dodaj(c.zica(0.8, nota(0), 0.7, 0.9), 0.07, 0.7, 0.15).dodaj(c.zica(0.75, nota(5), 0.75, 0.9), 0.14, 0.8);
    return m.siroko(zrak(c, 0.5, (t) => 700 + t * 5000, val(0.2, 0.12, 0.2)), 0.05, 0.5).odjek(0.22, 0.8);
  }],
  zakljucano: [1, 0.3, (m, c) => m.dodaj(drvo(c, 330, 0.024), 0, 1).dodaj(drvo(c, 262, 0.03), 0.1, 0.9)],
  panel: [1, 0.45, (m, c) => m.siroko(zrak(c, 0.35, (t) => 500 + t * 4200, val(0.13, 0.07, 0.1)), 0, 0.9).dodaj(drvo(c, 240, 0.03), 0.16, 0.8).dodaj(c.udar(0.2, 150, 80, 0.04), 0.16, 0.5)],
  zvjezdica: [3, 1.5, (m, c, n) => {
    const f = nota([17, 21, 24][n]);
    m.dodaj(c.udar(0.25, 240, 110, 0.05), 0, 0.5).dodaj(c.gasi(c.filter(c.bijeli(0.08), 'vp', 3000), 0.012), 0, 0.35);
    m.dodaj(zvoncic(c, f, 0.34), 0, 0.8).dodaj(zvoncic(c, f * 1.5, 0.24), 0.045, 0.45, 0.4).dodaj(zvoncic(c, f * 2, 0.2), 0.09, 0.4, -0.4);
    if (n === 2) {
      [29, 33, 36, 41].forEach((p, i) => m.dodaj(zvoncic(c, nota(p), 0.26), 0.13 + i * 0.05, 0.4, i % 2 ? 0.5 : -0.5));
      m.siroko(() => c.gasi(c.filter(c.bijeli(1), 'vp', 5200), 0.22, 0.01), 0.02, 0.22);
    }
    return iskrice(c, m, 0.12, 0.4, 5 + n * 4, 0.16).odjek(0.3, 1.1);
  }],
  rekord: [1, 2, (m, c) => {
    for (const [t, d, p] of [[0, 0.11, [-7, 0]], [0.12, 0.11, [0, 5]], [0.24, 0.11, [5, 9]], [0.36, 0.75, [5, 9, 12]]] as const) trube(c, m, t, d, p, 0.42);
    for (const t of [0, 0.24, 0.36]) m.dodaj(tapan(c, t === 0.36 ? 1.5 : 1), t, 0.8);
    m.siroko(() => c.gasi(c.filter(c.bijeli(1.1), 'vp', 4200), 0.25, 0.002), 0.36, 0.3);
    return iskrice(c, m, 0.4, 0.8, 12, 0.14).odjek(0.24, 1.1);
  }],
  /** Kupljeno sanjkalo: stara kasa i kovanice koje se prospu. */
  kupi: [1, 1.7, (m, c) => {
    m.dodaj(lim(c, 0.2, 700, 4000, 0.02), 0, 0.5).dodaj(c.udar(0.2, 180, 90, 0.04), 0, 0.7);
    m.dodaj(c.zvono(1, 2093, 0.3), 0.09, 0.5, 0.2).dodaj(c.zvono(1, 2637, 0.32), 0.1, 0.42, -0.2);
    for (let i = 0; i < 11; i++) m.dodaj(c.zvono(0.3, c.izmedju(2700, 5200), 0.05, [1, 1.48, 2.3]), 0.26 + i * 0.045 + c.r() * 0.03, 0.26 * (1 - i * 0.05), c.izmedju(-0.7, 0.7));
    return m.dodaj(drvo(c, 170, 0.04), 0.24, 0.6).odjek(0.18, 0.7);
  }],
  sanke: [7, 1.1, (m, c, n) => UDAR_SANKI[n](m, c).odjek(0.16, 0.5)],

  // ---------- praćka ----------
  /** Guma praćke škripne dok se zateže. */
  skripa: [4, 0.16, (m, c, n) => m.dodaj(c.zrna(0.12, 160, (t) => [(420 + n * 130) * (1 + t * 1.5), 1, 0.006])).dodaj(c.oblik(c.filter(c.bijeli(0.13), 'pp', (t) => (900 + n * 260) * (1 + t * 2), 7), val(0.05, 0.03, 0.05)), 0, 1.1)],
  /** Dovoljno zategnuto za savršen start. */
  spremno: [1, 0.5, (m, c) => m.dodaj(drvo(c, 700, 0.01), 0, 0.6).dodaj(zvoncic(c, nota(24), 0.1), 0.004, 0.8).dodaj(zvoncic(c, nota(29), 0.12), 0.05, 0.6).odjek(0.2, 0.5)],
  popusti: [1, 0.7, (m, c) => m.dodaj(c.gasi(c.filter(c.bijeli(0.06), 'pp', 2100, 1), 0.01), 0, 1).dodaj(c.ton(0.6, (t) => 180 + 520 * Math.exp(-t / 0.12) + 24 * Math.sin(t * 90), (t) => Math.exp(-t / 0.15) * Math.min(1, t / 0.004), [1, 0.5, 0.3, 0.2]), 0.01, 0.7)],
  prazno: [1, 0.2, (m, c) => m.dodaj(c.udar(0.16, 170, 100, 0.03), 0, 0.8).dodaj(krc(c, 0.1, 400), 0.01, 0.5)],
  izbaci: [2, 1.3, (m, c, n) => {
    const f = 92 + n * 7;
    m.dodaj(c.ton(0.8, (t) => f + 150 * Math.exp(-t / 0.045) + 26 * Math.exp(-t / 0.16) * Math.sin(t * 150), (t) => Math.exp(-t / 0.17) * Math.min(1, t / 0.002), [1, 0.8, 0.62, 0.45, 0.34, 0.24, 0.16, 0.1]), 0, 0.55);
    m.dodaj(c.udar(0.4, 170, 50, 0.09), 0, 0.9).dodaj(c.gasi(c.filter(c.bijeli(0.06), 'pp', 2600, 0.8), 0.008), 0, 0.8);
    m.siroko(zrak(c, 1, (t) => 420 + 3600 * val(0.16, 0.12, 0.4)(t), val(0.12, 0.08, 0.42)), 0.01, 1.7);
    m.siroko(() => krc(c, 0.6, 700), 0.03, 0.42);
    return m.zasiti(1.4).odjek(0.12, 0.6);
  }],
  /** Ide preko izbacivanja kad je start savršen. */
  savrseno: [1, 1.5, (m, c) => {
    [5, 9, 12, 17, 21, 24].forEach((p, i) => m.dodaj(zvoncic(c, nota(p), 0.24), 0.02 + i * 0.038, 0.5, (i % 2 ? 1 : -1) * 0.35));
    m.siroko(zrak(c, 0.9, (t) => 1800 + t * 5000, val(0.25, 0.16, 0.3), 0.8), 0, 0.7);
    return iskrice(c, m, 0.2, 0.6, 14, 0.2).odjek(0.3, 1);
  }],

  // ---------- kovanice ----------
  /** 1 KM: novčić koji zazvoni; svaki sljedeći zaredom je za stepenicu viši. */
  kovanica: [KOVANICA_NOTA, 0.7, (m, c, n) => {
    const f = nota(NIZ_KOVANICA[n]);
    m.dodaj(c.gasi(c.filter(c.bijeli(0.02), 'vp', 4500), 0.0025), 0, 0.42);
    // metal novčića je uvijek isti, a nota raste
    m.dodaj(c.modovi(0.4, [[3730, 0.3, 0.035], [5210, 0.26, 0.05], [7140, 0.18, 0.04], [9300, 0.1, 0.03]]), 0, 0.75, 0.15);
    m.dodaj(c.modovi(0.62, [[f, 1, 0.11], [f * 2, 0.42, 0.075], [f * 3, 0.16, 0.04], [f / 2, 0.3, 0.03]]), 0, 0.85);
    m.dodaj(c.modovi(0.5, [[f * 1.5, 0.5, 0.09], [f * 3, 0.14, 0.05]]), 0.034, 0.55, -0.15);
    return m.odjek(0.13, 0.45, { velicina: 0.6, tama: 0.2 });
  }],
  /** 2 KM: tri puta sve veća nagrada (prva, druga i treća na nivou). */
  zlatna: [3, 2.1, (m, c, n) => {
    const niz = [[5, 9, 12, 17], [7, 10, 14, 19, 22], [9, 12, 17, 21, 24, 29]][n];
    m.dodaj(c.udar(0.3, 260, 96, 0.07), 0, 0.6).dodaj(c.zvono(0.9, 2489, 0.16), 0, 0.3, 0.2).dodaj(c.gasi(c.filter(c.bijeli(0.03), 'vp', 4000), 0.004), 0, 0.5);
    niz.forEach((p, i) => {
      const t = 0.015 + i * 0.062, zad = i === niz.length - 1;
      m.dodaj(zvoncic(c, nota(p), zad ? 0.42 : 0.2), t, zad ? 0.8 : 0.55, (i % 2 ? 1 : -1) * 0.3).dodaj(c.zica(0.8, nota(p), 0.85, 0.7), t, 0.35, (i % 2 ? -1 : 1) * 0.4);
    });
    if (n === 2) trube(c, m, 0.39, 0.6, [5, 9, 12], 0.2);
    m.siroko(() => c.oblik(c.filter(c.bijeli(1.2), 'vp', 6000), val(0.3, 0.2, 0.45)), 0, 0.12);
    return iskrice(c, m, 0.25, 0.9, 12 + n * 5, 0.17).odjek(0.3, 1.3);
  }],

  // ---------- ubrzanje i strmina ----------
  ubrzanje: [2, 1.9, (m, c, n) => {
    const f = 146.8 * (n ? 1.122 : 1), dize = (t: number) => 1 + 0.55 * Math.min(1, t / 0.5) ** 0.7;
    m.dodaj(c.udar(0.5, 230, 46, 0.12), 0, 1).siroko(() => c.gasi(c.filter(c.bijeli(0.25), 'np', 3200), 0.035), 0, 0.8);
    for (const [o, a, s] of [[1, 0.5, 0], [1.4983, 0.36, -0.5], [2.003, 0.34, 0.5]] as const) {
      m.dodaj(c.harmonici(1.4, (t) => f * o * dize(t), 14, (k, t) => (k > 1 + 13 * val(0.36, 0.3, 0.6)(t) ? 0.02 : 1) / k, val(0.1, 0.07, 0.75)), 0, a, s);
    }
    m.siroko(zrak(c, 1.5, tacke([0, 380], [0.42, 5600], [1.4, 1500]), val(0.24, 0.17, 0.72), 0.8), 0, 2.2);
    m.siroko(() => c.oblik(c.filter(c.bijeli(1.2), 'vp', 6500), val(0.4, 0.22, 0.4)), 0, 0.2);
    return iskrice(c, m, 0.15, 0.5, 8, 0.1).zasiti(1.5).odjek(0.16, 0.8);
  }],
  /** Pred velikom strminom: sve se penje i zadrži dah… */
  uzlet: [1, 1.25, (m, c) => {
    const e = (t: number) => Math.min(1, t / 1.1) ** 2.2 * (t > 1.13 ? Math.max(0, 1 - (t - 1.13) / 0.05) : 1);
    m.siroko(zrak(c, 1.2, (t) => 260 + 4200 * (t / 1.2) ** 2, e, 1.3), 0, 1.6);
    m.dodaj(c.harmonici(1.2, (t) => 98 * 2 ** ((t / 1.15) * 2), 10, (k) => 1 / k, (t) => e(t) * (0.72 + 0.28 * Math.sin(t * t * 58))), 0, 0.42);
    for (let t = 0, i = 0; t < 1.08; t += 0.17 - i * 0.012, i++) m.dodaj(tapan(c, 0.7), t, 0.12 + 0.42 * (t / 1.1) ** 1.5);
    return m.odjek(0.14, 0.7);
  }],
  /** …pa propadne niz strminu. */
  propast: [1, 2.4, (m, c) => {
    m.dodaj(c.ton(1.4, (t) => 34 + 150 * Math.exp(-t / 0.2), (t) => Math.exp(-t / 0.42) * Math.min(1, t / 0.003), [1, 0.5, 0.26, 0.12]), 0, 1);
    m.dodaj(tapan(c, 1.6), 0, 0.8).siroko(() => c.gasi(c.filter(c.smedji(0.9), 'np', 420), 0.2), 0, 1.6);
    m.siroko(zrak(c, 2.3, tacke([0, 3000], [0.25, 900], [1.2, 2400], [2.3, 1100]), (t) => Math.min(1, t / 0.05) * Math.exp(-t / 0.75), 0.7), 0, 1.7);
    return m.zasiti(1.5).odjek(0.2, 1.3, { tama: 0.6 });
  }],

  // ---------- rampa, skok, doskok ----------
  rampa: [2, 0.4, (m, c, n) => {
    for (let i = 0; i < 6; i++) m.dodaj(drvo(c, (250 + i * 26) * (n ? 1.1 : 1), 0.022), i * 0.026, 0.9 - i * 0.05, c.izmedju(-0.3, 0.3)).dodaj(c.gasi(c.filter(c.bijeli(0.02), 'pp', 1500, 1), 0.004), i * 0.026, 0.5);
    return m.dodaj(c.udar(0.2, 150, 76, 0.05), 0, 0.6);
  }],
  skok: [3, 0.75, (m, c, n) => {
    const k = 1 + (n - 1) * 0.12;
    m.siroko(zrak(c, 0.7, tacke([0, 480 * k], [0.22, 2900 * k], [0.7, 1500 * k]), val(0.13, 0.08, 0.3), 1.1), 0, 1.6);
    m.dodaj(c.ton(0.35, (t) => (210 + 1100 * t) * k, (t) => Math.exp(-t / 0.09) * Math.min(1, t / 0.006), [1, 0.35, 0.12]), 0, 0.42);
    return m.siroko(() => krc(c, 0.22, 420, 1500, 6000), 0, 0.32);
  }],
  doskok: [3, 0.5, (m, c, n) => {
    m.dodaj(c.udar(0.3, 170 - n * 12, 64, 0.055), 0, 1).siroko(() => krc(c, 0.24, 1100, 500, 4200), 0.002, 0.8);
    m.siroko(() => c.gasi(c.filter(c.ruzicasti(0.35), 'pp', 1300 + n * 200, 0.6), 0.06, 0.002), 0, 1.3);
    return m.dodaj(drvo(c, 210 + n * 18, 0.022), 0.004, 0.32).zasiti(1.3);
  }],
  tresak: [2, 0.95, (m, c, n) => {
    m.dodaj(c.udar(0.6, 200, 40, 0.13), 0, 1.1).siroko(() => krc(c, 0.55, 1500, 400, 3800), 0.002, 0.85);
    m.siroko(() => c.gasi(c.filter(c.ruzicasti(0.7), 'np', 2400), 0.11, 0.002), 0, 1.5).dodaj(drvo(c, 170 + n * 20, 0.04), 0.004, 0.55).dodaj(drvo(c, 240, 0.03), 0.075, 0.35, 0.2);
    return m.zasiti(1.7).odjek(0.1, 0.6);
  }],

  // ---------- ono što proleti pored ----------
  vus: [4, 0.5, (m, c, n) => {
    const k = [1, 1.25, 0.84, 1.1][n];
    m.dodaj(zrak(c, 0.48, tacke([0, 1500 * k], [0.13, 2500 * k], [0.25, 1000 * k], [0.48, 480 * k]), val(0.14, 0.055, 0.12), 1.2)(), 0, 1.6);
    return m.dodaj(c.oblik(c.filter(c.smedji(0.48), 'np', 380), val(0.15, 0.06, 0.11)), 0, 0.45);
  }],
  /** Prolaz ispod luka, mosta ili portala: zrak se na tren sabije. */
  kapija: [2, 0.65, (m, c, n) => {
    m.siroko(() => c.oblik(c.filter(c.smedji(0.5), 'np', 520 - n * 90), val(0.12, 0.05, 0.13)), 0, 2.2);
    m.siroko(zrak(c, 0.5, tacke([0, 2100], [0.14, 900], [0.5, 1700]), val(0.12, 0.05, 0.12), 0.9), 0, 2.4);
    return m.odjek(0.32, 0.4, { velicina: 0.5, tama: 0.5 });
  }],

  // ---------- udarci ----------
  'pad-snijeg': [2, 1.2, (m, c) => {
    tresak(c, m, 0.9).siroko(() => krc(c, 0.9, 1900, 350, 3600), 0, 1).siroko(() => c.gasi(c.filter(c.ruzicasti(0.8), 'np', 1700), 0.13, 0.002), 0, 1.6);
    for (let i = 0; i < 5; i++) m.dodaj(c.udar(0.14, 190, 110, 0.02), 0.24 + i * 0.09 + c.r() * 0.04, 0.3 - i * 0.04, c.izmedju(-0.7, 0.7)).dodaj(krc(c, 0.09, 700), 0.24 + i * 0.09, 0.35, c.izmedju(-0.7, 0.7));
    return m.zasiti(1.5).odjek(0.1, 0.6);
  }],
  'pad-drvo': [2, 1.4, (m, c) => {
    tresak(c, m, 0.9).siroko(() => c.gasi(c.filter(c.bijeli(0.2), 'pp', 2100, 0.7), 0.022), 0, 1);
    for (let i = 0; i < 20; i++) {
      const t = 0.7 * c.r() ** 2.4;
      m.dodaj(drvo(c, c.izmedju(230, 950), c.izmedju(0.012, 0.035)), t, (1 - t) * c.izmedju(0.4, 1), c.izmedju(-0.8, 0.8));
    }
    return m.siroko(() => c.zrna(0.6, (t) => 380 * Math.exp(-t / 0.12), () => [c.izmedju(900, 5200), 1, c.izmedju(0.001, 0.007)]), 0, 0.8).zasiti(1.7).odjek(0.13, 0.7);
  }],
  'pad-kamen': [1, 1.2, (m, c) => {
    tresak(c, m, 1.1).dodaj(c.modovi(0.3, [[236, 1, 0.035], [512, 0.8, 0.024], [1180, 0.7, 0.014], [2380, 0.5, 0.008]]), 0, 1);
    for (let i = 0; i < 8; i++) m.dodaj(c.modovi(0.12, [[c.izmedju(420, 1100), 1, 0.012], [c.izmedju(1500, 3200), 0.7, 0.006]]), 0.12 + i * 0.075 + c.r() * 0.05, 0.5 - i * 0.05, c.izmedju(-0.8, 0.8));
    return m.siroko(() => krc(c, 0.6, 700, 300, 2600), 0.01, 0.7).zasiti(1.7).odjek(0.16, 0.8);
  }],
  /** Lim, srča i ratkapa koja se dugo vrti prije nego legne. */
  'pad-lim': [2, 2.2, (m, c, n) => {
    tresak(c, m, 1).dodaj(lim(c, 1, 170, 3800, 0.16, 22), 0, 0.42, -0.2).dodaj(lim(c, 0.6, 320, 5200, 0.07, 18), 0.045, 0.4, 0.3);
    m.siroko(() => c.gasi(c.filter(c.bijeli(0.4), 'pp', 1700, 0.6), 0.05), 0, 1).zasiti(1.9).siroko(() => srca(c, 0.9, 190), 0.05, 0.42);
    let t = 0.5, razmak = 0.17;
    for (let i = 0; razmak > 0.022 && t < 1.85; i++) {
      m.dodaj(c.modovi(0.3, [[640 + n * 90, 1, 0.05], [1510, 0.7, 0.045], [2630, 0.5, 0.03], [3990, 0.3, 0.02]]), t, 0.24 * (1 - i * 0.022), 0.45);
      t += razmak;
      razmak *= 0.87;
    }
    return m.odjek(0.15, 0.9);
  }],
  'pad-grane': [1, 1.4, (m, c) => {
    tresak(c, m, 0.7).siroko(() => c.oblik(c.zrna(1.2, (t) => 1300 * Math.exp(-t / 0.28), () => [c.izmedju(1700, 7200), 1, c.izmedju(0.0007, 0.0035)]), (t) => 0.6 + 0.4 * Math.sin(t * 60)), 0, 1);
    for (let i = 0; i < 7; i++) m.dodaj(drvo(c, c.izmedju(620, 1500), 0.008), 0.3 * c.r(), 0.7, c.izmedju(-0.6, 0.6));
    // snijeg spadne s grana malo kasnije
    m.siroko(() => c.oblik(c.filter(c.ruzicasti(0.6), 'np', 1300), val(0.14, 0.08, 0.2)), 0.42, 1.5).dodaj(c.udar(0.2, 140, 80, 0.045), 0.54, 0.6);
    return m.zasiti(1.4).odjek(0.12, 0.7);
  }],
  'pad-slama': [1, 1, (m, c) => tresak(c, m, 0.9).siroko(() => c.zrna(0.8, (t) => 1100 * Math.exp(-t / 0.2), () => [c.izmedju(1200, 5200), 1, c.izmedju(0.0008, 0.003)]), 0, 0.9).siroko(() => c.gasi(c.filter(c.ruzicasti(0.6), 'np', 700), 0.1, 0.003), 0, 1.7).zasiti(1.4)],
  /** Pahuljko se zakotrlja u grudvu. */
  kotrljanje: [2, 1.5, (m, c, n) => {
    let t = 0;
    for (let i = 0; i < 7; i++) {
      const a = 0.9 * 0.8 ** i;
      m.dodaj(c.udar(0.2, 150 - i * 5 + n * 12, 74, 0.045), t, a).siroko(() => krc(c, 0.17, 900, 400, 3000), t, a * 0.7);
      t += 0.12 + i * 0.022;
    }
    return m;
  }],
  /** Alarm auta u koji je udario; tih i dalek, da ne smeta. */
  alarm: [1, 3, (m, c) => {
    for (let i = 0; i < 7; i++) {
      const f = i % 2 ? 1180 : 890;
      m.dodaj(c.harmonici(0.19, f, 6, (k) => (k % 2 ? 1 / k : 0.1), (t) => Math.min(1, t / 0.006, (0.19 - t) / 0.02)), i * 0.21, 0.4 * (1 - i * 0.1), 0.3);
    }
    return m.odjek(0.6, 1.3, { tama: 0.55, velicina: 1.3 });
  }],
  /** Poslije pada: trubač se samo sažali. */
  pao: [1, 1.4, (m, c) => {
    const wa = (d: number, f0: number, f1: number) => c.harmonici(d, (t) => f0 + (f1 - f0) * (t / d) + 5 * Math.sin(t * 36) * Math.min(1, t * 4), 12, (k, t) => 1 / k ** (1.1 + 1.1 * (0.5 + 0.5 * Math.cos((t / d) * Math.PI * 2))), (t) => Math.min(1, t / 0.03, (d - t) / 0.08) * 0.6);
    return m.dodaj(wa(0.28, nota(-9), nota(-9.4)), 0, 0.8).dodaj(wa(0.75, nota(-10.2), nota(-14)), 0.3, 0.8).odjek(0.2, 0.7);
  }],

  // ---------- štit i guma ----------
  'stit-puk': [1, 1.3, (m, c) => {
    m.dodaj(c.ton(0.1, (t) => 380 + 9000 * t, (t) => Math.exp(-t / 0.018) * Math.min(1, t / 0.001)), 0, 0.8).dodaj(c.udar(0.5, 300, 74, 0.11), 0, 0.9);
    m.siroko(() => c.gasi(c.filter(c.bijeli(0.2), 'vp', 2600), 0.03), 0, 0.6).siroko(() => srca(c, 0.8, 130), 0.01, 0.6);
    [24, 21, 17, 12].forEach((p, i) => m.dodaj(zvoncic(c, nota(p), 0.14), 0.03 + i * 0.05, 0.35, (i % 2 ? 1 : -1) * 0.5));
    return m.odjek(0.25, 0.9);
  }],
  boing: [2, 1, (m, c, n) => m.dodaj(c.harmonici(0.95, (t) => (122 + n * 14) * (1 + 0.42 * Math.exp(-t / 0.26) * Math.sin(t * 78 * (1 + t * 0.5))), 12, (k, t) => Math.exp(-Math.abs(k - 3 - 3 * Math.sin(t * 40)) * 0.5), (t) => Math.exp(-t / 0.24) * Math.min(1, t / 0.002)), 0, 0.7).dodaj(c.udar(0.3, 210, 80, 0.07), 0, 0.9).zasiti(1.3).odjek(0.1, 0.4)],

  // ---------- pojačanja ----------
  'poj-magnet': [1, 1.3, (m, c) => {
    m.dodaj(c.modovi(0.6, [[620, 1, 0.1], [1390, 0.7, 0.08], [2410, 0.5, 0.05], [3700, 0.3, 0.03]]), 0, 0.5).dodaj(c.udar(0.3, 200, 80, 0.07), 0, 0.8);
    m.dodaj(c.harmonici(1, (t) => 82 * 2 ** (1.6 * Math.min(1, t / 0.6)), 16, (k) => 1 / k ** 0.8, (t) => val(0.42, 0.28, 0.24)(t) * (0.55 + 0.45 * Math.sin(t * 2 * Math.PI * 50))), 0.02, 0.55);
    m.siroko(() => c.zrna(0.9, (t) => 320 * val(0.4, 0.25, 0.2)(t), () => [c.izmedju(2200, 7500), 1, c.izmedju(0.0006, 0.003)]), 0.02, 0.6);
    return m.dodaj(zvoncic(c, nota(17), 0.2), 0.5, 0.45, 0.3).dodaj(zvoncic(c, nota(24), 0.22), 0.56, 0.4, -0.3).odjek(0.2, 0.8);
  }],
  'poj-stit': [1, 1.7, (m, c) => {
    m.dodaj(c.ton(0.5, (t) => 260 + 900 * t + 26 * Math.sin(t * 74), val(0.3, 0.2, 0.09), [1, 0.35, 0.14]), 0, 0.6);
    [5, 12, 16, 21, 28].forEach((p, i) => m.dodaj(c.ton(1.3, nota(p), (t) => Math.min(1, t / 0.08) * Math.exp(-t / 0.42) * (0.8 + 0.2 * Math.sin(t * 34 + i)), [1, 0.18, 0.06]), 0.3 + i * 0.03, 0.26, (i - 2) * 0.35));
    m.siroko(() => c.oblik(c.filter(c.bijeli(1.2), 'pp', (t) => 3000 + 4500 * t, 2), val(0.4, 0.25, 0.4)), 0, 0.35);
    return iskrice(c, m, 0.35, 0.6, 9, 0.12).odjek(0.34, 1.3);
  }],
  'poj-raketa': [1, 2.1, (m, c) => {
    m.dodaj(drvo(c, 900, 0.008), 0, 0.6).siroko(() => c.zrna(0.16, 500, () => [c.izmedju(2500, 8000), 1, 0.002]), 0.01, 0.6);
    m.dodaj(c.udar(0.8, 260, 38, 0.2), 0.12, 1.2).siroko(() => c.gasi(c.filter(c.bijeli(0.5), 'np', 2600), 0.09), 0.12, 1);
    m.siroko(() => c.oblik(c.filter(c.smedji(1.8), 'np', tacke([0, 3200], [0.3, 1700], [1.8, 800])), val(0.2, 0.09, 1.1)), 0.1, 2.6);
    m.siroko(zrak(c, 1.8, tacke([0, 600], [0.5, 4600], [1.8, 1600]), val(0.36, 0.2, 0.85), 0.8), 0.1, 2).dodaj(c.ton(1.5, (t) => 640 + 2300 * (1 - Math.exp(-t / 0.35)), val(0.3, 0.2, 0.55), [1, 0.3]), 0.14, 0.17);
    return m.zasiti(1.9).odjek(0.14, 0.9);
  }],
  'poj-duplo': [1, 1.5, (m, c) => {
    m.dodaj(lim(c, 0.16, 900, 4200, 0.016), 0, 0.5).dodaj(c.udar(0.2, 190, 100, 0.04), 0, 0.7).dodaj(lim(c, 0.16, 700, 3600, 0.016), 0.09, 0.5);
    for (const [t, p] of [[0.13, 17], [0.2, 24]] as const) m.dodaj(c.zvono(1, nota(p) * 1.5, 0.22), t, 0.34, 0.3).dodaj(zvoncic(c, nota(p), 0.26), t, 0.7, -0.2);
    for (let i = 0; i < 12; i++) m.dodaj(c.zvono(0.25, c.izmedju(2800, 5600), 0.045, [1, 1.5, 2.36]), 0.3 + i * 0.05 + c.r() * 0.03, 0.24 * (1 - i * 0.06), c.izmedju(-0.8, 0.8));
    return m.odjek(0.18, 0.8);
  }],
  /** Leteći ćilim: hidžaz na sazu, a platno zaleprša. */
  'poj-cilim': [1, 2.6, (m, c) => {
    [-7, -6, -2, 0, 1, 4, 5, 6, 10, 12].forEach((p, i) => m.dodaj(c.zica(1.2, nota(p), 0.8, 1), 0.02 + i * 0.056, 0.62, (i / 9 - 0.5) * 1.2));
    for (let i = 0; i < 9; i++) m.dodaj(c.zica(0.7, nota(17), 0.75, 0.8), 0.6 + i * 0.075, 0.5 * (1 - i * 0.07), i % 2 ? 0.25 : -0.25);
    m.dodaj(c.zica(1.9, nota(-19), 0.6, 2), 0.6, 0.6).dodaj(c.zica(1.9, nota(-12), 0.6, 2), 0.61, 0.45);
    for (let i = 0; i < 6; i++) m.siroko(() => c.oblik(c.filter(c.ruzicasti(0.16), 'np', 1100), val(0.05, 0.03, 0.05)), 0.05 + i * 0.13, 0.9);
    m.siroko(zrak(c, 1.8, (t) => 700 + 2600 * t, val(0.5, 0.35, 0.6), 0.9), 0, 0.7);
    return iskrice(c, m, 0.5, 1, 10, 0.1).odjek(0.3, 1.5);
  }],
  'poj-kraj': [1, 0.6, (m, c) => m.dodaj(zvoncic(c, nota(17), 0.09), 0, 0.6).dodaj(zvoncic(c, nota(12), 0.1), 0.07, 0.6).dodaj(zvoncic(c, nota(5), 0.13), 0.14, 0.6).siroko(zrak(c, 0.45, (t) => 3000 - t * 5000, val(0.1, 0.07, 0.15)), 0, 0.6).odjek(0.18, 0.6)],
  otkucaj: [1, 0.12, (m, c) => m.dodaj(c.modovi(0.1, [[1560, 1, 0.012], [2790, 0.4, 0.008]]), 0, 1)],

  // ---------- saobraćaj na raskrsnici ----------
  /** Sirene: Fićo, Golf, Jugo. */
  'sirena-auto': [3, 1.2, (m, c, n) => {
    const [a, b] = [[415, 523], [349, 440], [494, 587]][n];
    const e = (d: number) => (t: number) => Math.min(1, t / 0.012, Math.max(0, (d - t) / 0.03));
    for (const [t, d] of [[[0, 0.11], [0.17, 0.32]], [[0, 0.5]], [[0, 0.09], [0.13, 0.09], [0.26, 0.28]]][n]) {
      for (const f of [a, b]) m.dodaj(c.harmonici(d, (x) => f * (1 - 0.05 * x), 14, (k, _, f0) => (k % 2 ? 1 : 0.45) / k ** 0.6 / (1 + ((k * f0) / 3600) ** 4), e(d)), t, 0.3);
    }
    return m.odjek(0.35, 0.9, { tama: 0.5 });
  }],
  /** Tramvajsko zvonce, pa točkovi preko spojeva šina. */
  tramvaj: [1, 2.3, (m, c) => {
    [0, 0.16, 0.42, 0.58].forEach((t) => m.dodaj(c.modovi(1.1, [[1046, 1, 0.2], [2092, 0.55, 0.16], [2866, 0.5, 0.13], [4310, 0.3, 0.08], [5650, 0.18, 0.05]]), t, 0.62).dodaj(c.gasi(c.bijeli(0.01), 0.002), t, 0.3));
    for (const t of [0.7, 0.8, 1.25, 1.35]) m.dodaj(c.udar(0.18, 150, 82, 0.035), t, 0.5).dodaj(lim(c, 0.2, 500, 2600, 0.03, 8), t, 0.16);
    return m.siroko(() => c.oblik(c.filter(c.smedji(1.8), 'np', 520), val(0.9, 0.55, 0.55)), 0, 1.4).odjek(0.24, 0.9);
  }],
  'sirena-autobus': [1, 1.7, (m, c) => {
    for (const f of [155.6, 196, 233.1]) m.dodaj(c.harmonici(0.85, (t) => f * (1 - 0.03 * t), 20, (k, _, f0) => 1 / k ** 0.5 / (1 + ((k * f0) / 1900) ** 3), (t) => Math.min(1, t / 0.03, Math.max(0, (0.85 - t) / 0.06))), 0, 0.22);
    return m.siroko(() => c.oblik(c.filter(c.bijeli(0.7), 'vp', 3200), (t) => Math.min(1, t / 0.01) * Math.exp(-t / 0.16)), 0.92, 0.35).odjek(0.3, 1);
  }],
  traktor: [1, 2.1, (m, c) => {
    for (let t = 0, i = 0; t < 1.9; t += 0.084 - i * 0.0006, i++) {
      const a = val(0.9, 0.55, 0.7)(t) * (i % 4 ? 0.8 : 1);
      m.dodaj(c.modovi(0.14, [[74, 0.7, 0.03], [152, 0.9, 0.022], [330, 0.9, 0.016], [610, 0.7, 0.012], [1150, 0.4, 0.007]]), t, a).dodaj(c.gasi(c.filter(c.bijeli(0.05), 'pp', 1100, 0.8), 0.012), t, a * 1.1);
    }
    return m.zasiti(1.5).odjek(0.14, 0.5);
  }],
  /** Ralica: strugar po asfaltu i pištalica. */
  ralica: [1, 2, (m, c) => {
    for (let i = 0; i < 4; i++) m.dodaj(c.harmonici(0.13, 1175, 3, (k) => [1, 0.1, 0.25][k - 1], (t) => Math.min(1, t / 0.005, Math.max(0, (0.13 - t) / 0.01))), i * 0.3, 0.3);
    m.siroko(() => c.oblik(c.filter(c.zrna(1.8, 1200, () => [c.izmedju(500, 3800), 1, c.izmedju(0.002, 0.009)]), 'pp', 1500, 0.6), val(0.95, 0.55, 0.5)), 0, 0.8);
    return m.siroko(() => c.oblik(c.filter(c.smedji(1.8), 'np', 300), val(0.95, 0.5, 0.5)), 0, 1.4).odjek(0.18, 0.7);
  }],
  skijas: [1, 1.2, (m, c) => {
    for (const [t, s] of [[0, -0.5], [0.48, 0.5]] as const) m.dodaj(c.oblik(c.filter(c.bijeli(0.55), 'pp', (x) => 2300 + 2600 * val(0.2, 0.12, 0.2)(x), 0.9), (x) => val(0.2, 0.11, 0.16)(x) * (0.7 + 0.3 * Math.sin(x * 330))), t, 1, s);
    return m;
  }],

  // ---------- Pahuljko ----------
  /** „Hop!“ */
  hop: [3, 0.36, (m, c, n) => {
    const k = [1, 1.12, 0.92][n];
    m.dodaj(c.oblik(c.filter(c.bijeli(0.06), 'pp', 1900, 0.8), val(0.03, 0.02, 0.02)), 0, 0.22);
    m.dodaj(c.glas(0.2, (t) => (540 + 1500 * t) * k, [[0, 'o'], [0.2, 'o']], (t) => Math.min(1, t / 0.015, Math.max(0, (0.17 - t) / 0.015)), PAH), 0.035, 0.7);
    return m.dodaj(c.gasi(c.filter(c.bijeli(0.03), 'pp', 1300, 0.9), 0.006), 0.225, 0.4).odjek(0.12, 0.4);
  }],
  /** „Ijuuuu!“ niz veliku strminu. */
  iju: [2, 1.8, (m, c, n) => {
    const k = n ? 1.1 : 1;
    const v = tacke([0, 560 * k], [0.12, 700 * k], [0.34, 1020 * k], [0.8, 960 * k], [1.45, 640 * k]);
    return m.dodaj(c.glas(1.5, v, [[0, 'i'], [0.13, 'i'], [0.27, 'u'], [1.5, 'u']], (t) => Math.min(1, t / 0.03) * (0.7 + 0.3 * val(0.4, 0.2, 0.6)(t)) * Math.min(1, Math.max(0, (1.48 - t) / 0.35)), PAH, 0.07), 0, 0.6).odjek(0.26, 1);
  }],
  /** „Joj!“ */
  joj: [2, 0.7, (m, c, n) => m.dodaj(c.glas(0.42, tacke([0, 720], [0.1, n ? 900 : 840], [0.4, n ? 430 : 470]), [[0, 'i'], [0.07, 'o'], [0.24, 'o'], [0.38, 'i']], (t) => Math.min(1, t / 0.012, Math.max(0, (0.42 - t) / 0.09)), PAH, 0.06), 0, 0.7).odjek(0.14, 0.4)],
  /** „Ijuhuhuu!“ na cilju. */
  ijuhu: [1, 1.7, (m, c) => {
    const e = tacke([0, 0], [0.03, 0.9], [0.3, 1], [0.34, 0.1], [0.4, 0.95], [0.52, 0.95], [0.56, 0.1], [0.62, 1], [1.0, 0.9], [1.3, 0]);
    const v = tacke([0, 600], [0.14, 720], [0.3, 900], [0.38, 900], [0.52, 980], [0.62, 1130], [0.95, 1080], [1.3, 780]);
    m.dodaj(c.glas(1.32, v, [[0, 'i'], [0.12, 'i'], [0.24, 'u'], [1.3, 'u']], e, PAH, 0.05), 0, 0.6);
    for (const t of [0.315, 0.535]) m.dodaj(c.oblik(c.filter(c.bijeli(0.08), 'pp', 1500, 1), val(0.04, 0.02, 0.03)), t, 0.2);
    return m.odjek(0.24, 0.9);
  }],

  // ---------- cilj ----------
  konfete: [1, 1.1, (m, c) => {
    for (const [t, s] of [[0, -0.6], [0.11, 0.6], [0.27, 0]] as const) m.dodaj(c.udar(0.25, 420, 120, 0.04), t, 0.6, s).dodaj(c.gasi(c.filter(c.bijeli(0.16), 'pp', 1700, 0.5), 0.02), t, 1.8, s);
    return m.siroko(() => c.zrna(0.9, (t) => 300 * val(0.35, 0.2, 0.35)(t), () => [c.izmedju(2500, 7500), 1, c.izmedju(0.0008, 0.004)]), 0.05, 0.4).odjek(0.2, 0.8);
  }],
  /** Trubači na cilju: dvije sekunde svadbe, tačno do panela s bodovima. */
  fanfara: [1, 3, (m, c) => {
    const S = 0.107;
    for (const [i, d, p] of [[0, 0.9, [-7]], [1, 0.9, [-3]], [2, 1.7, [0, -7]], [4, 0.9, [1, -5]], [5, 0.9, [0, -7]], [6, 0.9, [-2]], [7, 0.9, [-3]], [8, 0.9, [-2, -5]], [9, 1.8, [0, -3]], [11, 8, [5, 0, -3, -7]]] as const) trube(c, m, i * S, d * S, p, d > 2 ? 0.32 : 0.42);
    for (const [i, a] of [[0, 1], [2, 0.6], [4, 1], [6, 0.6], [8, 1], [9, 0.6], [10, 0.7], [11, 1.4]] as const) m.dodaj(tapan(c, a), i * S, 0.55 * a);
    // bas truba i zurla koja drži ton ispod
    for (const [i, p] of [[0, -31], [4, -26], [8, -24], [11, -31]] as const) m.dodaj(c.truba(i === 11 ? 0.8 : 0.36, nota(p + 12), 0.6), i * S, 0.5);
    m.siroko(() => c.gasi(c.filter(c.bijeli(1.4), 'vp', 4600), 0.34, 0.002), 11 * S, 0.3);
    return iskrice(c, m, 11 * S, 0.9, 12, 0.12).zasiti(1.25).odjek(0.24, 1.2);
  }],
  /** Raja uz stazu: pljesak i povici. */
  raja: [1, 3.4, (m, c) => {
    const e = (t: number) => Math.min(1, t / 0.25) * Math.min(1, Math.max(0, (3 - t) / 1.6));
    for (let i = 0; i < 26; i++) {
      const razmak = c.izmedju(0.17, 0.27), f = c.izmedju(900, 2300), s = c.izmedju(-1, 1), a = c.izmedju(0.25, 0.8);
      for (let t = c.r() * razmak; t < 2.9; t += razmak * c.izmedju(0.9, 1.1)) m.dodaj(c.gasi(c.filter(c.bijeli(0.03), 'pp', f, 1.3), 0.006), t, 1.8 * a * e(t), s);
    }
    for (let i = 0; i < 9; i++) {
      const f = c.izmedju(230, 520), d = c.izmedju(0.7, 1.4), o = c.izmedju(1.15, 1.5);
      m.dodaj(c.glas(d, tacke([0, f], [d * 0.4, f * o], [d, f * 0.85]), [[0, i % 3 ? 'u' : 'e'], [d, i % 3 ? 'u' : 'a']], (t) => Math.min(1, t / 0.12) * Math.min(1, Math.max(0, (d - t) / 0.4)), c.izmedju(1, 1.25), 0.12), c.izmedju(0, 1.3), 0.13, c.izmedju(-0.9, 0.9));
    }
    return m.odjek(0.35, 1.1, { tama: 0.5 });
  }],
  /** Sanke se zaustave uz mlaz snijega. */
  kocenje: [1, 1.7, (m, c) => m.siroko(() => c.oblik(c.filter(c.bijeli(1.6), 'pp', (t) => 3800 - 1700 * t, 0.6), (t) => Math.min(1, t / 0.06) * Math.exp(-t / 0.5) * (0.75 + 0.25 * Math.sin(t * 380 * (1 - t * 0.3)))), 0, 1).siroko(() => c.zrna(1.5, (t) => 900 * Math.exp(-t / 0.55), () => [c.izmedju(700, 5000), 1, c.izmedju(0.001, 0.004)]), 0, 0.6)],
} satisfies Record<string, readonly [number, number, Crtez]>;

export type Ime = keyof typeof UZORCI;
export const IMENA = Object.keys(UZORCI) as Ime[];
export const oblika = (ime: Ime): number => UZORCI[ime][0];

/** Sjeme iz imena, da svaki zvuk ima svoj, ali uvijek isti šum. */
export function sjemeOd(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

export function nacrtajUzorak(ime: Ime, n: number, sr: number): Snimak {
  const [, traje, crtez] = UZORCI[ime] as readonly [number, number, Crtez];
  const c = new Crtac(sr, sjemeOd(`${ime}:${n}`));
  return crtez(new Miks(c, traje), c, n).gotovo();
}
