// Crta pozadinu nove početne (Trebević, mahala, čaršija i žičara) i upisuje je u skicu
// mockups/pocetna.html, između oznaka SCENA i ZICARA. Plan: docs/plan-pocetna.md §3.
// Pokretanje iz korijena repoa: node scripts/scena-pocetna.mjs
// Isti seed = ista slika. Boje su CSS varijable u skici (noć i jutro), ovdje su samo oblici.
import { readFileSync, writeFileSync } from 'node:fs';

const SKICA = 'mockups/pocetna.html';

// ---------- pomoćno ----------
let seed = 20261224;
const R = () => ((seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0), ((seed ^ (seed >>> 14)) >>> 0) / 4294967296);
const rnd = (a, b) => a + R() * (b - a);
const f = (n) => String(Math.round(n * 10) / 10);
const W = 1600, H = 230, TLO = 176;
const kriva = (pts) => (x) => {
  let i = 0;
  while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
  const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
  const t = Math.min(Math.max((x - x0) / (x1 - x0), 0), 1);
  return y0 + (y1 - y0) * (t * t * (3 - 2 * t));
};
const greben = (fn, korak, sum) => {
  let d = `M0 ${H}V${f(fn(0))}`;
  for (let x = korak; x <= W; x += korak) d += `L${x} ${f(fn(x) + rnd(-sum, sum))}`;
  return d + `V${H}Z`;
};

// ---------- planine ----------
const daleke = kriva([[0, 84], [140, 66], [300, 90], [470, 70], [620, 94], [760, 76], [900, 92], [1040, 66], [1180, 80], [1330, 58], [1480, 82], [1600, 68]]);
const trebevic = kriva([[0, 112], [180, 92], [330, 100], [500, 132], [640, 142], [780, 130], [900, 108], [1020, 86], [1135, 62], [1220, 52], [1330, 68], [1460, 94], [1600, 104]]);
const mahala = kriva([[0, 118], [240, 120], [420, 128], [580, 140], [720, 157], [800, 164], [890, 157], [1000, 144], [1130, 134], [1300, 126], [1600, 118]]);

// borovi po grebenu Trebevića (rjeđe prema dolini)
let borovi = '';
for (let x = 880; x < 1560; x += rnd(5, 13)) {
  const h = rnd(5, 10), y = trebevic(x) + 2;
  if (x > 1118 && x < 1156) continue; // gornja stanica
  borovi += `M${f(x - h * 0.3)} ${f(y)}l${f(h * 0.3)}-${f(h)} ${f(h * 0.3)} ${f(h)}z`;
}
for (let x = 60; x < 330; x += rnd(7, 16)) {
  const h = rnd(4, 8), y = trebevic(x) + 2;
  borovi += `M${f(x - h * 0.3)} ${f(y)}l${f(h * 0.3)}-${f(h)} ${f(h * 0.3)} ${f(h)}z`;
}

// kućice po padinama + svjetla noću
let mz = '', mk = '', mk2 = '', mp = '';
const zauzeto = [];
for (let i = 0; i < 520 && zauzeto.length < 150; i++) {
  const x = Math.round(rnd(4, W - 14)), gore = mahala(x) + 3;
  const y = Math.round(gore + rnd(0, 1) ** 1.3 * (TLO - 18 - gore));
  if (y > 160 || zauzeto.some(([a, b]) => Math.abs(a - x) < 12 && Math.abs(b - y) < 9)) continue;
  zauzeto.push([x, y]);
  const w = Math.round(rnd(7, 10));
  mz += `M${x} ${y}h${w}v6h-${w}z`;
  const krov = `M${x - 1} ${y}l2-4h${w - 2}l2 4z`;
  if (R() < 0.6) mk += krov; else mk2 += krov;
  if (R() < 0.8) mp += `M${x + 2} ${y + 3}h0`;
  if (R() < 0.45) mp += `M${x + w - 2} ${y + 3}h0`;
}
let svjetla = '';
for (let i = 0; i < 90; i++) {
  const x = rnd(0, W), g = trebevic(x), m = mahala(x);
  if (m - g < 12) continue;
  svjetla += `M${f(x)} ${f(m - (m - g) * rnd(0.05, 0.6) ** 1.4)}h0`;
}

// zvijezde (bez dijela iza imena na telefonu)
let zv1 = '', zv2 = '';
for (let i = 0; i < 130; i++) {
  const x = rnd(0, W), y = rnd(4, 84);
  if (y > daleke(x) - 6 || (x > 620 && x < 880 && y > 8 && y < 64) || Math.hypot(x - 703, y - 76) < 20) continue;
  if (R() < 0.3) zv1 += `M${f(x)} ${f(y)}h0`; else zv2 += `M${f(x)} ${f(y)}h0`;
}

// ---------- čaršija ispred ----------
const znamenitosti = [[634, 692], [728, 748], [768, 852], [874, 914], [1036, 1114]]; // prazno mjesto u redu kuća
let z1 = '', z2 = '', k1 = '', k2 = '', dim = '', pr = '', prT = '';
for (let x = -6; x < W; ) {
  const w = Math.round(rnd(22, 34));
  const u = znamenitosti.find(([a, b]) => x + w > a && x < b);
  const h = Math.round(u ? rnd(11, 14) : rnd(15, 23)), y = TLO - h, kh = Math.round(rnd(7, 10));
  if (R() < 0.5) z1 += `M${x} ${y}h${w}v${h + 4}h-${w}z`; else z2 += `M${x} ${y}h${w}v${h + 4}h-${w}z`;
  const krov = `M${x - 2} ${y + 1}l${Math.round(w * 0.24)}-${kh}h${w + 4 - 2 * Math.round(w * 0.24)}l${Math.round(w * 0.24)} ${kh}z`;
  if (R() < 0.55) k1 += krov; else k2 += krov;
  if (!u && R() < 0.4) dim += `M${x + Math.round(w * 0.62)} ${y - kh - 3}h3v6h-3z`;
  const n = Math.max(2, Math.floor((w - 6) / 8)), raz = (w - n * 4) / (n + 1);
  for (let i = 0; i < n; i++) {
    const p = `M${f(x + raz + i * (4 + raz))} ${y + 4}h4v5h-4z`;
    if (R() < 0.62) pr += p; else prT += p;
  }
  x += w + (R() < 0.2 ? 3 : 0);
}

const G = TLO;
const sjena = (d) => `<path d="${d}" fill="#000" opacity=".16"/>`;
const katedrala = `<g transform="translate(663 ${G})">
<path d="M-24 0V-46h12V0zM12 0V-46h12V0zM-12 0V-34h24V0z" fill="var(--kam)"/>
<path d="M-26-46-18-66-10-46zM10-46 18-66 26-46zM-13-34 0-46 13-34z" fill="var(--kup2)"/>
<path d="M-18-66v-5M-20-69h4M18-66v-5M16-69h4" stroke="var(--kup2)" stroke-width="1.2"/>
${sjena('M-18 0V-46h6V0zM18 0V-46h6V0z')}
<circle cx="0" cy="-26" r="4" fill="var(--proz)"/><path d="M-20-38h4v7h-4zM16-38h4v7h-4z" fill="var(--proz)"/></g>`;
const sahat = `<g transform="translate(738 ${G})">
<path d="M-7 0V-60H7V0z" fill="var(--kam)"/><path d="M-6-60v-9H6v9z" fill="var(--kam2)"/>
<path d="M-8.500-59h17v-2.500h-17z" fill="var(--kam2)"/><path d="M-8-69 0-79 8-69z" fill="var(--kup)"/><path d="M0-79v-5" stroke="var(--kup)" stroke-width="1.400"/>
${sjena('M1 0V-69h6V0z')}
<circle cx="0" cy="-51" r="4.800" fill="var(--sat)"/><path d="M0-54v3l2 1.400" stroke="#3a2a20" stroke-width="1" fill="none" stroke-linecap="round"/>
<path d="M-3.500-67h2.500v5h-2.500zM1-67h2.500v5H1z" fill="var(--proz)"/><path d="M-1.200-38h2.400v6h-2.400zM-1.200-24h2.400v6h-2.400z" fill="#000" opacity=".3"/></g>`;
const dzamija = `<g transform="translate(806 ${G})">
<path d="M-32 0V-22h64V0z" fill="var(--kam)"/><path d="M-19-22v-8h38v8z" fill="var(--kam2)"/>
<path d="M-19-30a19 18 0 0 1 38 0z" fill="var(--kup)"/><path d="M-34-22a10 9 0 0 1 20 0zM14-22a10 9 0 0 1 20 0z" fill="var(--kup)"/>
<path d="M0-48v-6" stroke="var(--kup)" stroke-width="1.600"/><path d="M7-46a19 18 0 0 1 12 16H9z" fill="#000" opacity=".14"/>
<path d="M-14-28h3v4h-3zM-6-28h3v4h-3zM3-28h3v4H3zM11-28h3v4h-3z" fill="var(--proz)"/>
<g transform="translate(40 0)"><path d="M-3 0V-58h6V0zM-2.200-61v-13h4.400v13z" fill="var(--kam)"/><path d="M-4.600-58h9.200l-1.200-3.500h-6.800z" fill="var(--kam2)"/>
<path d="M-3-74 0-90 3-74z" fill="var(--kup)"/><path d="M0-90v-4" stroke="var(--kup)" stroke-width="1.200"/>${sjena('M.4 0V-74h1.800v13l.8 3V0z')}
<path d="M-4.200-62.500h8.400" stroke="var(--proz)" stroke-width="1.200" stroke-dasharray="1.200 1"/></g></g>`;
const sebilj = `<g transform="translate(894 ${G})">
<path d="M-13 0V-6h26v6zM-15 0v-2.500h30V0z" fill="var(--kam)"/><path d="M-11-6V-21h22v15z" fill="var(--drvo)"/>
<path d="M-8-18h4v10h-4zM-2-18h4v10h-4zM4-18h4v10H4z" fill="var(--sebp)"/><path d="M-6-18v10M0-18v10M6-18v10M-11-13h22" stroke="var(--drvo)" stroke-width=".8"/>
<path d="M-19-20 -11-26h22l8 6z" fill="var(--drvo2)"/><path d="M-11-26c0-9 7-12 11-15 4 3 11 6 11 15z" fill="var(--kup)"/><path d="M0-40v-7" stroke="var(--kup)" stroke-width="1.500"/>
${sjena('M3-37c4 2 8 5 8 11H5zM5-6V-21h6v15z')}</g>`;
const vijecnica = `<g transform="translate(1075 ${G})">
<path d="M-38 0V-30h76V0z" fill="var(--vij)"/><path d="M-38-8h76M-38-16h76M-38-24h76" stroke="var(--vij2)" stroke-width="2.600"/>
<path d="M-13 0V-38h26V0z" fill="var(--vij)"/><path d="M-13-34h26M-13-26h26" stroke="var(--vij2)" stroke-width="2.600"/>
<path d="M-40-30h27v-3h-27zM13-30h27v-3H13zM-15-38h30v-3h-30z" fill="var(--kam2)"/>
<path d="M-11-41a11 10 0 0 1 22 0z" fill="var(--kup)"/><path d="M0-51v-6" stroke="var(--kup)" stroke-width="1.400"/>
<path d="M-9 0v-14a3 3 0 0 1 6 0V0zM3 0v-14a3 3 0 0 1 6 0V0zM-3-24a3 3 0 0 1 6 0v6h-6zM-33-18a2.500 2.500 0 0 1 5 0v7h-5zM-24-18a2.500 2.500 0 0 1 5 0v7h-5zM19-18a2.500 2.500 0 0 1 5 0v7h-5zM28-18a2.500 2.500 0 0 1 5 0v7h-5z" fill="var(--proz)"/></g>`;
const toranj = `<g transform="translate(300 ${f(trebevic(300) + 3)})"><path d="M-2 0-.8-34H.8L2 0z" fill="var(--stub)"/><path d="M-3-20h6v3h-6z" fill="var(--stub)"/><circle cy="-35" r="1.600" fill="#ff5a4d"/></g>`;

// ---------- žičara: tri raspona s blagim ugibom ----------
const A = [505, 141], B = [1135, 58], RASPONA = 3, KORAKA = 5, UGIB = 5;
const linija = (t) => {
  const s = (t * RASPONA) % 1 || 0, y = A[1] + (B[1] - A[1]) * t;
  return [A[0] + (B[0] - A[0]) * t, y + UGIB * 4 * s * (1 - s)];
};
const n = RASPONA * KORAKA;
const tacke = Array.from({ length: n + 1 }, (_, i) => linija(i / n));
const uze = (dy) => 'M' + tacke.map(([x, y]) => `${f(x)} ${f(y + dy)}`).join('L');
const TRAJE = 120; // sekundi od jedne stanice do druge
const keyframes = `.kabine i{animation-duration:${TRAJE}s}\n@keyframes zicara{${tacke.map(([x, y], i) => `${f((100 * i) / n)}%{transform:translate(${f(x)}px,${f(y)}px)}`).join('')}}`;
let stubovi = '';
for (let i = 1; i < RASPONA; i++) {
  const [x, y] = linija(i / RASPONA), dno = trebevic(x) + 6;
  stubovi += `<path d="M${f(x - 2.4)} ${f(dno)}L${f(x)} ${f(y - 1)}l2.400 ${f(dno - y + 1)}M${f(x - 5)} ${f(y)}h10" stroke="var(--stub)" stroke-width="1.500" fill="none"/>`;
}
const stanica = ([x, y], s) => `<g transform="translate(${x} ${y})"><path d="M${-13 * s} ${16 * s}V${-4 * s}h${26 * s}V${16 * s}z" fill="var(--kam)"/><path d="M${-16 * s} ${-3 * s}L${-10 * s} ${-9 * s}h${20 * s}l${6 * s} ${6 * s}z" fill="var(--k2)"/><path d="M${-8 * s} ${3 * s}h${16 * s}v${5 * s}h${-16 * s}z" fill="var(--proz)"/></g>`;
const kabina = '<svg width="14" height="17" viewBox="-7 0 14 17"><path d="M0 0v6" stroke="var(--stub)" stroke-width="1.200"/><rect x="-5.500" y="5.500" width="11" height="9.500" rx="3" fill="var(--kab)"/><rect x="-4" y="7.300" width="8" height="3.700" rx="1.100" fill="var(--kabp)"/></svg>';
const kabine = (broj, klasa) => Array.from({ length: broj }, (_, i) => `<i class="${klasa}" style="animation-delay:${f(-TRAJE * ((i + 0.42) / broj))}s">${kabina}</i>`).join('');

const cist = (s) => s.replace(/(\.\d*?[1-9])0+(?=\D)/g, '$1').replace(/\n/g, '');
const svg = (s) => cist(`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${s}</svg>`);
const scena = `<div class="scena" aria-hidden="true"><div class="scena-in">${svg(`
<defs><radialGradient id="sjaj"><stop offset="0" stop-color="var(--sjaj)" stop-opacity=".55"/><stop offset="1" stop-color="var(--sjaj)" stop-opacity="0"/></radialGradient></defs>
<g class="noc"><g stroke="#fff" stroke-linecap="round"><path d="${zv2}" stroke-width="1.100" opacity=".45"/><path d="${zv1}" stroke-width="1.800" opacity=".85"/></g><circle cx="703" cy="76" r="34" fill="url(#sjaj)"/><circle cx="703" cy="76" r="9.500" fill="#fdeec4"/><path d="M699 72a1.900 1.900 0 1 0 .1 0zM705.500 77a1.400 1.400 0 1 0 .1 0z" fill="#d9c692"/></g>
<g class="dan"><circle cx="703" cy="76" r="46" fill="url(#sjaj)"/><circle cx="703" cy="76" r="11" fill="#ffcf66"/><path d="M556 40a7 7 0 0 1 7-7 11 11 0 0 1 21-3 8 8 0 0 1 12 10zM1300 34a6 6 0 0 1 6-6 10 10 0 0 1 19-2 7 7 0 0 1 10 8zM250 40a6 6 0 0 1 6-6 10 10 0 0 1 19-2 7 7 0 0 1 10 8z" fill="#fff" opacity=".8"/></g>
<path d="${greben(daleke, 20, 3)}" fill="var(--p1)"/>
<path d="${borovi}" fill="var(--p2)"/><path d="${greben(trebevic, 14, 1.2)}" fill="var(--p2)"/>${toranj}
<path class="noc" d="${svjetla}" stroke="var(--proz)" stroke-width="1.500" stroke-linecap="round" opacity=".6"/>
<path d="${greben(mahala, 16, 0.8)}" fill="var(--p3)"/>
<path d="${mz}" fill="var(--z2)"/><path d="${mk}" fill="var(--k1)"/><path d="${mk2}" fill="var(--k2)"/><path d="${mp}" stroke="var(--proz)" stroke-width="2" stroke-linecap="round"/>
${stubovi}<path d="${uze(0)}${uze(5)}" stroke="var(--uze)" stroke-width=".9" fill="none"/>`)}<div class="kabine">${kabine(3, 'gore')}${kabine(2, 'dole')}</div>${svg(`
<defs><linearGradient id="magla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--magla)" stop-opacity="0"/><stop offset=".7" stop-color="var(--magla)" stop-opacity=".55"/><stop offset="1" stop-color="var(--magla)" stop-opacity=".2"/></linearGradient></defs>
${stanica([A[0], A[1] + 6], 1)}${stanica([B[0], B[1] + 4], 0.8)}
<rect y="118" width="${W}" height="60" fill="url(#magla)"/>
${katedrala}${sahat}${dzamija}${vijecnica}
<path d="${dim}" fill="var(--kam2)"/><path d="${z1}" fill="var(--z1)"/><path d="${z2}" fill="var(--z2)"/><path d="${k1}" fill="var(--k1)"/><path d="${k2}" fill="var(--k2)"/><path d="${prT}" fill="#000" opacity=".28"/><path d="${pr}" fill="var(--proz)"/>
${sebilj}<rect y="${TLO}" width="${W}" height="${H - TLO}" fill="var(--tlo)"/>`)}</div></div>`;

let html = readFileSync(SKICA, 'utf8');
const umetni = (ime, sadrzaj) => {
  const re = new RegExp(`(${ime} početak[^\\n]*\\n)[\\s\\S]*?((?:/\\*|<!--) ${ime} kraj)`);
  if (!re.test(html)) throw new Error(`${SKICA}: nema oznake ${ime}`);
  html = html.replace(re, (_, a, b) => `${a}${sadrzaj}\n${b}`);
};
umetni('SCENA', scena);
umetni('ZICARA', cist(keyframes).replace('s}@', 's}\n@'));
writeFileSync(SKICA, html);
console.log(`scena ${(scena.length / 1024).toFixed(1)} KB, skica ${(html.length / 1024).toFixed(0)} KB`);
