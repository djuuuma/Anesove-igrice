import { brada, kora, naocale, pramen } from './glava';
import { K } from './kosti';
import type { Krojac, OpisLika } from './lik';
import { bojaHex, glatko, mat, mix, zvono, type Modelar } from './modelar';
import { rukavi, sake, vrat } from './odjeca';
import { kutija, naDugme, odijelo, signalCelnika, znacka } from './odijelo';
import { cekanje } from './pokreti';
import { naStolu, poza } from './zivot';

/**
 * Čelnici pet mjesta. Frizura, naočale, brada, stas i odijelo su prema javnim fotografijama, a lice je
 * crtano kao i svima ostalima. Svako radi jednu stvar vezanu za svoje dugme; šala je u predmetu i
 * funkciji, nikad u izgledu.
 */

const L_STO = naStolu(-1);

/* ───────────── Visoko: privremeno rješenje ───────────── */

/** Selotejp preko pločice, udaljen `x` od njene sredine. */
const traka = (m: Modelar, kost: number, x: number, y: number, rz: number, w: number, z = 0) =>
  m.ploha('sjaj', 5, 1, (u, v, q) => {
    q.x = (u - 0.5) * w;
    q.y = (0.5 - v) * 0.17 + 0.008 * Math.sin(u * 9);
    q.z = 0.012 * Math.sin(u * 6 + v * 2);
  }, { boja: '#c08d46', kost, okreni: true, m: mat(x, y, z, -0.42, 0, rz), bojar: (_p, _n, c, u) => c.multiplyScalar(0.86 + 0.16 * Math.sin(u * 13)) });

const pritiska = poza(-1, [1.22, 0.86, 1.72], [-0.42, -0.42, 0.8], [0.1, 0.9, 0.42], 0.2, 0.3);
const drziTraku = poza(1, [1.02, 1.3, 1.72], [-0.35, 0.25, 0.9], [0.85, 0.35, -0.1], 0.62, 0.75);
const lijepi = poza(1, [0.62, 0.98, 1.8], [-0.62, -0.4, 0.68], [0.1, 0.9, 0.42], 0.25, 0.35);

const visoko: OpisLika = {
  glava: {
    koza: '#dba888', oblik: [0.95, 1.03, 0.99], vilica: 0.96, brada: 1.06, obrazi: 0.93, godine: 0.1, rumen: 0.4,
    nos: { duz: 1.02, sir: 0.92, vrh: 0.94, van: 1.02 }, usi: 1.02, oci: { boja: '#4a3524', r: 0.26, y: 0.05 },
    obrve: { boja: '#2c1f17', debljina: 1.2, luk: 0.09 }, usta: { sirina: 0.98, boja: '#b2664f', debljina: 0.85 },
  },
  trup: { ramena: 1.0, sirina: 0.93, dubina: 0.93 },
  zivot: { spusti: -0.14, kapci: 0.37, osmijeh: 0.38, zubi: 0.3, obrveNagib: -0.06 },
  poze: [pritiska, drziTraku],
  obuci({ m, g, t, koza, mk }) {
    // Gusta tamna kosa: strane kratke, a sprijeda začešljana uvis i u stranu.
    const kosa = '#2c1e16';
    kora(m, g, {
      boja: kosa, boja2: '#3f2d21', prelaz: 1.0, vrh: 0.2, nagib: 0.24, strana: 0.3, pramenova: 13, dubina: 0.02, mreza: [36, 10],
      rub: [[0, 0.98, 0.2], [32, 1.0, 0.19], [52, 1.16, 0.11], [74, 1.74, 0.06], [98, 1.46, 0.065], [130, 1.87, 0.08], [180, 1.97, 0.09]],
    });
    for (const [x, x1, r, b] of [[-0.44, -0.3, 0.24, kosa], [-0.18, 0.02, 0.29, '#38271c'], [0.1, 0.32, 0.29, '#33231a'], [0.38, 0.6, 0.24, kosa]] as const)
      pramen(m, [[x, 0.9 - Math.abs(x) * 0.12, g.naLicu(Math.abs(x), 0.88) - 0.14], [x + 0.01, 1.24, 1.04 - Math.abs(x) * 0.22], [mix(x, x1, 0.45), 1.6 - Math.abs(x) * 0.14, 0.82], [x1, 1.6 - Math.abs(x1) * 0.2, 0.3], [x1 * 1.05, 1.36, -0.12]], r, b, { ravno: 0.45, kraj: 0.3, gore: [0, 1, 0.35], duz: 9, krug: 7 });
    brada(m, g, '#33231a', 0.032, { boja2: '#4a3426' });
    vrat(m, mk, koza, 1.0);
    odijelo(m, t, { sako: '#22304f', rever: '#293a5e', kosulja: '#f6f3ea', koza: [mk, koza] });
    rukavi(m, mk, koza, { boja: '#22304f', r: 1, manzeta: '#f6f3ea', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.02, rumen: 0.3, sat: ['#23170f', '#cfd2d0'] });
    // Mesingana pločica s nazivom funkcije, a preko nje papir „v. d.“ zalijepljen trakom.
    const N = K.naStolu;
    m.kvadar('sjaj', 1.95, 0.09, 0.42, 0.03, { boja: '#4a2a18', kost: N, m: mat(0, 0.045, 0) });
    m.kvadar('metal', 1.86, 0.62, 0.05, 0.02, { boja: '#d8aa4e', kost: N, m: mat(0, 0.36, -0.03, -0.42, 0, 0) });
    m.kvadar('papir', 1.32, 0.56, 0.02, 0.006, { boja: '#f5edd6', kost: N, m: mat(-0.05, 0.38, 0.015, -0.42, 0, 0.05) });
    // Rukom napisano „v. d.“ (vršilac dužnosti).
    const P = mat(-0.05, 0.38, 0.032, -0.42, 0, 0.05);
    const pero = (l: readonly (readonly [number, number, number])[]) => m.cijev('papir', l, 0.026, 6, 4, { boja: '#24386e', kost: N, m: P });
    pero([[-0.4, 0.09, 0], [-0.3, -0.13, 0], [-0.18, 0.1, 0]]);
    pero([[0.33, 0.21, 0], [0.32, 0.02, 0], [0.34, -0.14, 0]]);
    m.prsten('papir', 0.1, 0.026, 12, 4, { boja: '#24386e', kost: N, m: P.clone().multiply(mat(0.215, -0.04, 0)) });
    for (const x of [-0.06, 0.46]) m.elipsoid('papir', x, -0.13, 0, 0.034, 0.034, 0.02, 7, 4, { boja: '#24386e', kost: N, m: P });
    traka(m, N, -0.72, 0.42, 0.75, 0.5, 0.045);
    traka(m, N, 0.64, 0.5, -0.6, 0.5, 0.06);
    // Nova traka, koja se zalijepi tek na dugme.
    traka(m, K.dodatak, -0.02, 0.23, 0.03, 1.72, -0.1);
    traka(m, K.dodatak, 0.02, -0.2, 0.07, 1.6, 0.1);
    // Kolut u ruci i kraj trake koji visi.
    m.tokareno('sjaj', [[0.2, 0.11], [0.35, 0.11], [0.37, 0.09], [0.37, -0.09], [0.35, -0.11], [0.2, -0.11], [0.19, 0], [0.2, 0.11]], 18, {
      boja: '#c08d46', kost: K.uDesnoj, m: mat(0, 0, 0, 0, 0, Math.PI / 2), bojar: (_p, _n, c, _u, v) => { if (v > 0.7) c.lerp(bojaHex('#e9dcc0'), 0.8); },
    });
    m.ploha('sjaj', 1, 8, (u, v, q) => {
      q.x = (u - 0.5) * 0.18;
      q.y = -0.05 - v * 0.62;
      q.z = 0.37 + 0.07 * Math.sin(v * 5);
    }, { boja: '#c9994f', kost: K.uDesnoj, okreni: true });
  },
  posao(z) {
    const n = z.kosti[K.naStolu]!, d = z.kosti[K.dodatak]!, u = z.kosti[K.uDesnoj]!;
    u.position.set(-0.1, -0.86, -0.3);
    n.position.set(0.02, 0.015, 2.2);
    d.position.set(0.02, 0.4, 2.25);
    const dugme = naDugme(z, 5);
    return (dt) => {
      const c = dugme(dt);
      // Papir se s vremena na vrijeme odlijepi, pa ga prihvati dlanom.
      const p = c < 0 ? z.t % 7 : 0;
      const pada = c < 0 ? glatko(3.4, 5, p) * glatko(6, 5.3, p) : 0;
      const l = z.ruka(-1, pritiska, 7);
      l.pomak.y = c < 0 ? 0.42 * (1 - glatko(5, 5.5, p) + glatko(6.4, 7, p)) * glatko(0, 0.6, z.t) : 0.02;
      const r = z.ruka(1, c >= 0 && c < 1.7 ? lijepi : drziTraku, 7);
      if (c >= 0 && c < 1.7) r.pomak.x = -mix(-0.4, 0.85, glatko(0.45, 1.35, c));
      const ima = c < 0 ? 0 : glatko(0.45, 1.35, c) * glatko(5, 4.6, c);
      d.scale.set(Math.max(0.001, ima), Math.max(0.001, ima > 0 ? 1 : 0), 1);
      const lupi = c > 1.35 && c < 2 ? Math.sin((c - 1.35) * 22) * Math.exp(-(c - 1.35) * 6) : 0;
      n.rotation.set(-0.1 * pada, 0, 0.09 * pada + 0.05 * lupi);
      d.rotation.copy(n.rotation);
      if ((p > 4.4 && p < 6) || (c >= 0 && c < 1.6)) {
        z.pogledPosla.y = -0.1;
        z.pogledPosla.x = 0.62;
        z.pogledPosla.jacina = 0.95;
      } else if (c > 1.8) {
        z.izraz.osmijeh = 0.5;
        z.klimanje = Math.max(z.klimanje, 0.3);
      }
    };
  },
  signal: signalCelnika,
};

/* ───────────── Neum: turistička taksa ───────────── */

const drziKovanicu = poza(1, [0.86, 1.28, 1.78], [-0.45, -0.3, 0.85], [0.5, 0.82, 0.1], 0.72, 0.95);

const neum: OpisLika = {
  glava: {
    koza: '#dfab8a', oblik: [1.05, 1.0, 1.01], vilica: 1.12, brada: 1.0, obrazi: 1.06, podbradak: 0.3, godine: 0.32, rumen: 0.5,
    nos: { duz: 1.0, sir: 1.02, vrh: 1.0, van: 0.98 }, usi: 0.98, oci: { boja: '#6b6a55', r: 0.252, y: 0.05 },
    obrve: { boja: '#33261e', debljina: 0.95, luk: 0.05 }, usta: { sirina: 0.98, boja: '#b86e5a', debljina: 0.75 },
  },
  trup: { ramena: 1.2, sirina: 1.17, dubina: 1.12, stomak: 0.35 },
  zivot: { spusti: 0.02, kapci: 0.31, osmijeh: 0.3, zubi: 0.15, obrveNagib: 0.02 },
  poze: [L_STO, drziKovanicu],
  obuci({ m, g, t, koza, mk }) {
    // Kratka tamna kosa zalizana u stranu, s uvučenim uglovima.
    const kosa = '#2a201a';
    kora(m, g, {
      boja: kosa, boja2: '#4a3d34', prelaz: 1.02, vrh: 0.1, nagib: 0.27, strana: 0.35, pramenova: 17, dubina: 0.014, mreza: [38, 10],
      rub: [[0, 0.98, 0.1], [20, 0.95, 0.11], [38, 0.86, 0.09], [56, 1.16, 0.06], [74, 1.72, 0.035], [98, 1.42, 0.04], [130, 1.85, 0.05], [180, 1.94, 0.06]],
    });
    for (const [x, x1, r, b] of [[-0.34, 0.02, 0.18, '#32261f'], [-0.08, 0.3, 0.2, kosa], [0.2, 0.55, 0.18, '#362a22']] as const)
      pramen(m, [[x, 0.95 - Math.abs(x) * 0.1, g.naLicu(Math.abs(x), 0.92) - 0.12], [mix(x, x1, 0.35), 1.18 - Math.abs(x) * 0.08, 0.86], [mix(x, x1, 0.8), 1.33 - Math.abs(x1) * 0.18, 0.46], [x1, 1.32 - Math.abs(x1) * 0.2, 0]], r, b, { ravno: 0.32, kraj: 0.3, gore: [0, 1, 0.3], duz: 7, krug: 6 });
    vrat(m, mk, koza, 1.2);
    odijelo(m, t, { sako: '#26262b', rever: '#303037', kosulja: '#f4f1e9', kravata: '#24477f' });
    rukavi(m, mk, koza, { boja: '#26262b', r: 1.14, manzeta: '#f4f1e9', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.12, rumen: 0.4, sat: ['#23170f', '#cfd2d0'] });
    // Zdjela s pijeskom i kovanicama, a u pijesku suncobran.
    const N = K.naStolu;
    const plava = bojaHex('#2f6a8c');
    m.tokareno('sjaj', [[0.7, 0.4], [0.73, 0.42], [0.75, 0.39], [0.66, 0.14], [0.42, 0.02], [0, 0.02]], 24, {
      boja: '#e8dfca', kost: N, bojar: (p, _n, c) => { if (p.y > 0.2 && p.y < 0.4 && Math.hypot(p.x, p.z) > 0.74) c.copy(plava); },
    });
    m.tokareno('papir', [[0, 0.4], [0.35, 0.37], [0.71, 0.34]], 20, { boja: '#d9bd87', kost: N, bojar: (p, _n, c) => c.multiplyScalar(0.88 + 0.12 * Math.sin(p.x * 31) * Math.sin(p.z * 27)) });
    for (const [x, zz, a] of [[0.34, 0.3, 0.5], [0.5, 0.02, -0.4], [0.12, 0.46, 0.2], [0.42, -0.26, 0.6]] as const)
      m.tokareno('metal', [[0, 0.025], [0.12, 0.025], [0.13, 0], [0.12, -0.02]], 12, { boja: a > 0 ? '#e0b652' : '#cfd2d0', kost: N, m: mat(x, 0.41, zz, a, 0, a * 0.5) });
    // Suncobran je na svojoj kosti, da se zavrti kad taksa legne.
    const S = K.dodatak;
    m.tokareno('metal', [[0, 1.62], [0.03, 1.6], [0.03, -0.1]], 8, { boja: '#e9e6dd', kost: S });
    const bijela = bojaHex('#f2ecdd');
    for (const dolje of [false, true])
      m.ploha('tkanina', 32, 4, (a, v, q) => {
        const fi = a * Math.PI * 2, R = v * 0.86;
        // Osam klinova: između rebara je platno malo uvučeno.
        const uv = 1 - 0.05 * Math.abs(Math.sin(fi * 4)) * v;
        q.x = Math.cos(fi) * R * uv;
        q.z = Math.sin(fi) * R * uv;
        q.y = 1.55 - 0.36 * v * v - (dolje ? 0.012 : 0);
      }, {
        boja: '#24558c', kost: S, zatvoren: true, okreni: !dolje, uv: [2, 0.6], lako: 1.4,
        bojar: (_p, _n, c, a) => {
          if (Math.floor(a * 8 + 0.01) % 2) c.copy(bijela);
          if (dolje) c.multiplyScalar(0.62);
        },
      });
    // Kovanica među prstima.
    m.tokareno('metal', [[0, 0.03], [0.15, 0.03], [0.17, 0.015], [0.17, -0.015], [0.15, -0.03], [0, -0.03]], 16, { boja: '#e6bd58', kost: K.uDesnoj });
  },
  posao(z) {
    const n = z.kosti[K.naStolu]!, s = z.kosti[K.dodatak]!, u = z.kosti[K.uDesnoj]!;
    n.position.set(-0.28, 0.015, 2.25);
    const dugme = naDugme(z, 4.4);
    let vrti = 0, ugao = 0;
    return (dt) => {
      const c = dugme(dt);
      z.ruka(-1, L_STO);
      const r = z.ruka(1, drziKovanicu, 7);
      // Baci kovanicu u zdjelu, a onda u ruci ima sljedeću.
      const sirom = c < 0 ? 0 : glatko(0.05, 0.4, c) * glatko(1.5, 1.05, c);
      r.pomak.x = -0.46 * sirom;
      r.pomak.y = -0.1 * sirom + (c < 0 ? 0.05 * Math.sin(z.t * 2.4) : 0);
      r.pomak.z = 0.12 * sirom;
      const pada = c > 0.6 && c < 0.95 ? (c - 0.6) / 0.35 : 0;
      const nema = c >= 0.95 && c < 1.9;
      u.scale.setScalar(nema ? 0.001 : 1);
      u.position.set(-0.1, -1.0 - 0.55 * pada * pada, -0.38);
      u.rotation.set(0.4, c < 0 ? z.t * 1.6 : 0.6 + pada * 7, 0.3);
      if (c > 0.9 && c < 1.1) vrti = 9;
      vrti *= Math.exp(-1.1 * dt);
      ugao += (0.12 + vrti) * dt;
      s.rotation.set(0.1, ugao, -0.14, 'ZXY');
      s.position.set(-0.48, 0.34 + (c > 0.95 && c < 1.6 ? 0.1 * Math.abs(Math.sin((c - 0.95) * 10)) * Math.exp(-(c - 0.95) * 4) : 0), 2.18);
      if (c >= 0 && c < 1.3) {
        z.pogledPosla.y = -0.1;
        z.pogledPosla.x = 0.6;
        z.pogledPosla.jacina = 0.9;
      } else if (c >= 1.3) z.izraz.osmijeh = 0.45;
      else if (z.t % 8 < 1.8) {
        z.pogledPosla.y = 0.2;
        z.pogledPosla.x = 0.4;
        z.pogledPosla.jacina = 0.8;
      }
    };
  },
  signal: signalCelnika,
};

/* ───────────── Trebinje: maketa novog naselja ───────────── */

const pokazuje = poza(1, [0.98, 1.12, 1.62], [-0.45, -0.62, 0.66], [0.35, 0.72, 0.55], 0.02, 1.25);
const uzMaketu = poza(-1, [1.42, 0.2, 1.62], [-0.15, -0.1, 1], [0.1, 1, 0.05], 0.05, 0.08);
const podize = poza(1, [0.95, 1.5, 1.8], [-0.35, 0.1, 0.95], [0.25, -0.95, 0.1], -0.05, 0.02);
/** Nove zgrade: x, z, širina, visina, dubina. */
const NOVE = [[-0.1, 0.12, 0.28, 0.42, 0.18], [0.3, 0.14, 0.24, 0.66, 0.2], [0.68, 0.1, 0.3, 0.5, 0.2], [1.06, 0.14, 0.24, 0.78, 0.2], [0.22, 0.52, 0.34, 0.3, 0.16], [0.76, 0.52, 0.36, 0.36, 0.16]] as const;

const trebinje: OpisLika = {
  glava: {
    koza: '#dca888', oblik: [0.97, 1.03, 1], vilica: 0.98, brada: 1.04, obrazi: 0.95, godine: 0.3, rumen: 0.45,
    nos: { duz: 1.06, sir: 0.95, vrh: 0.98, van: 1.06 }, usi: 1.08, oci: { boja: '#4d3a28', r: 0.252, y: 0.05 },
    obrve: { boja: '#2e221b', debljina: 1.0, luk: 0.1 }, usta: { sirina: 1.04, boja: '#b36a56', debljina: 0.72 },
  },
  trup: { ramena: 1.03, sirina: 0.99, dubina: 0.97 },
  zivot: { spusti: 0, kapci: 0.35, osmijeh: 0.4, zubi: 0.25, obrveNagib: -0.1 },
  poze: [uzMaketu, pokazuje],
  obuci({ m, g, t, koza, mk }) {
    // Sasvim kratka kosa s visokim čelom i kratkim šiškama naprijed.
    const kosa = '#2b2019';
    kora(m, g, {
      boja: kosa, boja2: '#574a40', prelaz: 1.0, vrh: 0.075, nagib: 0.36, pramenova: 19, dubina: 0.012, mreza: [38, 10],
      rub: [[0, 1.02, 0.07], [22, 0.99, 0.07], [42, 0.92, 0.06], [58, 1.24, 0.045], [74, 1.8, 0.03], [98, 1.48, 0.035], [130, 1.9, 0.04], [180, 1.98, 0.05]],
    });
    for (const x of [-0.32, -0.16, 0, 0.16, 0.32])
      pramen(m, [[x * 0.9, 1.3, 0.4], [x * 0.98, 1.16, 0.78], [x, 1.02, g.naLicu(Math.abs(x), 0.98) - 0.03], [x + 0.03, 0.9 - 0.05 * Math.abs(x), g.naLicu(Math.abs(x), 0.9) - 0.02]], 0.17, Math.abs(x) === 0.16 ? '#31251d' : kosa, { ravno: 0.3, kraj: 0.55, gore: [0, 1, 0.4], duz: 6, krug: 5 });
    vrat(m, mk, koza, 1.0);
    odijelo(m, t, { sako: '#3b3d44', rever: '#464850', kosulja: '#f5f2ea', kravata: '#1d2027' });
    znacka(m, t);
    rukavi(m, mk, koza, { boja: '#3b3d44', r: 1.02, manzeta: '#f5f2ea', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.03, rumen: 0.35, sat: ['#23170f', '#cfd2d0'] });
    // Maketa: rijeka po sredini, stare kuće s jedne, a novo naselje s druge strane.
    const N = K.naStolu, D = K.dodatak;
    const W = 2.8, H = 1.36;
    kutija(m, 'sjaj', N, '#5a3420', W + 0.12, 0.1, H + 0.12, 0, 0.05, 0);
    const rijeka = (x: number) => -0.1 + 0.08 * Math.sin(x * 1.9 + 0.6);
    const voda = bojaHex('#2f7396'), put = bojaHex('#c9bfa6');
    m.ploha('papir', 30, 16, (u, v, q) => {
      q.x = (u - 0.5) * W;
      q.z = (v - 0.5) * H;
      q.y = 0.105 + 0.05 * glatko(0.06, 0.14, Math.abs(q.z - rijeka(q.x)));
    }, {
      boja: '#7f8f56', kost: N, okreni: true, uv: [2, 1], lako: 0.6,
      bojar: (p, _n, c) => {
        if (Math.abs(p.z - rijeka(p.x)) < 0.1) c.copy(voda);
        else {
          c.multiplyScalar(0.92 + 0.1 * Math.sin(p.x * 13 + p.z * 21));
          if (Math.abs(p.z - 0.33) < 0.05 && p.x > -1.2) c.lerp(put, 0.85);
        }
      },
    });
    for (const [x, zz, w, h, a] of [[-1.15, -0.5, 0.24, 0.2, 0.1], [-0.82, -0.54, 0.2, 0.26, -0.1], [-0.52, -0.44, 0.22, 0.18, 0.2], [-0.2, -0.52, 0.2, 0.22, 0], [0.12, -0.46, 0.18, 0.18, 0.15], [0.45, -0.5, 0.22, 0.2, -0.2]] as const) {
      kutija(m, 'papir', N, '#e4d8bd', w, h, w * 0.8, x, 0.14 + h / 2, zz, a);
      m.tokareno('papir', [[0, 0.13], [w * 0.78, 0]], 4, { boja: '#a8512e', kost: N, m: mat(x, 0.14 + h, zz, 0, a + Math.PI / 4, 0) });
    }
    for (const [x, zz, r] of [[-1.2, 0.5, 0.11], [-0.95, 0.56, 0.09], [0.85, -0.45, 0.12], [1.12, -0.4, 0.1], [1.2, 0.56, 0.09], [-0.36, 0.56, 0.08]] as const)
      m.elipsoid('papir', x, 0.24, zz, r, r * 1.05, r, 7, 5, { boja: '#4d6b34', kost: N });
    // Most preko rijeke.
    m.cijev('papir', [[-0.62, 0.15, -0.28], [-0.62, 0.25, -0.13], [-0.62, 0.15, 0.03]], 0.05, 6, 4, { boja: '#d8ccb2', kost: N }, [1.6, 0.7]);
    // Novo naselje raste iz temelja, pa je na posebnoj kosti; temelji su na ploči.
    for (const [x, zz, w, h, d] of NOVE) {
      kutija(m, 'papir', N, '#e9dfc6', w + 0.06, 0.02, d + 0.06, x, 0.162, zz, 0, 0.004);
      kutija(m, 'papir', D, '#f1ead9', w, h, d, x, h / 2, zz, 0, 0.012);
      const n = Math.round(h / 0.13);
      for (let i = 1; i < n; i++) kutija(m, 'sjaj', D, '#33576f', w * 0.86, 0.045, d + 0.012, x, (i / n) * h, zz, 0, 0.004);
    }
  },
  posao(z) {
    const n = z.kosti[K.naStolu]!, d = z.kosti[K.dodatak]!;
    n.position.set(0, 0.015, 2.3);
    n.rotation.x = 0.1;
    d.position.set(0, 0.175, 2.28);
    d.rotation.x = 0.1;
    const dugme = naDugme(z, 5);
    let raste = 0.24;
    return (dt) => {
      const c = dugme(dt);
      z.ruka(-1, uzMaketu);
      const gore = c >= 0 && c < 2.2;
      const r = z.ruka(1, gore ? podize : pokazuje, 6);
      if (gore) r.pomak.y = 0.55 * glatko(0.2, 1.3, c) - 0.25;
      else r.pomak.x = -0.42 + 0.42 * Math.sin(z.t * 0.9);
      // U mirovanju se vide samo prvi spratovi; na dugme naselje izraste, pa se do kraja vrati na nacrt.
      const cilj = c >= 0.2 && c < 4.2 ? 1 : 0.24;
      raste += (cilj - raste) * (1 - Math.exp(-(cilj === 1 ? 5 : 2.4) * dt));
      const poskoci = c > 0.2 && c < 1.8 ? 0.14 * Math.sin((c - 0.2) * 13) * Math.exp(-(c - 0.2) * 3) : 0;
      d.scale.set(1, Math.max(0.05, raste + poskoci), 1);
      if (gore || z.t % 6 < 3.4) {
        z.pogledPosla.y = 0.12;
        z.pogledPosla.x = 0.62;
        z.pogledPosla.jacina = 0.85;
      }
      if (c >= 1.6) z.izraz.osmijeh = 0.5;
    };
  },
  signal: signalCelnika,
};

/* ───────────── Banja Luka: uživo na mreži ───────────── */

const snima = poza(1, [1.7, 2.0, 1.78], [-0.42, 0.12, 0.9], [0.95, 0.1, 0.3], 1.35, 1.4, [0.9, -0.6, 0.1]);
const palac = poza(-1, [0.86, 1.62, 1.72], [-0.92, 0.02, 0.35], [0.32, 0.05, 0.95], 1.5, 1.5);
const objasnjava = poza(-1, [0.95, 1.25, 1.72], [-0.42, 0.3, 0.85], [-0.1, -0.85, 0.5], 0.1, 0.18);

/** Srce s ekrana; vrh je prema dolje. */
const srce = (m: Modelar, kost: number, r: number, boja: string) =>
  m.ploha('sjaj', 16, 6, (u, v, q) => {
    const a = u * Math.PI * 2, s = Math.sin(v * Math.PI);
    q.x = (Math.sin(a) ** 3 * 16 * s * r) / 17;
    q.y = ((13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s * r) / 17;
    q.z = Math.cos(v * Math.PI) * r * 0.34;
  }, { boja, kost, zatvoren: true, okreni: true, lako: 1.5 });

/** Izgled bez rekvizita: isti čovjek je i lider stranke. */
export const stanivukovic = {
  glava: {
    koza: '#e0ab8b', oblik: [1.0, 1.02, 1], vilica: 1.06, brada: 1.08, obrazi: 0.98, godine: 0.08, rumen: 0.5,
    nos: { duz: 0.98, sir: 0.96, vrh: 0.98, van: 1.0 }, usi: 0.98, oci: { boja: '#5f7384', r: 0.262, y: 0.05 },
    obrve: { boja: '#5d432d', debljina: 1.05, luk: 0.07 }, usta: { sirina: 1.06, boja: '#b96c58', debljina: 0.85 },
  },
  trup: { ramena: 1.1, sirina: 1.02, dubina: 1.0 },
  zivot: { spusti: -0.16, kapci: 0.37, osmijeh: 0.5, zubi: 0.4, obrveNagib: -0.08 },
  obuci({ m, g, t, koza, mk }: Krojac) {
    // Svijetlosmeđa kosa: strane podšišane, a gore podignuta naprijed i začešljana nazad.
    const kosa = '#79573a';
    kora(m, g, {
      boja: '#6a4a31', boja2: '#8a6947', prelaz: 1.0, vrh: 0.15, nagib: 0.25, pramenova: 15, dubina: 0.016, mreza: [38, 10],
      rub: [[0, 0.96, 0.16], [30, 0.95, 0.15], [48, 1.06, 0.07], [66, 1.6, 0.03], [76, 1.76, 0.025], [98, 1.44, 0.028], [130, 1.86, 0.035], [180, 1.95, 0.045]],
    });
    for (const [x, r, b] of [[-0.42, 0.22, '#80603f'], [-0.15, 0.27, kosa], [0.14, 0.27, '#86643f'], [0.42, 0.22, '#735236']] as const)
      pramen(m, [[x, 0.9 - Math.abs(x) * 0.12, g.naLicu(Math.abs(x), 0.88) - 0.14], [x * 1.02, 1.2, 0.99 - Math.abs(x) * 0.2], [x * 0.98, 1.5 - Math.abs(x) * 0.14, 0.7], [x * 0.92, 1.5 - Math.abs(x) * 0.12, 0.14], [x * 0.84, 1.3, -0.3]], r, b, { ravno: 0.42, kraj: 0.3, gore: [0, 1, 0.35], duz: 9, krug: 7 });
    brada(m, g, '#94683f', 0.03, { boja2: '#a87b4c' });
    vrat(m, mk, koza, 1.1);
    odijelo(m, t, { sako: '#23262e', rever: '#2d313b', kosulja: '#f6f3ec', kravata: '#2b2f45', pruge: '#8f97ab' });
    rukavi(m, mk, koza, { boja: '#23262e', r: 1.06, manzeta: '#f6f3ec', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.08, rumen: 0.35, sat: ['#23170f', '#cfd2d0'] });
  },
} satisfies Partial<OpisLika>;

const banjaLuka: OpisLika = {
  ...stanivukovic,
  poze: [objasnjava, snima],
  obuci(k) {
    stanivukovic.obuci(k);
    const { m } = k;
    // Telefon na štapu: ekran je prema njemu, a kamera i crveno svjetlo prema igraču.
    const U = K.uDesnoj;
    m.cijev('sjaj', [[0.34, 0, 0], [0, 0, 0], [-0.42, 0, 0]], 0.075, 3, 9, { boja: '#1b1c20', kost: U });
    m.cijev('metal', [[-0.4, 0, 0], [-0.75, 0, 0], [-1.02, 0, 0]], 0.035, 2, 7, { boja: '#b9bcbc', kost: U });
    m.kvadar('sjaj', 0.62, 1.22, 0.1, 0.05, { boja: '#2c3038', kost: U, m: mat(-1.28, 0, 0, -Math.PI / 2, 0, 0) });
    m.ploha('sjaj', 1, 1, (a, v, q) => {
      q.x = -1.28 + (a - 0.5) * 0.52;
      q.y = 0.056;
      q.z = (0.5 - v) * 1.08;
    }, { boja: '#8fb6cf', kost: U });
    m.kvadar('sjaj', 0.3, 0.3, 0.05, 0.03, { boja: '#15161a', kost: U, m: mat(-1.4, -0.06, -0.4, -Math.PI / 2, 0, 0) });
    for (const [x, zz] of [[-1.47, -0.47], [-1.33, -0.47], [-1.4, -0.34]] as const)
      m.tokareno('metal', [[0, 0.03], [0.035, 0.03], [0.055, 0.02], [0.058, 0]], 9, { boja: '#7d868f', kost: U, m: mat(x, -0.085, zz, Math.PI, 0, 0) });
    m.elipsoid('sjaj', -1.4, -0.07, 0.42, 0.055, 0.03, 0.055, 9, 5, { boja: '#e2231a', kost: U });
    srce(m, K.dodatak, 0.3, '#c5281f');
    srce(m, K.naStolu, 0.22, '#d8432f');
  },
  posao(z) {
    const a = z.kosti[K.dodatak]!, b = z.kosti[K.naStolu]!, u = z.kosti[K.uDesnoj]!;
    u.position.set(-0.02, -0.55, -0.2);
    const dugme = naDugme(z, 5);
    /** Srce se odvoji od telefona, diže se njišući i nestane. */
    const leti = (k: typeof a, f: number, x: number) => {
      const s = f <= 0 || f >= 1 ? 0 : glatko(0, 0.15, f) * glatko(1, 0.75, f);
      k.scale.setScalar(Math.max(0.001, s));
      k.position.set(x + 0.22 * Math.sin(f * 9), 3.4 + f * 2.2, 1.95);
      k.rotation.set(0, 0.5 * Math.sin(f * 7), 0.2 * Math.sin(f * 9));
    };
    return (dt) => {
      const c = dugme(dt);
      const p = z.t % 10;
      const r = z.ruka(1, snima, 6);
      r.pomak.x = 0.07 * Math.sin(z.t * 0.8);
      r.pomak.y = 0.04 * Math.sin(z.t * 1.7);
      const pohvala = (c >= 0 && c < 3) || p > 8.4;
      const l = z.ruka(-1, pohvala ? palac : objasnjava, 7);
      if (pohvala) l.pomak.y = 0.07 * Math.sin(z.t * 9) * glatko(1.6, 0, c < 0 ? p - 8.4 : c);
      else {
        l.pomak.y = 0.13 * Math.sin(z.t * 4.6);
        l.pomak.x = 0.08 * Math.sin(z.t * 2.3);
      }
      // Govori u telefon, a svako malo pogleda i stranku preko puta.
      if (p < 6.6 || c >= 0) {
        z.pogledPosla.y = 0.55;
        z.pogledPosla.x = 0.02;
        z.pogledPosla.jacina = 0.92;
        z.glavaCilj.z = -0.05;
      }
      if (c < 0 && p > 0.6 && p < 6) z.prica = Math.max(z.prica, 0.12);
      if (pohvala) z.izraz.osmijeh = 0.5;
      z.tijeloCilj.x = 0.05;
      if (c >= 0) {
        leti(a, (c * 0.62) % 1, 1.45);
        leti(b, (c * 0.62 + 0.52) % 1, 1.9);
      } else {
        leti(a, p > 7 && p < 9 ? (p - 7) / 2 : 0, 1.6);
        leti(b, 0, 1.4);
      }
    };
  },
  signal: signalCelnika,
};

/* ───────────── Sarajevo: svečana sjednica ───────────── */

const drziZvonce = poza(1, [0.95, 1.55, 1.72], [-0.5, 0.05, 0.86], [0.88, 0.1, 0.42], 1.05, 1.15);
const zvonceNaPult = poza(1, [0.98, 1.05, 1.78], [-0.5, 0.05, 0.86], [0.88, 0.1, 0.42], 1.05, 1.15);
const naMapi = poza(-1, [0.86, 0.36, 1.78], [-0.42, -0.12, 0.9], [0.05, 1, 0.1], 0.05, 0.06);

const sarajevo: OpisLika = {
  glava: {
    koza: '#dfb094', oblik: [0.98, 1.05, 1.01], vilica: 1.02, brada: 1.06, obrazi: 0.97, godine: 0.45, rumen: 0.42,
    nos: { duz: 1.08, sir: 1.0, vrh: 1.02, van: 1.06 }, usi: 1.06, oci: { boja: '#5b6a70', r: 0.245, y: 0.05 },
    obrve: { boja: '#6d645b', debljina: 0.95, luk: 0.06 }, usta: { sirina: 1.02, boja: '#b06a58', debljina: 0.7 },
  },
  trup: { ramena: 1.06, sirina: 1.0, dubina: 0.98 },
  zivot: { spusti: -0.3, kapci: 0.34, osmijeh: 0.28, zubi: 0.1, obrveNagib: -0.04, glavaNaprijed: 0.03 },
  poze: [naMapi, zvonceNaPult],
  obuci({ m, g, t, koza, mk }) {
    // Puna sijeda kosa, uredno začešljana u stranu.
    const kosa = '#8d8883';
    kora(m, g, {
      boja: kosa, boja2: '#b4afa8', prelaz: 0.9, vrh: 0.15, nagib: 0.26, strana: 0.5, pramenova: 11, dubina: 0.022, mreza: [36, 10],
      rub: [[0, 1.0, 0.15], [30, 0.98, 0.15], [52, 1.14, 0.1], [74, 1.76, 0.07], [98, 1.46, 0.08], [130, 1.88, 0.09], [180, 1.98, 0.1]],
    });
    for (const [x, x1, r, b] of [[-0.5, -0.66, 0.19, '#96918b'], [-0.3, 0.12, 0.24, '#9a958e'], [0.0, 0.42, 0.25, kosa], [0.3, 0.68, 0.22, '#938e87']] as const)
      pramen(m, [[x, 0.94 - Math.abs(x) * 0.14, g.naLicu(Math.abs(x), 0.92) - 0.13], [mix(x, x1, 0.25), 1.2, 0.98 - Math.abs(x) * 0.24], [mix(x, x1, 0.65), 1.38 - Math.abs(x1) * 0.12, 0.64], [x1, 1.36 - Math.abs(x1) * 0.2, 0.14], [x1 * 1.05, 1.2, -0.2]], r, b, { ravno: 0.42, kraj: 0.3, gore: [0, 1, 0.35], duz: 9, krug: 7 });
    naocale(m, g, { boja: '#22252b', rx: 0.36, ry: 0.225, uglasto: 3.2, debljina: 0.027, y: -0.01 });
    vrat(m, mk, koza, 1.02);
    odijelo(m, t, { sako: '#1e2a44', rever: '#26345a', kosulja: '#f3f3f0', kravata: '#35507e', pruge: '#5f7aa6' });
    znacka(m, t, '#d9dcdd');
    rukavi(m, mk, koza, { boja: '#1e2a44', r: 1.02, manzeta: '#f3f3f0', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.05, rumen: 0.3, sat: ['#23170f', '#cfd2d0'] });
    // Zvonce kojim se otvara sjednica: drška je u šaci (osa x), a zvono visi ispod nje.
    const U = K.uDesnoj;
    const Z = mat(0, 0, 0, 0, 0, Math.PI / 2);
    m.tokareno('sjaj', [[0, 0.42], [0.09, 0.39], [0.11, 0.28], [0.065, 0.12], [0.09, -0.08], [0.06, -0.28]], 10, { boja: '#4a2414', kost: U, m: Z });
    m.tokareno('metal', [[0, -0.24], [0.09, -0.27], [0.1, -0.32], [0.23, -0.38], [0.29, -0.5], [0.32, -0.72], [0.44, -0.92], [0.46, -0.96]], 22, { boja: '#d8aa4e', kost: U, m: Z });
    m.tokareno('metal', [[0.46, -0.96], [0.3, -0.72], [0, -0.45]], 18, { boja: '#8d6a2a', kost: U, m: Z });
    m.elipsoid('metal', 0, -0.92, 0, 0.09, 0.09, 0.09, 8, 6, { boja: '#6b5226', kost: U, m: Z });
    // Svečana mapa s trakom i mašnom.
    const N = K.naStolu;
    kutija(m, 'leder', N, '#6b1f24', 1.75, 0.1, 1.24, 0, 0.05, 0, 0, 0.03);
    kutija(m, 'papir', N, '#efe6cd', 1.66, 0.06, 1.16, 0.02, 0.13, 0.01, 0, 0.01);
    kutija(m, 'leder', N, '#7a252b', 1.75, 0.07, 1.24, 0, 0.19, 0, 0, 0.03);
    for (const s of [-1, 1]) {
      kutija(m, 'metal', N, '#d8aa4e', 1.5, 0.012, 0.02, 0, 0.23, s * 0.5, 0, 0.004);
      kutija(m, 'metal', N, '#d8aa4e', 0.02, 0.012, 1.0, s * 0.75, 0.23, 0, 0, 0.004);
    }
    kutija(m, 'tkanina', N, '#e4d3a4', 0.13, 0.03, 1.27, 0.36, 0.235, 0, 0, 0.008);
    for (const s of [-1, 1])
      m.ploha('tkanina', 8, 4, (u, v, q) => {
        const a = u * Math.PI * 2;
        q.x = 0.36 + s * (0.17 + 0.16 * Math.cos(a));
        q.z = 0.05 + 0.1 * Math.sin(a) * (0.6 + 0.4 * Math.cos(a));
        q.y = mix(0.24, 0.37, v);
      }, { boja: '#ecdcb0', kost: N, zatvoren: true, okreni: s > 0 });
    m.elipsoid('tkanina', 0.36, 0.3, 0.05, 0.06, 0.06, 0.06, 7, 5, { boja: '#cdb985', kost: N });
  },
  posao(z) {
    const n = z.kosti[K.naStolu]!, u = z.kosti[K.uDesnoj]!;
    n.position.set(-0.55, 0.015, 2.25);
    n.rotation.y = 0.08;
    u.position.set(-0.02, -0.55, -0.2);
    const dugme = naDugme(z, 5);
    const ceka = cekanje(z, 0, null, ['osvrt', 'nista', 'nista']);
    return (dt) => {
      const c = dugme(dt);
      if (c < 0) ceka(dt);
      z.ruka(-1, naMapi);
      const k = c >= 0.25 && c < 2.6 ? glatko(0.25, 0.5, c) * glatko(2.6, 2.1, c) : 0;
      const r = z.ruka(1, c >= 0 && c < 2.8 ? drziZvonce : zvonceNaPult, 7);
      r.pomak.x = 0.17 * k * Math.sin(c * 17);
      u.rotation.set(0, 0.34 * k * Math.sin(c * 17 + 0.9), 0);
      // Uspravi se i podigne bradu dok zvoni, a na kraju se nakloni.
      const naklon = c < 0 ? 0 : zvono((c - 3.4) / 0.5, 1);
      z.tijeloCilj.x = -0.04 * k + 0.16 * naklon;
      z.tijeloCilj.y = 0.06 * k;
      z.glavaCilj.x += -0.1 * k + 0.2 * naklon;
      if (c < 0 && z.t % 9 < 2) {
        z.pogledPosla.y = -0.15;
        z.pogledPosla.x = 0.6;
        z.pogledPosla.jacina = 0.85;
      }
    };
  },
  signal: signalCelnika,
};

export const CELNICI_MJESTA: Readonly<Record<string, OpisLika>> = {
  'celnik-visoko': visoko,
  'celnik-neum': neum,
  'celnik-trebinje': trebinje,
  'celnik-banja-luka': banjaLuka,
  'celnik-sarajevo': sarajevo,
};
