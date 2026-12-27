import type { MjestoId } from '../../ugovor';
import type { Niz } from '../sto/list';
import { DONJI_ZID, VARES, daske, mrlje, nivoStila, uY, uglovi, type G, type Stil } from './crtezi';

/**
 * Zid svakog mjesta. Materijal je uvijek isti, a s brojem otvorenih šaltera (`n` je 0–4) od oronulog postaje
 * uređen, pa raskošan. Crta se u radniku, kao i ostale slike zidova.
 */
type CrtezMjesta = (g: G, w: number, h: number, r: Niz, n: number) => void;

const crta = (g: G, y: number, w: number, d: number, boja: string) => {
  g.fillStyle = boja;
  g.fillRect(0, y, w, d);
};

/** Zaobljeni potezi gleterice: svjetliji i tamniji lukovi preko cijelog zida. */
const gleterica = (g: G, w: number, h: number, r: Niz, broj: number, svijetla: string, tamna: string) => {
  for (let i = 0; i < broj; i++) {
    const a = r.od(0, 6.28);
    g.strokeStyle = r.n() > 0.5 ? svijetla : tamna;
    g.lineWidth = r.od(3, 26);
    g.beginPath();
    g.arc(r.n() * w, r.n() * h, r.od(30, 130), a, a + r.od(0.4, 1.5));
    g.stroke();
  }
};

const pukotine = (g: G, w: number, h: number, r: Niz, broj: number, boja: string) => {
  g.strokeStyle = boja;
  for (let i = 0; i < broj; i++) {
    let x = r.n() * w;
    let y = r.od(0, 0.62) * h;
    g.lineWidth = r.od(0.8, 2.4);
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) g.lineTo((x += r.od(-22, 26)), (y += r.od(6, 26)));
    g.stroke();
  }
};

/** Otpao malter: rupa nepravilnog ruba u kojoj se vidi ono ispod. */
const rupa = (g: G, r: Niz, x: number, y: number, s: number, rub: string, ispod: (x0: number, y0: number, w: number, h: number) => void) => {
  const t: [number, number][] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const q = s * r.od(0.6, 1.05);
    t.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.72]);
  }
  const put = () => {
    g.beginPath();
    t.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.closePath();
  };
  g.save();
  put();
  g.clip();
  ispod(x - s * 1.1, y - s, s * 2.2, s * 2);
  g.shadowColor = '#000000b0';
  g.shadowBlur = 14;
  g.shadowOffsetX = -4;
  g.shadowOffsetY = 6;
  g.lineWidth = 8;
  g.strokeStyle = rub;
  g.stroke();
  g.restore();
  g.strokeStyle = rub;
  g.lineWidth = 3;
  put();
  g.stroke();
};

/** Traka ćilima: trouglovi koji se smjenjuju, između dvije uske bordure. */
const cilim = (g: G, w: number, y: number, v: number, [a, b, c, t]: readonly [string, string, string, string]) => {
  crta(g, y, w, v, t);
  const k = w / 16;
  for (let i = 0; i < 16; i++) {
    const x = i * k;
    // Veliki trougao i manji u njemu: ista slika kao brdo iznad grada.
    for (const [m, boja] of [[1, i % 2 ? a : b], [0.62, c], [0.3, i % 2 ? b : a]] as const) {
      g.fillStyle = boja;
      g.beginPath();
      g.moveTo(x + k * (0.5 - 0.48 * m), y + v * 0.86);
      g.lineTo(x + k * (0.5 + 0.48 * m), y + v * 0.86);
      g.lineTo(x + k * 0.5, y + v * (0.86 - 0.74 * m));
      g.fill();
    }
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x - k * 0.2, y + v * 0.13);
    g.lineTo(x + k * 0.2, y + v * 0.13);
    g.lineTo(x, y + v * 0.45);
    g.fill();
  }
  // Tkanje: tanke niti.
  g.fillStyle = '#00000022';
  for (let q = 0; q < v; q += 4) g.fillRect(0, y + q, w, 1.4);
  for (const q of [y, y + v - 5]) {
    crta(g, q, w, 5, a);
    crta(g, q + 1.5, w, 1.5, c);
  }
};

/** Visoko: malter od gline i pijeska, po njemu motivi ćilima. */
const visoko: CrtezMjesta = (g, w, h, r, n) => {
  g.fillStyle = n === 0 ? '#bf9d74' : '#d6b081';
  g.fillRect(0, 0, w, h);
  mrlje(g, w, h, r, 420, '#fff0d00d', '#7a43180d');
  gleterica(g, w, h, r, 150, '#ffeccb16', '#8a522414');
  // Zrna pijeska i slamke u glini.
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = r.iz(['#fff2d440', '#8f5f3440', '#5f3a1d38']);
    g.fillRect(r.n() * w, r.n() * h, r.od(1, 3.4), r.od(1, 2.2));
  }
  g.strokeStyle = '#f3dba04d';
  g.lineWidth = 1.4;
  for (let i = 0; i < 190; i++) {
    const x = r.n() * w;
    const y = r.n() * h;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + r.od(-14, 14), y + r.od(-7, 7));
    g.stroke();
  }
  const d = uY(h, DONJI_ZID);
  const donji = n === 0 ? '#8c5a3c' : '#a4593a';
  g.fillStyle = donji;
  g.fillRect(0, d, w, h - d);
  gleterica(g, w, h, r, 46, '#ffd9b010', '#4a1f1012');
  if (n === 0) {
    // Ćerpič ispod otpalog maltera.
    for (const [x, y, s] of [[0.18, 0.4, 140], [0.68, 0.27, 100], [0.9, 0.5, 130], [0.45, 0.56, 90]] as const)
      rupa(g, r, x * w, y * h, s, '#e6c99c', (x0, y0, a, b) => {
        g.fillStyle = '#7a5230';
        g.fillRect(x0, y0, a, b);
        for (let q = 0; q < b; q += 27)
          for (let p = -54; p < a; p += 54) {
            g.fillStyle = r.iz(['#a5764a', '#94683f', '#b38556', '#8a5f38']);
            g.fillRect(x0 + p + ((q / 27) % 2 ? 27 : 0) + 2, y0 + q + 2, 50, 23);
          }
      });
    pukotine(g, w, h, r, 9, '#5a3416a0');
    crta(g, d - 3, w, 6, '#6d3a22');
  } else cilim(g, w, d - 34, 54, ['#8f2a1f', '#2b2622', '#ecd9ae', '#c0492c']);
  if (n >= 2) cilim(g, w, uY(h, 8.9), 46, ['#2b2622', '#8f2a1f', '#ecd9ae', '#c98b3a']);
  if (n >= 3) {
    // Utisnuti trouglovi po cijelom zidu.
    for (let y = uY(h, 7.6), red = 0; y < d - 70; y += 64, red++)
      for (let x = red % 2 ? 32 : 0; x <= w; x += 64) {
        g.strokeStyle = n === 4 ? '#c0862fb0' : '#9a6a3a70';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x - 13, y + 11);
        g.lineTo(x + 13, y + 11);
        g.lineTo(x, y - 11);
        g.closePath();
        g.stroke();
        g.fillStyle = n === 4 ? '#c0862f80' : '#9a6a3a4d';
        g.beginPath();
        g.arc(x, y + 3, 2.6, 0, 7);
        g.fill();
      }
    for (let x = 16; x < w; x += 128) {
      g.strokeStyle = '#5f2a18a0';
      g.lineWidth = 6;
      g.strokeRect(x, d + 48, 96, (h - d) * 0.72);
      g.strokeStyle = n === 4 ? '#e0b05aa0' : '#e6a87a50';
      g.lineWidth = 2;
      g.strokeRect(x + 6, d + 54, 84, (h - d) * 0.72 - 12);
    }
  }
  uglovi(g, w, h, n === 0 ? 0.5 : 0.34);
};

/** Neum: krečena bjelina i plave lajsne; so sve pomalo guli. */
const neum: CrtezMjesta = (g, w, h, r, n) => {
  g.fillStyle = n === 0 ? '#d9dbd2' : '#eceee7';
  g.fillRect(0, 0, w, h);
  // Potezi široke četke.
  for (let i = 0; i < 900; i++) {
    g.fillStyle = r.n() > 0.45 ? '#ffffff30' : '#8aa0a81a';
    g.fillRect(r.n() * w, r.n() * h, r.od(2, 7), r.od(40, 190));
  }
  mrlje(g, w, h, r, 160, '#ffffff14', '#7f98a00d');
  const d = uY(h, DONJI_ZID);
  // Obojene daske; ispod plave viri stara boja.
  const plava = n === 0 ? '#7fa3b2' : n < 3 ? '#5d99b8' : '#2f6f97';
  g.fillStyle = plava;
  g.fillRect(0, d, w, h - d);
  for (let x = 0; x < w; x += 32) {
    g.fillStyle = r.n() > 0.5 ? '#ffffff12' : '#0c2c3e12';
    g.fillRect(x, d, 32, h - d);
    g.fillStyle = '#0c2c3e70';
    g.fillRect(x, d, 2.4, h - d);
    g.fillStyle = '#ffffff3a';
    g.fillRect(x + 2.4, d, 1.8, h - d);
  }
  const oguljeno = n === 0 ? 150 : n === 1 ? 44 : 12;
  for (let i = 0; i < oguljeno; i++) {
    const x = r.n() * w;
    const y = d + r.n() ** 0.7 * (h - d);
    const q = r.od(4, n === 0 ? 30 : 13);
    g.fillStyle = r.iz(['#dcd3bd', '#c9bea3', '#e8e2d2']);
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.28;
      g.lineTo(x + Math.cos(a) * q * r.od(0.4, 1), y + Math.sin(a) * q * r.od(0.7, 1.7));
    }
    g.fill();
  }
  crta(g, d - 9, w, 20, n < 3 ? '#f7f6ef' : '#f4efe0');
  crta(g, d + 9, w, 3, '#1c3f58');
  crta(g, d - 26, w, 7, '#1f4d70');
  if (n === 0) {
    // Tragovi hrđe ispod klinova i so uz pod.
    for (let i = 0; i < 9; i++) {
      const x = r.n() * w;
      const y = r.od(0.08, 0.4) * h;
      const l = g.createLinearGradient(0, y, 0, y + 210);
      l.addColorStop(0, '#94562bb0');
      l.addColorStop(1, '#94562b00');
      g.fillStyle = l;
      g.beginPath();
      g.moveTo(x - 7, y);
      g.quadraticCurveTo(x - 14, y + 110, x - 3, y + 210);
      g.lineTo(x + 3, y + 210);
      g.quadraticCurveTo(x + 15, y + 100, x + 7, y);
      g.fill();
    }
    pukotine(g, w, h, r, 7, '#6d7a78a0');
  }
  if (n >= 2) {
    // Niz valova pod stropom.
    const y = uY(h, 8.3);
    crta(g, y - 30, w, 5, '#1f4d70');
    crta(g, y + 26, w, 5, '#1f4d70');
    const k = w / 20;
    g.lineWidth = 7;
    for (const [q, boja] of [[0, '#2f7ba3'], [9, '#8fc0d2']] as const) {
      g.strokeStyle = boja;
      g.beginPath();
      for (let i = 0; i <= 20; i++) {
        g.moveTo(i * k, y + 12 - q);
        g.bezierCurveTo(i * k + k * 0.3, y - 20 - q, i * k + k * 0.75, y - 18 - q, i * k + k * 0.72, y - 2 - q);
      }
      g.stroke();
    }
  }
  if (n >= 3)
    for (let x = 12; x < w; x += 128) {
      g.strokeStyle = '#123a5490';
      g.lineWidth = 5;
      g.strokeRect(x, d + 38, 104, (h - d) * 0.76);
      g.strokeStyle = n === 4 ? '#e2c47ab0' : '#d8ecf470';
      g.lineWidth = 2.4;
      g.strokeRect(x + 6, d + 44, 92, (h - d) * 0.76 - 12);
    }
  if (n === 4)
    // Zlatne tanke pruge gore, kao u salonu broda.
    for (let x = 0; x < w; x += 64) {
      g.fillStyle = '#cfae6460';
      g.fillRect(x + 30, uY(h, 7.6), 3, d - 40 - uY(h, 7.6));
    }
  uglovi(g, w, h, n === 0 ? 0.42 : 0.24);
};

/** Trebinje: klesani krečnjak u redovima nejednakih blokova. */
const trebinje: CrtezMjesta = (g, w, h, r, n) => {
  g.fillStyle = n === 0 ? '#8d7f68' : '#a3937a';
  g.fillRect(0, 0, w, h);
  const red = 64;
  for (let y = 0, k = 0; y < h; y += red, k++) {
    let x = -r.od(0, 90);
    while (x < w) {
      const b = r.od(84, 176);
      const boja = r.iz(n === 0 ? ['#b5a588', '#a99a7f', '#beaf93', '#a08f73'] : ['#d6c4a1', '#cdb994', '#dfcfae', '#c6b18b', '#d2bd98']);
      g.fillStyle = boja;
      g.fillRect(x + 2.5, y + 2.5, b - 5, red - 5);
      // Osvijetljena gornja i tamna donja ivica: svaki blok ima debljinu.
      g.fillStyle = '#fff6dc58';
      g.fillRect(x + 2.5, y + 2.5, b - 5, 3.4);
      g.fillStyle = '#4a34186a';
      g.fillRect(x + 2.5, y + red - 7, b - 5, 4.5);
      g.fillRect(x + b - 5.5, y + 2.5, 3, red - 5);
      // Tragovi dlijeta.
      for (let i = 0; i < 16; i++) {
        const px = x + r.od(8, b - 14);
        const py = y + r.od(9, red - 14);
        g.strokeStyle = r.n() > 0.5 ? '#fff3d240' : '#6a4f2a38';
        g.lineWidth = r.od(1, 2.4);
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + r.od(4, 13), py + r.od(4, 11));
        g.stroke();
      }
      x += b;
    }
  }
  mrlje(g, w, h, r, 260, '#fff4d80d', '#5a40200f');
  const d = uY(h, DONJI_ZID);
  // Stopa zida: krupniji kamen, malo tamniji, s ravnom klupčicom.
  const l = g.createLinearGradient(0, d, 0, h);
  l.addColorStop(0, '#6b52321a');
  l.addColorStop(1, '#4a361e70');
  g.fillStyle = l;
  g.fillRect(0, d, w, h - d);
  crta(g, d - 13, w, 22, n < 3 ? '#d9c8a4' : '#e8dcc0');
  crta(g, d - 13, w, 4, '#fff6dc90');
  crta(g, d + 8, w, 5, '#4a341880');
  if (n === 0) {
    // Mahovina u spojevima i trag vlage.
    for (let i = 0; i < 260; i++) {
      g.fillStyle = r.iz(['#5f6a2e55', '#4a5a2a50', '#7a7a3a45']);
      g.beginPath();
      g.ellipse(r.n() * w, Math.round(r.n() ** 0.6 * 16) * red + r.od(-4, 6), r.od(6, 26), r.od(2, 7), 0, 0, 7);
      g.fill();
    }
    pukotine(g, w, h, r, 8, '#4a3a22b0');
  }
  if (n >= 2) {
    // Uklesana loza: stabljika, listovi i grozdovi.
    const y = uY(h, 8.35);
    crta(g, y - 34, w, 68, '#dccba8');
    crta(g, y - 34, w, 4, '#fff6dcb0');
    crta(g, y + 31, w, 4, '#5a4020a0');
    const k = w / 8;
    for (const [q, boja, deb] of [[2.5, '#6a4e2ab0', 7], [0, n === 4 ? '#b98a3c' : '#bfa67c', 5]] as const) {
      g.strokeStyle = g.fillStyle = boja;
      g.lineWidth = deb;
      g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y + q + Math.sin((x / k) * Math.PI) * 13);
      g.stroke();
      for (let i = 0; i < 16; i++) {
        const x = (i + 0.5) * (k / 2);
        const s = i % 2 ? 1 : -1;
        if (i % 4 === 1)
          for (const [a, b] of [[-7, 0], [0, 0], [7, 0], [-3.5, 7], [3.5, 7], [0, 14]] as const) {
            g.beginPath();
            g.arc(x + a, y + q - 10 + b, 4.4, 0, 7);
            g.fill();
          }
        else {
          g.beginPath();
          g.moveTo(x, y + q - s * 2);
          g.quadraticCurveTo(x - 19, y + q - s * 12, x - 6, y + q - s * 24);
          g.quadraticCurveTo(x + 3, y + q - s * 17, x + 15, y + q - s * 25);
          g.quadraticCurveTo(x + 17, y + q - s * 10, x, y + q - s * 2);
          g.fill();
        }
      }
    }
  }
  if (n >= 3)
    for (let x = 0; x < w; x += 256) {
      // Plitki pilastri s tamnozelenim uloškom od serpentina.
      g.fillStyle = '#e4d6b8';
      g.fillRect(x + 8, uY(h, 7.5), 46, d - 14 - uY(h, 7.5));
      g.fillStyle = n === 4 ? '#3d5a44' : '#7f7a58';
      g.fillRect(x + 20, uY(h, 7.2), 22, d - 36 - uY(h, 7.2));
      g.fillStyle = '#5a40207a';
      g.fillRect(x + 51, uY(h, 7.5), 4, d - 14 - uY(h, 7.5));
    }
  uglovi(g, w, h, n === 0 ? 0.5 : 0.32);
};

/** Banja Luka: topla žuta fasadna boja i bijela štukatura. */
const banjaLuka: CrtezMjesta = (g, w, h, r, n) => {
  g.fillStyle = n === 0 ? '#c2a566' : '#dcae58';
  g.fillRect(0, 0, w, h);
  mrlje(g, w, h, r, 420, '#fff0c00e', '#7a4a1010');
  gleterica(g, w, h, r, 60, '#fff0c40e', '#8a5a180e');
  const d = uY(h, DONJI_ZID);
  if (n < 2) {
    // Svjetliji tragovi gdje su nekad visile slike.
    for (const [x, y, a, b] of [[0.08, 0.3, 0.16, 0.14], [0.38, 0.34, 0.1, 0.13], [0.62, 0.28, 0.18, 0.12]] as const) {
      g.fillStyle = '#f0cd8455';
      g.fillRect(x * w, y * h, a * w, b * h);
      g.strokeStyle = '#8a60204a';
      g.lineWidth = 4;
      g.strokeRect(x * w, y * h, a * w, b * h);
    }
  }
  // Riblja kost od kestena u donjem dijelu.
  if (n === 0) daske(g, w, h, r, d, '#8d5a34', '#5c351d', 64);
  else {
    g.fillStyle = '#4a2412';
    g.fillRect(0, d, w, h - d);
    const L = 74;
    const S = 18.29;
    g.save();
    g.beginPath();
    g.rect(0, d, w, h - d);
    g.clip();
    // Stubac je širok 2 · L · cos 45°, a u sliku ih stane tačno deset, da se rubovi poklope.
    const st = w / 10;
    for (let c = 0; c < 10; c++)
      for (const s of [-1, 1])
        for (let y = d - st; y < h + st; y += S * Math.SQRT2) {
          g.save();
          g.translate(c * st + st / 2, y);
          g.transform(s, 0, 0, 1, 0, 0);
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(st / 2, -st / 2);
          g.lineTo(st / 2, -st / 2 + S * Math.SQRT2 - 2);
          g.lineTo(0, S * Math.SQRT2 - 2);
          g.closePath();
          g.fillStyle = r.iz(s < 0 ? ['#8a4a26', '#7d4122', '#94522b', '#743a1d'] : ['#a35c31', '#9a5630', '#ad6637', '#8f4e2a']);
          g.fill();
          g.strokeStyle = '#e6a86a26';
          g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(3, 3);
          g.lineTo(L * 0.66, 3 - L * 0.66);
          g.stroke();
          g.restore();
        }
    g.restore();
  }
  crta(g, d - 12, w, 24, n === 0 ? '#d5cbb2' : '#f4eede');
  crta(g, d - 12, w, 4, '#ffffffb0');
  crta(g, d + 9, w, 4, '#6a4a1c90');
  if (n === 0) pukotine(g, w, h, r, 9, '#6d5020a0');
  if (n >= 2) {
    // Bijeli profilisani okviri.
    const y0 = uY(h, 7.7);
    for (let x = 14; x < w; x += 256) {
      for (const [q, boja, deb] of [[3, '#8a5c1a60', 9], [0, '#f6f0e0', 8], [-2, '#ffffff', 2.5]] as const) {
        g.strokeStyle = boja;
        g.lineWidth = deb;
        g.strokeRect(x + q, y0 + q, 226, d - 34 - y0);
      }
      if (n < 3) continue;
      for (const [px, py] of [[x, y0], [x + 226, y0], [x, d - 34], [x + 226, d - 34]] as const) {
        for (const [q, boja] of [[2.5, '#8a5c1a70'], [0, n === 4 ? '#e6bf62' : '#fbf6ea']] as const) {
          g.fillStyle = boja;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * 6.28;
            g.beginPath();
            g.ellipse(px + q + Math.cos(a) * 9, py + q + Math.sin(a) * 9, 8, 4.4, a, 0, 7);
            g.fill();
          }
        }
        g.fillStyle = '#b5862f';
        g.beginPath();
        g.arc(px, py, 4, 0, 7);
        g.fill();
      }
    }
    // Vijenac sa zupcima pod stropom.
    const v = uY(h, 8.6);
    crta(g, v - 24, w, 52, '#f3ecda');
    crta(g, v + 26, w, 5, '#7a521a80');
    for (let x = 0; x < w; x += 32) {
      g.fillStyle = '#c9b98e';
      g.fillRect(x + 20, v + 2, 12, 20);
    }
    crta(g, v - 24, w, 5, n === 4 ? '#e0b85e' : '#ffffff');
  }
  uglovi(g, w, h, n === 0 ? 0.46 : 0.3);
};

/** Osmokraka zvijezda od dva kvadrata. */
const zvijezda = (g: G, x: number, y: number, v: number, boja: string, jezgro: string) => {
  g.fillStyle = boja;
  for (const a of [0, Math.PI / 4]) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillRect(-v, -v, v * 2, v * 2);
    g.restore();
  }
  g.fillStyle = jezgro;
  g.beginPath();
  g.arc(x, y, v * 0.55, 0, 7);
  g.fill();
};

/** Sarajevo: vodoravne pruge kao na Vijećnici i pojasevi zvijezda. */
const sarajevo: CrtezMjesta = (g, w, h, r, n) => {
  const pruga = 85.333;
  for (let y = 0, k = 0; y < h; y += pruga, k++) {
    g.fillStyle = n === 0 ? (k % 2 ? '#b99a6c' : '#a5714f') : k % 2 ? '#e0bd82' : '#c17f58';
    g.fillRect(0, y, w, pruga + 1);
  }
  mrlje(g, w, h, r, 460, '#fff2d010', '#4a1c0c0e');
  // Spojevi kamenih ploča.
  g.fillStyle = '#5a2c164d';
  for (let y = 0, k = 0; y < h; y += pruga, k++) {
    g.fillRect(0, y, w, 2.4);
    for (let x = k % 2 ? 0 : 85; x < w; x += 170.667) g.fillRect(x, y, 2.4, pruga);
  }
  const d = uY(h, DONJI_ZID);
  if (n === 0) {
    g.fillStyle = '#6d5a48';
    g.fillRect(0, d, w, h - d);
    gleterica(g, w, h, r, 60, '#ffffff0c', '#2a120812');
    for (const [x, y, s] of [[0.2, 0.42, 130], [0.7, 0.26, 95], [0.88, 0.52, 110]] as const)
      rupa(g, r, x * w, y * h, s, '#d8c39c', (x0, y0, a, b) => {
        g.fillStyle = '#6a5645';
        g.fillRect(x0, y0, a, b);
        for (let q = 0; q < b; q += 20)
          for (let p = -46; p < a; p += 46) {
            g.fillStyle = r.iz(['#96573a', '#84492f', '#a56445']);
            g.fillRect(x0 + p + ((q / 20) % 2 ? 23 : 0) + 1.5, y0 + q + 1.5, 43, 17);
          }
      });
    pukotine(g, w, h, r, 8, '#4a2c1aa0');
  } else {
    // Mermerna stopa: krem ploče s venama u tamnom okviru.
    g.fillStyle = '#53302a';
    g.fillRect(0, d, w, h - d);
    for (let x = 0; x < w; x += 128) {
      g.save();
      g.beginPath();
      g.rect(x + 11, d + 38, 106, h - d - 60);
      g.clip();
      g.fillStyle = n < 3 ? '#d8cbb4' : '#e8dfcf';
      g.fillRect(x, d, 128, h - d);
      for (let i = 0; i < 9; i++) {
        g.strokeStyle = r.iz(['#8a7a6460', '#a8947a70', '#6d5f5048']);
        g.lineWidth = r.od(1, 3.4);
        let px = x + r.od(-10, 130);
        let py = d + r.od(20, 120);
        g.beginPath();
        g.moveTo(px, py);
        for (let k = 0; k < 6; k++) g.lineTo((px += r.od(-12, 34)), (py += r.od(18, 62)));
        g.stroke();
      }
      g.restore();
      g.strokeStyle = '#e8d6b080';
      g.lineWidth = 2;
      g.strokeRect(x + 11, d + 38, 106, h - d - 60);
    }
  }
  if (n >= 1) {
    crta(g, d - 28, w, 54, '#2f4a5c');
    for (let i = 0; i < 16; i++) {
      zvijezda(g, (i + 0.5) * (w / 16), d - 1, 12, i % 2 ? '#d9a94b' : '#c9543a', '#f2e6c8');
      g.fillStyle = '#7fa0a8';
      g.beginPath();
      g.arc(i * (w / 16), d - 1, 4.6, 0, 7);
      g.fill();
    }
    for (const y of [d - 28, d + 22]) crta(g, y, w, 5, '#d9b469');
  }
  if (n >= 2) {
    // Pojas pod stropom: isprepletene trake i zvijezde.
    const y = uY(h, 8.35);
    crta(g, y - 40, w, 80, '#7a2f28');
    const k = w / 12;
    for (const s of [1, -1]) {
      g.strokeStyle = s > 0 ? '#e2c07a' : '#3f6a72';
      g.lineWidth = 6;
      g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.cos((x / k) * Math.PI) * 24 * s);
      g.stroke();
    }
    for (let i = 0; i < 12; i++) zvijezda(g, (i + 0.5) * k, y, 9.5, '#f2e6c8', '#a8392c');
    for (const q of [y - 40, y + 35]) crta(g, q, w, 5, '#e2c07a');
  }
  if (n >= 3)
    // Šablon zvijezda preko pruga.
    for (let y = uY(h, 7.2), red = 0; y < d - 56; y += 85.333, red++)
      for (let x = red % 2 ? 42.667 : 0; x <= w; x += 85.333) zvijezda(g, x, y, 7.5, n === 4 ? '#e6c06cc0' : '#8f4a34a0', '#5a2418a0');
  uglovi(g, w, h, n === 0 ? 0.5 : 0.28);
};

const MJESTA: Readonly<Record<Exclude<MjestoId, 'vares'>, CrtezMjesta>> = { visoko, neum, trebinje, 'banja-luka': banjaLuka, sarajevo };

/** Slika zida za prostoriju u tom mjestu i na tom stepenu. */
export function crtajZid(mjesto: MjestoId, stil: Stil, g: G, w: number, h: number, r: Niz) {
  if (mjesto === 'vares') VARES[stil](g, w, h, r);
  else MJESTA[mjesto](g, w, h, r, nivoStila(stil));
}
