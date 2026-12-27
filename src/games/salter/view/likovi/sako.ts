import type * as THREE from 'three';
import { K } from './kosti';
import type { OpisLika } from './lik';
import { mat, mix, glatko, zvono } from './modelar';
import { dugme, dzep, rever } from './odjeca';
import { list, olovka, rolna } from './rekviziti';
import { uzTijelo } from './zivot';

/**
 * Inženjer Adnan je „na terenu“. Vide se samo njegov sako na naslonu stolice, šljem i cedulja.
 * Koristi istu građu kao likovi, ali bez glave i ruku; sve visi na kosti grudi i lagano se njiše.
 */
export const adnan: OpisLika = {
  njihanje: (kosti, t, jacina) => njihanje(kosti, t, jacina),
  glava: { koza: '#d0a080' },
  trup: { ramena: 1.02, sirina: 0.98, dubina: 0.42 },
  poze: [uzTijelo(-1), uzTijelo(1)],
  obuci({ m, t }) {
    const tamna = '#4f4636';
    // Naslon stolice iza sakoa, sa kožnim jastukom i dva nosača.
    m.kvadar('leder', 2.3, 2.7, 0.34, 0.14, { boja: '#3a2620', kost: K.trup, m: mat(0, 1.55, -0.4) });
    for (const s of [-1, 1]) m.cijev('metal', [[s * 0.55, 0.4, -0.55], [s * 0.6, -1.4, -0.7], [s * 0.4, -2.6, -0.2]], 0.09, 6, 6, { boja: '#b9bcbc', kost: K.trup });
    m.kvadar('leder', 2.7, 0.4, 2.3, 0.14, { boja: '#3a2620', kost: K.trup, m: mat(0, -2.4, 0.6) });
    const otvor = [[-5, 0.12], [-0.4, 0.1], [1.9, 0.5], [2.95, 0.72]] as const;
    /** Ramena bez čovjeka: mekša i spuštena. */
    m.ploha('uzorak', 26, 16, (u, v, q) => {
      const y = mix(2.62, -1.9, v);
      let f0 = 0.1;
      for (let i = 1; i < otvor.length; i++) if (y <= otvor[i]![0] && y > otvor[i - 1]![0]) f0 = mix(otvor[i - 1]![1], otvor[i]![1], (y - otvor[i - 1]![0]) / (otvor[i]![0] - otvor[i - 1]![0]));
      const fi = f0 + (2 * Math.PI - 2 * f0) * u;
      const f = fi > Math.PI ? fi - 2 * Math.PI : fi;
      t.tacka(f, y, 0.12 + 0.05 * Math.sin(f * 5 + y * 2.6) * glatko(2.2, 0.8, y), q);
      if (v === 1) q.z *= 0.9;
    }, { boja: '#ffffff', kost: K.grudi, okreni: true, uv: [3, 2.2], bojar: (p, _n, c) => c.multiplyScalar((1 - 0.35 * glatko(0.4, -2, p.y)) * (1 - 0.3 * zvono((Math.abs(p.x) - 1.45) / 0.3, 1) * glatko(1.6, 0.8, p.y))) });
    // Podstava koja se vidi u otvoru.
    m.ploha('sjaj', 14, 8, (u, v, q) => {
      t.tacka(mix(-0.75, 0.75, u), mix(2.5, -1.5, v), -0.06, q);
    }, { boja: '#47566a', kost: K.grudi, okreni: true, bojar: (p, _n, c, u) => c.multiplyScalar((0.6 + 0.14 * Math.sign(Math.sin(u * 44))) * (1 - 0.45 * glatko(1, 2.4, p.y))) });
    rever(m, t, otvor, '#ffffff', { dno: -0.1, mat: 'uzorak' });
    for (const y of [-0.35, -0.95]) dugme(m, t, 0.16, y, 0.2, '#3a2a1c', 0.09);
    dzep(m, t, 0.72, 1.35, 0.13, 0.55, 0.14, tamna);
    for (const s of [-1, 1]) dzep(m, t, s * 0.72, -0.55, 0.14, 0.85, 0.3, '#5d533f');
    // Olovke i metar u gornjem džepu.
    olovka(m, K.grudi, t.na(0.66, 1.1, 0.2).multiply(mat(0, 0, 0, 0, 0, 0.05, 0.8)), '#d8a020', { kapa: '#b5574a' });
    olovka(m, K.grudi, t.na(0.78, 1.1, 0.2).multiply(mat(0, 0, 0, 0, 0, -0.08, 0.72)), '#1f2f40');
    // Prazni rukavi: spljošteni, vise niz stranice i savijaju se na stolu.
    for (const s of [-1, 1]) {
      m.cijev('uzorak', [[s * 1.25, 1.95, 0.02], [s * 1.62, 1.45, 0.1], [s * 1.72, 0.55, 0.22], [s * 1.62, -0.35, 0.3], [s * 1.68, -0.95, 0.24]], (k) => mix(0.42, 0.3, k) * glatko(-0.25, 0.12, k), 12, 10, {
        boja: '#ffffff', kost: s < 0 ? K.nadlakticaL : K.nadlakticaD, uv: [1.2, 1.4],
        bojar: (_p, n, c, _u, v) => c.multiplyScalar((0.78 + 0.22 * glatko(-0.6, 0.6, n.z)) * (1 - 0.14 * Math.abs(Math.sin(v * 13)))),
      }, [0.62, 1], [0, 0, 1]);
      for (const i of [0, 1, 2]) m.elipsoid('sjaj', s * 1.86, -0.6 - i * 0.13, 0.32, 0.03, 0.045, 0.045, 7, 4, { boja: '#3a2a1c', kost: s < 0 ? K.nadlakticaL : K.nadlakticaD });
    }
    // Žuti šljem na vrhu naslona.
    const S = mat(0.1, 2.9, -0.3, -0.1, 0.2, -0.08);
    m.tokareno('sjaj', [[0, 0.78], [0.3, 0.75], [0.62, 0.58], [0.8, 0.28], [0.84, 0.05], [0.86, 0]], 26, { boja: '#e0a51c', kost: K.glava, m: S, bojar: (p, _n, c, u, v) => { if (v > 0.85) c.multiplyScalar(0.75); void p; void u; } });
    m.tokareno('sjaj', [[0.8, 0.06], [1.02, 0.02], [1.04, -0.03], [0.8, -0.02]], 26, { boja: '#d79a14', kost: K.glava, m: S.clone().multiply(mat(0, 0, 0.12, 0.05, 0, 0, 1, 1, 1.12)) });
    for (const x of [-0.24, 0, 0.24])
      m.cijev('sjaj', [[x, 0.42, 0.72], [x, 0.78 - Math.abs(x) * 0.2, 0.3], [x, 0.84 - Math.abs(x) * 0.25, -0.05], [x, 0.6, -0.55]], 0.055, 9, 6, { boja: '#eab02a', kost: K.glava, m: S });
    // Cedulja na iglici.
    const C = t.na(-0.42, 0.62, 0.3, 0.07);
    m.ploha('uzorak2', 3, 3, (u, v, q) => {
      q.x = (u - 0.5) * 1.25;
      q.y = (0.5 - v) * 0.78;
      q.z = 0.1 * Math.pow(v, 2) + 0.02 * Math.sin(u * 5);
    }, { boja: '#ffffff', kost: K.naStolu, m: C, okreni: true, uv: [1, -1] });
    m.elipsoid('sjaj', 0, 0.33, 0.05, 0.055, 0.055, 0.05, 8, 6, { boja: '#b3261e', kost: K.naStolu, m: C });
    // Nacrti i kafa koja je još vruća: tek je izašao, a to traje od utorka.
    // Rolna je okrenuta oko svoje ose tako da odvijeni rub leži na stolu, prema gledaocu.
    rolna(m, K.dodatak, mat(-0.02, 0.2, 2.05, 0, 0.25, Math.PI / 2).multiply(mat(0, 0, 0, 0, 0.25 - Math.PI / 2, 0)), 2.4);
    list(m, K.dodatak, mat(-0.2, 0, 2.5, 0, -0.08, 0), 1.9, 1.1, { redova: 3 });
    m.tokareno('sjaj', [[0.25, 0.56], [0.28, 0.56], [0.28, 0.08], [0.22, 0], [0, 0]], 16, { boja: '#efe6d2', kost: K.dodatak, m: mat(1.62, 0, 1.72) });
    m.tokareno('sjaj', [[0.26, 0.5], [0, 0.5]], 14, { boja: '#3a1c0d', kost: K.dodatak, m: mat(1.62, 0, 1.72) });
    m.cijev('sjaj', [[1.88, 0.44, 1.72], [2.08, 0.42, 1.72], [2.06, 0.18, 1.72], [1.88, 0.14, 1.72]], 0.045, 7, 5, { boja: '#efe6d2', kost: K.dodatak });
  },
  uzorak: {
    w: 128, h: 128,
    crtaj: (g, w, h, r) => {
      g.fillStyle = '#75694f';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < w; i += 4)
        for (let j = 0; j < h; j += 4) {
          g.fillStyle = (i / 4 + Math.floor(j / 4)) % 2 ? '#85785b' : '#655a43';
          g.fillRect(i, j, 4, 4);
        }
      g.fillStyle = 'rgba(150,70,40,.55)';
      g.fillRect(0, 60, w, 3);
      g.fillRect(60, 0, 3, h);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = r.iz(['#a08f68', '#4a4131']);
        g.fillRect(r.n() * w, r.n() * h, 2, 1.5);
      }
    },
  },
  uzorak2: {
    w: 512, h: 320,
    crtaj: (g, w, h) => {
      g.fillStyle = '#f2df96';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(120,90,20,.12)';
      g.fillRect(0, 0, w, 46);
      g.strokeStyle = '#27407a';
      g.fillStyle = '#27407a';
      g.textAlign = 'center';
      g.font = 'italic 700 86px "Segoe Script", "Comic Sans MS", cursive';
      g.save();
      g.translate(w / 2, h * 0.5);
      g.rotate(-0.04);
      g.fillText('NA TERENU', 0, 0, w * 0.9);
      g.font = 'italic 600 54px "Segoe Script", "Comic Sans MS", cursive';
      g.fillText('vraćam se odmah', 0, 84, w * 0.86);
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(-190, 24);
      g.quadraticCurveTo(0, 10, 190, 20);
      g.stroke();
      g.restore();
    },
  },
  posao: () => () => {},
};

/** Umjesto kostiju lika: samo njihanje sakoa, rukava i cedulje. */
function njihanje(kosti: readonly THREE.Bone[], t: number, jacina: number) {
  const g = kosti[K.grudi]!;
  g.position.set(0, 0, 0);
  g.rotation.set(0, 0, Math.sin(t * 1.3) * jacina * 0.5);
  kosti[K.trup]!.position.set(0, 0, 0);
  for (const [i, s] of [[K.nadlakticaL, -1], [K.nadlakticaD, 1]] as const) {
    const b = kosti[i]!;
    // Rukav visi iz ramena, pa se okreće oko njega.
    const a = Math.sin(t * 1.6 + s) * jacina, x = s * 1.3, y = 1.8;
    b.rotation.set(Math.sin(t * 1.1 + s * 2) * jacina * 1.4, 0, a);
    b.position.set(x - (x * Math.cos(a) - y * Math.sin(a)), y - (x * Math.sin(a) + y * Math.cos(a)), 0);
  }
  kosti[K.naStolu]!.rotation.set(Math.sin(t * 2.1) * jacina * 0.4, 0, 0);
  kosti[K.glava]!.position.set(0, 0, 0);
  kosti[K.glava]!.rotation.set(0, 0, 0);
  kosti[K.dodatak]!.position.set(0, 0.015, 0);
}
