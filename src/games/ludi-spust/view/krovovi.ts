import { lerp } from '../logic/math';
import { BIJELO, TAMNO_DRVO, type Ploha, type Tacka } from './util3d';

/**
 * Krovovi pod snijegom. Snijeg nije drugi krov preko prvog (dvije skoro iste ravni su treperile),
 * nego nastavak iste plohe: crijep ide od strehe do ruba snijega, a od ruba do sljemena je snijeg
 * podignut za svoju debljinu, s vidljivim licem na rubu. Nijedne dvije plohe se ne preklapaju.
 */
export interface Krov {
  /** `cetverovodni` (sljeme kraće od krova ili tačka), `dvovodni` (sa zabatima) ili `jednovodni` (diže se prema +a). */
  oblik: 'cetverovodni' | 'dvovodni' | 'jednovodni';
  /** Sredina krova (x, z) i visina donje strane strehe. */
  x: number; y: number; z: number;
  /** Veličina po x i z, sa strehom, i visina do sljemena. */
  D: number; W: number; H: number;
  /** Osa sljemena (zadano duža strana); `jednovodni` krov uz `z` se diže prema +x, uz `x` prema −z. */
  os?: 'x' | 'z';
  boja: string;
  /** Dužina sljemena četverovodnog krova (0 = piramida). */
  sljeme?: number;
  /** Koliki dio kosine, odozgo, pokriva snijeg (0–1). */
  snijeg?: number;
  /** Debljina snijega (m); 0 = snijeg u ravni crijepa (daleke kuće). */
  deb?: number;
  /** Na koliko dijelova se lomi rub snijega (1 = ravan rub). */
  n?: number;
  /** Boja lica strehe (`null` = krov bez debljine, za daleke kuće). */
  streha?: string | null;
  /** Zidovi ispod dvovodnog krova: boja i koliko su uvučeni od kraja krova po sljemenu i sa strane. */
  zabat?: { boja: string; kraj: number; strana: number };
}

const dig = (p: Tacka, d: number): Tacka => [p[0], p[1] + d, p[2]];
const izm = (a: Tacka, b: Tacka, k: number): Tacka => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

export function krov(P: Ploha, r: () => number, o: Krov): void {
  const os = o.os ?? (o.W >= o.D ? 'z' : 'x');
  const ha = (os === 'z' ? o.D : o.W) / 2, hb = (os === 'z' ? o.W : o.D) / 2;
  const f = o.streha === null ? 0 : 0.16, H = o.H, y = o.y + f;
  const deb = o.deb ?? 0.16, n = o.n ?? 1, t0 = 1 - (o.snijeg ?? 0.7);
  // tačka krova: a = poprijeko sljemena, b = uz sljeme
  const t = (a: number, h: number, b: number): Tacka => (os === 'z' ? [o.x + a, y + h, o.z + b] : [o.x + b, y + h, o.z - a]);
  const q = o.oblik === 'cetverovodni' ? Math.min((o.sljeme ?? Math.max(0, (hb - ha) * 1.7)) / 2, hb) : hb;

  // strane krova: donji lijevi i desni ugao, pa gornji desni i lijevi (gledano spolja)
  const strane: [Tacka, Tacka, Tacka, Tacka][] = [];
  if (o.oblik === 'jednovodni') strane.push([t(-ha, 0, -hb), t(-ha, 0, hb), t(ha, H, hb), t(ha, H, -hb)]);
  else {
    strane.push(
      [t(-ha, 0, -hb), t(-ha, 0, hb), t(0, H, q), t(0, H, -q)],
      [t(ha, 0, hb), t(ha, 0, -hb), t(0, H, -q), t(0, H, q)],
    );
    if (o.oblik === 'cetverovodni') {
      strane.push(
        [t(-ha, 0, hb), t(ha, 0, hb), t(0, H, q), t(0, H, q)],
        [t(ha, 0, -hb), t(-ha, 0, -hb), t(0, H, -q), t(0, H, -q)],
      );
    }
  }
  const kose = o.oblik !== 'cetverovodni';
  for (const [eL, eR, uR, uL] of strane) {
    const vrh = uL[0] === uR[0] && uL[2] === uR[2];
    const e = (i: number) => izm(eL, eR, i / n);
    const rub: Tacka[] = [];
    for (let i = 0; i <= n; i++) rub.push(izm(e(i), izm(uL, uR, i / n), i && i < n ? Math.max(0.06, t0 + (r() - 0.5) * 0.24) : t0));
    for (let i = 0; i < n; i++) {
      if (f) P(o.streha ?? TAMNO_DRVO, dig(e(i), -f), dig(e(i + 1), -f), e(i + 1), e(i));
      if (t0 > 0) P(o.boja, e(i), e(i + 1), rub[i + 1], rub[i]);
      if (deb) P(BIJELO, rub[i], rub[i + 1], dig(rub[i + 1], deb), dig(rub[i], deb));
      P(BIJELO, dig(uL, deb), dig(rub[i], deb), dig(rub[i + 1], deb));
    }
    if (!vrh) P(BIJELO, dig(uL, deb), dig(rub[n], deb), dig(uR, deb));
    if (!kose) continue;
    // krajevi kosine kod zabata: snijeg, lice krova i donja strana
    if (deb) {
      P(BIJELO, uL, rub[0], dig(rub[0], deb), dig(uL, deb));
      P(BIJELO, dig(uR, deb), dig(rub[n], deb), rub[n], uR);
    }
    if (f) {
      P(o.streha ?? TAMNO_DRVO, dig(uL, -f), dig(eL, -f), eL, uL);
      P(o.streha ?? TAMNO_DRVO, uR, eR, dig(eR, -f), dig(uR, -f));
    }
    P(o.streha ?? TAMNO_DRVO, dig(uL, -f), dig(uR, -f), dig(eR, -f), dig(eL, -f));
  }
  if (!kose) P(o.streha ?? TAMNO_DRVO, t(-ha, -f, -hb), t(ha, -f, -hb), t(ha, -f, hb), t(-ha, -f, hb));
  if (o.oblik === 'jednovodni' && (deb || f)) P(BIJELO, t(ha, H - f, -hb), t(ha, H + deb, -hb), t(ha, H + deb, hb), t(ha, H - f, hb));
  if (o.zabat && o.oblik === 'dvovodni') {
    const { boja, kraj, strana } = o.zabat, a = ha - strana, b = hb - kraj, h = H * (1 - a / ha) - f;
    P(boja, t(-a, -f, b), t(a, -f, b), t(a, h, b), t(0, H - f, b), t(-a, h, b));
    P(boja, t(a, -f, -b), t(-a, -f, -b), t(-a, h, -b), t(0, H - f, -b), t(a, h, -b));
  }
}
