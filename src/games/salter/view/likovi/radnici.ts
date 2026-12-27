import type { RadnikId } from '../../ugovor';
import type { Crtac } from '../alat';
import { brada, brkovi, kora, naocale, pramen } from './glava';
import { K } from './kosti';
import type { OpisLika } from './lik';
import { bojaHex, glatko, mat, mix, zvono, type Modelar } from './modelar';
import { dugme, dzep, kragna, kravata, okoVrata, rever, rukavi, sake, sloj, vrat, type Trup } from './odjeca';
import { gledaPosao, pisanje, pisi } from './pokreti';
import { heftalica, hrpa, kruska, list, lupa, maliPecat, metar, mobitel, olovka, rokovnik, slusalica, soljica, tastatura } from './rekviziti';
import { karo } from './stranke';
import { naStolu, poza, type Zivot } from './zivot';

/** Brzina posla: sporiji radnik radi sporije, a na kraju zaspi (0). */
const ritam = (z: Zivot) => 0.35 + 0.65 * Math.min(1, z.tempo);

/** Sat posla teče brzinom radnika, pa se pokret ne prekine kad se tempo promijeni. */
const satPosla = (z: Zivot) => {
  let t = z.o.sjeme * 1.7;
  return (dt: number) => (t += dt * ritam(z) * (1 - z.spava));
};

/** Na obilazak čelnika svi se uspravi i pogledaju; na pečat neko klimne. */
const obicniSignal: NonNullable<OpisLika['signal']> = (z, s) => {
  if (s.tip === 'pecat' && s.tinta) z.veselje = Math.max(z.veselje, 0.7);
  else if (s.tip === 'zaposlen' || s.tip === 'prag') z.veselje = Math.max(z.veselje, 0.8);
};

/** Službena kartica s fotografijom, na traci oko vrata. */
function kartica(m: Modelar, t: Trup, boja: string, van: number, y = 0.95) {
  for (const s of [-1, 1]) {
    const p: [number, number, number][] = [[s * 0.52, 2.72, 0.42]];
    const q = { x: 0, y: 0, z: 0 };
    for (const [f, h] of [[0.4, 2.2], [0.2, 1.6], [0.03, y + 0.36]] as const) {
      t.tacka(s * f, h, van + 0.06, q);
      p.push([q.x, q.y, q.z]);
    }
    m.cijev('tkanina', p, 0.034, 7, 4, { boja, kost: K.grudi }, [1.5, 0.5], [0, 0, 1]);
  }
  const M = t.na(0, y, van + 0.13).multiply(mat(0, 0, 0, 0.06, 0, 0.05));
  m.kvadar('sjaj', 0.52, 0.66, 0.04, 0.02, { boja: '#f3eee0', kost: K.grudi, m: M });
  m.kvadar('sjaj', 0.52, 0.13, 0.045, 0.02, { boja, kost: K.grudi, m: M.clone().multiply(mat(0, 0.265, 0.004)) });
  m.kvadar('papir', 0.22, 0.26, 0.02, 0.005, { boja: '#9db2c4', kost: K.grudi, m: M.clone().multiply(mat(-0.1, 0.0, 0.017)) });
  m.elipsoid('papir', 0, 0, 0, 0.055, 0.075, 0.012, 7, 4, { boja: '#c98e6d', kost: K.grudi, m: M.clone().multiply(mat(-0.1, 0.01, 0.03)) });
  for (const i of [0, 1, 2]) m.kvadar('papir', i ? 0.13 : 0.17, 0.028, 0.02, 0.004, { boja: '#5a5148', kost: K.grudi, m: M.clone().multiply(mat(0.13, 0.09 - i * 0.075, 0.017)) });
}

/* ───────────── Sabina ───────────── */

const sabina: OpisLika = {
  glava: {
    koza: '#e2ae8d', oblik: [0.94, 0.99, 0.97], vilica: 0.84, brada: 0.95, obrazi: 0.98, godine: 0.06, rumen: 0.6,
    nos: { duz: 0.7, sir: 0.8, vrh: 0.8, van: 0.85 }, usi: 0.92,
    oci: { boja: '#6a4524', r: 0.3, y: 0.05, razmak: 0.41, trepavice: 0.9, sjenilo: '#c39079' },
    obrve: { boja: '#3a2217', debljina: 0.78, luk: 0.12, visina: 0.04 }, usta: { sirina: 0.9, debljina: 0.95, boja: '#b84f45' },
  },
  trup: { ramena: 0.92, sirina: 0.86, dubina: 0.92, grudi: 0.65 },
  zivot: { spusti: 0.05, kapci: 0.5, osmijeh: 0.18, obrveNagib: -0.08 },
  poze: [naStolu(-1, 0.75, 1.35), poza(1, [0.62, 1.05, 1.15], [-0.25, -0.55, 1], [0, 1, 0.5], 0.75, 0.85)],
  obuci({ m, g, t, koza, mk }) {
    const kosa = '#3a2014', sv = '#6a3d22';
    kora(m, g, {
      boja: kosa, boja2: sv, prelaz: 1.05, vrh: 0.07, nagib: 0.42, pramenova: 15, dubina: 0.018, strana: 0.25, mreza: [36, 10],
      rub: [[0, 1.0, 0.06], [30, 1.06, 0.08], [56, 1.38, 0.08], [74, 1.86, 0.07], [96, 1.62, 0.07], [130, 1.95, 0.09], [180, 2.0, 0.1]],
    });
    // Punđa od tri uvijena pramena, s olovkom kroz sredinu.
    m.elipsoid('kosa', 0.04, 1.5, -0.5, 0.44, 0.38, 0.42, 14, 9, { boja: kosa, kost: K.glava, uv: [6, 1], bojar: (p, _n, c) => c.multiplyScalar(0.78 + 0.34 * Math.sin(p.y * 22 + p.x * 7)) });
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.4;
      pramen(m, [0, 1, 2, 3, 4].map((k) => {
        const b = a + k * 0.75, y = 1.36 + k * 0.1;
        const R = 0.47 * Math.cos((y - 1.5) * 1.6);
        return [0.04 + Math.sin(b) * R, y, -0.5 + Math.cos(b) * R] as const;
      }), 0.13, i === 1 ? sv : '#4a2a19', { ravno: 0.55, kraj: 0.5, gore: [0, 1, 0], duz: 7 });
    }
    olovka(m, K.glava, mat(-0.5, 1.3, -0.3, 0.15, 0, -1.02, 0.92), '#d8a020', { vrh: '#2a2018', kapa: '#b5574a', duz: 1.15 });
    // Šiške na stranu i dva slobodna pramena uz lice.
    pramen(m, [[-0.25, 1.12, 0.82], [0.12, 0.98, 1.06], [0.48, 0.74, 0.98], [0.8, 0.36, 0.72]], 0.2, '#472817', { ravno: 0.38, duz: 9, kraj: 0.15 });
    pramen(m, [[-0.28, 1.1, 0.8], [-0.56, 0.86, 0.9], [-0.84, 0.42, 0.62]], 0.15, kosa, { ravno: 0.42, duz: 7, kraj: 0.2 });
    for (const s of [-1, 1]) pramen(m, [[s * 0.92, 0.3, 0.52], [s * 0.99, -0.12, 0.44], [s * 0.93, -0.52, 0.46], [s * 0.86, -0.78, 0.52]], 0.065, sv, { ravno: 0.6, duz: 6, krug: 5 });
    naocale(m, g, { boja: '#231a16', rx: 0.36, ry: 0.34, debljina: 0.026, y: -0.02 });
    for (const s of [-1, 1]) m.elipsoid('metal', s * 1.03, -0.37, 0.0, 0.05, 0.06, 0.05, 7, 5, { boja: '#e2b64f', kost: K.glava });
    vrat(m, mk, koza, 0.86);
    sloj(m, t, { boja: '#efe8da', van: 0, od: -0.6, doo: 2.72, luk: 1.15, mreza: [14, 7] });
    kragna(m, '#f6f0e2', { raskop: 0.3, duga: 1.15 });
    dugme(m, t, 0, 1.2, 0.03, '#d8cbb0', 0.05);
    const otvor = [[-5, 0.02], [0.2, 0.02], [2.36, 0.54], [2.95, 0.68]] as const;
    sloj(m, t, { boja: '#1d5058', van: 0.12, otvor, doo: 2.62 });
    rever(m, t, otvor, '#235d66', { dno: 0.28 });
    dugme(m, t, 0.02, 0.1, 0.2, '#d3a244', 0.085);
    dzep(m, t, 0.74, 1.35, 0.13, 0.5, 0.13, '#194a52');
    kartica(m, t, '#a8322a', 0.13, 0.75);
    rukavi(m, mk, koza, { boja: '#1d5058', r: 0.93, manzeta: '#f6f0e2' });
    sake(m, mk, koza, { v: 0.93, nokti: '#b3473f', rumen: 0.15, sat: ['#7a3a1c', '#e2b64f'] });
    maliPecat(m, K.uDesnoj, mat(-0.02, -0.5, -0.98, Math.PI / 2, 0, 0, 1.12));
    hrpa(m, K.naStolu, mat(0, 0, 0), 0.2, 1.25, 1.35);
    // Riješeno: visoka uredna hrpa sa strane.
    hrpa(m, K.naStolu, mat(-1.62, 0, -0.15, 0, 0.12, 0), 0.62, 1.05, 1.25, '#e2d6ba');
    m.kvadar('sjaj', 0.8, 0.13, 0.56, 0.04, { boja: '#2f2a28', kost: K.naStolu, m: mat(1.5, 0.07, 0.1, 0, -0.15, 0) });
    m.kvadar('tkanina', 0.66, 0.05, 0.42, 0.03, { boja: '#33246a', kost: K.naStolu, m: mat(1.5, 0.14, 0.1, 0, -0.15, 0) });
  },
  posao(z) {
    z.kosti[K.naStolu]!.position.set(0.05, 0.015, 2.25);
    const iznad = poza(1, [0.36, 1.4, 1.5], [-0.12, -0.3, 1], [0, 1, 0.3], 0.95, 1.05);
    const tinta = poza(1, [1.42, 1.25, 1.7], [-0.05, -0.3, 1], [0, 1, 0.3], 0.95, 1.05);
    const lista = poza(-1, [0.5, 0.5, 1.45], [-0.28, -0.2, 1], [0.1, 1, 0.2], 0.05, 0.12);
    const sat = satPosla(z);
    return (dt) => {
      const t = sat(dt) % 2.6;
      // Tinta, pa tri brza udarca, pa novi list.
      const naTinti = t < 0.45;
      z.ruka(1, naTinti ? tinta : iznad, 12);
      const r = z.ruke[1];
      const f = naTinti ? t / 0.45 : ((t - 0.55) % 0.52) / 0.52;
      const udarac = naTinti || t > 0.55 && t < 2.1 ? Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, f * 1.15))), 3) : 0;
      r.pomak.y = -0.27 * udarac;
      z.ruka(-1, lista, 8);
      if (t > 2.05) z.ruke[0].pomak.set(-0.55 * Math.sin(((t - 2.05) / 0.55) * Math.PI), 0.16, 0);
      gledaPosao(z, naTinti ? 0.35 : 0.05, 0.62, 0.85);
      z.tijeloCilj.x = 0.03 + udarac * 0.035;
    };
  },
  signal: obicniSignal,
};

/* ───────────── tetka Ruža ───────────── */

const bluza: Crtac = (g, w, h, r) => {
  g.fillStyle = '#e9dcc0';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const x = r.n() * w, y = r.n() * h, R = r.od(6, 11);
    g.fillStyle = r.iz(['#8c2f35', '#b5653a', '#6a2a45']);
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.arc(x + Math.cos(k * 1.257) * R * 0.6, y + Math.sin(k * 1.257) * R * 0.6, R * 0.5, 0, 7);
      g.fill();
    }
    g.fillStyle = '#e2b64f';
    g.beginPath();
    g.arc(x, y, R * 0.3, 0, 7);
    g.fill();
    g.fillStyle = '#4d6a45';
    g.beginPath();
    g.ellipse(x + R * 1.3, y + R * 0.6, R * 0.7, R * 0.28, 0.5, 0, 7);
    g.fill();
  }
};

const ruza: OpisLika = {
  glava: {
    koza: '#e3ae90', oblik: [1.04, 0.96, 1], vilica: 1.12, obrazi: 1.24, podbradak: 0.95, brada: 0.92, godine: 0.42, rumen: 0.85,
    nos: { duz: 0.78, sir: 1, vrh: 0.98, van: 0.88 }, usi: 0,
    oci: { boja: '#5b7a5a', r: 0.265, y: 0.07, trepavice: 0.85, sjenilo: '#9b8fae' },
    obrve: { boja: '#6a3420', debljina: 0.6, luk: 0.17, visina: 0.06 }, usta: { sirina: 0.98, debljina: 1.05, boja: '#a8323c' },
  },
  trup: { ramena: 1.02, sirina: 1.18, dubina: 1.14, stomak: 0.3, grudi: 1.15 },
  zivot: { spusti: 0.22, kapci: 0.38, osmijeh: 0.3, obrveNagib: -0.12 },
  uzorak: { w: 256, h: 256, crtaj: bluza },
  poze: [naStolu(-1, 0.8, 1.4), pisanje(1, 0.5, 1.3)],
  obuci({ m, g, t, koza, mk }) {
    const kosa = '#7c2f16', sv = '#b0562a';
    // Trajna: krupne kovrče oko cijele glave.
    kora(m, g, {
      boja: kosa, boja2: sv, prelaz: 1.0, vrh: 0.22, nagib: 0.3, kovrce: [0.11, 8], mreza: [42, 16], uv: [6, 1.5],
      rub: [[0, 0.98, 0.2], [30, 1.02, 0.24], [55, 1.28, 0.3], [72, 1.85, 0.34], [95, 2.1, 0.36], [130, 2.12, 0.34], [180, 2.05, 0.3]],
    });
    const uv: [number, number, number, number][] = [[-0.52, 1.02, 0.86, 1], [-0.18, 1.12, 0.98, -1], [0.18, 1.12, 0.98, 1], [0.52, 1.02, 0.86, -1], [-0.92, 0.62, 0.62, 1], [0.92, 0.62, 0.62, -1], [-1.12, 0.12, 0.42, -1], [1.12, 0.12, 0.42, 1], [-1.1, -0.36, 0.34, 1], [1.1, -0.36, 0.34, -1], [-0.7, 1.32, 0.42, 1], [-0.24, 1.48, 0.5, -1], [0.24, 1.48, 0.5, 1], [0.7, 1.32, 0.42, -1]];
    for (const [x, y, zz, s] of uv) {
      const p: [number, number, number][] = [];
      for (let k = 0; k <= 5; k++) {
        const a = k * 1.15 * s, R = 0.19 * (1 - k * 0.12);
        p.push([x + Math.sin(a) * R, y + Math.cos(a) * R, zz + k * 0.034]);
      }
      pramen(m, p, 0.105, zz > 0.8 ? sv : '#8d3c1c', { ravno: 0.85, duz: 9, krug: 5, kraj: 0.4, lako: 2.6 });
    }
    naocale(m, g, { boja: '#8a5a22', mat: 'sjaj', rx: 0.33, ry: 0.23, debljina: 0.03, y: -0.17, uglasto: 2.3 });
    // Lančić naočala.
    for (const s of [-1, 1]) {
      m.cijev('metal', [[s * 1.1, -0.1, 0.1], [s * 1.12, -0.7, 0.28], [s * 0.98, -1.12, 0.36], [s * 0.72, -1.36, 0.0], [s * 0.4, -1.45, -0.2]], 0.019, 9, 3, { boja: '#d8aa4e', kost: K.glava });
      m.elipsoid('sjaj', s * 1.04, -0.5, 0.3, 0.09, 0.09, 0.09, 8, 6, { boja: '#f2ead8', kost: K.glava });
    }
    vrat(m, mk, koza, 1.02);
    sloj(m, t, { boja: '#ffffff', mat: 'uzorak', van: 0, od: -0.2, doo: 2.76, luk: 1.2, mreza: [16, 8], uv: [1, 1.2] });
    kragna(m, '#ffffff', { mat: 'uzorak', duga: 1.05, raskop: 0.2 });
    m.elipsoid('metal', 0, 0, 0, 0.13, 0.16, 0.06, 12, 6, { boja: '#d8aa4e', kost: K.grudi, m: mat(0, 2.62, 0.72, -0.3) });
    m.elipsoid('sjaj', 0, 0, 0, 0.085, 0.11, 0.06, 10, 6, { boja: '#7a1f2c', kost: K.grudi, m: mat(0, 2.63, 0.755, -0.3) });
    const otvor = [[-5, 0.05], [0.4, 0.06], [1.4, 0.34], [2.36, 0.62], [2.95, 0.7]] as const;
    sloj(m, t, { boja: '#6d1f2b', mat: 'pletivo', van: 0.13, otvor, doo: 2.62, nabori: 1.2 });
    for (const s of [-1, 1])
      m.ploha('pletivo', 2, 12, (u, v, q) => {
        const y = mix(-1.6, 2.5, v);
        const f = (y < 0.4 ? 0.05 : y < 1.4 ? mix(0.05, 0.32, y - 0.4) : mix(0.32, 0.62, (y - 1.4) / 1.1)) + u * 0.13;
        t.tacka(s * f, y, 0.2 - (u === 1 ? 0.06 : 0), q);
      }, { boja: '#82303a', kost: K.grudi, okreni: s < 0, uv: [0.2, 2] });
    for (const y of [0.2, -0.45]) dugme(m, t, 0.0, y, 0.2, '#d8aa4e', 0.1);
    for (const s of [-1, 1]) dzep(m, t, s * 0.62, -0.5, 0.14, 0.7, 0.8, '#66202a', { mat: 'pletivo' });
    rukavi(m, mk, koza, { boja: '#6d1f2b', mat: 'pletivo', podvrnut: true, rub: '#82303a', r: 1.1 });
    sake(m, mk, koza, { v: 1, nokti: '#a8323c', rumen: 0.35, prsten: '#d8aa4e' });
    soljica(m, K.naStolu, mat(0.12, 0, 0.1, 0, 0, 0, 1.2), K.uDesnoj);
    // Matična knjiga: debela, stara, s crvenom trakom.
    const B = mat(-1.75, 0.2, 0.0, 0, 0.16, 0);
    m.kvadar('leder', 1.25, 0.36, 1.65, 0.05, { boja: '#29402f', kost: K.naStolu, m: B });
    m.kvadar('papir', 1.16, 0.27, 1.62, 0.02, { boja: '#dccda6', kost: K.naStolu, m: B.clone().multiply(mat(0.07, 0, 0.03)) });
    m.kvadar('metal', 0.7, 0.02, 0.24, 0.008, { boja: '#d8aa4e', kost: K.naStolu, m: B.clone().multiply(mat(0, 0.185, -0.25)) });
    m.kvadar('tkanina', 0.08, 0.3, 0.3, 0.01, { boja: '#a8322a', kost: K.naStolu, m: B.clone().multiply(mat(0.2, -0.1, 0.92, 0.1)) });
    // Ratluk uz kafu.
    for (const [x, zz] of [[1.0, 0.25], [1.22, 0.05]] as const) m.kvadar('papir', 0.2, 0.15, 0.2, 0.04, { boja: '#e9b9a4', kost: K.naStolu, m: mat(x, 0.09, zz, 0, x * 3, 0) });
  },
  posao(z) {
    z.kosti[K.naStolu]!.position.set(0.12, 0.015, 2.2);
    const mijesa = poza(1, [0.62, 1.15, 1.72], [-0.32, -0.62, 0.8], [0.35, 0.8, 0.5], 0.62, 0.85, [0.9, -0.5, -0.2]);
    const ruka = naStolu(-1, 0.72, 1.36, 0.05);
    const prica = poza(-1, [0.95, 1.55, 1.5], [0.15, 0.55, 0.85], [0.1, -0.65, 0.75], 0.2, 0.35);
    const kas = z.kosti[K.uDesnoj]!;
    kas.position.set(-0.3, -1.12, -0.3);
    kas.rotation.set(0.62, 0, -0.1);
    const sat = satPosla(z);
    return (dt) => {
      const t = sat(dt);
      const c = t % 9;
      const r = z.ruka(1, mijesa, 8);
      if (c < 6.4) {
        r.pomak.set(Math.cos(t * 5.2) * 0.1, 0, Math.sin(t * 5.2) * 0.1);
        gledaPosao(z, 0.1, 0.55, 0.6);
      } else if (c < 7.4) {
        // Kucne kašičicom o rub: cin, cin.
        r.pomak.set(0.16, 0.24, -0.08 * Math.max(0, Math.sin((c - 6.4) * 12.6)));
      } else r.pomak.set(0.25, 0.3, 0);
      const govori = c > 7 || z.prica > 0;
      z.ruka(-1, govori ? prica : ruka, 5);
      if (govori) {
        z.ruke[0].pomak.y = Math.sin(t * 8) * 0.08;
        z.prica = Math.max(z.prica, 0.35);
        z.glavaCilj.z = 0.09;
        z.izraz.visina = 0.5;
      }
    };
  },
  signal(z, s) {
    obicniSignal(z, s);
    if (s.tip === 'povratak') z.prica = 3;
  },
};

/* ───────────── amidžić Senad ───────────── */

const senad: OpisLika = {
  glava: {
    koza: '#d9a07c', oblik: [1.02, 1, 1.02], vilica: 1.06, obrazi: 1.12, podbradak: 0.6, brada: 0.92, godine: 0.42, rumen: 0.75, cekinje: 0.75, celav: true,
    nos: { duz: 1, sir: 1.15, vrh: 1.18, van: 1.05 }, usi: 1.05, oci: { boja: '#6a5238', r: 0.27, y: 0.04 },
    obrve: { boja: '#2f221a', debljina: 1.25, luk: 0.1, visina: 0.02 }, usta: { sirina: 0.95, y: -0.74 },
  },
  trup: { ramena: 1.02, sirina: 1.06, stomak: 0.32, pogrbljen: 0.25 },
  zivot: { spusti: 0.16, kapci: 0.14, osmijeh: 0.0, obrveNagib: -0.14, glavaNaprijed: 0.03 },
  uzorak: {
    w: 256, h: 256, pletivo: true,
    crtaj: (g, w, h) => {
      g.fillStyle = '#4d5b46';
      g.fillRect(0, 0, w, h);
      const romb = (x: number, y: number, a: number, b: number, boja: string) => {
        g.fillStyle = boja;
        g.beginPath();
        g.moveTo(x, y - b);
        g.lineTo(x + a, y);
        g.lineTo(x, y + b);
        g.lineTo(x - a, y);
        g.fill();
      };
      for (const [x, y, c] of [[0.25, 0.25, '#8d3a2b'], [0.75, 0.25, '#c7a45c'], [0.25, 0.75, '#c7a45c'], [0.75, 0.75, '#8d3a2b']] as const) romb(x * w, y * h, w * 0.23, h * 0.24, c);
      g.strokeStyle = '#efe3c8';
      g.lineWidth = 2;
      g.setLineDash([6, 5]);
      for (const k of [-1, -0.5, 0, 0.5, 1, 1.5]) {
        g.beginPath();
        g.moveTo(k * w, 0);
        g.lineTo((k + 1) * w, h * 2);
        g.moveTo((k + 1) * w, 0);
        g.lineTo(k * w, h * 2);
        g.stroke();
      }
    },
  },
  poze: [poza(-1, [0.72, 3.02, 0.72], [-0.2, 0.9, -0.15], [0.9, 0.05, 0.4], 0.5, 0.6), poza(1, [0.62, 0.72, 1.35], [-0.2, -0.35, 1], [0, 1, 0.3], -0.05, 1.0)],
  obuci({ m, g, t, koza, mk }) {
    const kosa = '#3b2a20';
    // Vijenac kose i tri tvrdoglave vlasi preko tjemena.
    kora(m, g, { boja: kosa, boja2: '#6d5c50', prelaz: 1.05, vrh: 0.0, nagib: 0.3, od: 0.56, rub: [[0, 0.7, -0.1], [52, 1.1, -0.06], [74, 1.7, 0.05], [100, 1.5, 0.1], [130, 1.92, 0.12], [180, 2.0, 0.12]], pramenova: 13, dubina: 0.025, mreza: [34, 9] });
    for (const [x, d] of [[-0.3, 0], [0.02, 0.05], [0.3, 0.02]] as const)
      m.cijev('kosa', [[x - 0.62, 1.02 - Math.abs(x) * 0.1, 0.1 + d], [x - 0.25, 1.36, 0.2 + x * 0.3], [x + 0.2, 1.4 - Math.abs(x) * 0.12, 0.24], [x + 0.55, 1.2 - x * 0.2, 0.16]], 0.024, 8, 4, { boja: kosa, kost: K.glava });
    brkovi(m, g, '#33241b', { debljina: 1.5, sirina: 1.06, krajevi: -0.17, boja2: '#4b382b' });
    vrat(m, mk, koza, 1.08);
    sloj(m, t, { boja: '#cfd6d6', van: 0, od: 0.6, doo: 2.76, luk: 1.3, mreza: [16, 7] });
    kragna(m, '#dbe1df', { raskop: 0.3, duga: 1.1 });
    kravata(m, t, '#7d2a22', 0.05, { labavo: 0.3, dno: 0.8, pruge: '#c7a45c', sirina: 1.05 });
    const otvor = [[-5, 0.0], [0.6, 0.0], [2.2, 0.5], [2.95, 0.72]] as const;
    sloj(m, t, { boja: '#ffffff', mat: 'uzorak', van: 0.12, otvor, doo: 2.56, uv: [3.4, 2.6] });
    // Rubovi prsluka.
    for (const s of [-1, 1])
      m.ploha('pletivo', 2, 10, (u, v, q) => {
        const y = mix(-1.4, 2.44, v);
        const f = (y < 0.6 ? 0 : mix(0, 0.57, (y - 0.6) / 1.84)) + u * 0.12;
        t.tacka(s * f, y, 0.19 + (s > 0 ? 0.02 : 0) - (u === 1 ? 0.06 : 0), q);
      }, { boja: '#3c4937', kost: K.grudi, okreni: s < 0, uv: [0.2, 2] });
    for (const y of [0.35, -0.25]) dugme(m, t, 0.05, y, 0.23, '#8d6a34', 0.08);
    // Podvrnuti rukavi; naočale na lančiću ne, ali olovka u džepu da.
    rukavi(m, mk, koza, { boja: '#cfd6d6', duzina: 0.66, podvrnut: true, rub: '#dbe1df', r: 1.05, nabori: 1.5 });
    sake(m, mk, koza, { v: 1.03, rumen: 0.45, sat: ['#2a1c14', '#cfd2d0'] });
    tastatura(m, K.naStolu, mat(0.25, 0, 0.05, 0, -0.08, 0));
    hrpa(m, K.naStolu, mat(-1.55, 0, 0.0, 0, 0.2, 0), 0.95, 1.05, 1.3, '#e2d6ba');
    // Hladna kafa u plastičnoj čaši.
    m.tokareno('sjaj', [[0.17, 0.46], [0.19, 0.47], [0.2, 0.45], [0.14, 0.02], [0, 0.01]], 14, { boja: '#a86a3a', kost: K.naStolu, m: mat(1.6, 0, 0.15) });
    m.tokareno('sjaj', [[0.17, 0.42], [0, 0.42]], 12, { boja: '#2e160b', kost: K.naStolu, m: mat(1.6, 0, 0.15) });
  },
  posao(z) {
    z.kosti[K.naStolu]!.position.set(0.1, 0.015, 2.35);
    const obraz = poza(-1, [0.86, 3.12, 0.82], [-0.28, 0.9, -0.2], [0.95, 0.12, 0.35], 0.55, 0.7, [0.75, -0.8, 0.35]);
    const tipka = poza(1, [0.62, 0.66, 1.3], [-0.18, -0.38, 1], [0, 1, 0.35], -0.08, 1.05);
    const sat = satPosla(z);
    let tx = 0, tz = 0, iducaX = 0, iducaZ = 0, zadnji = -1;
    let drijem = 0;
    return (dt) => {
      const t = sat(dt);
      z.ruka(-1, obraz, 6);
      z.uzGlavu(-1);
      const r = z.ruka(1, tipka, 9);
      // Traži slovo, nađe ga, kucne. Pa opet.
      const c = t % 1.15;
      const i = Math.floor(t / 1.15);
      if (i !== zadnji) {
        zadnji = i;
        iducaX = (z.slucaj() - 0.5) * 1.3;
        iducaZ = (z.slucaj() - 0.5) * 0.4;
      }
      const f = 1 - Math.exp(-7 * dt);
      tx += (iducaX - tx) * f;
      tz += (iducaZ - tz) * f;
      const kucni = zvono((c - 0.95) / 0.07, 1);
      r.pomak.set(tx, -0.2 * kucni, tz);
      r.kaz = -0.05 + 0.18 * kucni;
      // Pred kraj svake minute glava klone, pa se trgne.
      const d = t % 13;
      const klone = d > 9.5 && d < 12.2 ? glatko(9.5, 11.8, d) : 0;
      if (drijem > 0.6 && klone === 0) z.trgniSe();
      drijem = klone;
      z.glavaCilj.x = klone * 0.34;
      z.glavaCilj.z = -0.16;
      z.izraz.visina = klone * 0.5;
      z.kapciDodatak = -klone * 0.42;
      gledaPosao(z, 0.12 + tx * 0.25, 0.55, 0.9 * (1 - klone));
    };
  },
  signal: obicniSignal,
};

/* ───────────── kum Zoran ───────────── */

const zoran: OpisLika = {
  glava: {
    koza: '#c98660', oblik: [1.04, 0.98, 1.02], vilica: 1.14, obrazi: 1.14, podbradak: 0.75, brada: 1.02, godine: 0.4, rumen: 1, cekinje: 1,
    nos: { duz: 0.95, sir: 1.2, vrh: 1.2, van: 1 }, usi: 1.02, oci: { boja: '#4f7a86', r: 0.255, y: 0.05 },
    obrve: { boja: '#4a3322', debljina: 1.35, luk: 0.08 }, usta: { sirina: 1.1, boja: '#ab6048', debljina: 0.82 },
  },
  trup: { ramena: 1.1, sirina: 1.12, dubina: 1.08, stomak: 0.62 },
  zivot: { spusti: 0.1, kapci: 0.34, osmijeh: 0.34, zubi: 0.5 },
  uzorak: { w: 256, h: 256, crtaj: karo('#3d5a72', '#1f2f40', '#d9cdb0', 3) },
  poze: [poza(-1, [0.72, 1.0, 1.75], [-0.35, -0.1, 1], [0.95, 0.3, 0], 0.7, 0.85), poza(1, [0.95, 1.05, 1.75], [-0.6, -0.1, 0.9], [0.4, 0.9, 0], 0.75, 0.8)],
  obuci({ m, g, t, koza, mk }) {
    kora(m, g, { boja: '#54402f', vrh: -0.02, nagib: 0.3, od: 0.42, rub: [[0, 1.1, -0.05], [55, 1.25, 0.02], [76, 1.8, 0.05], [100, 1.48, 0.07], [130, 1.88, 0.08], [180, 1.95, 0.08]], pramenova: 13, dubina: 0.02 });
    // Radna kapa sa šiltom i trakom.
    kora(m, g, {
      mat: 'tkanina', boja: '#7a4a1c', nagib: 0.06, vrh: 0.16, ivica: -0.02, mreza: [30, 9], uv: [2, 0.8],
      rub: [[0, 1.04, 0.15], [60, 1.14, 0.14], [120, 1.3, 0.12], [180, 1.36, 0.12]], dodatak: (a, d) => 0.012 * Math.cos(a * 6) * d,
    });
    m.elipsoid('tkanina', 0, 1.52, 0.0, 0.065, 0.035, 0.065, 8, 4, { boja: '#5f3914', kost: K.glava });
    m.ploha('tkanina', 16, 7, (u, v, q) => {
      const red = Math.round(v * 7);
      const k = u * 2 - 1, a = k * 0.98;
      const duz = 0.72 * Math.pow(Math.max(0, 1 - k * k), 0.4);
      const w = [-0.1, 0.25, 0.65, 0.95, 1.02, 0.95, 0.5, -0.1][red]!;
      const R = 1.1 + duz * w;
      q.x = Math.sin(a) * R * 0.98;
      q.z = Math.cos(a) * R;
      q.y = 0.66 - 0.16 * duz * w - 0.2 * a * a + [0.05, 0.045, 0.035, 0.02, -0.01, -0.03, -0.03, -0.03][red]!;
    }, { boja: '#6a3f16', kost: K.glava, okreni: true, bojar: (_p, _n, c, _u, v) => { if (v > 0.6) c.multiplyScalar(0.42); } });
    m.kvadar('sjaj', 0.62, 0.36, 0.05, 0.03, { boja: '#efe3c8', kost: K.glava, m: mat(0, 0.98, 1.09, -0.32) });
    m.kvadar('sjaj', 0.4, 0.08, 0.05, 0.01, { boja: '#2f6a4a', kost: K.glava, m: mat(0, 1.02, 1.095, -0.32) });
    m.kvadar('sjaj', 0.28, 0.06, 0.05, 0.01, { boja: '#a8322a', kost: K.glava, m: mat(0, 0.9, 1.125, -0.32) });
    vrat(m, mk, koza, 1.14);
    sloj(m, t, { boja: '#ffffff', mat: 'uzorak', van: 0, od: -1.8, doo: 2.76, luk: 1.5, mreza: [16, 10], uv: [1.6, 1.9] });
    kragna(m, '#ffffff', { mat: 'uzorak', raskop: 0.4 });
    for (const y of [1.6, 0.9, 0.2, -0.5]) dugme(m, t, 0, y, 0.03, '#e8dcc0', 0.055);
    const otvor = [[-5, 0.16], [0.2, 0.16], [2.2, 0.48], [2.95, 0.7]] as const;
    sloj(m, t, { boja: '#5b5f3a', van: 0.13, otvor, doo: 2.6, nabori: 1.2 });
    for (const s of [-1, 1]) {
      // Reflektujuća traka preko ramena, džepovi, olovke.
      dzep(m, t, s * 0.66, 1.45, 0.15, 0.62, 0.55, '#535735', { poklopac: true });
      dzep(m, t, s * 0.62, 0.1, 0.15, 0.78, 0.85, '#535735', { poklopac: true });
      m.ploha('sjaj', 1, 8, (u, v, q) => {
        t.tacka(s * (0.5 + v * 1.9), 0.62 + (u - 0.5) * -0.2, 0.19, q);
      }, { boja: '#d9d6c4', kost: K.grudi, okreni: s < 0 });
      m.ploha('sjaj', 1, 8, (u, v, q) => {
        t.tacka(s * (0.5 + v * 1.9), 0.62 + (u - 0.5) * -0.36, 0.182, q);
      }, { boja: '#d7a51c', kost: K.grudi, okreni: s < 0 });
    }
    olovka(m, K.grudi, t.na(-0.6, 1.02, 0.24).multiply(mat(0, 0, 0, 0, 0, 0.06, 0.85)), '#b3261e', { kapa: '#c9a24a' });
    olovka(m, K.grudi, t.na(-0.72, 1.02, 0.24).multiply(mat(0, 0, 0, 0, 0, -0.05, 0.85)), '#27507a', { kapa: '#1a3450' });
    rukavi(m, mk, koza, { boja: '#ffffff', mat: 'uzorak', duzina: 0.68, podvrnut: true, r: 1.14, nabori: 1.4 });
    sake(m, mk, koza, { v: 1.1, rumen: 0.75 });
    metar(m, K.sakaL, mat(0.1, -0.78, -0.42, 0.25, 0, -0.45, 1.2), K.dodatak);
    list(m, K.naStolu, mat(0, 0, 0, 0, 0.1, 0), 1.7, 1.25, { redova: 4 });
    // Jabuka i ključ: podne je, bašte se mjere lično.
    m.tokareno('sjaj', [[0, 0.36], [0.1, 0.4], [0.24, 0.32], [0.27, 0.18], [0.18, 0.02], [0, 0.03]], 14, { boja: '#a8322a', kost: K.naStolu, m: mat(1.6, 0, 0.2), bojar: (_p, _n, c, u) => c.lerp(bojaHex('#d9a03a'), 0.5 * zvono((u - 0.5) / 0.14, 1)) });
    m.cijev('sjaj', [[1.6, 0.36, 0.2], [1.63, 0.5, 0.2]], 0.02, 2, 4, { boja: '#4a2f1a', kost: K.naStolu });
  },
  posao(z) {
    z.kosti[K.naStolu]!.position.set(0, 0.015, 2.3);
    const drzi = poza(-1, [0.98, 1.25, 1.72], [-0.45, -0.15, 0.9], [0.75, 0.55, 0.1], 0.75, 0.9);
    const vuceB = poza(1, [0.42, 1.18, 1.95], [-0.72, -0.18, 0.75], [0.45, 0.85, 0.1], 0.85, 0.95);
    const vuceD = poza(1, [1.62, 1.42, 1.6], [-0.72, -0.05, 0.8], [0.45, 0.85, 0.1], 0.85, 0.95);
    const traka = z.kosti[K.dodatak]!;
    const sat = satPosla(z);
    let vis = 0;
    return (dt) => {
      const c = sat(dt) % 6;
      z.ruka(-1, drzi, 6);
      // Izvuče, zaškilji, pusti: cvrc!
      const vani = c < 4.2;
      const r = z.ruka(1, vani && c > 0.8 ? vuceD : vuceB, vani ? 4 : 10);
      if (vani && c > 2) r.pomak.y = 0.05 * Math.sin(c * 9);
      vis += ((vani ? 1 : 0) - vis) * (1 - Math.exp(-(vani ? 9 : 26) * dt));
      const l = z.kosti[K.sakaL]!, d = z.kosti[K.sakaD]!;
      pocetak(l, 0.42, -0.98, -0.44, A);
      pocetak(d, -0.32, -1.0, -0.16, B);
      traka.position.set(A.x, A.y, A.z);
      const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z;
      const duz = Math.hypot(dx, dy, dz);
      traka.rotation.set(0, Math.atan2(-dz, dx), Math.asin(dy / duz), 'YZX');
      traka.scale.set(Math.max(0.05, duz * vis), 1, 1);
      if (vani) {
        gledaPosao(z, 0.22, 0.42, 0.9);
        z.izraz.obrve = c > 2 ? 0.14 : 0;
        z.kapciDodatak = c > 2 ? -0.14 : 0;
        z.glavaCilj.z = c > 2 ? 0.12 : 0;
      } else if (c < 4.5) z.veselje = Math.max(z.veselje, 0.25);
    };
  },
  signal: obicniSignal,
};

/** Tačka iz prostora kosti u prostor grupe, bez novih objekata. */
const A = { x: 0, y: 0, z: 0 };
const B = { x: 0, y: 0, z: 0 };
function pocetak(k: { position: { x: number; y: number; z: number }; quaternion: { x: number; y: number; z: number; w: number } }, x: number, y: number, z: number, o: typeof A) {
  const { x: qx, y: qy, z: qz, w: qw } = k.quaternion;
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o.x = k.position.x + x + qw * tx + qy * tz - qz * ty;
  o.y = k.position.y + y + qw * ty + qz * tx - qx * tz;
  o.z = k.position.z + z + qw * tz + qx * ty - qy * tx;
}

/* ───────────── čika Pero ───────────── */

const karta: Crtac = (g, w, h, r) => {
  g.fillStyle = '#e8dcb8';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(150,110,60,${r.od(0.02, 0.08)})`;
    g.beginPath();
    g.arc(r.n() * w, r.n() * h, r.od(10, 60), 0, 7);
    g.fill();
  }
  // Parcele: nepravilna mreža, neke obojene, uz rijeku i put.
  const x: number[][] = [];
  for (let i = 0; i <= 7; i++) x.push(Array.from({ length: 6 }, (_, j) => (i / 7) * w + (i % 7 ? r.od(-14, 14) : 0) + j * 3));
  const y = (i: number, j: number) => (j / 5) * h + (j % 5 ? 13 * Math.sin(i * 1.3 + j * 2.1) : 0);
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 5; j++) {
      g.beginPath();
      g.moveTo(x[i]![j]!, y(i, j));
      g.lineTo(x[i + 1]![j]!, y(i + 1, j));
      g.lineTo(x[i + 1]![j + 1]!, y(i + 1, j + 1));
      g.lineTo(x[i]![j + 1]!, y(i, j + 1));
      g.closePath();
      if (r.n() > 0.55) {
        g.fillStyle = r.iz(['rgba(120,150,80,.4)', 'rgba(200,140,70,.35)', 'rgba(170,80,60,.25)']);
        g.fill();
      }
      g.strokeStyle = '#6b4a2a';
      g.lineWidth = 1.6;
      g.stroke();
      g.fillStyle = '#5a3a22';
      g.font = '11px serif';
      g.fillText(`${100 + i * 5 + j}/${1 + (j % 3)}`, x[i]![j]! + 9, y(i, j) + 24);
    }
  g.strokeStyle = '#4a7a94';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(0, h * 0.72);
  g.bezierCurveTo(w * 0.3, h * 0.5, w * 0.55, h * 0.95, w, h * 0.62);
  g.stroke();
  g.strokeStyle = '#b3261e';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(w * 0.54, h * 0.4, 30, 22, 0.2, 0, 7);
  g.stroke();
};

const pero: OpisLika = {
  glava: {
    koza: '#dba888', oblik: [0.9, 1.05, 0.99], vilica: 0.82, brada: 1.02, obrazi: 0.84, godine: 0.95, rumen: 0.7, celav: true,
    nos: { duz: 1.3, sir: 0.9, vrh: 1.12, van: 1.2, grba: 0.4 }, usi: 1.32, oci: { boja: '#5f86a0', r: 0.26, y: 0.1 },
    obrve: { boja: '#e2ddd4', debljina: 1.35, luk: 0.12, visina: 0.02 }, usta: { sirina: 0.95, y: -0.8, boja: '#b0644f', debljina: 0.75 },
  },
  trup: { ramena: 0.92, sirina: 0.88, dubina: 0.9, pogrbljen: 0.35 },
  zivot: { spusti: 0.02, kapci: 0.34, osmijeh: 0.22, obrveNagib: -0.12, glavaNaprijed: 0.05 },
  uzorak: { w: 512, h: 360, crtaj: karta },
  poze: [naStolu(-1, 0.7, 1.6), poza(1, [0.62, 1.15, 1.55], [-0.35, -0.5, 1], [0.6, 0.75, 0], 0.7, 0.85)],
  obuci({ m, g, t, koza, mk }) {
    const bijela = '#e6e1d8';
    kora(m, g, { boja: bijela, vrh: 0, nagib: 0.3, od: 0.62, rub: [[0, 0.7, -0.1], [56, 1.0, -0.06], [74, 1.55, 0.08], [96, 1.46, 0.2], [130, 1.92, 0.18], [180, 1.98, 0.14]], pramenova: 9, dubina: 0.05, mreza: [34, 9] });
    // Čuperci iznad ušiju i jedan na tjemenu.
    for (const s of [-1, 1]) {
      pramen(m, [[s * 0.9, 0.34, 0.12], [s * 1.12, 0.5, 0.05], [s * 1.36, 0.56, -0.08]], 0.17, bijela, { ravno: 0.7, duz: 6, krug: 6 });
      pramen(m, [[s * 0.92, 0.5, -0.12], [s * 1.12, 0.74, -0.2], [s * 1.28, 0.92, -0.34]], 0.16, '#d6d0c5', { ravno: 0.7, duz: 6, krug: 6 });
      pramen(m, [[s * 0.92, 0.2, -0.3], [s * 1.18, 0.24, -0.42], [s * 1.34, 0.18, -0.6]], 0.15, bijela, { ravno: 0.7, duz: 6, krug: 6 });
    }
    for (const [x, s] of [[-0.12, -1], [0.06, 1], [0.16, 1]] as const) pramen(m, [[x, 1.36, 0.1], [x + s * 0.08, 1.56, 0.14], [x + s * 0.26, 1.62, 0.2]], 0.05, bijela, { ravno: 0.8, duz: 5, krug: 5 });
    vrat(m, mk, koza, 0.86);
    sloj(m, t, { boja: '#e3dcc8', van: 0, od: 0.3, doo: 2.74, luk: 1.1, mreza: [12, 6] });
    kragna(m, '#ece5d2', { raskop: 0.12, duga: 0.9 });
    kravata(m, t, '#3c5a3a', 0.05, { dno: 0.8, pruge: '#2a4029', sirina: 0.85 });
    // Radni mantil.
    const otvor = [[-5, 0.0], [0.8, 0.0], [2.36, 0.46], [2.95, 0.62]] as const;
    sloj(m, t, { boja: '#4b6480', van: 0.13, otvor, doo: 2.62, nabori: 1.4 });
    rever(m, t, otvor, '#54708e', { dno: 0.85, sirina: 0.9 });
    for (const y of [0.55, -0.15, -0.85]) dugme(m, t, 0.04, y, 0.22, '#e3dcc8', 0.085);
    dzep(m, t, -0.72, 1.45, 0.15, 0.62, 0.62, '#465d78');
    for (const s of [-1, 1]) dzep(m, t, s * 0.62, -0.3, 0.15, 0.8, 0.95, '#465d78');
    for (const [i, b] of ['#b3261e', '#2f6a4a', '#1f2f40'].entries()) olovka(m, K.grudi, t.na(-0.6 - i * 0.1, 1.05, 0.22).multiply(mat(0, 0, 0, 0, 0, 0.05 - i * 0.05, 0.75)), b);
    rukavi(m, mk, koza, { boja: '#4b6480', r: 0.96, manzeta: '#ece5d2', nabori: 1.4 });
    sake(m, mk, koza, { v: 1, rumen: 0.55 });
    lupa(m, K.uDesnoj, mat(0, 0, 0, 0, 0, Math.PI, 1.1));
    m.ploha('uzorak', 6, 5, (u, v, q) => {
      q.x = (u - 0.5) * 2.5;
      q.z = (v - 0.5) * 1.7;
      q.y = 0.012 + 0.05 * Math.pow(Math.abs(u * 2 - 1), 4) + 0.02 * Math.sin(u * 9);
    }, { boja: '#ffffff', kost: K.naStolu, okreni: true, uv: [1, -1] });
    kruska(m, K.naStolu, mat(1.52, 0, 0.05, 0, 0.5, 0.05, 0.92));
    kruska(m, K.naStolu, mat(-1.62, 0.02, 0.25, 0, 2, -0.06, 0.8));
  },
  posao(z) {
    z.kosti[K.naStolu]!.position.set(0, 0.015, 2.3);
    const drzi = poza(1, [0.62, 0.98, 1.55], [-0.4, -0.35, 1], [0.55, 0.85, 0], 0.85, 1.0);
    const naOku = poza(1, [0.72, 2.75, 1.42], [-0.22, 0.95, 0.05], [0.75, 0.1, 0.65], 0.85, 1.0);
    const pokazuje = poza(-1, [0.62, 0.42, 1.55], [-0.15, -0.3, 1], [0.1, 1, 0.2], 0.0, 0.9);
    const lu = z.kosti[K.uDesnoj]!;
    lu.position.set(-0.12, -1.5, -0.3);
    lu.rotation.set(1.0, 0, 0.1);
    const sat = satPosla(z);
    return (dt) => {
      const t = sat(dt);
      const c = t % 10;
      const gore = c > 6.8 && c < 9;
      const r = z.ruka(1, gore ? naOku : drzi, 4.5);
      lu.rotation.x += ((gore ? 0.12 : 1.0) - lu.rotation.x) * (1 - Math.exp(-5 * dt));
      const x = Math.sin(t * 0.55) * 0.55, zz = Math.sin(t * 0.83 + 1) * 0.18;
      if (!gore) r.pomak.set(x, 0, zz);
      const l = z.ruka(-1, pokazuje, 5);
      l.pomak.set(x * 0.8 + 0.2, 0.03 * Math.abs(Math.sin(t * 5)), zz);
      z.tijeloCilj.x = gore ? 0 : 0.1;
      if (gore) {
        // Kroz lupu pogleda stranku: jedno oko ogromno.
        z.pogledPosla.jacina = 0.95;
        z.pogledPosla.y = 0.05;
        z.pogledPosla.x = 0;
        z.izraz.visina = 0.7;
        z.kapciDodatak = 0.12;
      } else gledaPosao(z, x * 0.3, 0.68, 0.9);
    };
  },
  signal: obicniSignal,
};

/* ───────────── zet Dario ───────────── */

const dario: OpisLika = {
  glava: {
    koza: '#d99f79', oblik: [0.98, 1, 0.98], vilica: 1.02, brada: 1.2, obrazi: 0.9, godine: 0.08, rumen: 0.4,
    nos: { duz: 0.92, sir: 0.92, vrh: 0.92, van: 1 }, usi: 0.98, oci: { boja: '#5b7f8c', r: 0.27, y: 0.05 },
    obrve: { boja: '#241712', debljina: 1.12, luk: 0.12 }, usta: { sirina: 1.12, boja: '#b46a52', debljina: 0.8 },
  },
  trup: { ramena: 1.02, sirina: 0.88, dubina: 0.92 },
  zivot: { spusti: -0.05, kapci: 0.38, osmijeh: 0.42, zubi: 0.7, glavaNaprijed: -0.05 },
  poze: [naStolu(-1, 0.8, 1.45), poza(1, [0.5, 0.75, 1.4], [-0.15, -0.35, 1], [0, 1, 0.2], 0.2, 0.25)],
  obuci({ m, g, t, koza, mk }) {
    const kosa = '#1f1511';
    kora(m, g, {
      boja: kosa, boja2: '#3b2a20', prelaz: 1.05, vrh: 0.17, nagib: 0.25, strana: 0.5, pramenova: 9, dubina: 0.02, mreza: [36, 10],
      rub: [[0, 0.94, 0.13], [30, 0.98, 0.12], [54, 1.18, 0.08], [74, 1.78, 0.04], [98, 1.46, 0.05], [130, 1.86, 0.05], [180, 1.95, 0.06]],
    });
    // Zalizano nazad u tri široka pramena; gel drži od ponedjeljka.
    for (const [x, x1, r, b] of [[-0.42, -0.5, 0.27, '#271a14'], [0.3, 0.42, 0.27, '#2c1e17'], [-0.08, -0.04, 0.32, '#35261d']] as const)
      pramen(m, [[x, 0.94 - Math.abs(x) * 0.16, g.naLicu(Math.abs(x), 0.92) - 0.14], [x * 1.05, 1.24, 0.92 - Math.abs(x) * 0.25], [mix(x, x1, 0.6), 1.5 - Math.abs(x) * 0.14, 0.38], [x1, 1.46 - Math.abs(x) * 0.2, -0.3], [x1 * 0.95, 1.12, -0.86]], r, b, { ravno: 0.42, kraj: 0.3, gore: [0, 1, 0.35], duz: 11, krug: 9, lako: 0.8 });
    brada(m, g, '#2b1c15', 0.04);
    vrat(m, mk, koza, 1);
    sloj(m, t, { boja: '#f1ece0', van: 0, od: -0.6, doo: 2.74, luk: 1.1, mreza: [14, 7] });
    kragna(m, '#f8f4ea', { raskop: 0.1, duga: 1 });
    kravata(m, t, '#8d1f2a', 0.045, { dno: 0.1, sirina: 0.72 });
    m.kvadar('metal', 0.32, 0.05, 0.05, 0.015, { boja: '#d8d5cc', kost: K.grudi, m: t.na(0, 1.15, 0.12) });
    const otvor = [[-5, 0.06], [0.1, 0.03], [2.36, 0.52], [2.95, 0.66]] as const;
    sloj(m, t, { boja: '#24468a', van: 0.11, otvor, doo: 2.62, nabori: 0.7 });
    rever(m, t, otvor, '#2b509a', { dno: 0.2, sirina: 0.86 });
    dugme(m, t, 0.03, 0.05, 0.19, '#16244a', 0.085);
    dzep(m, t, 0.72, 1.46, 0.12, 0.5, 0.12, '#1f3d78');
    m.kvadar('tkanina', 0.34, 0.2, 0.05, 0.03, { boja: '#8d1f2a', kost: K.grudi, m: t.na(0.72, 1.54, 0.16, 0.12) });
    rukavi(m, mk, koza, { boja: '#24468a', r: 0.98, manzeta: '#f8f4ea', nabori: 0.8 });
    sake(m, mk, koza, { v: 1.02, rumen: 0.2, sat: ['#d3a244', '#1f2f55'], prsten: '#e2b64f' });
    heftalica(m, K.naStolu, K.dodatak, mat(0, 0, 0));
    list(m, K.naStolu, mat(0, 0, 0.55), 1.2, 1.0, { redova: 5 });
    // Heftalice iz nabavke, svaka u svojoj kutiji: ostalo je još 397.
    for (const [i, b] of ['#24468a', '#2f6a4a', '#24468a'].entries()) {
      const M = mat(-1.55 + [0, 0.05, -0.04][i]!, i * 0.36, 0.0, 0, [0.16, 0.05, 0.24][i]!, 0);
      m.kvadar('papir', 0.72, 0.355, 1.32, 0.02, { boja: '#c9a877', kost: K.naStolu, m: M.clone().multiply(mat(0, 0.18, 0)), bojar: (p, _n, c) => c.multiplyScalar(0.8 + 0.2 * glatko(0, 0.3, p.y - i * 0.36)) });
      m.kvadar('papir', 0.735, 0.2, 1.335, 0.01, { boja: b, kost: K.naStolu, m: M.clone().multiply(mat(0, 0.17, 0)) });
      m.kvadar('papir', 0.4, 0.13, 0.02, 0.005, { boja: '#f3ead2', kost: K.naStolu, m: M.clone().multiply(mat(-0.08, 0.17, 0.668)) });
    }
    heftalica(m, K.naStolu, null, mat(-1.57, 1.08, 0.02, 0, -0.35, 0), '#a32018');
    mobitel(m, K.naStolu, mat(1.5, 0.05, 0.1, -Math.PI / 2, 0, -0.2));
  },
  posao(z) {
    z.kosti[K.naStolu]!.position.set(0.25, 0.015, 2.1);
    const gor = z.kosti[K.dodatak]!;
    gor.position.set(0.25, 0.015, 1.6);
    const klik = poza(1, [0.42, 0.86, 1.2], [-0.12, -0.28, 1], [0, 1, 0.2], 0.18, 0.2);
    const papir = poza(-1, [0.42, 0.36, 1.75], [-0.2, -0.1, 1], [0.2, 1, 0.1], 0.05, 0.1);
    const palac = poza(-1, [1.1, 1.75, 1.7], [-0.75, 0.15, 0.7], [0.55, 0.15, 0.85], 1.4, 1.45);
    const sat = satPosla(z);
    return (dt) => {
      const c = sat(dt) % 6.5;
      const f = (c % 0.9) / 0.9;
      const k = c < 4.5 ? Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, f * 1.4))), 4) : 0;
      z.ruka(1, klik, 10).pomak.y = -0.14 * k;
      gor.rotation.x = -0.2 + 0.15 * k;
      const ponosan = c > 4.6;
      const l = z.ruka(-1, ponosan ? palac : papir, 6);
      if (!ponosan && f > 0.75) l.pomak.x = 0.12;
      if (ponosan) {
        z.izraz.osmijeh = 0.6;
        z.izraz.visina = 0.5;
        z.glavaCilj.z = -0.08;
        z.pogledPosla.jacina = 0.9;
        z.pogledPosla.x = -0.02;
      } else gledaPosao(z, 0.1, 0.62, 0.9);
    };
  },
  signal: obicniSignal,
};

/* ───────────── sekretarica Mira ───────────── */

const mira: OpisLika = {
  glava: {
    koza: '#e6b394', oblik: [0.95, 1.0, 0.97], vilica: 0.88, brada: 1, obrazi: 0.98, godine: 0.28, rumen: 0.55,
    nos: { duz: 0.85, sir: 0.82, vrh: 0.82, van: 0.92 }, usi: 0,
    oci: { boja: '#3f6f8a', r: 0.28, y: 0.06, trepavice: 0.95, sjenilo: '#8f7f8c' },
    obrve: { boja: '#8a6a48', debljina: 0.68, luk: 0.16, visina: 0.05 }, usta: { sirina: 1, debljina: 1.12, boja: '#a81f2c' },
  },
  trup: { ramena: 0.94, sirina: 0.9, dubina: 0.94, grudi: 0.8 },
  zivot: { spusti: 0.0, kapci: 0.4, osmijeh: 0.08, obrveNagib: 0.04, glavaNaprijed: -0.04 },
  poze: [poza(-1, [1.0, 3.1, 0.6], [0.1, 0.95, -0.1], [0.95, 0, 0.3], 0.9, 1.0), pisanje(1)],
  obuci({ m, g, t, koza, mk }) {
    const kosa = '#c9a878', tam = '#94703f';
    kora(m, g, {
      boja: kosa, boja2: tam, prelaz: 1.0, vrh: 0.2, nagib: 0.26, strana: -0.6, pramenova: 9, dubina: 0.022, mreza: [42, 13],
      rub: [[0, 0.95, 0.17], [28, 0.98, 0.18], [52, 1.2, 0.22], [68, 2.05, 0.26], [92, 2.42, 0.36], [130, 2.4, 0.34], [180, 2.3, 0.28]],
    });
    pramen(m, [[0.3, 1.2, 0.76], [-0.1, 1.08, 1.12], [-0.52, 0.84, 1.06], [-0.9, 0.36, 0.76], [-1.06, -0.3, 0.6], [-0.9, -0.78, 0.66]], 0.27, '#d4b587', { ravno: 0.42, duz: 12, krug: 7, kraj: 0.3 });
    pramen(m, [[0.32, 1.2, 0.76], [0.6, 0.94, 0.9], [0.92, 0.42, 0.72], [1.06, -0.26, 0.58], [0.92, -0.78, 0.64]], 0.24, '#bf9c69', { ravno: 0.42, duz: 10, krug: 7, kraj: 0.3 });
    vrat(m, mk, koza, 0.86);
    // Biseri.
    for (let i = 0; i < 15; i++) {
      const a = mix(-1.9, 1.9, i / 14);
      m.elipsoid('sjaj', Math.sin(a) * 0.56, 2.86 - 0.24 * Math.max(0, Math.cos(a)), Math.cos(a) * 0.58 + 0.12, 0.062, 0.062, 0.062, 6, 4, { boja: '#f2ead8', kost: K.grudi });
    }
    sloj(m, t, { boja: '#e9dfcf', van: 0, od: -0.6, doo: 2.6, luk: 1.1, mreza: [14, 7] });
    const otvor = [[-5, 0.02], [0.2, 0.02], [2.36, 0.56], [2.95, 0.72]] as const;
    sloj(m, t, { boja: '#33353d', van: 0.12, otvor, doo: 2.62 });
    rever(m, t, otvor, '#3b3e48', { dno: 0.3, sirina: 1.05 });
    dugme(m, t, 0.02, 0.12, 0.2, '#d3a244', 0.09);
    dugme(m, t, 0.02, -0.55, 0.2, '#d3a244', 0.09);
    // Smaragdna marama preko ramena, vezana sa strane.
    okoVrata(m, '#1e6b52', { r: 0.78, deb: 0.12, y: 2.62, nabori: 0.03, visina: 0.8 });
    m.elipsoid('tkanina', 0, 0, 0, 0.14, 0.12, 0.1, 9, 6, { boja: '#1a5e48', kost: K.grudi, m: mat(-0.42, 2.42, 0.86) });
    for (const [dx, d] of [[-0.12, 0.62], [0.16, 0.5]] as const)
      m.ploha('tkanina', 5, 6, (u, v, q) => {
        const k = u - 0.5;
        q.x = -0.42 + dx * v * 1.6 + k * mix(0.1, 0.36, v);
        q.y = 2.4 - v * d - Math.abs(k) * 0.1 * v;
        q.z = 0.9 + 0.17 * Math.sin(v * 1.7) + 0.05 * Math.cos(k * 10);
      }, { boja: '#1e6b52', kost: K.grudi, okreni: true, bojar: (_p, _n, c, u) => c.multiplyScalar(0.8 + 0.24 * Math.cos((u - 0.5) * 9)) });
    m.elipsoid('metal', 0, 0, 0, 0.11, 0.11, 0.05, 10, 5, { boja: '#e2b64f', kost: K.grudi, m: t.na(0.66, 1.72, 0.26) });
    rukavi(m, mk, koza, { boja: '#33353d', r: 0.93, manzeta: '#e9dfcf' });
    sake(m, mk, koza, { v: 0.94, nokti: '#a81f2c', rumen: 0.12, prsten: '#e2b64f', sat: ['#d3a244', '#e2b64f'] });
    slusalica(m, K.uLijevoj, mat(0, 0, 0));
    olovka(m, K.sakaD, mat(-0.3, -1.08, -0.36, 0.72, 0, -0.12), '#1d1f26', { kapa: '#d3a244', vrh: '#d3a244' });
    rokovnik(m, K.naStolu, mat(0, 0, 0));
    // Zvono za čelnika.
    m.tokareno('metal', [[0, 0.36], [0.04, 0.35], [0.05, 0.3], [0.2, 0.24], [0.27, 0.12], [0.28, 0.08]], 16, { boja: '#e2b64f', kost: K.naStolu, m: mat(1.65, 0, 0.1) });
    m.tokareno('sjaj', [[0.3, 0.08], [0.31, 0.02], [0, 0.0]], 16, { boja: '#2a1c14', kost: K.naStolu, m: mat(1.65, 0, 0.1) });
  },
  posao(z) {
    z.kosti[K.naStolu]!.position.set(0.05, 0.015, 2.25);
    const uho = poza(-1, [1.18, 3.18, 0.42], [-0.12, 0.96, 0.05], [0.85, 0.05, 0.5], 0.75, 0.95, [0.85, -0.7, 0.1]);
    const pise = pisanje(1, 0.62, 1.36);
    const ceka = poza(1, [0.72, 0.85, 1.35], [0.1, 0.35, 0.9], [0.45, -0.3, 0.85], 0.35, 1.0);
    const sl = z.kosti[K.uLijevoj]!;
    sl.position.set(0.05, -0.62, -0.3);
    sl.rotation.set(0.0, 0.1, 0);
    const sat = satPosla(z);
    return (dt) => {
      const t = sat(dt);
      const c = t % 11;
      z.ruka(-1, uho, 8);
      z.uzGlavu(-1);
      z.glavaCilj.z = -0.09;
      if (c < 6) {
        z.ruka(1, pise, 7);
        pisi(z, 1, 1.25, 0.6);
        gledaPosao(z, 0.1, 0.64, 0.88);
        if (c > 1.5 && c < 2.6) z.prica = Math.max(z.prica, 0.2);
      } else if (c < 9.4) {
        // „Načelnik je na sastanku.“ Olovkom crta krugove u zraku.
        const r = z.ruka(1, ceka, 6);
        r.pomak.set(Math.cos(t * 5) * 0.09, Math.sin(t * 5) * 0.09, 0);
        z.prica = Math.max(z.prica, 0.3);
        z.pogledPosla.jacina = 0.8;
        z.pogledPosla.y = 0.35;
        z.pogledPosla.x = -0.2;
      } else {
        z.ruka(1, pise, 5);
        // Prevrne očima.
        z.pogledPosla.jacina = 1;
        z.pogledPosla.x = -0.55;
        z.pogledPosla.y = 0.3;
        z.izraz.visina = 0.8;
        z.izraz.osmijeh = -0.3;
      }
    };
  },
  signal: obicniSignal,
};

export const RADNICI_OPIS: Record<Exclude<RadnikId, 'adnan'>, OpisLika> = { sabina, ruza, senad, zoran, pero, dario, mira };
