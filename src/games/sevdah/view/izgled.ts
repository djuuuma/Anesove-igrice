/** Boje, ruža i listić: sve što se veze, i na traci i na peškiru, crta se odavde. */
export const BOJE = {
  damast: '#8c1535', krem: '#ffe9da', zlato: '#ffc65c', safran: '#ffb02e',
  traka: '#ffcdb9', sjaj: '#ffe4d6', svila: '#fff4ec', bod: '#d6506d',
  vezena: '#ffd9c9', pusta: '#b0405a', loza: '#22806d', list: '#2f9d86', zila: '#1c6b5b',
} as const;
export const NASLOV = "'Sevdah Naslov', serif";
export const TEKST = "'Alegreya Sevdah', sans-serif";

export const mirno = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
export const omjer = () => Math.min(2, window.devicePixelRatio || 1);
export const izmedju = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

type Platno = CanvasRenderingContext2D;
export type BojeRuze = readonly [string, string, string, string];
export const RUZE: readonly { boje: BojeRuze; r: number }[] = [
  { boje: ['#ff9db0', '#ffb9c4', '#ffd3d6', '#d9446a'], r: 21 },
  { boje: ['#fff0e4', '#ffe0d0', '#fff8f0', '#f0a08a'], r: 18 },
  { boje: ['#ffb02e', '#ffc65c', '#ffdb8c', '#d9780c'], r: 16 },
];
/** Na bijelom platnu blijede ruže se ne vide, pa peškir ima svoje. */
export const RUZE_PLATNA: readonly { boje: BojeRuze; r: number }[] = [
  { boje: ['#c21f47', '#d83c5f', '#e8637f', '#8a0f2f'], r: 21 },
  { boje: ['#e8879a', '#f0a0af', '#f6bcc6', '#c04a66'], r: 18 },
  { boje: ['#f2a11f', '#f7b64a', '#fbcd7c', '#c46f08'], r: 16 },
];

export function krug(x: Platno, a: number, b: number, r: number, boja: string) {
  x.fillStyle = boja;
  x.beginPath();
  x.arc(a, b, r, 0, Math.PI * 2);
  x.fill();
}

export function ruza(x: Platno, a: number, b: number, r: number, [t1, t2, t3, t4]: BojeRuze) {
  for (let i = 0; i < 6; i++) { const u = (i * Math.PI) / 3 + 0.3; krug(x, a + Math.cos(u) * r * 0.56, b + Math.sin(u) * r * 0.56, r * 0.44, i % 2 ? t1 : t2); }
  for (let i = 0; i < 5; i++) { const u = (i * Math.PI) / 2.5 + 0.9; krug(x, a + Math.cos(u) * r * 0.33, b + Math.sin(u) * r * 0.33, r * 0.33, i % 2 ? t2 : t3); }
  krug(x, a, b, r * 0.32, t1);
  x.strokeStyle = t4;
  x.lineCap = 'round';
  x.lineWidth = r * 0.075;
  for (const [q, s, e] of [[0.23, 0.4, 3.4], [0.23, 3.7, 6.2], [0.11, 1.8, 6]] as const) {
    x.beginPath();
    x.arc(a, b, r * q, s, e);
    x.stroke();
  }
}

export function listic(x: Platno, a: number, b: number, d: number, ugao: number, boja: string = BOJE.list, zila: string = BOJE.zila) {
  if (d < 0.5) return;
  x.save();
  x.translate(a, b);
  x.rotate(ugao);
  x.fillStyle = boja;
  x.beginPath();
  x.moveTo(0, 0);
  x.quadraticCurveTo(d * 0.45, -d * 0.42, d, 0);
  x.quadraticCurveTo(d * 0.45, d * 0.42, 0, 0);
  x.fill();
  x.strokeStyle = zila;
  x.lineWidth = Math.max(0.8, d * 0.05);
  x.beginPath();
  x.moveTo(d * 0.1, 0);
  x.lineTo(d * 0.8, 0);
  x.stroke();
  x.restore();
}

/** Platno u jedinicama stranice, oštro na ekranu telefona. */
export function platno(w: number, h: number, k = omjer(), el = document.createElement('canvas')): [HTMLCanvasElement, Platno] {
  el.width = Math.ceil(w * k);
  el.height = Math.ceil(h * k);
  const x = el.getContext('2d')!;
  x.scale(k, k);
  return [el, x];
}

export interface Pecat { slika: HTMLCanvasElement; r: number }
/** Ruže unaprijed nacrtane, sa sjenom. */
export const pecati = (ruze = RUZE, sjena = 'rgba(70, 6, 26, .35)'): Pecat[] =>
  ruze.map(({ boje, r }) => {
    const [slika, x] = platno(r * 2 + 6, r * 2 + 6);
    krug(x, r + 4, r + 5, r * 0.92, sjena);
    ruza(x, r + 3, r + 3, r, boje);
    return { slika, r: r + 3 };
  });
export const utisni = (x: Platno, p: Pecat, a: number, b: number, k = 1) => x.drawImage(p.slika, a - p.r * k, b - p.r * k, p.r * 2 * k, p.r * 2 * k);

/** Damast: krupne ruže u dva bliska tona. Crta se jednom i stoji ispod svega. */
export function damast(el: HTMLCanvasElement, w: number, h: number) {
  const [, x] = platno(w, h, omjer(), el), ton: BojeRuze = ['#97193c', '#92173a', '#9d1d42', '#84122f'];
  x.fillStyle = BOJE.damast;
  x.fillRect(0, 0, w, h);
  const razmak = Math.max(1, Math.round(w / 430));
  for (let k = 0; k < razmak; k++) {
    const dx = (k * w) / razmak, s = w / razmak;
    for (const [a, b, r] of [[0.98, 0.2, 128], [0.02, 0.52, 150], [0.96, 0.9, 140]] as const) {
      const cx = dx + s * a, cy = h * b;
      for (let i = 0; i < 7; i++) {
        const u = i * 0.9 + 0.4;
        listic(x, cx + Math.cos(u) * r * 0.8, cy + Math.sin(u) * r * 0.8, r * 0.85, u + (i % 2 ? 0.35 : -0.35), i % 2 ? '#841230' : '#951a3b', BOJE.damast);
      }
      ruza(x, cx, cy, r, ton);
    }
  }
}

export const broj = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
export const cist = (t: string) => t.replace(/[&<>"]/g, (z) => `&#${z.charCodeAt(0)};`);
const crtez = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const IKONE = {
  nazad: crtez('M19 12H5M11 6l-6 6 6 6'),
  stani: crtez('M9 6v12M15 6v12'),
};
