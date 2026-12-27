import type { SalterId } from '../../ugovor';
import type { Crtac } from '../alat';
import type { Gradnja } from '../gradnja';
import { cedulja, emajl, plakat } from '../natpisi';
import {
  M, ajvar, fascikla, fildzan, kucica, kutijaArhive, okvirSlike, olovke, pehar, plocica, polica, radio, redRegistratora,
  svitak, telefon, termos, monitor, vaza, zastava,
} from '../predmeti';
import { zastavaBiH } from './ured';

/** Zadnji zid šaltera: sve što stoji uz njega ide ispred ove dubine. */
export const ZID_Z = -7.5;
const PI = Math.PI;

/**
 * Predmeti po kojima se šalter prepozna. Ishodište je sredina šaltera: ploča pulta je y = 0
 * (z od −1,2 do 2,2), radnik stoji na z = −2,6 i drži ruke na sredini pulta, pa je ona prazna.
 */
type Tema = (g: Gradnja) => void;

const slika = (g: Gradnja, ime: string, pw: number, ph: number, c: Crtac, w: number, h: number, x: number, y: number, okvir = true) =>
  g.na(x, y, ZID_Z + 0.1, 0, () => {
    g.slika(ime, pw, ph, c, w, h, 0, 0, 0.05, { tama: 0 });
    if (okvir) okvirSlike(g, w, h);
  });

/** Pretinci s papirima. */
function pretinci(g: Gradnja, kolona: number, redova: number, w: number, h: number) {
  const d = 1.3;
  g.kut('mat', w, h, 0.1, 0, h / 2, -d / 2, { boja: '#2e1c11', tama: 0 });
  for (let i = 0; i <= kolona; i++) g.kut('lamperija', 0.1, h, d, -w / 2 + (i * w) / kolona, h / 2, 0, { ivica: 0.02 });
  for (let k = 0; k <= redova; k++) g.kut('lamperija', w + 0.12, 0.1, d + 0.04, 0, (k * h) / redova, 0, { ivica: 0.02 });
  const sw = w / kolona;
  const sh = h / redova;
  for (let i = 0; i < kolona; i++)
    for (let k = 0; k < redova; k++) {
      const m = (i * 5 + k * 7) % 6;
      const x = -w / 2 + (i + 0.5) * sw;
      const y = k * sh + 0.06;
      if (m === 0) continue;
      const v = Math.min(sh * 0.7, 0.1 + m * 0.09);
      g.kut('mat', sw * 0.74, v, d * 0.8, x + g.r.od(-0.04, 0.04), y + v / 2, 0.08, { boja: ['#f3ead2', '#e6dcc0', '#d9c9a0'][(i + k) % 3], ry: g.r.od(-0.05, 0.05), ivica: 0.01 });
      if (m === 3) g.valj('mat', 0.1, 0.1, d * 0.9, x + sw * 0.1, y + v + 0.12, 0.12, { boja: '#e6dcc0', rx: PI / 2 }, 8);
    }
}

/** Otvorena debela knjiga. */
function knjiga(g: Gradnja, korice: string, ime: string, redovi: readonly string[]) {
  g.kut('mat', 3.1, 0.1, 2.1, 0, 0.06, 0, { boja: korice, ivica: 0.03 });
  for (const s of [-1, 1]) {
    g.kut('mat', 1.42, 0.22, 1.94, s * 0.73, 0.2, 0, { boja: '#efe3c4', ivica: 0.06, rz: s * -0.04 });
    g.slika(`${ime}${s}`, 150, 200, (c, w, h) => {
      c.fillStyle = '#f7eed6';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#23408f';
      c.font = '700 13px "Segoe Print","Bradley Hand",cursive';
      for (let i = 0; i < 9; i++) c.fillText(redovi[(i + (s > 0 ? 4 : 0)) % redovi.length]!, 10, 30 + i * 19);
      c.strokeStyle = '#b3261e66';
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        c.moveTo(6, 34 + i * 19);
        c.lineTo(w - 6, 34 + i * 19);
      }
      c.moveTo(w * 0.72, 8);
      c.lineTo(w * 0.72, h - 8);
      c.stroke();
    }, 1.34, 1.86, s * 0.72, 0.325, 0, { rx: -PI / 2, rz: s * -0.04, tama: 0 });
  }
  g.kut('tkanina', 0.12, 0.02, 1.5, 0.1, 0.34, 0.66, { boja: M.crvena, ivica: 0.005, tama: 0 });
  g.sjena(0, 0, 0, 3.9, 2.8);
}

const kapa = (g: Gradnja, boja: string) => {
  g.tok('sjaj', [[0.86, 0], [0.84, 0.12], [0.7, 0.5], [0.4, 0.72], [0, 0.78]], 0, 0, 0, { boja, s: [1, 1, 1.12] }, 20, 2);
  g.kut('sjaj', 0.16, 0.12, 1.5, 0, 0.74, 0, { boja, ivica: 0.05, tama: 0 });
  g.kut('sjaj', 1.5, 0.06, 0.6, 0, 0.05, 0.95, { boja, ivica: 0.03 });
};

const pisarnica: Tema = (g) => {
  g.na(-3.5, -0.4, ZID_Z + 0.8, 0, () => pretinci(g, 4, 6, 4, 6.6));
  g.na(3.7, -1, ZID_Z + 0.9, 0, () => {
    const y = polica(g, 4, 7, 1.5, 4);
    y.forEach((v, i) => g.na(0, v, 0, 0, () => redRegistratora(g, 3.5, 1.35, 1.3, i * 4 + 2)));
  });
  g.na(3.7, 6.1, ZID_Z + 0.9, 0.1, () => kutijaArhive(g, 'HITNO 2003.', 2, 1.1, 1.3));
  // Knjiga protokola, paket i vaga; zvonce koje niko ne čuje.
  g.na(2.95, 0, 1.0, -0.14, () => knjiga(g, '#7b2e2a', 'protokol', ['01-311 nije', '01-312 vraćeno', '01-313 kod Senada', '01-314 nije naše', '01-315 izgubljeno', '01-316 vraćeno']), 0.92);
  g.na(-2.75, 0, 0.55, 0.3, () => {
    g.kut('mat', 2, 1.1, 1.5, 0, 0.56, 0, { boja: '#b08452', ivica: 0.06 });
    for (const q of [0, PI / 2]) g.kut('mat', 0.05, 1.16, q ? 2.06 : 1.56, 0, 0.56, 0, { boja: '#e6d6a8', ry: q, ivica: 0.01, tama: 0, baca: false });
    g.kut('mat', 0.7, 0.02, 0.44, 0.45, 1.125, 0.3, { boja: '#f3ead2', ry: 0.1, ivica: 0.004, tama: 0 });
    g.sjena(0, 0, 0, 2.9, 2.3);
  });
  g.na(-1.35, 0, 1.35, 0, () => {
    g.tokOstro('metal', [[0.42, 0], [0.44, 0.08], [0.36, 0.12]], 0, 0, 0, { boja: '#8a6a2a' }, 20);
    g.tok('metal', [[0.38, 0.12], [0.36, 0.28], [0.2, 0.42], [0, 0.45]], 0, 0, 0, { boja: M.mesing }, 22, 3);
    g.kugla('metal', 0.07, 0, 0.5, 0, { boja: M.celik, tama: 0 }, 10);
    g.sjena(0, 0, 0, 1.2, 1.1);
  });
  slika(g, 'ne-zvoni', 170, 90, cedulja(['Zvonce ne radi.', 'Ne zvonite.'], '#27425f', '#efe3c4', true), 1.7, 0.9, 0.35, 6.4, false);
};

const maticni: Tema = (g) => {
  // Stare knjige rođenih s kožnim hrptovima.
  g.na(-3.6, -1, ZID_Z + 0.9, 0, () => {
    const y = polica(g, 4.2, 8.4, 1.5, 4, 'orah');
    y.forEach((v, i) => g.na(0, v, 0, 0, () => redRegistratora(g, 3.7, 1.7, 1.4, i * 6, ['#5a2a1c', '#3a2418', '#6b3a22', '#2f3a2c', '#4a1f1f'])));
  });
  slika(g, 'roda', 200, 260, plakat('RODILI STE SE?', 'dokažite.', '#27425f', (c) => {
    c.fillStyle = '#fbf5e4';
    c.beginPath();
    c.ellipse(4, -6, 40, 22, -0.25, 0, 7);
    c.fill();
    c.lineWidth = 7;
    c.strokeStyle = '#fbf5e4';
    c.beginPath();
    c.moveTo(-28, -10);
    c.quadraticCurveTo(-46, -34, -34, -52);
    c.stroke();
    c.beginPath();
    c.arc(-32, -56, 9, 0, 7);
    c.fill();
    c.fillStyle = '#d9682a';
    c.beginPath();
    c.moveTo(-40, -58);
    c.lineTo(-74, -48);
    c.lineTo(-40, -51);
    c.fill();
    c.fillRect(2, 12, 4, 44);
    c.fillRect(14, 10, 4, 46);
    c.fillStyle = '#231d1a';
    c.beginPath();
    c.ellipse(28, -8, 24, 9, 0.35, 0, 7);
    c.fill();
    c.fillStyle = '#e9b8c4';
    c.beginPath();
    c.arc(-70, -26, 17, 0, 7);
    c.fill();
  }), 2.7, 3.5, 2.5, 4.2);
  for (const [x, y, s] of [[4.7, 5.4, 1], [4.8, 3.2, 0.85]] as const)
    slika(g, `par${x}`, 90, 110, (c, w, h) => {
      c.fillStyle = '#7d8a7a';
      c.fillRect(0, 0, w, h);
      for (const [dx, b] of [[-15, '#231d1a'], [15, '#f7efe0']] as const) {
        c.fillStyle = b;
        c.beginPath();
        c.ellipse(w / 2 + dx, h * 0.82, 19, 34, 0, 0, 7);
        c.fill();
        c.fillStyle = '#d9a884';
        c.beginPath();
        c.arc(w / 2 + dx, h * 0.38, 12, 0, 7);
        c.fill();
      }
    }, 1.3 * s, 1.6 * s, x, y);
  g.na(2.55, 0, 0.5, -0.12, () => knjiga(g, '#3a2418', 'rodjeni', ['Hasan, 1951.', 'Fatima, 1953.', 'Ivo, 1954.', 'Jovo, 1954.', 'Hasan, opet', 'Mara, 1958.']), 0.95);
  // Pletivo: Ruža plete dok sistem radi.
  g.na(-2.9, 0, 1.1, 0.2, () => {
    for (const [x, z, b, r] of [[0, 0, '#a3271e', 0.46], [0.75, 0.3, '#e6dcc0', 0.36]] as const) {
      g.kugla('tkanina', r, x, r * 0.95, z, { boja: b }, 14);
      for (let i = 0; i < 3; i++) g.obruc('tkanina', r * 0.98, 0.035, x, r * 0.95, z, { boja: b, rx: i * 0.9, ry: i * 1.2, tama: 0 }, 16, 4);
    }
    for (const s of [-1, 1]) g.valj('metal', 0.035, 0.035, 1.9, s * 0.1, 0.72, 0.05, { boja: M.celik, rz: s * 0.9, ry: 0.5, tama: 0 }, 6);
    g.kut('tkanina', 1.3, 0.12, 0.9, -0.1, 0.1, 0.85, { boja: '#a3271e', ivica: 0.05, ry: 0.15 });
    g.sjena(0.2, 0, 0.3, 2.6, 2.3);
  });
  g.na(-3.1, 0, -0.45, 0, () => ajvar(g));
  g.na(-2.15, 0, -0.5, 0, () => termos(g, '#1f5a41'), 0.95);
  // Heklani milje visi preko pulta.
  g.slika('milje', 240, 120, (c, w, h) => {
    c.fillStyle = '#f4ecd8';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#8a5f42';
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 12; x++) {
        c.beginPath();
        c.arc(10 + x * 20, 10 + y * 20, (x + y) % 2 ? 5 : 2.5, 0, 7);
        c.fill();
      }
    c.strokeStyle = '#f4ecd8';
    c.lineWidth = 2;
    for (let x = -120; x < w; x += 20) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + h, h);
      c.moveTo(x + h, 0);
      c.lineTo(x, h);
      c.stroke();
    }
  }, 2.4, 1.3, 0, 0.02, 1.6, { rx: -PI / 2, tama: 0 });
  for (let i = 0; i < 9; i++) g.krug('tkanina', 0.17, -1.04 + i * 0.26, -0.02, 2.245, { boja: '#f6efdd', tama: 0, baca: false }, 12);
};

const prijemna: Tema = (g) => {
  slika(g, 'cekajte', 210, 280, plakat('ČEKAJTE', 'pa onda čekajte još malo', '#3f5f4b', (c) => {
    c.strokeStyle = '#fdf6e4';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(0, -10, 44, 0, 7);
    c.stroke();
    c.beginPath();
    c.moveTo(0, -10);
    c.lineTo(0, -42);
    c.moveTo(0, -10);
    c.lineTo(22, 2);
    c.stroke();
    c.fillStyle = '#fdf6e4';
    c.fillRect(-52, 52, 104, 6);
  }), 2.7, 3.6, -3.7, 4.1);
  g.na(3.6, -1.6, ZID_Z + 0.8, 0, () => {
    const y = polica(g, 3.8, 6.2, 1.3, 3);
    y.forEach((v, i) => g.na(0, v, 0, 0, () => (i === 2 ? g.na(-0.4, 0, 0, 0, () => radio(g), 0.95) : redRegistratora(g, 3.3, 1.5, 1.2, i * 4))));
  });
  g.na(4.6, 4.75, ZID_Z + 0.8, 0, () => vaza(g));
  // Pasijans na poslu, telefon koji zvoni i toranj fildžana.
  g.na(2.85, 0, -0.1, -0.42, () => monitor(g, 'pasijans'), 0.92);
  g.na(-2.7, 0, 0.1, 0.25, () => telefon(g), 1.05);
  for (let i = 0; i < 6; i++) g.na(-1.35 + (i % 2) * 0.05, 0.04 + i * 0.32, 1.15, i, () => fildzan(g, i % 2 ? '#a3271e' : '#23508a'));
  g.na(2.4, 0, 1.45, 0.1, () => {
    // Sandučić za pritužbe bez dna: kanta je odmah ispod.
    g.kut('sjaj', 1.7, 1.05, 0.8, 0, 0.54, 0, { boja: '#27425f', ivica: 0.06 });
    g.kut('sat', 1, 0.07, 0.3, 0, 1.07, 0, { boja: '#0e1620', ivica: 0.02, tama: 0 });
    g.slika('prituzbe', 180, 80, emajl(['PRITUŽBE', 'prazni se svaki dan']), 1.44, 0.62, 0, 0.5, 0.415, { tama: 0 });
    g.sjena(0, 0, 0, 2.5, 1.6);
  });
};

const znak = (tekst: string, vrsta: 'zabrana' | 'trokut' | 'plavi'): Crtac => (c, w, h) => {
  c.clearRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  const q = w / 2 - 3;
  c.fillStyle = vrsta === 'plavi' ? '#1f4676' : '#b3261e';
  c.beginPath();
  c.arc(0, 0, q, 0, 7);
  c.fill();
  c.fillStyle = vrsta === 'plavi' ? '#1f4676' : '#fdf8ea';
  c.beginPath();
  c.arc(0, 0, q * 0.76, 0, 7);
  c.fill();
  c.fillStyle = vrsta === 'plavi' ? '#fdf8ea' : '#231d1a';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${tekst.length > 3 ? 24 : 40}px Arial`;
  c.fillText(tekst, 0, 2);
};

const komunalni: Tema = (g) => {
  // Karta grada s rupama na putu.
  slika(g, 'karta-rupa', 260, 220, (c, w, h, r) => {
    c.fillStyle = '#dfe3c6';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#b9cf9c';
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.ellipse(r.n() * w, r.n() * h, r.od(18, 46), r.od(12, 30), r.n(), 0, 7);
      c.fill();
    }
    c.strokeStyle = '#7fa6bd';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(-5, h * 0.7);
    c.bezierCurveTo(w * 0.3, h * 0.4, w * 0.6, h * 0.9, w + 5, h * 0.5);
    c.stroke();
    c.strokeStyle = '#fdf8ea';
    c.lineWidth = 5;
    for (const [a, b, d, e] of [[0, 40, w, 90], [60, 0, 90, h], [180, 0, 150, h], [0, 160, w, 190]] as const) {
      c.beginPath();
      c.moveTo(a, b);
      c.lineTo(d, e);
      c.stroke();
    }
    c.fillStyle = '#231d1a';
    c.font = '700 16px Arial';
    c.fillText('RUPE NA PUTU (2009–)', 10, 20);
  }, 4.2, 3.5, -3.3, 4.6);
  for (let i = 0; i < 26; i++) g.kugla('sat', 0.09, -5.1 + g.r.n() * 3.7, 3.2 + g.r.n() * 2.6, ZID_Z + 0.24, { boja: i % 3 ? '#b3261e' : '#27425f', tama: 0, baca: false }, 6);
  // Saobraćajni znakovi čekaju montažu.
  for (const [x, y, t, v, r] of [[2.4, 5.3, '30', 'zabrana', 0.1], [4.4, 4.6, 'P', 'plavi', -0.12], [3.1, 3.1, '5 t', 'zabrana', -0.08]] as const)
    g.na(x, y, ZID_Z + 0.3, 0, () => {
      g.valj('sat', 0.92, 0.92, 0.08, 0, 0, 0, { boja: '#8d9290', rx: PI / 2, tama: 0 }, 26);
      const isj = g.atlas?.slika(`znak-${t}`, 110, 110, znak(t, v));
      if (isj) {
        const n = 26;
        const p = [0, 0, 0];
        const nn = [0, 0, 1];
        const u = [0.5, 0.5];
        const ix: number[] = [];
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * PI * 2;
          p.push(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0);
          nn.push(0, 0, 1);
          u.push(0.5 + Math.cos(a) * 0.48, 0.5 + Math.sin(a) * 0.48);
          if (i < n) ix.push(0, i + 1, i + 2);
        }
        g.stavi('slika', { p: new Float32Array(p), n: new Float32Array(nn), u: new Float32Array(u), i: new Uint32Array(ix) }, 0, 0, 0.055, { rz: r, tama: 0 }, isj);
      }
    });
  g.na(-2.7, 0, 0.6, 0.2, () => {
    for (const [x, z, s] of [[0, 0, 1], [1.05, 0.55, 0.72]] as const)
      g.na(x, 0, z, 0, () => {
        g.kut('sat', 1.3, 0.1, 1.3, 0, 0.05, 0, { boja: '#2a2623', ivica: 0.04 });
        g.tokOstro('sat', [[0.48, 0.1], [0.36, 0.62]], 0, 0, 0, { boja: '#d9581e' }, 18);
        g.tokOstro('sat', [[0.36, 0.62], [0.26, 1.05]], 0, 0, 0, { boja: '#f3eee0', tama: 0 }, 18);
        g.tokOstro('sat', [[0.26, 1.05], [0.12, 1.65], [0.05, 1.7], [0, 1.7]], 0, 0, 0, { boja: '#d9581e', tama: 0 }, 18);
        g.sjena(0, 0, 0, 2, 1.9);
      }, s);
  });
  // Metar koji se nikad ne vrati do kraja.
  g.na(1.75, 0, 1.45, -0.3, () => {
    g.kut('sat', 0.72, 0.7, 0.4, 0, 0.36, 0, { boja: '#d9a520', ivica: 0.14 });
    g.kut('metal', 2.1, 0.02, 0.2, 1.3, 0.05, 0.02, { boja: '#e6c23a', tama: 0, ivica: 0.005 });
    g.sjena(0.5, 0, 0, 2.6, 0.9);
  });
  g.na(3.1, 0, -0.2, -0.2, () => {
    fascikla(g, '#8a6a3a', 0.5, 2.1, 1.6);
    g.na(0.1, 0.58, 0, 0.25, () => kapa(g, '#d9a520'));
  });
  g.na(4.4, -4.6, ZID_Z + 1.4, -0.06, () => {
    // Lopata za snijeg iz 2009. još u foliji.
    g.valj('staro', 0.11, 0.11, 7, 0, 2, 0, { boja: '#d8a072', rz: 0.08 }, 8);
    g.kut('sat', 1.7, 1.5, 0.12, 0.28, 5.7, 0, { boja: '#b3261e', rz: 0.08, ivica: 0.05 });
  });
};

/** Parcele: šareni komadi zemlje koje niko ne priznaje. */
const parcele: Crtac = (c, w, h, r) => {
  c.fillStyle = '#efe6c9';
  c.fillRect(0, 0, w, h);
  const kol = 5;
  const red = 4;
  const t: [number, number][][] = [];
  for (let i = 0; i <= kol; i++) {
    t.push([]);
    for (let k = 0; k <= red; k++) t[i]!.push([(i / kol) * w + (i % kol ? r.od(-13, 13) : 0), (k / red) * h + (k % red ? r.od(-11, 11) : 0)]);
  }
  for (let i = 0; i < kol; i++)
    for (let k = 0; k < red; k++) {
      c.fillStyle = r.iz(['#c9d6a0', '#e3c98c', '#d9b0a0', '#b9cbd3', '#efe6c9', '#d3c3dd']);
      c.strokeStyle = '#7a2b22';
      c.lineWidth = 1.8;
      c.beginPath();
      for (const [a, b] of [t[i]![k]!, t[i + 1]![k]!, t[i + 1]![k + 1]!, t[i]![k + 1]!]) c.lineTo(a, b);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#4a3a2a';
      c.font = '700 11px Arial';
      c.fillText(r.iz(['12/3', 'sporno', '7/1', 'djed?', '88', '104/2', '5/9']), t[i]![k]![0] + 14, t[i]![k]![1] + 28);
    }
};

const katastar: Tema = (g) => {
  slika(g, 'parcele', 300, 220, parcele, 4.6, 3.4, 2.6, 4.7);
  // Ormar s plitkim ladicama za planove, na njemu bačva svitaka.
  g.na(-3.6, -4, ZID_Z + 1.2, 0, () => {
    g.kut('orah', 4.4, 6, 2, 0, 3, 0, { ivica: 0.06 });
    for (let i = 0; i < 7; i++) {
      g.kut('lamperija', 4.1, 0.68, 0.1, 0, 0.6 + i * 0.8, 1.03, { ivica: 0.03, tama: 0 });
      for (const s of [-1, 1]) g.kut('metal', 0.5, 0.1, 0.12, s * 1.1, 0.6 + i * 0.8, 1.12, { boja: M.mesing, tama: 0 });
    }
    g.na(-1, 6, 0, 0, () => {
      g.tokOstro('sjaj', [[0.7, 0], [0.78, 1.5], [0.7, 1.5], [0.66, 0.2], [0, 0.2]], 0, 0, 0, { boja: '#3f5f4b' }, 18);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7;
        g.na(Math.sin(a) * 0.42, 1.7 + (i % 3) * 0.35, Math.cos(a) * 0.34, 0, () => svitak(g, 3, 0.14, ['#f3ead2', '#dfe8ee', '#efe0b8'][i % 3]), 1, 0, Math.sin(a) * -0.16);
      }
    });
    g.na(1.15, 6, 0.1, 0.2, () => {
      const v = ['#f3ead2', '#e6dcc0', '#dfe8ee'];
      for (let i = 0; i < 6; i++) g.na(-0.4 + (i % 3) * 0.32, 0.16 + Math.floor(i / 3) * 0.28, 0, 0, () => svitak(g, 1.7, 0.15, v[i % 3]), 1, PI / 2);
    });
  });
  // Crtaća daska s planom na pultu.
  g.na(3.55, 0, 0.55, -0.24, () => {
    g.kut('staro', 3, 0.14, 2.3, 0, 0.74, 0, { boja: '#e0b080', rx: 0.42, ivica: 0.03 });
    for (const s of [-1, 1]) g.kut('staro', 0.16, 1, 0.16, s * 1.2, 0.5, -0.7, { boja: '#b98a5a' });
    g.slika('plan-parcela', 200, 150, parcele, 2.7, 2, 0, 0.83, 0.02, { rx: -PI / 2 + 0.42, tama: 0 });
    g.kut('lamperija', 2.9, 0.05, 0.2, 0, 0.7, 0.42, { rx: 0.42, ivica: 0.01, tama: 0 });
    g.sjena(0, 0, 0, 3.8, 3);
  });
  // Kruške iz sporne bašte.
  g.na(-2.8, 0, 1, 0, () => {
    g.tokOstro('sjaj', [[0.3, 0], [0.5, 0.06], [1.05, 0.22], [1.08, 0.26], [0.5, 0.14], [0, 0.12]], 0, 0, 0, { boja: '#efe8d8', tama: 0.2 }, 26);
    for (const [x, z, a] of [[-0.35, 0.1, 0.3], [0.3, 0.25, -0.4], [0.05, -0.3, 0.1]] as const)
      g.na(x, 0.16, z, a, () => {
        g.tok('sat', [[0, 0], [0.26, 0.08], [0.33, 0.3], [0.2, 0.62], [0.13, 0.78], [0, 0.84]], 0, 0, 0, { boja: '#a9b23c' }, 14, 3);
        g.valj('mat', 0.02, 0.025, 0.24, 0.02, 0.92, 0, { boja: '#4a3222', rz: -0.25, tama: 0 }, 5);
      }, 1, 0, a);
    g.sjena(0, 0, 0, 2.6, 2.4);
  });
  // Teodolit gleda kroz zid.
  g.na(-2.55, 0, -0.35, 0.5, () => {
    g.valj('metal', 0.34, 0.42, 0.16, 0, 0.1, 0, { boja: '#6b7274' }, 16);
    for (const s of [-1, 1]) g.kut('sat', 0.14, 0.9, 0.4, s * 0.36, 0.65, 0, { boja: '#3f5f4b', ivica: 0.05 });
    g.valj('sat', 0.2, 0.2, 1.2, 0, 0.85, 0, { boja: '#3f5f4b', rx: PI / 2 }, 14);
    g.valj('metal', 0.23, 0.23, 0.14, 0, 0.85, 0.6, { boja: M.mesing, rx: PI / 2, tama: 0 }, 14);
  });
};

const urbanizam: Tema = (g) => {
  slika(g, 'prostorni', 220, 290, plakat('PROSTORNI PLAN', '1987–∞ (nacrt)', '#1f4676', (c) => {
    c.strokeStyle = '#dfe8ee';
    c.lineWidth = 2;
    for (let i = -70; i <= 70; i += 14) {
      c.beginPath();
      c.moveTo(i, -60);
      c.lineTo(i, 60);
      c.moveTo(-70, i * 0.85);
      c.lineTo(70, i * 0.85);
      c.globalAlpha = 0.25;
      c.stroke();
    }
    c.globalAlpha = 1;
    c.lineWidth = 3;
    for (const [x, w, h] of [[-56, 26, 74], [-22, 34, 100], [22, 22, 52], [50, 18, 86]] as const) c.strokeRect(x, 50 - h, w, h);
  }), 3, 4, -3.7, 4.2);
  // Trouglovi i ravnalo na ekserima.
  g.na(2.2, 5.6, ZID_Z + 0.2, 0, () => {
    g.kut('lamperija', 3.6, 0.24, 0.06, 0.6, 0.7, 0, { tama: 0, ivica: 0.02 });
    g.kut('lamperija', 0.24, 1.2, 0.08, -1.2, 0.7, 0.01, { tama: 0, ivica: 0.02 });
  });
  g.na(3.8, -1.4, ZID_Z + 0.8, 0, () => {
    const y = polica(g, 3.8, 5.6, 1.3, 3);
    g.na(-0.9, y[2]!, 0, 0.2, () => kapa(g, '#f1eadb'));
    g.na(0.9, y[2]!, 0, -0.2, () => kapa(g, '#d9a520'));
    for (const i of [0, 1]) g.na(0, y[i]!, 0, 0, () => redRegistratora(g, 3.3, 1.5, 1.2, i * 5 + 3));
  });
  // Maketa grada: nova uprava je veća od brda.
  g.na(3.0, 0, 0.7, -0.12, () => {
    g.kut('lamperija', 3.3, 0.2, 2.5, 0, 0.1, 0, { ivica: 0.04 });
    g.kut('mat', 3.1, 0.06, 2.3, 0, 0.22, 0, { boja: '#8fa56a', ivica: 0.01, tama: 0 });
    g.kut('mat', 3.1, 0.02, 0.3, 0, 0.26, 0.55, { boja: '#8d8a80', ivica: 0.005, tama: 0 });
    const k: readonly [number, number, number, number, number, string][] = [
      [-1.1, -0.5, 0.6, 0.5, 0.55, '#a14f38'], [-1.15, 0.15, 0.5, 0.4, 0.45, '#7a4a2f'], [1.15, 0.05, 0.55, 0.45, 0.5, '#a14f38'], [1.1, -0.65, 0.5, 0.6, 0.5, '#4f5b56'],
    ];
    for (const [x, z, w, h, d, b] of k) g.na(x, 0.25, z, 0, () => kucica(g, w, h, d, '#f1e7cf', b, 1));
    g.na(0, 0.25, -0.35, 0, () => {
      g.kut('sjaj', 1.15, 2.2, 0.8, 0, 1.1, 0, { boja: '#e9e2cf', ivica: 0.02 });
      for (let s = 0; s < 6; s++) g.kut('sat', 1.18, 0.16, 0.83, 0, 0.3 + s * 0.34, 0, { boja: '#33566b', ivica: 0.01, tama: 0 });
      g.kut('metal', 0.06, 0.6, 0.06, 0, 2.5, 0, { boja: M.mesing, tama: 0 });
      g.kut('tkanina', 0.4, 0.24, 0.02, 0.22, 2.66, 0, { boja: '#27425f', tama: 0, ivica: 0.004 });
    });
    for (const [x, z] of [[-0.55, 0.85], [0.1, 0.9], [0.7, 0.86], [1.35, 0.85], [-1.4, 0.8]] as const) g.valj('mat', 0.01, 0.13, 0.34, x, 0.42, z, { boja: '#3f6b45' }, 7);
    g.sjena(0, 0, 0, 4.2, 3.4);
  });
  // Plan rasklopljen lijevo, na njemu kafa i olovke.
  g.na(-2.7, 0, 0.75, 0.16, () => {
    g.kut('mat', 2.5, 0.03, 2, 0, 0.02, 0, { boja: '#27507a', ivica: 0.005, tama: 0 });
    g.slika('nacrt', 180, 140, (c, w, h) => {
      c.fillStyle = '#27507a';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#cfe0ec';
      c.lineWidth = 2;
      c.strokeRect(20, 24, 100, 84);
      c.strokeRect(20, 24, 44, 40);
      c.strokeRect(84, 70, 36, 38);
      c.beginPath();
      c.arc(64, 64, 22, 0, 1.57);
      c.moveTo(134, 24);
      c.lineTo(134, 108);
      c.stroke();
      c.fillStyle = '#cfe0ec';
      c.font = '700 13px Arial';
      c.fillText('garaža → hotel', 20, 128);
    }, 2.4, 1.88, 0, 0.042, 0, { rx: -PI / 2, tama: 0 });
    g.na(-0.7, 0.04, -0.4, 0, () => olovke(g, '#a3271e'), 0.95);
    g.na(0.7, 0.04, 0.4, 0, () => fildzan(g));
    for (const s of [-1, 1]) g.na(s * 1.28, 0.12, 0, 0, () => svitak(g, 2, 0.12, '#27507a'), 1, PI / 2);
    g.sjena(0, 0, 0, 3.4, 2.7);
  });
};

/** Kutije heftalica do stropa: nabavljeno je tačno 400. */
const nabavke: Tema = (g) => {
  for (const [x, n] of [[-5, 5], [-3.2, 4], [-1.5, 2]] as const)
    for (let i = 0; i < n; i++)
      g.na(x + g.r.od(-0.12, 0.12), -2.2 + i * 1.72, ZID_Z + 1 + g.r.od(0, 0.2), g.r.od(-0.08, 0.08), () => kutijaArhive(g, i % 2 ? 'HEFTALICE 1/400' : 'HEFTALICE × 100', 1.75, 1.7, 1.6, ['#b98f5e', '#a57c4c', '#c49d6d'][i % 3]));
  slika(g, 'ponude', 270, 210, (c, w, h) => {
    c.fillStyle = '#f7f1e0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#231d1a';
    c.font = '700 19px Arial';
    c.fillText('NAJPOVOLJNIJI PONUĐAČ', 14, 28);
    c.font = '700 14px Arial';
    for (const [i, t, v] of [[0, 'Dario d.o.o.', 200], [1, 'Dario i sin', 150], [2, 'Firma u osnivanju', 96], [3, 'ostali', 12]] as const) {
      c.fillStyle = i ? '#5f7a68' : '#b3261e';
      c.fillRect(14, 50 + i * 38, v, 16);
      c.fillStyle = '#231d1a';
      c.fillText(t, 14, 82 + i * 38);
    }
  }, 3.9, 3, 3.3, 4.8);
  // Sef koji je stalno otvoren.
  g.na(3.8, -2.6, ZID_Z + 1.4, -0.1, () => {
    g.kut('sat', 3.2, 3.8, 2.2, 0, 1.9, 0, { boja: '#3b4a45', ivica: 0.1 });
    g.kut('sat', 2.7, 3.3, 0.1, 0, 1.9, 1.12, { boja: '#0f1513', ivica: 0.03, tama: 0 });
    g.kut('sat', 2.7, 3.3, 0.24, 1.35, 1.9, 2.05, { boja: '#48584f', ry: -1.15, ivica: 0.06 });
    for (let i = 0; i < 5; i++) g.kut('mat', 0.8, 0.26, 0.5, -0.6 + (i % 2) * 0.86, 0.45 + Math.floor(i / 2) * 0.28, 1.05, { boja: '#8fa56a', ivica: 0.02 });
  });
  // Piramida heftalica.
  g.na(-3.2, 0, 1.05, 0.08, () => {
    const h = (x: number, y: number, z: number, b: string) => {
      g.kut('sat', 1.05, 0.09, 0.28, x, y + 0.05, z, { boja: M.crna, ivica: 0.02, tama: 0 });
      g.kut('sat', 1, 0.2, 0.26, x, y + 0.24, z, { boja: b, rz: 0.1, ivica: 0.06, tama: 0 });
    };
    const b = ['#a3271e', '#27425f', '#3f5f4b', '#d9a520'];
    // Heftalice su nakošene, pa svaki red leži na kartonu: bez njega bi gornje visile u zraku.
    for (let r = 0; r < 4; r++) {
      if (r) g.kut('mat', r < 3 ? 2.2 : 1.3, 0.03, (4 - r) * 0.42 + 0.02, 0, r * 0.42 - 0.015, 0, { boja: '#c49d6d', ivica: 0.005, tama: 0 });
      for (let k = 0; k < 4 - r; k++) for (const x of r < 3 ? [-0.55, 0.55] : [0]) h(x, r * 0.42, (k - (3 - r) / 2) * 0.42, b[(r + k) % 4]!);
    }
    g.sjena(0, 0, 0, 3.2, 2.6);
  });
  // Koverte, ali prozirne.
  g.na(2.6, 0, 0.7, -0.2, () => {
    for (let i = 0; i < 5; i++) {
      g.kut('mat', 1.9, 0.07, 1.2, g.r.od(-0.1, 0.1), 0.05 + i * 0.08, g.r.od(-0.08, 0.08), { boja: '#e8d8ae', ry: g.r.od(-0.2, 0.2), ivica: 0.02, tama: 0 });
      if (i === 4) g.kut('mat', 0.6, 0.02, 0.4, 0.3, 0.42, 0.1, { boja: '#8fa56a', ry: 0.2, ivica: 0.005, tama: 0 });
    }
    g.sjena(0, 0, 0, 2.8, 2.1);
  });
  g.na(1.7, 0, 1.6, 0.35, () => plocicaLezi(g, 'TAJNO'));
};

function plocicaLezi(g: Gradnja, t: string) {
  g.na(0, 0.24, 0, 0, () => plocica(g, t, 1.3, 0.36), 1, -0.4);
}

const kabinet: Tema = (g) => {
  // Tapacirana vrata s mesinganim čavlima; iza njih je čelnik.
  g.na(3.1, -8, ZID_Z + 0.2, 0, () => {
    g.kut('orah', 5, 15.4, 0.5, 0, 7.7, 0, { ivica: 0.1 });
    g.kut('sat', 4, 14.2, 0.4, 0, 7.5, 0.2, { boja: '#5a1a18', ivica: 0.16 });
    for (let y = 0; y < 7; y++) for (let x = 0; x < 4; x++) g.kugla('metal', 0.09, -1.35 + x * 0.9 + (y % 2 ? 0.45 : 0) - 0.2, 8.2 + y * 0.85, 0.42, { boja: M.mesing, tama: 0, baca: false }, 6);
    g.kugla('metal', 0.26, -1.6, 8.6, 0.65, { boja: M.mesing, tama: 0 }, 14);
  });
  slika(g, 'vrpca', 260, 200, (c, w, h, r) => {
    const n = c.createLinearGradient(0, 0, 0, h);
    n.addColorStop(0, '#9fc0d6');
    n.addColorStop(0.6, '#e9ead6');
    n.addColorStop(1, '#8a9a72');
    c.fillStyle = n;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#d9d2c0';
    c.fillRect(30, 40, 200, 92);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = ['#22344d', '#3a2a2a', '#4d5d69', '#231d1a'][i % 4]!;
      c.beginPath();
      c.ellipse(24 + i * 27, 168, 15, 42, 0, 0, 7);
      c.fill();
      c.fillStyle = r.iz(['#d9a884', '#c98f6a', '#e3b592']);
      c.beginPath();
      c.arc(24 + i * 27, 118, 11, 0, 7);
      c.fill();
    }
    c.fillStyle = '#b3261e';
    c.fillRect(0, 150, w, 9);
  }, 3.8, 2.9, -2.7, 5.6);
  g.na(-4.6, 2.2, ZID_Z + 1.4, 0.2, () => zastava(g, 'bih', zastavaBiH, 2.1, 4.4));
  g.na(-2.2, -2.6, ZID_Z + 1, 0, () => {
    g.kut('orah', 3.8, 4.6, 1.5, 0, 2.3, 0, { ivica: 0.08 });
    for (const [x, s] of [[-1.3, 1], [-0.3, 1.25], [0.8, 0.95], [1.5, 0.8]] as const) g.na(x, 4.6, 0, 0, () => pehar(g, s));
  });
  // Sekretarica čuva termin: telefon, rokovnik i veliko dugme.
  g.na(-2.75, 0, 0.2, 0.25, () => telefon(g, '#7a1f1c'));
  g.na(2.35, 0, 1.2, -0.1, () => knjiga(g, '#5a1a18', 'rokovnik', ['8:00 kafa', '10:00 pauza', '12:00 ručak', '13:00 na terenu', '14:00 nije tu', '15:00 otišao']), 0.62);
  g.na(-2.5, 0.28, 1.7, 0.15, () => plocica(g, 'GOSPOĐA MIRA', 1.9, 0.44), 1, -0.35);
};

export const TEME: Readonly<Record<SalterId, Tema>> = { pisarnica, maticni, prijemna, komunalni, katastar, urbanizam, nabavke, kabinet };
