import type { StrankaId } from '../../ugovor';
import type { Crtac } from '../alat';
import { brkovi, kora, naocale, pramen } from './glava';
import { K } from './kosti';
import type { OpisLika } from './lik';
import { bojaHex, glatko, mat, mix } from './modelar';
import { dugme, dzep, kragna, krajSala, okoVrata, rever, rukavi, sake, sloj, vrat } from './odjeca';
import { cekanje, pisanje, pisi } from './pokreti';
import { dvogled, hrpa, kljucevi, list, olovka, rolna, tepsija } from './rekviziti';
import { naStolu, poza } from './zivot';

/* ───────────── uzorci ───────────── */

/** Cvjetna marama. */
const cvjetici = (osnova: string, latice: string, sredina: string, list_: string): Crtac => (g, w, h, r) => {
  g.fillStyle = osnova;
  g.fillRect(0, 0, w, h);
  const n = 7;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const x = ((i + (j % 2) / 2 + 0.25) / n) * w, y = ((j + 0.5) / n) * h;
      const R = (w / n) * r.od(0.2, 0.28);
      g.save();
      g.translate(x, y);
      g.rotate(r.n() * 6);
      g.fillStyle = list_;
      for (const a of [0.6, 3.4]) {
        g.save();
        g.rotate(a);
        g.beginPath();
        g.ellipse(R * 1.25, 0, R * 0.62, R * 0.24, 0, 0, 7);
        g.fill();
        g.restore();
      }
      g.fillStyle = latice;
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.ellipse(Math.cos(k * 1.257) * R * 0.55, Math.sin(k * 1.257) * R * 0.55, R * 0.44, R * 0.36, k * 1.257, 0, 7);
        g.fill();
      }
      g.fillStyle = sredina;
      g.beginPath();
      g.arc(0, 0, R * 0.26, 0, 7);
      g.fill();
      g.restore();
      g.fillStyle = latice;
      g.globalAlpha = 0.7;
      g.beginPath();
      g.arc(x + w / n / 2, y + 2, 2.2, 0, 7);
      g.fill();
      g.globalAlpha = 1;
    }
};

export const karo = (osnova: string, a: string, b: string, n = 4): Crtac => (g, w, h) => {
  g.fillStyle = osnova;
  g.fillRect(0, 0, w, h);
  const d = w / n;
  for (let i = 0; i < n; i++)
    for (const [boja, p, s] of [[a, 0.1, 0.36], [b, 0.62, 0.07], [b, 0.78, 0.07]] as const) {
      g.fillStyle = boja;
      g.globalAlpha = 0.55;
      g.fillRect((i + p) * d, 0, s * d, h);
      g.fillRect(0, (i + p) * d, w, s * d);
    }
  g.globalAlpha = 1;
};

const tvid = (osnova: string, svijetla: string, tamna: string): Crtac => (g, w, h, r) => {
  g.fillStyle = osnova;
  g.fillRect(0, 0, w, h);
  // Riblja kost.
  const d = w / 16;
  g.lineWidth = d * 0.32;
  for (let i = 0; i < 16; i++)
    for (let j = -1; j < 33; j++) {
      g.strokeStyle = j % 2 ? svijetla : tamna;
      g.globalAlpha = 0.5;
      g.beginPath();
      const y = (j * h) / 32;
      g.moveTo(i * d, y + (i % 2 ? d * 0.5 : 0));
      g.lineTo((i + 1) * d, y + (i % 2 ? 0 : d * 0.5));
      g.stroke();
    }
  g.globalAlpha = 1;
  for (let i = 0; i < 380; i++) {
    g.fillStyle = r.iz(['#8f4a2c', '#c9a65a', '#3a4a3c', '#efe3c8']);
    g.globalAlpha = 0.55;
    g.fillRect(r.n() * w, r.n() * h, 1.6, 1.6);
  }
  g.globalAlpha = 1;
};

/** Na dolasku kaže šta treba; na pečat klimne. */
const obicniSignal = (id: StrankaId): NonNullable<OpisLika['signal']> => (z, s) => {
  if (s.tip === 'stranka' && s.stranka.id === id) z.prica = 2.6;
  else if (s.tip === 'pecat' && z.klimanje <= 0 && z.slucaj() > 0.6) z.klimanje = 0.55;
};

/* ───────────── nana Šefika ───────────── */

const sefika: OpisLika = {
  glava: {
    koza: '#dfae90', usi: 0, oblik: [1, 0.94, 0.98], vilica: 1.02, obrazi: 1.24, podbradak: 0.7, brada: 0.95, godine: 0.95, rumen: 1,
    nos: { duz: 0.72, vrh: 1.02, sir: 1.05, van: 0.85 }, oci: { boja: '#5c7a4e', y: 0.06, r: 0.255, razmak: 0.4 },
    obrve: { boja: '#a79a8e', debljina: 0.72, luk: 0.12, visina: -0.02 }, usta: { sirina: 0.95, debljina: 0.8, boja: '#b2604e', y: -0.7 },
  },
  trup: { ramena: 0.98, sirina: 1.12, dubina: 1.08, stomak: 0.32, grudi: 0.8, pogrbljen: 0.18 },
  zivot: { nosi: [true, true], spusti: 0.5, kapci: 0.36, osmijeh: 0.42, glavaNaprijed: 0.03 },
  uzorak: { w: 512, h: 512, crtaj: cvjetici('#8f2f2a', '#ecd5a2', '#c78a2c', '#38563c') },
  poze: [poza(-1, [0.98, 0.34, 1.78], [-0.42, -0.15, 1], [0.9, 0.35, 0.1], 0.5, 0.55), poza(1, [0.98, 0.34, 1.78], [-0.42, -0.15, 1], [0.9, 0.35, 0.1], 0.5, 0.55)],
  obuci({ m, g, t, koza, mk }) {
    // Marama: preko čela, niz obraze i pod bradu.
    kora(m, g, {
      mat: 'uzorak', boja: '#ffffff', nagib: 0.42, vrh: 0.1, ivica: 0.02, mreza: [34, 11], uv: [3, 1.3],
      rub: [[0, 1.2, 0.05], [38, 1.28, 0.05], [62, 1.62, 0.07], [80, 2.12, 0.1], [110, 2.2, 0.15], [180, 2.15, 0.2]],
      dodatak: (a, d) => 0.02 * Math.sin(a * 7 + d * 6) * glatko(0.35, 0.8, d) + 0.03 * Math.sin(a * 3 + 1) * glatko(0.5, 1, d),
    });
    // Rub marame: mekan porub oko lica.
    const rub: [number, number, number][] = [];
    for (let i = 0; i <= 16; i++) {
      const a = mix(-2.35, 2.35, i / 16);
      const x = Math.sin(a) * mix(0.86, 0.95, glatko(1.2, 2.2, Math.abs(a))), y = 0.04 + Math.cos(a) * 0.86 - 0.12 * glatko(1.5, 2.35, Math.abs(a));
      rub.push([x, y, g.naLicu(x, y, true) + 0.04]);
    }
    m.cijev('uzorak', rub, 0.075, 22, 6, { boja: '#e8dcd0', kost: K.glava, uv: [0.12, 2.2] }, [0.8, 1.2]);
    for (const s of [-1, 1]) {
      m.cijev('uzorak', [[s * 0.8, -0.66, 0.5], [s * 0.62, -1.04, 0.6], [s * 0.3, -1.26, 0.72], [0, -1.33, 0.78]], (k) => 0.2 * (1 - 0.3 * k), 7, 7, { boja: '#f2e7dc', kost: K.glava, uv: [0.35, 0.7] }, [0.5, 1]);
      m.ploha('uzorak', 5, 7, (u, v, q) => {
        const k = u - 0.5;
        q.x = s * (0.06 + v * 0.42) + k * mix(0.14, 0.5, v) * 0.8;
        q.y = -1.34 - v * 0.62 + k * s * v * 0.35;
        q.z = 0.84 + 0.1 * Math.sin(v * 2.4) + 0.05 * Math.cos(k * 9);
      }, { boja: '#ffffff', kost: K.glava, okreni: true, uv: [0.4, 0.45], bojar: (_p, _n, c, u) => c.multiplyScalar(0.8 + 0.22 * Math.cos((u - 0.5) * 7)) });
    }
    m.elipsoid('uzorak', 0, -1.34, 0.86, 0.15, 0.13, 0.11, 9, 6, { boja: '#e6dbd0', kost: K.glava, uv: [0.25, 0.2] });
    for (const s of [-1, 1]) pramen(m, [[s * 0.02, 0.9, g.naLicu(0.02, 0.9) + 0.02], [s * 0.26, 0.84, g.naLicu(0.26, 0.84) + 0.05], [s * 0.52, 0.68, g.naLicu(0.52, 0.68) + 0.02]], 0.07, '#cfc6bc', { ravno: 0.5 });
    naocale(m, g, { boja: '#c39a4a', mat: 'metal', rx: 0.31, ry: 0.28, debljina: 0.022, y: -0.05 });
    vrat(m, mk, koza, 1.05);
    sloj(m, t, { boja: '#cdb98f', van: 0, od: 0.2, doo: 2.72, luk: 1.1, mreza: [12, 6] });
    kragna(m, '#e6d8b8', { duga: 0.55, raskop: 0.12, y: -0.06 });
    const otvor = [[-5, 0.0], [1.1, 0.0], [2.3, 0.42], [2.95, 0.6]] as const;
    sloj(m, t, { boja: '#5a2c42', mat: 'pletivo', van: 0.12, otvor, doo: 2.64, nabori: 1.3 });
    // Porub od rebrastog pletiva uz kopčanje.
    for (const s of [-1, 1])
      m.ploha('pletivo', 2, 12, (u, v, q) => {
        const y = mix(-1.6, 2.5, v);
        const f = (y < 1.1 ? 0 : mix(0, 0.5, (y - 1.1) / 1.4)) + u * 0.13;
        t.tacka(s * f, y, 0.19 + (s > 0 ? 0.03 : 0) - (u === 1 ? 0.06 : 0), q);
      }, { boja: '#6d3a52', kost: K.grudi, okreni: s < 0, uv: [0.2, 2] });
    for (const y of [0.85, 0.25, -0.35]) dugme(m, t, 0.06, y, 0.23, '#c39a4a', 0.09);
    rukavi(m, mk, koza, { boja: '#5a2c42', mat: 'pletivo', podvrnut: true, rub: '#6d3a52', r: 1.02 });
    sake(m, mk, koza, { v: 0.96, rumen: 0.4, prsten: '#d8aa4e' });
    tepsija(m, K.naStolu);
  },
  posao(z) {
    const nudi = [poza(-1, [0.98, 0.34, 1.78], [-0.42, -0.15, 1], [0.9, 0.35, 0.1], 0.5, 0.55), poza(1, [0.98, 0.34, 1.78], [-0.42, -0.15, 1], [0.9, 0.35, 0.1], 0.5, 0.55)] as const;
    const ceka = cekanje(z, 0, null, ['uzdah', 'osvrt']);
    let k = 0;
    return (dt) => {
      const sta = ceka(dt);
      // Svako malo podigne tepsiju prema šalteru: „Evo, sinko, vruća je.“
      const c = z.t % 7.5;
      const cilj = (c > 4.6 && c < 6.4 && z.volja > 0.3) || z.prica > 0.6 ? 1 : 0;
      k += (cilj - k) * (1 - Math.exp(-5 * dt));
      // Kad joj dosadi čekati, tepsijom lupka o pult.
      const lup = z.ljut * 0.26 * Math.abs(Math.sin(z.t * 6.5)) * (z.t % 2.6 < 1.5 ? 1 : 0);
      z.ruka(-1, nudi[0], lup ? 12 : 7).pomak.set(0, k * 0.42 + lup, k * 0.18);
      z.ruka(1, nudi[1], lup ? 12 : 7).pomak.set(0, k * 0.42 + lup, k * 0.18);
      const p = z.kosti[K.naStolu]!;
      p.position.set(0, 0.02 + k * 0.42 + lup, 1.98 + k * 0.18);
      p.rotation.set(k * 0.1, 0, Math.sin(z.t * 2.2) * 0.012 * k);
      if (sta === 'nista') {
        z.izraz.osmijeh += k * 0.5;
        z.glavaCilj.z = 0.07 * Math.sin(z.t * 0.7) + k * 0.07;
      }
    };
  },
  signal: obicniSignal('sefika'),
};

/* ───────────── stric Milan ───────────── */

const milan: OpisLika = {
  glava: {
    koza: '#cc9270', oblik: [1.03, 0.98, 1], vilica: 1.1, obrazi: 1.12, podbradak: 0.35, godine: 0.75, rumen: 0.95, cekinje: 0.7,
    nos: { duz: 1.05, sir: 1.2, vrh: 1.28, van: 1.12 }, usi: 1.08, oci: { boja: '#4a6478', y: 0.07, r: 0.25 },
    obrve: { boja: '#6f655c', debljina: 1.5, luk: 0.04 }, usta: { sirina: 1.05 },
  },
  trup: { ramena: 1.1, sirina: 1.1, dubina: 1.06, stomak: 0.34 },
  zivot: { nosi: [true, false], spusti: 0.12, kapci: 0.36, osmijeh: 0.08, obrveNagib: 0.04 },
  uzorak: { w: 256, h: 256, crtaj: karo('#7d2a22', '#2b2f3a', '#d8c69c', 3) },
  poze: [poza(-1, [1.1, 0.95, 1.75], [-0.1, -0.25, 1], [0.95, 0.2, 0], 0.95, 1.05), naStolu(1)],
  obuci({ m, g, t, koza, mk }) {
    const siva = '#8c8278';
    kora(m, g, { boja: siva, vrh: -0.02, nagib: 0.3, od: 0.42, rub: [[0, 1.1, -0.05], [55, 1.25, 0.03], [78, 1.78, 0.06], [100, 1.5, 0.08], [130, 1.85, 0.08], [180, 1.92, 0.08]], pramenova: 13, dubina: 0.02 });
    // Kačket: puno tjeme, rub i šilt.
    const tv = bojaHex('#8a7a5c');
    const saren = (_p: unknown, _n: unknown, c: typeof tv, u: number, v: number) => {
      if (Math.sin(u * 190 + v * 60) * Math.sin(v * 80 - u * 40) > 0.4) c.lerp(tv, 0.4);
    };
    kora(m, g, {
      mat: 'tkanina', boja: '#46412f', nagib: 0.12, vrh: 0.17, ivica: -0.02, mreza: [30, 9], uv: [2, 0.8],
      rub: [[0, 1.02, 0.26], [40, 1.08, 0.22], [90, 1.24, 0.17], [140, 1.36, 0.13], [180, 1.42, 0.1]],
      dodatak: (a, d) => 0.02 * Math.sin(a * 4) * d,
    });
    // Šilt: zakrivljena ploča koja izlazi ispod ruba kape; donja strana je tamna.
    m.ploha('tkanina', 18, 7, (u, v, q) => {
      const red = Math.round(v * 7);
      const k = u * 2 - 1;
      const a = k * 1.12;
      const duz = 0.46 * Math.pow(Math.max(0, 1 - k * k), 0.42);
      const w = [-0.1, 0.25, 0.65, 0.95, 1.03, 0.95, 0.5, -0.1][red]!;
      const R = 1.06 + duz * w;
      q.x = Math.sin(a) * R;
      q.z = Math.cos(a) * R + 0.02;
      q.y = 0.69 - 0.3 * duz * w - 0.1 * a * a + [0.05, 0.045, 0.035, 0.02, -0.01, -0.035, -0.035, -0.035][red]!;
    }, { boja: '#4f4935', kost: K.glava, okreni: true, bojar: (p, n, c, u, v) => { saren(p, n, c, u, v); if (v > 0.6) c.multiplyScalar(0.45); } });
    m.elipsoid('tkanina', 0, 1.5, 0.02, 0.07, 0.035, 0.07, 8, 4, { boja: '#5a533c', kost: K.glava });
    brkovi(m, g, '#8a7f74', { debljina: 1.45, sirina: 1.1, krajevi: -0.2, boja2: '#a3988c' });
    // Olovka za uvom.
    olovka(m, K.glava, mat(1.13, 0.12, 0.62, -1.42, -0.12, 0, 0.9), '#b3261e', { vrh: '#d8b888', duz: 1.15, kapa: '#c9a24a' });
    vrat(m, mk, koza, 1.1);
    sloj(m, t, { boja: '#ffffff', mat: 'uzorak', van: 0, od: -1.8, doo: 2.72, luk: 1.15, mreza: [14, 8], uv: [1.2, 1.4] });
    kragna(m, '#ffffff', { mat: 'uzorak', raskop: 0.22 });
    dugme(m, t, 0, 1.75, 0.03, '#e8dcc0', 0.055);
    dugme(m, t, 0, 1.15, 0.03, '#e8dcc0', 0.055);
    const otvor = [[-5, 0.05], [0.2, 0.05], [2.2, 0.5], [2.95, 0.66]] as const;
    sloj(m, t, { boja: '#4a5236', van: 0.15, otvor, doo: 2.6, nabori: 1.5 });
    // Krzneni okovratnik niz obje strane.
    okoVrata(m, '#d9c6a0', { mat: 'pletivo', r: 0.72, deb: 0.24, y: 2.74, krzno: 0.13, nabori: 0, otvor: 0.42, uv: [0.8, 3] });
    for (const s of [-1, 1])
      m.ploha('pletivo', 6, 12, (u, v, q) => {
        const y = mix(0.25, 2.5, v);
        const f = mix(0.05, 0.56, Math.pow((y - 0.2) / 2.3, 1.1));
        const w = mix(0.16, 0.34, v);
        t.tacka(s * (f + (u - 0.25) * w), y, 0.17 + 0.13 * Math.sin(Math.PI * u) * (1 + 0.18 * Math.sin(v * 41 + u * 9)), q);
      }, { boja: '#d9c6a0', kost: K.grudi, okreni: s < 0, uv: [0.4, 1.6], bojar: (_p, _n, c, u, v) => c.multiplyScalar(0.84 + 0.18 * Math.sin(u * 14 + v * 47)) });
    for (const s of [-1, 1]) {
      dzep(m, t, s * 0.72, 1.35, 0.17, 0.62, 0.62, '#454c32', { poklopac: true });
      dugme(m, t, s * 0.72, 1.23, 0.27, '#8d6a34', 0.06);
      dzep(m, t, s * 0.68, -0.55, 0.17, 0.8, 0.95, '#454c32', { poklopac: true });
    }
    rukavi(m, mk, koza, { boja: '#4a5236', r: 1.14, nabori: 1.5 });
    sake(m, mk, koza, { v: 1.08, rumen: 0.7, sat: ['#3a2418', '#cfd2d0'] });
    // Nacrti garaže iz 1998, uvijek u ruci.
    rolna(m, K.sakaL, mat(0.12, -0.55, -0.2, 0, 0, Math.PI / 2 - 0.1), 2.5);
  },
  posao(z) {
    const drzi = poza(-1, [1.1, 0.95, 1.75], [-0.1, -0.25, 1], [0.95, 0.2, 0], 0.95, 1.05);
    const mase = poza(-1, [0.95, 2.0, 1.75], [0.1, 0.35, 1], [0.95, 0.1, -0.2], 0.95, 1.05);
    const ceka = cekanje(z, 1, naStolu(1));
    return (dt) => {
      ceka(dt);
      const c = z.t % 9;
      const objasnjava = z.prica > 0 || c > 7;
      const r = z.ruka(-1, objasnjava ? mase : drzi, 5);
      if (objasnjava) r.pomak.y = 0.16 * Math.sin(z.t * 7);
      if (z.volja < 0.35) r.pomak.y += 0.14 * Math.max(0, Math.sin(z.t * 9));
    };
  },
  signal: obicniSignal('milan'),
};

/* ───────────── Zvonko iz Stuttgarta ───────────── */

const zvonko: OpisLika = {
  glava: {
    koza: '#c78a62', oblik: [1, 1, 1], vilica: 1.12, brada: 1.35, obrazi: 0.95, godine: 0.45, rumen: 0.55, cekinje: 0.5,
    nos: { duz: 1, sir: 1.05, vrh: 1.05, van: 1.1 }, oci: { boja: '#3f6b72', r: 0.255, y: 0.07 },
    obrve: { boja: '#2c211b', debljina: 1.25, luk: 0.09 }, usta: { sirina: 1.25, debljina: 0.8, boja: '#ab5f47' },
  },
  trup: { ramena: 1.14, sirina: 1.02, stomak: 0.14 },
  zivot: { kapci: 0.36, osmijeh: 0.5, zubi: 0.9, glavaNaprijed: -0.06 },
  poze: [poza(-1, [0.95, 1.35, 1.75], [-0.25, 0.25, 1], [0.7, 0.6, -0.2], 0.3, 1.2), naStolu(1)],
  obuci({ m, g, t, koza, mk }) {
    kora(m, g, {
      boja: '#2a1f1a', boja2: '#8d8781', prelaz: 0.86, vrh: 0.13, nagib: 0.3, strana: 0.6, pramenova: 11, dubina: 0.035, mreza: [36, 10],
      rub: [[0, 1.04, 0.17], [30, 1.02, 0.14], [58, 1.22, 0.09], [76, 1.72, 0.07], [98, 1.44, 0.09], [130, 1.88, 0.1], [180, 2.0, 0.12]],
    });
    // Frizura začešljana nazad.
    for (const [x, d] of [[-0.42, 0.9], [-0.16, 1.1], [0.12, 1.15], [0.4, 1]] as const)
      pramen(m, [[x * 1.05, 0.86, g.naLicu(x, 0.86) - 0.02], [x * 1.02, 1.2 * d, 0.72], [x * 0.95, 1.42 * Math.min(1.02, d), 0.22], [x * 0.9, 1.36, -0.35]], 0.19, x > 0.3 ? '#40332c' : '#33261f', { ravno: 0.45, kraj: 0.35, gore: [0, 1, 0.2] });
    // Sunčane naočale na kosi.
    for (const s of [-1, 1]) {
      m.elipsoid('sjaj', 0, 0, 0, 0.36, 0.25, 0.07, 14, 7, { boja: '#1b1512', kost: K.glava, m: mat(s * 0.39, 1.2, 0.93, -0.72, s * 0.28, s * -0.05), bojar: (p, _n, c) => c.lerp(bojaHex('#7a4a22'), 0.5 * glatko(1.1, 1.35, p.y)) });
      m.cijev('metal', [[s * 0.72, 1.24, 0.82], [s * 1.02, 0.86, 0.3], [s * 1.1, 0.4, -0.05]], 0.026, 5, 4, { boja: '#d8aa4e', kost: K.glava });
    }
    m.cijev('metal', [[-0.12, 1.24, 1.0], [0, 1.27, 1.02], [0.12, 1.24, 1.0]], 0.035, 3, 5, { boja: '#d8aa4e', kost: K.glava });
    vrat(m, mk, koza, 1.1);
    sloj(m, t, { boja: koza, mat: mk, van: -0.03, od: 1.3, doo: 2.8, luk: 0.75, mreza: [10, 5], uv: [0, 0], nabori: 0 });
    const majica = [[-5, 0], [1.5, 0.0], [2.3, 0.3], [2.95, 0.5]] as const;
    sloj(m, t, { boja: '#e9e2d2', van: 0.02, od: -0.8, doo: 2.7, otvor: majica, mreza: [22, 8] });
    kragna(m, '#e9e2d2', { raskop: 0.5, duga: 0.85 });
    // Zlatni lanac.
    m.cijev('metal', [[-0.42, 2.72, 0.42], [-0.3, 2.3, 0.86], [0, 1.95, 1.04], [0.3, 2.3, 0.86], [0.42, 2.72, 0.42]], (k) => 0.036 + 0.012 * Math.sin(k * 160), 30, 5, { boja: '#e2b64f', kost: K.grudi });
    const otvor = [[-5, 0.24], [0.4, 0.26], [1.6, 0.42], [2.4, 0.62], [2.95, 0.76]] as const;
    sloj(m, t, { boja: '#4a2415', mat: 'leder', van: 0.14, otvor, doo: 2.64, nabori: 1.7, mreza: [28, 15] });
    rever(m, t, otvor, '#552b19', { dno: 1.0, mat: 'leder', van: 0.15, sirina: 0.9 });
    for (const s of [-1, 1])
      m.ploha('metal', 1, 14, (u, v, q) => {
        t.tacka(s * (mix(0.25, 0.4, glatko(0.4, 1.6, mix(-3, 1.6, v))) - 0.012 + u * 0.035), mix(-3, 1.55, v), 0.175, q);
      }, { boja: '#d8c08a', kost: K.grudi, okreni: s < 0, bojar: (_p, _n, c, _u, v) => c.multiplyScalar(Math.round(v * 14) % 2 ? 1 : 0.5) });
    rukavi(m, mk, koza, { boja: '#4a2415', mat: 'leder', r: 1.1, nabori: 1.8, podvrnut: true });
    sake(m, mk, koza, { v: 1.05, rumen: 0.35, sat: ['#d3a244', '#e2b64f'], prsten: '#e2b64f' });
    kljucevi(m, K.uLijevoj, mat(0, 0, 0, 0, 0.3, 0, 1.05));
  },
  posao(z) {
    const vrti = poza(-1, [0.95, 1.35, 1.75], [-0.25, 0.25, 1], [0.7, 0.6, -0.2], 0.12, 1.25);
    const siri = [poza(-1, [1.5, 1.9, 1.5], [0.5, 0.5, 0.8], [0.2, -0.7, 0.6], 0.2, 0.4), poza(1, [1.5, 1.9, 1.5], [0.5, 0.5, 0.8], [0.2, -0.7, 0.6], 0.15, 0.2)] as const;
    const miran = naStolu(1);
    const ceka = cekanje(z, 1, miran, ['sat', 'sat', 'uzdah', 'bubnja']);
    const kl = z.kosti[K.uLijevoj]!;
    kl.position.set(0.215, -0.98, -0.06);
    return (dt) => {
      const sta = ceka(dt);
      const c = z.t % 11;
      const govori = z.prica > 0.4 || (c > 9 && sta === 'nista');
      z.ruka(-1, govori ? siri[0] : vrti, 6);
      if (govori) z.ruka(1, siri[1], 6);
      // Ključevi se vrte oko prsta, pa stanu i vise.
      const brz = Math.sin(z.t * 0.8) > -0.2 && z.volja > 0.3;
      kl.rotation.z = brz ? kl.rotation.z + dt * 9 : kl.rotation.z + Math.sin(-kl.rotation.z) * dt * 5;
      kl.rotation.x = 0.9;
      if (sta === 'nista') z.izraz.visina = 0.3 * Math.max(0, Math.sin(z.t * 0.9));
    };
  },
  signal: obicniSignal('zvonko'),
};

/* ───────────── student Dino ───────────── */

const dino: OpisLika = {
  glava: {
    koza: '#dca684', oblik: [0.95, 0.99, 0.98], vilica: 0.86, brada: 0.92, obrazi: 0.92, godine: 0, rumen: 0.6, pjege: 0.8,
    nos: { duz: 0.82, sir: 0.92, vrh: 0.88, van: 0.92 }, usi: 1.04, oci: { boja: '#6a7f3c', r: 0.29, y: 0.05, razmak: 0.405, trepavice: 0.35 },
    obrve: { boja: '#3c2417', debljina: 0.95, luk: 0.09, visina: 0.03 }, usta: { sirina: 0.95, boja: '#c07a62', debljina: 0.8 },
  },
  trup: { ramena: 0.94, sirina: 0.9, dubina: 0.92 },
  zivot: { nosi: [true, true], spusti: 0.08, kapci: 0.5, osmijeh: 0.12, obrveNagib: -0.1 },
  poze: [poza(-1, [0.86, 0.42, 1.6], [-0.3, -0.05, 1], [0.95, 0.1, 0.1], 0.35, 0.4), poza(1, [0.86, 0.42, 1.6], [-0.3, -0.05, 1], [0.95, 0.1, 0.1], 0.35, 0.4)],
  obuci({ m, g, t, koza, mk }) {
    const kosa = '#3d2415';
    kora(m, g, {
      boja: kosa, boja2: '#6d4224', prelaz: 0.95, vrh: 0.24, nagib: 0.28, kovrce: [0.085, 9], mreza: [44, 14], uv: [5, 1.2],
      rub: [[0, 1.0, 0.22], [40, 1.08, 0.2], [68, 1.4, 0.17], [84, 1.62, 0.13], [100, 1.5, 0.15], [130, 1.95, 0.18], [180, 2.05, 0.2]],
    });
    // Uvojci preko čela i na vrhu.
    for (const [x, y, s, r] of [[-0.62, 0.78, -1, 0.15], [-0.36, 0.72, 1, 0.17], [-0.08, 0.7, -1, 0.17], [0.2, 0.74, 1, 0.18], [0.46, 0.8, -1, 0.16], [0.68, 0.7, 1, 0.13]] as const) {
      const z0 = g.naLicu(Math.min(0.72, Math.abs(x)), y);
      pramen(m, [[x * 0.95, y + 0.42, z0 - 0.18], [x - 0.12 * s, y + 0.24, z0 + 0.14], [x + 0.08 * s, y + 0.02, z0 + 0.12], [x + 0.17 * s, y - 0.08, z0 + 0.13], [x + 0.08 * s, y - 0.02, z0 + 0.2]], r, x > 0 ? '#4b2d1a' : kosa, { ravno: 0.8, duz: 7, krug: 6, kraj: 0.3 });
    }
    vrat(m, mk, koza, 0.92);
    sloj(m, t, { boja: '#e4dcc9', van: -0.02, od: 1.9, doo: 2.76, luk: 0.9, mreza: [10, 4] });
    // Duksa s kapuljačom.
    const duksa = '#9a4a22';
    sloj(m, t, { boja: duksa, van: 0.12, doo: 2.62, nabori: 1.6, mreza: [28, 14] });
    okoVrata(m, duksa, { r: 0.7, deb: 0.2, y: 2.7, nabori: 0.02, visina: 1.15, otvor: 0.16 });
    m.ploha('tkanina', 16, 8, (u, v, q) => {
      const a = mix(-1.9, 1.9, u);
      const pad = Math.sin(v * Math.PI);
      q.x = Math.sin(a) * mix(0.72, 1.02, pad) * 1.02;
      q.z = -Math.cos(a) * mix(0.55, 1.15, pad) - 0.16 * pad;
      q.y = 2.95 - v * 1.0 + 0.1 * Math.sin(a * 3) * pad;
    }, { boja: '#86401d', kost: K.grudi });
    for (const s of [-1, 1]) {
      m.cijev('tkanina', [[s * 0.2, 2.42, 0.98], [s * 0.24, 2.0, 1.12], [s * 0.21, 1.35, 1.17], [s * 0.23, 0.95 + s * 0.1, 1.15]], 0.036, 7, 5, { boja: '#efe3cb', kost: K.grudi });
      m.tokareno('metal', [[0, 0.05], [0.045, 0.04], [0.045, -0.1], [0, -0.1]], 6, { boja: '#d8d5cc', kost: K.grudi, m: mat(s * 0.23, 0.92 + s * 0.1, 1.15) });
      // Naramenice ruksaka.
      m.ploha('tkanina', 4, 14, (u, v, q) => {
        const y = mix(2.5, -0.9, v);
        t.tacka(s * (mix(0.86, 0.92, v) + (u - 0.5) * 0.24 + 0.25 * glatko(1.9, 2.5, y) * -0.6), y, 0.2 - (u === 0 || u === 1 ? 0.07 : 0), q);
      }, { boja: '#27343b', kost: K.grudi, okreni: s > 0, uv: [0.3, 1.5], bojar: (_p, _n, c, u) => c.multiplyScalar(u === 0 || u === 1 ? 0.6 : 1.05) });
      m.kvadar('sjaj', 0.3, 0.12, 0.06, 0.02, { boja: '#121516', kost: K.grudi, m: t.na(s * 0.92, 0.75, 0.24) });
    }
    dzep(m, t, 0, -0.15, 0.13, 1.7, 0.95, '#924520');
    // Slušalice oko vrata.
    m.cijev('sjaj', [[-0.72, 2.72, 0.42], [-0.78, 2.98, -0.1], [-0.5, 3.1, -0.62], [0, 3.14, -0.8], [0.5, 3.1, -0.62], [0.78, 2.98, -0.1], [0.72, 2.72, 0.42]], 0.055, 16, 6, { boja: '#1d1f22', kost: K.grudi }, [1.5, 0.8]);
    for (const s of [-1, 1]) {
      const M = mat(s * 0.62, 2.6, 0.66, 0.3, s * 0.5, 0).multiply(mat(0, 0, 0, Math.PI / 2, 0, 0));
      m.tokareno('sjaj', [[0, 0.16], [0.2, 0.15], [0.27, 0.08], [0.27, -0.04]], 14, { boja: '#22252a', kost: K.grudi, m: M, bojar: (_p, _n, c, _u, v) => { if (v < 0.34) c.copy(bojaHex('#c77a24')); } });
      m.tokareno('leder', [[0.27, -0.03], [0.29, -0.1], [0.24, -0.18], [0.1, -0.18]], 14, { boja: '#17181a', kost: K.grudi, m: M });
    }
    rukavi(m, mk, koza, { boja: duksa, r: 1.02, nabori: 1.9, podvrnut: true, rub: '#86401d' });
    sake(m, mk, koza, { v: 0.95, rumen: 0.35 });
    // Četrnaest papira za dom.
    hrpa(m, K.naStolu, mat(0, 0, 0), 0.34, 1.25, 1.1);
    for (const [x, b] of [[0.2, '#c99a2e'], [-0.1, '#a8442c'], [0.42, '#5f7a68']] as const) m.kvadar('papir', 0.16, 0.012, 0.2, 0.003, { boja: b, kost: K.naStolu, m: mat(x, 0.22 + x * 0.08, 0.6) });
  },
  posao(z) {
    const p = [poza(-1, [0.86, 0.42, 1.6], [-0.3, -0.05, 1], [0.95, 0.1, 0.1], 0.35, 0.4), poza(1, [0.86, 0.42, 1.6], [-0.3, -0.05, 1], [0.95, 0.1, 0.1], 0.35, 0.4)] as const;
    const ceka = cekanje(z, 0, null, ['uzdah', 'osvrt', 'osvrt']);
    return (dt) => {
      ceka(dt);
      const c = z.t % 8;
      // Poravna hrpu: tri kratka udarca o pult.
      const kuca = z.ljut > 0.4 ? (c % 2.4 < 1.3 ? Math.abs(Math.sin(c * 7)) * 0.42 : 0) : c > 5 && c < 6.6 ? Math.abs(Math.sin((c - 5) * 6)) * 0.3 : 0;
      z.ruka(-1, p[0], 9).pomak.y = kuca;
      z.ruka(1, p[1], 9).pomak.y = kuca;
      const b = z.kosti[K.naStolu]!;
      b.position.set(0, 0.02 + kuca, 2.05);
      b.rotation.set(kuca * 0.5, 0, 0);
      if (kuca && z.ljut < 0.4) {
        z.pogledPosla.x = 0.6;
        z.pogledPosla.jacina = 0.9;
      }
      if (z.prica > 0) z.izraz.visina = 0.6;
    };
  },
  signal: obicniSignal('dino'),
};

/* ───────────── profesorica Vesna ───────────── */

const vesna: OpisLika = {
  glava: {
    koza: '#e0b094', oblik: [0.94, 1.04, 0.98], vilica: 0.84, brada: 1.02, obrazi: 0.86, godine: 0.55, rumen: 0.45,
    nos: { duz: 1.12, sir: 0.82, vrh: 0.85, van: 1.05, grba: 0.3 }, oci: { boja: '#4a5f6e', r: 0.265, y: 0.08, trepavice: 0.75, sjenilo: '#b98d7c' },
    obrve: { boja: '#5d5149', debljina: 0.72, luk: 0.15, visina: 0.05 }, usta: { sirina: 0.92, debljina: 0.95, boja: '#9a2f36', y: -0.76 },
  },
  trup: { ramena: 0.96, sirina: 0.94, grudi: 0.55 },
  zivot: { odlaze: true, spusti: -0.12, kapci: 0.38, osmijeh: -0.05, obrveNagib: 0.1, glavaNaprijed: -0.07 },
  uzorak: { w: 256, h: 256, crtaj: tvid('#77654c', '#a9956f', '#4c3f30') },
  poze: [pisanje(-1), naStolu(1, 0.85, 1.35)],
  obuci({ m, g, t, koza, mk }) {
    const srebro = '#b9b3aa';
    // Kratak bob s razdjeljkom.
    kora(m, g, {
      boja: srebro, boja2: '#8d867d', prelaz: 1.0, vrh: 0.13, nagib: 0.24, strana: 0.7, pramenova: 9, dubina: 0.025, mreza: [40, 12],
      rub: [[0, 0.94, 0.12], [28, 0.98, 0.13], [52, 1.2, 0.16], [68, 1.95, 0.2], [90, 2.25, 0.27], [130, 2.2, 0.26], [180, 2.12, 0.22]],
    });
    pramen(m, [[-0.28, 1.12, 0.78], [0.12, 0.96, 1.08], [0.52, 0.72, 0.98], [0.86, 0.3, 0.68], [0.98, -0.25, 0.5]], 0.24, srebro, { ravno: 0.4, duz: 10, krug: 7, kraj: 0.35 });
    pramen(m, [[-0.3, 1.12, 0.78], [-0.56, 0.86, 0.9], [-0.84, 0.42, 0.66], [-0.97, -0.2, 0.48]], 0.2, '#aaa49b', { ravno: 0.42, duz: 8, krug: 6, kraj: 0.4 });
    naocale(m, g, { boja: '#8e1c26', rx: 0.36, ry: 0.27, uglasto: 2.6, macka: 0.2, debljina: 0.04, y: -0.02 });
    for (const s of [-1, 1]) m.elipsoid('sjaj', s * 1.02, -0.42, 0.12, 0.075, 0.075, 0.075, 8, 6, { boja: '#f2ead8', kost: K.glava });
    vrat(m, mk, koza, 0.9);
    sloj(m, t, { boja: '#262a33', mat: 'pletivo', van: 0, od: -0.4, doo: 2.74, luk: 1.2, mreza: [14, 8] });
    okoVrata(m, '#2b303a', { mat: 'pletivo', r: 0.53, deb: 0.13, y: 3.0, nabori: 0.004, visina: 2.3, uv: [1.2, 2] });
    const otvor = [[-5, 0.02], [0.3, 0.02], [2.36, 0.56], [2.95, 0.7]] as const;
    sloj(m, t, { boja: '#ffffff', mat: 'uzorak', van: 0.12, otvor, doo: 2.62, uv: [3, 2.6] });
    rever(m, t, otvor, '#efe6da', { dno: 0.4, mat: 'uzorak' });
    dugme(m, t, 0.0, 0.18, 0.2, '#4a2a1a', 0.09);
    dugme(m, t, 0.0, -0.5, 0.2, '#4a2a1a', 0.09);
    // Broš: srebrno pero.
    m.elipsoid('metal', 0, 0, 0, 0.075, 0.24, 0.03, 8, 6, { boja: '#d9dad6', kost: K.grudi, m: t.na(-0.72, 1.72, 0.24, 0.6) });
    m.elipsoid('sjaj', 0, 0, 0, 0.06, 0.06, 0.05, 8, 5, { boja: '#a02029', kost: K.grudi, m: t.na(-0.76, 1.56, 0.25) });
    dzep(m, t, 0.72, 1.4, 0.13, 0.5, 0.14, '#d8cdbd', { mat: 'uzorak' });
    rukavi(m, mk, koza, { boja: '#ffffff', mat: 'uzorak', r: 0.95, manzeta: '#262a33' });
    sake(m, mk, koza, { v: 0.95, nokti: '#8e1c26', rumen: 0.2 });
    olovka(m, K.sakaL, mat(0.3, -1.08, -0.36, 0.72, 0, 0.12), '#b3261e', { kapa: '#7d1712', vrh: '#2a1512' });
    list(m, K.naStolu, mat(0, 0, 0), 1.35, 1.15, { redova: 7, crveno: 2 });
    for (const [x, zz, a] of [[-0.3, -0.1, 0.4], [0.28, 0.16, -0.3], [0.1, 0.34, 0.2]] as const)
      m.prsten('papir', 0.14, 0.012, 14, 3, { boja: '#c0241c', kost: K.naStolu, m: mat(x, 0.036, zz, Math.PI / 2, 0, a) }, 1.5, 0.7);
  },
  posao(z) {
    const pise = pisanje(-1);
    const prijeti = poza(-1, [0.75, 2.35, 1.7], [0.05, 0.75, 0.6], [0.5, 0.1, -0.85], 0.35, 1.15);
    const ceka = cekanje(z, 1, naStolu(1, 0.85, 1.35));
    z.kosti[K.naStolu]!.position.set(0, 0.015, 2.12);
    return (dt) => {
      const sta = ceka(dt);
      const c = z.t % 10;
      if (z.prica > 0 || (c > 7.4 && sta === 'nista') || (z.ljut > 0.45 && c % 5 > 1.4)) {
        // Olovka u zraku: „Ovdje fali zapeta.“
        const r = z.ruka(-1, prijeti, 6);
        r.uvrni = 0.18 * Math.sin(z.t * 8);
        z.izraz.visina = 0.55;
        z.izraz.obrve = 0.06;
        z.glavaCilj.x = -0.06;
      } else {
        z.ruka(-1, pise, 7);
        pisi(z, -1, 0.9);
        if (sta === 'nista' && z.ljut < 0.4) {
          z.pogledPosla.y = -0.08;
          z.pogledPosla.x = 0.72;
          z.pogledPosla.jacina = 0.92;
        }
      }
    };
  },
  signal: obicniSignal('vesna'),
};

/* ───────────── komšija Ćamil ───────────── */

const camil: OpisLika = {
  glava: {
    koza: '#d69d79', oblik: [0.95, 1, 0.99], vilica: 0.88, brada: 0.95, obrazi: 0.94, godine: 0.85, rumen: 0.65, cekinje: 0.4,
    nos: { duz: 1.18, sir: 0.96, vrh: 1.1, van: 1.18, grba: 0.7 }, usi: 1.12, oci: { boja: '#5b3a20', r: 0.275 },
    obrve: { boja: '#a59c92', debljina: 1.2, luk: 0.05 }, usta: { sirina: 0.95 },
  },
  trup: { ramena: 0.96, sirina: 0.96, pogrbljen: 0.15 },
  zivot: { nosi: [false, true], spusti: 0.18, kapci: 0.32, osmijeh: 0.02, obrveNagib: 0.08, glavaNaprijed: 0.02 },
  poze: [pisanje(-1), poza(1, [0.62, 0.3, 1.5], [-0.35, -0.02, 1], [0.35, -0.9, 0.2], 0.25, 0.3)],
  obuci({ m, g, t, koza, mk }) {
    const sijeda = '#b7aea4';
    kora(m, g, { boja: sijeda, vrh: 0, nagib: 0.3, od: 0.45, rub: [[0, 0.8, -0.05], [55, 1.2, 0.02], [78, 1.74, 0.06], [100, 1.48, 0.09], [130, 1.86, 0.09], [180, 1.92, 0.09]], pramenova: 13, dubina: 0.022 });
    // Beretka nakrivljena udesno.
    const M = mat(0.1, 0.9, -0.1, -0.12, 0, -0.17);
    m.ploha('tkanina', 30, 10, (u, v, q) => {
      const a = u * Math.PI * 2;
      const R = [0, 0.4, 0.8, 1.13, 1.36, 1.44, 1.36, 1.2, 1.08, 1.03, 0.98][Math.round(v * 10)]!;
      const y = [0.66, 0.645, 0.58, 0.47, 0.3, 0.12, -0.03, -0.09, -0.12, -0.2, -0.18][Math.round(v * 10)]!;
      const k = 1 + 0.035 * Math.sin(a * 5 + 1) * glatko(0.2, 0.5, v) * glatko(0.9, 0.6, v);
      q.x = Math.cos(a) * R * k * 0.99;
      q.z = Math.sin(a) * R * k * 0.98;
      q.y = y + 0.04 * Math.sin(a * 3) * glatko(0.1, 0.5, v) * glatko(0.8, 0.5, v);
    }, { boja: '#22304a', zatvoren: true, kost: K.glava, m: M, uv: [2.4, 1], lako: 1.8, bojar: (_p, n, c, _u, v) => c.multiplyScalar(v > 0.78 ? 0.62 : 0.8 + 0.3 * glatko(-0.2, 0.9, n.y)) });
    m.cijev('tkanina', [[0.1, 1.54, -0.12], [0.13, 1.66, -0.13], [0.2, 1.74, -0.12]], 0.045, 3, 6, { boja: '#22304a', kost: K.glava }, [1, 1], [0, 0, 1], true);
    brkovi(m, g, sijeda, { debljina: 1.02, sirina: 0.92, krajevi: -0.06, boja2: '#cfc7be' });
    naocale(m, g, { boja: '#2a1d15', rx: 0.35, ry: 0.34, debljina: 0.038 });
    vrat(m, mk, koza, 0.95);
    sloj(m, t, { boja: '#d9cdb2', van: 0, od: 0.2, doo: 2.7, luk: 1.1, mreza: [12, 6] });
    const otvor = [[-5, 0.0], [0.7, 0.0], [2.36, 0.52], [2.95, 0.68]] as const;
    sloj(m, t, { boja: '#5b4430', van: 0.15, otvor, doo: 2.62, nabori: 1.4 });
    rever(m, t, otvor, '#634b35', { dno: 0.75, van: 0.15, sirina: 1.12 });
    for (const y of [0.45, -0.35, -1.15]) dugme(m, t, 0.02, y, 0.24, '#2c1d12', 0.1);
    okoVrata(m, '#8f7a33', { mat: 'pletivo', r: 0.64, deb: 0.22, y: 2.86, nabori: 0.045, boja2: '#4c5560' });
    krajSala(m, t, -0.3, 2.5, 0.75, 0.24, 0.24, '#8f7a33', { mat: 'pletivo', boja2: '#4c5560', rese: true });
    // Dvogled na kaišu: komšiju treba imati na oku.
    m.cijev('leder', [[0.5, 2.8, 0.5], [0.56, 2.2, 1.08], [0.44, 1.55, 1.28]], 0.035, 7, 4, { boja: '#2a1c14', kost: K.grudi }, [1.4, 0.6]);
    m.cijev('leder', [[-0.46, 2.8, 0.5], [-0.2, 2.2, 1.12], [0.08, 1.55, 1.32]], 0.035, 7, 4, { boja: '#2a1c14', kost: K.grudi }, [1.4, 0.6]);
    dvogled(m, K.grudi, mat(0.27, 1.28, 1.42, -0.12, 0.08, 0.05, 0.95));
    rukavi(m, mk, koza, { boja: '#5b4430', r: 1.08, manzeta: '#d9cdb2', nabori: 1.4 });
    sake(m, mk, koza, { v: 0.98, rumen: 0.5, sat: ['#3a2418', '#d3a244'] });
    olovka(m, K.sakaL, mat(0.3, -1.08, -0.36, 0.72, 0, 0.12), '#c79a2c', { duz: 0.95, vrh: '#2a2018', kapa: '#a24a34' });
    // Bilježnica s prijavama na dlanu.
    const B = mat(-0.05, -0.62, -0.2, -Math.PI / 2 - 0.1, 0, 0);
    m.kvadar('leder', 0.86, 0.05, 1.1, 0.015, { boja: '#27425a', kost: K.sakaD, m: B.clone().multiply(mat(0, -0.03, 0)) });
    list(m, K.sakaD, B, 0.8, 1.02, { redova: 6, debljina: 0.05 });
  },
  posao(z) {
    const biljezi = poza(-1, [0.0, 1.12, 1.42], [-0.05, -0.42, 1], [0.5, 0.8, 0.35], 0.55, 0.85, [0.9, -0.4, -0.3]);
    const saptaj = poza(-1, [0.62, 3.05, 1.62], [-0.12, 0.98, 0.15], [0.55, 0.05, 0.85], 0.1, 0.1);
    const drzi = poza(1, [0.62, 0.42, 1.42], [-0.35, 0.05, 1], [0.12, -0.98, 0.1], 0.25, 0.3);
    const ceka = cekanje(z, 0, null, ['osvrt', 'osvrt', 'uzdah']);
    return (dt) => {
      const sta = ceka(dt);
      z.ruka(1, drzi);
      const c = z.t % 12;
      if (z.prica > 0 || c > 9.4) {
        // Nagne se i šapne iza dlana.
        z.ruka(-1, saptaj, 6);
        z.tijeloCilj.x = 0.13;
        z.glavaCilj.z = 0.1;
        z.izraz.usta = 0.16 * (0.5 + 0.5 * Math.sin(z.t * 15));
        z.izraz.visina = 0.35;
      } else {
        z.ruka(-1, biljezi, 7);
        pisi(z, -1, 1, 0.34);
        if (z.ljut > 0.4) z.ruke[0].pomak.x *= 1.6;
        else if (sta === 'nista' && c < 6.5) {
          z.pogledPosla.y = 0.12;
          z.pogledPosla.x = 0.6;
          z.pogledPosla.jacina = 0.9;
        } else if (sta === 'nista') {
          // Provjeri da ga niko ne gleda.
          z.pogledPosla.y = Math.sin((c - 6.5) * 2.2) * 1.1;
          z.pogledPosla.jacina = 0.95;
          z.izraz.obrve = 0.12;
        }
      }
    };
  },
  signal: obicniSignal('camil'),
};

export const STRANKE_OPIS: Record<StrankaId, OpisLika> = { sefika, milan, zvonko, dino, vesna, camil };
