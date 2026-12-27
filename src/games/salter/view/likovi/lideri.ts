import type { LiderId } from '../../ugovor';
import { stanivukovic } from './celnici-mjesta';
import { brada, kora, naocale, pramen } from './glava';
import { K } from './kosti';
import type { OpisLika } from './lik';
import { glatko, mat, mix, zvono, type Modelar } from './modelar';
import { rukavi, sake, vrat } from './odjeca';
import { odijelo } from './odijelo';
import { SRK, srkne, Stvar } from './pokreti';
import { kasicica, mobitel, soljica } from './rekviziti';
import { naStolu, poza, type Zivot } from './zivot';

/**
 * Šest lidera na pregovorima. Svi imaju istu kafu, istu mineralnu i isti telefon i rade iste stvari, samo
 * ne u isto vrijeme. Izgled je prema javnim fotografijama (frizura, brada, naočale, odijelo), bez
 * stranačkih znakova na odjeći.
 */

const VIS = 0.36;
/** Šoljica s kašičicom, čaša mineralne s malom zelenom flašom i telefon. */
function predmeti(m: Modelar) {
  const N = K.naStolu;
  soljica(m, N, mat(-1.3, 0, 2.3, 0, Math.PI, 0, 1.1), null);
  kasicica(m, K.uLijevoj, mat());
  m.tokareno('sjaj', [[0, 1.02], [0.075, 1.02], [0.08, 0.93], [0.062, 0.9], [0.075, 0.72], [0.17, 0.52], [0.185, 0.44], [0.185, 0.04], [0.16, 0], [0, 0]], 12, {
    boja: '#2c6a45', kost: N, m: mat(1.9, 0, 2.12),
    bojar: (p, _n, c) => { if (p.y > 0.91) c.set('#d5d8d8'); else if (p.y > 0.12 && p.y < 0.4) c.set('#eef0ea'); },
  });
  // Čaša je blijedoplava i neprovidna: staklo preko stakla bi na telefonu koštalo više od svega ostalog.
  m.tokareno('sjaj', [[0.2, VIS], [0.235, VIS], [0.225, 0.1], [0.195, -VIS], [0, -VIS]], 14, {
    boja: '#a9cbd6', kost: K.dodatak, bojar: (p, _n, c) => { if (p.y > 0.2) c.set('#e6f0f2'); else if (Math.sin(p.x * 40 + p.y * 31) > 0.8) c.set('#e6f0f2'); },
  });
  m.tokareno('sjaj', [[0, 0.2], [0.21, 0.2], [0.2, VIS]], 12, { boja: '#c6dfe6', kost: K.dodatak, okreni: true });
  mobitel(m, K.uDesnoj, mat(0, 0, 0, 0, 0, 0, 0.88));
}

const SKLOPI_L = poza(-1, [0.42, 0.24, 1.72], [-0.82, -0.02, 0.55], [0.3, 0.9, 0.3], 0.35, 0.4, [0.95, -0.6, 0]);
const SKLOPI_D = poza(1, [0.46, 0.44, 1.62], [-0.86, -0.06, 0.5], [0.3, 0.92, 0.25], 0.55, 0.6, [0.95, -0.6, 0]);
const LIJEVA = naStolu(-1, 0.8, 1.5, -0.4);
const DESNA = naStolu(1, 0.78, 1.42, -0.25);
const MIJESA = poza(-1, [1.45, 1.3, 1.67], [-0.02, -0.62, 0.78], [0.35, 0.72, 0.6], 0.62, 0.85, [0.95, -0.5, -0.1]);
const TELEFON = poza(1, [0.92, 1.42, 1.72], [-0.42, 0.86, 0.32], [0.38, -0.2, 0.9], 0.5, 0.62, [0.95, -0.7, 0]);
const UZ_TELEFON = poza(1, [0.44, 0.36, 2.2], [-0.35, -0.1, 0.93], [0.1, 1, 0.1], 0.4, 0.45);
const UZ_CASU = poza(1, [1.83, 0.6, 2.11], [-0.4, -0.2, 0.9], [0.88, 0.3, 0.38], 0.78, 0.88, [0.9, -0.5, 0]);
const DLAN = poza(1, [1.2, 1.05, 1.72], [-0.12, 0.35, 0.93], [0.25, -0.88, 0.35], 0.06, 0.1);
const SRCE = poza(1, [0.28, 1.7, 1.42], [-0.92, 0.22, 0.1], [0.1, 0.2, 0.97], 0.08, 0.1, [0.95, -0.5, 0.2]);

/** Cijeli krug: kafa, sluša, telefon, mineralna, sluša. */
const KRUG = 27;
/** Svaki lider kreće s drugog mjesta u krugu, uvijek na početku radnje, pa ne rade svi isto. */
const POCETAK = [0, 11, 5.5, 17, 8.5, 22.5] as const;

function posaoLidera(z: Zivot): (dt: number) => void {
  const usta = poza(1, [0.78, 3.2 - z.o.spusti, 1.7], [-0.78, 0.32, 0.5], [0.55, 0.05, 0.82], 0.78, 0.88, [0.85, -0.7, 0]);
  z.kosti[K.naStolu]!.position.set(0, 0.015, 0);
  const kasika = new Stvar(z, K.uLijevoj, -1, mat(-1.3, 0.1, 2.78, 0, 0, -1.45), mat(-0.02, -1.12, -0.42, 0.62, 0, 0.1));
  const casa = new Stvar(z, K.dodatak, 1, mat(1.3, 0.015 + VIS, 2.5), mat(0, -0.6, -0.34), true);
  const telefon = new Stvar(z, K.uDesnoj, 1, mat(0.2, 0.055, 2.78, -Math.PI / 2, 0, 1.4), mat(0.06, -0.86, -0.27, 0.08, Math.PI, 0.06));
  let sat: number = POCETAK[z.o.sjeme % 6]!;
  let izabran = false, odIzbora = 99;
  return (dt) => {
    sat = (sat + dt) % KRUG;
    // Na pregovorima nema ljutnje: ko nije izabran, samo se zavali.
    const daleko = z.ljut;
    z.ljut = 0;
    z.dosada *= 0.5;
    // Tek kad mu se kaže 1; svoje početno raspoloženje (0,8) ne računa kao izbor.
    const sada = z.volja > 0.85;
    if (sada !== izabran) {
      izabran = sada;
      if (izabran) odIzbora = 0;
      else sat = POCETAK[z.o.sjeme % 6]!;
    }
    odIzbora += dt;
    let mijesa = false, gleda = false, pije = -1;
    const strana = z.o.sjeme % 2 ? 1 : -1;

    if (izabran && odIzbora < 3.2) {
      // Izabran je: ruka na srce, naklon glavom, pa otvoren dlan.
      const c = odIzbora;
      z.ruka(-1, LIJEVA, 6);
      z.ruka(1, c < 1.7 ? SRCE : DLAN, 7);
      z.glavaCilj.x = 0.24 * zvono((c - 0.8) / 0.4, 1);
      z.tijeloCilj.x = 0.1 * zvono((c - 0.8) / 0.4, 1);
      z.izraz.osmijeh = 0.8;
      z.izraz.visina = 0.6;
      if (c > 1.7) z.prica = Math.max(z.prica, 0.15);
    } else if (izabran) {
      // Dalje sjedi vedro, sklopljenih ruku, i s vremena na vrijeme klimne.
      z.ruka(-1, SKLOPI_L, 6);
      z.ruka(1, SKLOPI_D, 6);
      z.izraz.osmijeh = 0.5;
      z.tijeloCilj.x = 0.05;
      if (sat % 4 < dt) z.klimanje = 1;
    } else if (sat < 5.5) {
      // Miješa kafu, pa kucne o rub.
      mijesa = sat > 0.3 && sat < 5.1;
      const r = z.ruka(-1, MIJESA, 7);
      z.ruka(1, DESNA, 6);
      if (sat > 0.9 && sat < 3.9) r.pomak.set(Math.cos(sat * 5) * 0.09, 0, Math.sin(sat * 5) * 0.09);
      else if (sat >= 3.9 && sat < 5) r.pomak.set(0.12, 0.2 - 0.08 * Math.max(0, Math.sin((sat - 3.9) * 14)), 0);
      z.pogledPosla.y = -0.3;
      z.pogledPosla.x = 0.6;
      z.pogledPosla.jacina = sat % 3 < 2 ? 0.8 : 0;
    } else if (sat < 11) {
      slusa(sat - 5.5, 1.4, 3.9);
    } else if (sat < 17) {
      // Gleda u telefon, pa digne pogled.
      const c = sat - 11;
      gleda = c > 0.35 && c < 5.3;
      // Palac lista, pa se telefon u ruci malo pomjera.
      const d = z.ruka(1, c < 0.6 || c > 5.3 ? UZ_TELEFON : TELEFON, 6);
      if (c > 1 && c < 5) d.pomak.y = 0.05 * glatko(0.6, 0.85, (c * 0.9) % 1);
      z.ruka(-1, LIJEVA, 6);
      z.pogledPosla.y = 0.12;
      z.pogledPosla.x = 0.5;
      z.pogledPosla.jacina = c > 3.4 && c < 4.2 ? 0.1 : 0.92 * glatko(0.2, 0.6, c) * glatko(5.6, 5.1, c);
      if (c > 2 && c < 3.4) z.izraz.visina = 0.7;
    } else if (sat < 17 + SRK) {
      pije = sat - 17;
      z.ruka(-1, LIJEVA, 6);
    } else slusa(sat - 17 - SRK, 1.2, 4);

    // Nije izabran: nasloni se i sluša. Bez ljutog lica.
    z.tijeloCilj.x -= 0.08 * daleko;
    z.izraz.osmijeh -= 0.2 * daleko;

    kasika.zivi(mijesa, dt);
    telefon.zivi(gleda, dt);
    srkne(z, 1, casa, UZ_CASU, usta, pije, dt);

    /** Sluša sklopljenih ruku; klimne u `a` i `b`. */
    function slusa(c: number, a: number, b: number) {
      z.ruka(-1, SKLOPI_L, 5);
      z.ruka(1, SKLOPI_D, 5);
      z.glavaCilj.z = 0.09 * strana * Math.sin(c * 0.6);
      z.glavaCilj.x = 0.1 * (zvono((c - a) / 0.22, 1) + zvono((c - a - 0.6) / 0.22, 1) + zvono((c - b) / 0.25, 1));
      z.izraz.visina = 0.5 * zvono((c - b + 0.7) / 0.6, 1);
    }
  };
}

const zajednicko = { poze: [LIJEVA, DESNA], posao: posaoLidera } as const;

/* ───────────── Dragan Čović ───────────── */

const hdz: OpisLika = {
  ...zajednicko,
  glava: {
    koza: '#dfab8d', oblik: [1.0, 1.04, 1.0], vilica: 1.06, brada: 1.06, obrazi: 0.98, godine: 0.42, rumen: 0.5,
    nos: { duz: 1.06, sir: 1.0, vrh: 1.02, van: 1.04 }, usi: 1.06, oci: { boja: '#5b4632', r: 0.247, y: 0.05 },
    obrve: { boja: '#857c74', debljina: 1.0, luk: 0.05 }, usta: { sirina: 1.02, boja: '#b46c5a', debljina: 0.72 },
  },
  trup: { ramena: 1.12, sirina: 1.05, dubina: 1.03, stomak: 0.12 },
  zivot: { spusti: -0.18, kapci: 0.34, osmijeh: 0.18, zubi: 0.1, obrveNagib: -0.1 },
  obuci({ m, g, t, koza, mk }) {
    // Gusta srebrna kosa, puna na tjemenu i začešljana u stranu.
    kora(m, g, {
      boja: '#b9b7b3', boja2: '#97948f', prelaz: 1.0, vrh: 0.19, nagib: 0.25, strana: 0.45, pramenova: 13, dubina: 0.024, mreza: [38, 10],
      rub: [[0, 0.96, 0.19], [30, 0.95, 0.18], [50, 1.1, 0.12], [74, 1.75, 0.075], [98, 1.45, 0.08], [130, 1.88, 0.09], [180, 1.98, 0.1]],
    });
    for (const [x, x1, r, b] of [[-0.48, -0.56, 0.21, '#c6c4c0'], [-0.26, 0.06, 0.27, '#d3d1cd'], [0.04, 0.4, 0.28, '#bfbdb9'], [0.34, 0.7, 0.23, '#cbc9c5']] as const)
      pramen(m, [[x, 0.92 - Math.abs(x) * 0.12, g.naLicu(Math.abs(x), 0.9) - 0.12], [mix(x, x1, 0.25), 1.24, 1.02 - Math.abs(x) * 0.22], [mix(x, x1, 0.65), 1.5 - Math.abs(x1) * 0.13, 0.7], [x1, 1.5 - Math.abs(x1) * 0.2, 0.18], [x1 * 1.05, 1.3, -0.22]], r, b, { ravno: 0.45, kraj: 0.3, gore: [0, 1, 0.35], duz: 9, krug: 7 });
    vrat(m, mk, koza, 1.12);
    odijelo(m, t, { sako: '#1f222b', rever: '#282c37', kosulja: '#f5f3ee', kravata: '#2c4a78', pruge: '#8fa6c6' });
    rukavi(m, mk, koza, { boja: '#1f222b', r: 1.07, manzeta: '#f5f3ee', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.08, rumen: 0.35, sat: ['#23170f', '#cfd2d0'] });
    predmeti(m);
  },
};

/* ───────────── Milorad Dodik ───────────── */

const snsd: OpisLika = {
  ...zajednicko,
  glava: {
    koza: '#e0ad90', oblik: [1.05, 1.03, 1.02], vilica: 1.12, brada: 1.02, obrazi: 1.04, podbradak: 0.25, godine: 0.38, rumen: 0.5,
    nos: { duz: 1.04, sir: 1.06, vrh: 1.06, van: 1.02 }, usi: 1.04, oci: { boja: '#7a8a8c', r: 0.247, y: 0.05 },
    obrve: { boja: '#4d4038', debljina: 0.92, luk: 0.06 }, usta: { sirina: 1.04, boja: '#b76f5f', debljina: 0.72 },
  },
  trup: { ramena: 1.2, sirina: 1.14, dubina: 1.1, stomak: 0.25 },
  zivot: { spusti: -0.2, kapci: 0.34, osmijeh: 0.2, zubi: 0.1, obrveNagib: -0.1 },
  obuci({ m, g, t, koza, mk }) {
    // Kratka tamnosmeđa kosa sa sijedim zaliscima, začešljana u stranu.
    kora(m, g, {
      boja: '#4e3f35', boja2: '#857c73', prelaz: 0.84, vrh: 0.12, nagib: 0.28, strana: 0.3, pramenova: 17, dubina: 0.014, mreza: [38, 10],
      rub: [[0, 0.94, 0.11], [24, 0.9, 0.11], [42, 0.9, 0.08], [58, 1.24, 0.055], [74, 1.74, 0.04], [98, 1.44, 0.045], [130, 1.86, 0.05], [180, 1.95, 0.06]],
    });
    for (const [x, x1, r, b] of [[-0.5, -0.5, 0.18, '#5a493e'], [-0.34, -0.12, 0.22, '#4d3d33'], [-0.08, 0.22, 0.24, '#56453a'], [0.2, 0.52, 0.22, '#4b3b31'], [0.44, 0.72, 0.17, '#5a493e']] as const)
      pramen(m, [[x, 0.99 - Math.abs(x) * 0.1, g.naLicu(Math.abs(x), 0.96) - 0.12], [mix(x, x1, 0.35), 1.21 - Math.abs(x) * 0.08, 0.88], [mix(x, x1, 0.8), 1.36 - Math.abs(x1) * 0.18, 0.48], [x1, 1.34 - Math.abs(x1) * 0.2, 0]], r, b, { ravno: 0.34, kraj: 0.3, gore: [0, 1, 0.3], duz: 8, krug: 6 });
    vrat(m, mk, koza, 1.2);
    odijelo(m, t, { sako: '#1d2747', rever: '#25315a', kosulja: '#f6f5f1', kravata: '#1a2650' });
    rukavi(m, mk, koza, { boja: '#1d2747', r: 1.13, manzeta: '#f6f5f1', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.13, rumen: 0.35, sat: ['#23170f', '#cfd2d0'] });
    predmeti(m);
  },
};

/* ───────────── Bakir Izetbegović ───────────── */

const sda: OpisLika = {
  ...zajednicko,
  glava: {
    koza: '#e2ae90', oblik: [0.98, 1.05, 1.0], vilica: 1.0, brada: 1.04, obrazi: 0.97, godine: 0.42, rumen: 0.55,
    nos: { duz: 1.06, sir: 0.96, vrh: 1.0, van: 1.04 }, usi: 1.02, oci: { boja: '#7593a3', r: 0.25, y: 0.05 },
    obrve: { boja: '#9a7350', debljina: 0.88, luk: 0.05 }, usta: { sirina: 1.0, boja: '#b8705e', debljina: 0.72 },
  },
  trup: { ramena: 1.1, sirina: 1.02, dubina: 1.0 },
  zivot: { spusti: -0.2, kapci: 0.33, osmijeh: 0.16, zubi: 0.1, obrveNagib: -0.12 },
  obuci({ m, g, t, koza, mk }) {
    // Talasasta riđe-smeđa kosa zabačena nazad, malo duža iza ušiju, i kratka puna brada.
    kora(m, g, {
      boja: '#8a6a48', boja2: '#a59078', prelaz: 0.75, vrh: 0.14, nagib: 0.34, pramenova: 11, dubina: 0.034, mreza: [38, 11],
      rub: [[0, 0.8, 0.12], [26, 0.8, 0.14], [44, 0.92, 0.15], [62, 1.5, 0.12], [78, 1.92, 0.1], [98, 1.75, 0.17], [130, 2.14, 0.19], [180, 2.22, 0.2]],
    });
    for (const [x, r, b] of [[-0.5, 0.2, '#94714b'], [-0.24, 0.24, '#7f5d3a'], [0.04, 0.25, '#9a774f'], [0.3, 0.24, '#866440'], [0.54, 0.19, '#96734c']] as const)
      pramen(m, [[x * 0.9, 1.0 - Math.abs(x) * 0.12, g.naLicu(Math.abs(x) * 0.9, 0.98) - 0.26], [x * 0.98 + 0.04, 1.24 - Math.abs(x) * 0.08, 0.86 - Math.abs(x) * 0.14], [x * 1.06 - 0.03, 1.46 - Math.abs(x) * 0.14, 0.42], [x * 1.16 + 0.05, 1.42 - Math.abs(x) * 0.18, -0.06], [x * 1.2 - 0.03, 1.18 - Math.abs(x) * 0.12, -0.5], [x * 1.25, 0.8 - Math.abs(x) * 0.14, -0.85]], r, b, { ravno: 0.42, kraj: 0.35, gore: [0, 1, 0.2], duz: 10, krug: 7 });
    brada(m, g, '#97663f', 0.055, { boja2: '#a98a6c' });
    vrat(m, mk, koza, 1.08);
    odijelo(m, t, { sako: '#27304a', rever: '#313c5b', kosulja: '#d3e0ef', kravata: '#2a3044', pruge: '#b9bfca' });
    rukavi(m, mk, koza, { boja: '#27304a', r: 1.05, manzeta: '#d3e0ef', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.07, rumen: 0.35, sat: ['#23170f', '#cfd2d0'] });
    predmeti(m);
  },
};

/* ───────────── Elmedin Konaković ───────────── */

const nip: OpisLika = {
  ...zajednicko,
  glava: {
    koza: '#d9a483', oblik: [1.0, 1.05, 1.0], vilica: 1.04, brada: 1.04, obrazi: 0.98, godine: 0.26, rumen: 0.45,
    nos: { duz: 1.04, sir: 1.02, vrh: 1.02, van: 1.04 }, usi: 1.02, oci: { boja: '#4a3626', r: 0.25, y: 0.05 },
    obrve: { boja: '#3a302a', debljina: 1.02, luk: 0.05 }, usta: { sirina: 1.02, boja: '#b36a58', debljina: 0.8 },
  },
  trup: { ramena: 1.14, sirina: 1.04, dubina: 1.02 },
  zivot: { spusti: -0.22, kapci: 0.34, osmijeh: 0.24, zubi: 0.2, obrveNagib: -0.1 },
  obuci({ m, g, t, koza, mk }) {
    // Prosijeda kratka kosa, strane podšišane, a gore podignuta; uredna brada sijeda na podbratku.
    kora(m, g, {
      boja: '#57504a', boja2: '#8f8a84', prelaz: 0.7, vrh: 0.13, nagib: 0.27, pramenova: 15, dubina: 0.018, mreza: [38, 10],
      rub: [[0, 0.95, 0.14], [26, 0.92, 0.13], [44, 0.98, 0.075], [62, 1.42, 0.04], [76, 1.76, 0.032], [98, 1.44, 0.036], [130, 1.86, 0.042], [180, 1.95, 0.05]],
    });
    for (const [x, r, b] of [[-0.4, 0.2, '#6e6761'], [-0.14, 0.24, '#4e4741'], [0.14, 0.24, '#5f5852'], [0.4, 0.2, '#746d67']] as const)
      pramen(m, [[x, 0.95 - Math.abs(x) * 0.12, g.naLicu(Math.abs(x), 0.92) - 0.13], [x + 0.03, 1.24, 0.97 - Math.abs(x) * 0.2], [x + 0.07, 1.45 - Math.abs(x) * 0.14, 0.68], [x * 0.95 + 0.06, 1.42 - Math.abs(x) * 0.12, 0.22], [x * 0.9, 1.26, -0.16]], r, b, { ravno: 0.42, kraj: 0.3, gore: [0, 1, 0.35], duz: 9, krug: 7 });
    brada(m, g, '#5d544d', 0.04, { boja2: '#98918a' });
    vrat(m, mk, koza, 1.12);
    odijelo(m, t, { sako: '#283764', rever: '#314274', kosulja: '#f5f4f0', kravata: '#1f2540' });
    rukavi(m, mk, koza, { boja: '#283764', r: 1.08, manzeta: '#f5f4f0', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.09, rumen: 0.35, sat: ['#23170f', '#cfd2d0'] });
    predmeti(m);
  },
};

/* ───────────── Nermin Nikšić ───────────── */

const sdp: OpisLika = {
  ...zajednicko,
  glava: {
    koza: '#dfab8c', oblik: [1.03, 1.02, 1.01], vilica: 1.08, brada: 1.0, obrazi: 1.04, podbradak: 0.25, godine: 0.32, rumen: 0.5,
    nos: { duz: 1.0, sir: 1.04, vrh: 1.04, van: 1.0 }, usi: 1.0, oci: { boja: '#6a5a44', r: 0.25, y: 0.05 },
    obrve: { boja: '#6a5442', debljina: 0.92, luk: 0.05 }, usta: { sirina: 1.02, boja: '#b66e5d', debljina: 0.76 },
  },
  trup: { ramena: 1.12, sirina: 1.08, dubina: 1.05, stomak: 0.18 },
  zivot: { spusti: -0.08, kapci: 0.34, osmijeh: 0.22, zubi: 0.15, obrveNagib: -0.1 },
  obuci({ m, g, t, koza, mk }) {
    // Smeđa kosa s razdjeljkom i šiškama prebačenim u stranu; crne četvrtaste naočale.
    kora(m, g, {
      boja: '#7d6448', boja2: '#8d8071', prelaz: 0.8, vrh: 0.15, nagib: 0.26, strana: 0.45, pramenova: 12, dubina: 0.022, mreza: [38, 10],
      rub: [[0, 0.98, 0.14], [30, 0.98, 0.15], [52, 1.16, 0.12], [74, 1.78, 0.085], [98, 1.5, 0.09], [130, 1.92, 0.1], [180, 2.0, 0.11]],
    });
    for (const [x, x1, y0, r, b] of [[-0.46, -0.6, 0.94, 0.2, '#866c4e'], [-0.34, 0.16, 0.9, 0.24, '#8f7455'], [-0.1, 0.46, 0.84, 0.25, '#775e43'], [0.2, 0.72, 0.84, 0.22, '#8a7051']] as const)
      pramen(m, [[mix(x, x1, 0.55), y0 - Math.abs(x1) * 0.08, g.naLicu(Math.abs(mix(x, x1, 0.55)), y0) - 0.06], [mix(x, x1, 0.25), 1.18, 1.0 - Math.abs(x) * 0.2], [x, 1.42 - Math.abs(x) * 0.12, 0.66], [mix(x, x1, 0.3), 1.42 - Math.abs(x) * 0.12, 0.14], [mix(x, x1, 0.5), 1.24, -0.22]], r, b, { ravno: 0.4, kraj: 0.35, gore: [0, 1, 0.35], duz: 9, krug: 7 });
    naocale(m, g, { boja: '#1b1c20', rx: 0.37, ry: 0.24, uglasto: 3.4, debljina: 0.034, y: -0.01, staklo: false });
    vrat(m, mk, koza, 1.12);
    odijelo(m, t, { sako: '#2c2d31', rever: '#37383d', kosulja: '#f5f3ee', kravata: '#2b569a' });
    rukavi(m, mk, koza, { boja: '#2c2d31', r: 1.07, manzeta: '#f5f3ee', nabori: 0.9 });
    sake(m, mk, koza, { v: 1.07, rumen: 0.35, sat: ['#23170f', '#cfd2d0'] });
    predmeti(m);
  },
};

/* ───────────── Draško Stanivuković ───────────── */

/** Isti čovjek kao gradonačelnik Banje Luke, ovdje bez telefona na štapu. */
const pss: OpisLika = {
  ...zajednicko,
  ...stanivukovic,
  obuci(k) {
    stanivukovic.obuci(k);
    predmeti(k.m);
  },
};

export const LIDERI_OPIS: Readonly<Record<LiderId, OpisLika>> = { hdz, snsd, sda, nip, sdp, pss };
