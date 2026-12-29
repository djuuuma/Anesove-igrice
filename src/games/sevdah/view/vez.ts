/** Otpjevana pjesma kao vez: vodoravno je vrijeme, uspravno visina glasa. */
import { visina, type Fraza, type Izvedba } from '../logic/pjesma';
import { BOJE, izmedju, listic, NASLOV, pecati, platno, RUZE, RUZE_PLATNA, utisni, type Pecat } from './izgled';

interface Osnova { x: CanvasRenderingContext2D; ruze: Pecat[]; mala: number }
/** Gdje je na slici trenutak pjesme i da li je procvjetao. */
interface Red { od: number; do: number; X(t: number): number; Y(t: number): number; dobro(t: number): boolean; debljina: number; boje: { traka: string | null; loza: string; pusto: string } }

function red({ x, ruze, mala }: Osnova, r: Red, listovi: number, cvjetovi: readonly number[]) {
  const korak = (r.do - r.od) / 260;
  x.lineCap = x.lineJoin = 'round';
  const crtaj = (dobro: boolean, boja: string, w: number, isprekidano = false) => {
    x.strokeStyle = boja;
    x.lineWidth = w;
    x.setLineDash(isprekidano ? [3, 6] : []);
    x.beginPath();
    let pise = false;
    for (let t = r.od; t <= r.do; t += korak) {
      if (r.dobro(t) !== dobro) { pise = false; continue; }
      if (pise) x.lineTo(r.X(t), r.Y(t));
      else x.moveTo(r.X(t), r.Y(t));
      pise = true;
    }
    x.stroke();
    x.setLineDash([]);
  };
  crtaj(false, r.boje.pusto, r.boje.traka ? r.debljina * 0.5 : 2, !r.boje.traka);
  if (r.boje.traka) crtaj(true, r.boje.traka, r.debljina);
  crtaj(true, r.boje.loza, 3);
  for (let j = 1; j < listovi; j++) {
    const t = r.od + ((r.do - r.od) * j) / listovi;
    if (r.dobro(t)) listic(x, r.X(t), r.Y(t), 11, j % 2 ? -1 : 2);
  }
  cvjetovi.forEach((t, j) => { if (r.dobro(t)) utisni(x, ruze[j % 3]!, r.X(t), r.Y(t), mala); });
}

const krivaU = (iz: Izvedba, t: number) => {
  let f: Fraza = iz.fraze[0]!;
  for (const q of iz.fraze) if (q.od <= t + 1e-6) f = q;
  return visina(f, izmedju(t, f.od, f.do - 1e-6));
};
function granice(iz: Izvedba, od: number, do_: number) {
  let a = 99, b = -99;
  for (let t = od; t <= do_; t += 0.05) { const p = krivaU(iz, t); a = Math.min(a, p); b = Math.max(b, p); }
  return [a - 0.4, b + 0.4] as const;
}

/** Kraj pjesme: svaki stih je jedan izvezen red, s riječima ispod. */
export function cijelaPjesma(el: HTMLCanvasElement, w: number, h: number, iz: Izvedba, dobro: (t: number) => boolean) {
  const [, x] = platno(w, h, undefined, el), n = iz.stihovi.length, R = h / n, slova = izmedju(R * 0.24, 13, 19), mala = izmedju(R / 170, 0.3, 0.62);
  const o: Osnova = { x, ruze: pecati(RUZE), mala }, rub = 26, gore = 21 * mala + 2;
  iz.stihovi.forEach((s, i) => {
    const [mn, mx] = granice(iz, s.od, s.do), y0 = i * R + gore, vis = Math.max(8, R - slova * 1.5 - 2 * gore), sirina = Math.min(w - 2 * rub, 560), x0 = (w - sirina) / 2;
    const f = iz.fraze.flatMap((q) => q.slogovi).filter((q) => q.t >= s.od - 1e-6 && q.t < s.do);
    red(o, {
      od: s.od, do: s.do, dobro, debljina: izmedju(R * 0.15, 7, 15), boje: { traka: BOJE.vezena, loza: BOJE.loza, pusto: '#b8506a' },
      X: (t) => x0 + ((t - s.od) / (s.do - s.od)) * sirina, Y: (t) => y0 + (1 - (krivaU(iz, t) - mn) / (mx - mn)) * vis,
    }, Math.round((s.do - s.od) / iz.doba) * 2, f.map((q) => q.t + Math.min(0.2, q.d / 2)));
    x.font = `400 ${slova}px ${NASLOV}`;
    x.fillStyle = BOJE.krem;
    x.textBaseline = 'alphabetic';
    x.fillText(s.tekst, x0, (i + 1) * R - slova * 0.35, sirina);
  });
}

/** Šara peškira: oblik je prva fraza pjesme, a cvjeta redom ono što je u cijeloj pjesmi otpjevano tačno. */
export function peskir(el: HTMLCanvasElement, w: number, h: number, iz: Izvedba, dobro: (t: number) => boolean) {
  const [, x] = platno(w, h, undefined, el), f = iz.fraze[0]!, [mn, mx] = granice(iz, f.od, f.do), rub = 14, udio = (t: number) => (t - f.od) / (f.do - f.od);
  const cvjetova = Math.max(6, Math.round(w / 34));
  red({ x, ruze: pecati(RUZE_PLATNA, 'rgba(90, 20, 30, .14)'), mala: 0.44 }, {
    od: f.od, do: f.do - 1e-6, debljina: 0, boje: { traka: null, loza: BOJE.loza, pusto: '#d3a596' },
    X: (t) => rub + udio(t) * (w - 2 * rub), Y: (t) => 11 + (1 - (krivaU(iz, t) - mn) / (mx - mn)) * (h - 22), dobro: (t) => dobro(uPjesmi(iz, udio(t))),
  }, cvjetova * 2, Array.from({ length: cvjetova }, (_, i) => f.od + ((i + 0.5) / cvjetova) * (f.do - f.od)));
}

/** Udio pjevanog dijela pjesme (bez daha) u trenutak pjesme. */
function uPjesmi(iz: Izvedba, u: number): number {
  let ostalo = u * iz.fraze.reduce((z, f) => z + f.do - f.od, 0);
  for (const f of iz.fraze) { if (ostalo < f.do - f.od) return f.od + ostalo; ostalo -= f.do - f.od; }
  return iz.traje - 0.1;
}
