import * as THREE from 'three';
import { DS, S_MIN } from '../logic/constants';
import type { Level, VehicleType } from '../logic/level';
import { pipeWeight } from '../logic/surface';
import { trackAt, type Track } from '../logic/track';
import { krov } from './krovovi';
import { kamen, snjesko } from './models';
import type { Sitnice } from './sitnice';
import { BETON } from './textures';
import { BIJELO, K, T, TAMNO_DRVO, placer, plohe, rng, type Shapes, type Tacka } from './util3d';
import { bojaVozila, vozilo } from './vozila';
import { KROVOVI, nagibKuce, type Chunk, type KucaOpt, type Natpis, type StilIme, type Tlo, type Zgrade } from './zgrade';

/**
 * Okolina staze po svijetu (plan §4): mahala, čaršija, stari most s rijekom, planina sa šumom i
 * žičarom, stara betonska bob-staza. Sve ide u mreže po dijelovima staze (`chunk`). Uz samu stazu
 * (7–14 m od sredine) su sitnice koje brzo prolaze; na ledu ne stoji ništa, a ono što prelazi preko
 * staze (sijalice, mostovi, portali) je bar 8 m iznad leda i samo gdje se strmina ne mijenja naglo.
 */

export interface EnvCtx {
  level: Level;
  TR: Track;
  ground: (u: number, s: number) => number;
  GEO: Shapes;
  Z: Zgrade;
  M: Sitnice;
  natpis: Natpis;
  /** Mreže dijela staze oko `s`; `daleko` = stvari koje ne trebaju bacati sjenu (brda). */
  chunk(s: number, daleko?: boolean): Chunk;
  baseAt(s: number, u: number, h: number, flip?: boolean, tilt?: boolean, sc?: number): THREE.Matrix4;
  wpos(s: number, u: number, h: number, v?: THREE.Vector3): THREE.Vector3;
  /** Na poprečnoj ulici (i `pad` m oko nje) nema zgrada ni ograda. */
  onStreet(s: number, pad?: number): boolean;
  /** Ovdje se upisuje `s` svega što prelazi preko staze (`uz-stazu.ts` tu ne stavlja svoje kapije). */
  preko: number[];
}

export function buildEnvironment(c: EnvCtx): void {
  if (c.level.world === 2) carsija(c);
  else if (c.level.world === 3) stariMost(c);
  else if (c.level.world === 4) planina(c);
  else if (c.level.world === 5) bobStaza(c);
  else mahala(c);
}

type R = () => number;
type Strana = -1 | 1;
const od = <X>(a: readonly X[], r: R): X => a[(r() * a.length) | 0];

/** Najmanja visina (m iznad leda) svega što prelazi preko staze: iznad skokova i kamere. */
const NAD_STAZOM = 8.4;

/** Koliko je staza duža od probnog nivoa (za gustinu stvari na brdima). */
const lengthK = (c: EnvCtx) => (c.TR.end - S_MIN) / 960;
const nagib = (c: EnvCtx, s: number) => trackAt(c.TR, s).grade;

/** Koliko se strmina mijenja na `d` metara oko `s`. */
function lom(c: EnvCtx, s: number, d: number): number {
  let a = 9, b = -9;
  for (let q = s - d; q <= s + d; q += 6) {
    const g = nagib(c, q);
    a = Math.min(a, g);
    b = Math.max(b, g);
  }
  return b - a;
}

/** Mjesto oko `s0` (± `raspon`) gdje je staza najravnija i bez raskrsnice: za velike građevine i mostove. */
function najravnije(c: EnvCtx, s0: number, raspon: number, pad = 8): number {
  let naj = s0, ocjena = 1e9;
  for (let s = Math.max(c.level.start + 34, s0 - raspon); s <= Math.min(c.level.finish - 20, s0 + raspon); s += 6) {
    if (c.onStreet(s, pad) || pipeWeight(c.level.pipes, s) > 0) continue;
    const o = nagib(c, s) + lom(c, s, 45) * 2 + Math.abs(s - s0) * 0.0008;
    if (o < ocjena) [naj, ocjena] = [s, o];
  }
  return naj;
}

/**
 * Mjesto zgrade na `s`, `u` (širine `w` uz stazu i dubine `d`): pod je malo iznad tla na sredini
 * pročelja, pa je na strmini gornji ugao ukopan, a donji stoji na visokom temelju. `tlo` je visina
 * tla oko zgrade u njenim koordinatama.
 */
function mjesto(c: EnvCtx, s: number, u: number, w: number, d: number, sc = 1): { base: THREE.Matrix4; tlo: Tlo; uz: Strana } {
  const uz: Strana = u < 0 ? -1 : 1, f = trackAt(c.TR, s);
  const visina = (x: number, z: number) => {
    // tačka u svijetu, pa njen pravi (s, u): u krivini daleko od staze to nije isto što i s ± z
    const v = u + uz * x * sc, d = -uz * z * sc;
    const px = f.x + f.rightX * v + f.rightZ * d, pz = f.z + f.rightZ * v - f.rightX * d;
    let q = s + d, w = v;
    for (let k = 0; k < 4; k++) {
      const g = trackAt(c.TR, q), dx = px - g.x, dz = pz - g.z;
      w = dx * g.rightX + dz * g.rightZ;
      q += (dx * g.rightZ - dz * g.rightX) / Math.max(0.35, 1 - w * g.curvature);
    }
    return c.ground(w, q) + trackAt(c.TR, q).y - f.y;
  };
  const pred = visina(0, 0);
  let max = pred;
  for (const x of [0, d]) for (const z of [-w / 2, w / 2]) max = Math.max(max, visina(x, z));
  const yb = pred + Math.min(1, (max - pred) * 0.5);
  return { base: c.baseAt(s, u, yb, uz < 0, false, sc), tlo: (x, z) => (visina(x, z) - yb) / sc, uz };
}

/** Podloga za sitnicu na tlu; `nagni` = prati strminu staze. */
const naTlu = (c: EnvCtx, s: number, u: number, nagni = true, dy = 0) => c.baseAt(s, u, c.ground(u, s) + dy, u < 0, nagni);

/** Smije li sitnica stajati uz stazu na `s` (nema ulice ni korita, čiji su zidovi visoki). */
const slobodno = (c: EnvCtx, s: number, pad = 1) => !c.onStreet(s, pad) && pipeWeight(c.level.pipes, s) === 0;

// ---------------------------------------------------------------- ograde

type FenceStyle = 'plot' | 'zid' | 'kamen' | 'beton';

/** Ograda uz stazu na bočnom pomaku `u` (po komadima od DS m); `style(s)` bira izgled ili `null` = bez ograde. */
function fence(c: EnvCtx, side: Strana, uAbs: number, style: (s: number) => FenceStyle | null, r: R) {
  const { GEO, ground } = c;
  const y = (u: number, s: number) => ground(side * u, s);
  // tačka presjeka ograde: `a` = bočno od ose ograde (minus = prema stazi), `h` = visina iznad tla
  const v = new THREE.Vector3();
  const t = (s: number, a: number, h: number): Tacka => {
    c.wpos(s, side * (uAbs + a), y(uAbs, s) + h, v);
    return [v.x, v.y, v.z];
  };
  let tag = 0;
  for (let s = S_MIN; s < c.TR.end - DS; s += DS) {
    const st = style(s + 1);
    if (!st || c.onStreet(s + 1, -1)) continue;
    const B = c.chunk(s), e = s + DS;
    /** Ploha uz stazu između presječnih tačaka p i q; vidi se s lijeve strane pravca p → q gledano niz stazu. */
    const traka = (boja: string, p: readonly [number, number], q: readonly [number, number], s0 = s, s1 = e) => {
      const f = [t(s0, ...p), t(s1, ...p), t(s1, ...q), t(s0, ...q)];
      B.lit.ploha(boja, side > 0 ? f : f.reverse());
    };
    if (st !== 'plot') {
      const boja = st === 'zid' ? '#d9d2c5' : st === 'kamen' ? '#c4b69f' : BETON, h = st === 'beton' ? 1.5 : 1.2;
      traka(boja, [-0.25, h], [-0.25, -0.4]);
      traka(boja, [0.25, -0.4], [0.25, h]);
      // snijeg: malo širi od zida, sa svojom debljinom
      traka(BIJELO, [-0.31, h + 0.15], [-0.31, h - 0.02]);
      traka(BIJELO, [0.31, h - 0.02], [0.31, h + 0.15]);
      traka(BIJELO, [0.31, h + 0.15], [-0.31, h + 0.15]);
      if (st === 'beton' && --tag < 0 && r() < 0.16) {
        // grafit preko dva komada, na strani prema stazi
        tag = 3;
        const f = trackAt(c.TR, s + 1), m = c.baseAt(s + 1, side * (uAbs - 0.27), y(uAbs, s + 1) + 0.72, side < 0);
        m.multiply(T(0, 0, 0, 0, 0.1, 1.05, 2.7, -side * Math.atan(f.grade)));
        c.natpis('g' + ((r() * 8) | 0), m);
      }
    } else {
      const [px, py, pz] = t(s, 0, 0.5);
      const ry = -trackAt(c.TR, s).heading;
      B.lit.add(GEO.blok, TAMNO_DRVO, T(px, py, pz, ry, 0.15, 1.7, 0.15));
      for (const k of [0, 1]) {
        // daske idu od stuba do stuba, a snijeg počinje na njihovom vrhu
        const s0 = k ? s + 1 : s + 0.075, s1 = k ? e - 0.075 : s + 1, h = 1.05 + (r() - 0.5) * 0.14, boja = k ? '#8a6040' : '#7c5536';
        traka(boja, [-0.03, h], [-0.03, 0.12], s0, s1);
        traka(boja, [0.03, 0.12], [0.03, h], s0, s1);
        traka(BIJELO, [0.07, h + 0.1], [-0.07, h + 0.1], s0, s1);
        traka(BIJELO, [-0.07, h + 0.1], [-0.07, h], s0, s1);
      }
      if (r() < 0.035 && s > c.level.start + 20) {
        const u = side * (uAbs - 0.1);
        c.natpis(r() < 0.5 ? 'cilim0' : 'cilim1', c.baseAt(s + 1, u, y(uAbs, s + 1) + 0.42, side < 0).multiply(T(0, 0, 0, 0, 0.12, 1.75, 1.2)));
      }
    }
  }
}

// ---------------------------------------------------------------- brda i ponavljanja

/** Kuće i četinari na brdima (dalje od staze). `minU(side)` = najmanji bočni pomak na toj strani. */
function hills(
  c: EnvCtx, r: R,
  o: { houses: number; trees: number; minU?: (side: number) => number; skip?: (s: number, u: number) => boolean; stil?: readonly StilIme[]; plast?: number },
) {
  const { TR, Z } = c, k = lengthK(c);
  const minU = o.minU ?? (() => 24);
  const kuce: [number, number][] = [];
  for (let n = 0; n < o.houses * k; n++) {
    const s = S_MIN + r() * (TR.end - S_MIN), side = r() < 0.5 ? -1 : 1, u = side * (minU(side) + r() * 26);
    if (c.onStreet(s, 5) || o.skip?.(s, u) || kuce.some(([a, b]) => Math.abs(a - s) < 8.5 && Math.abs(b - u) < 8)) continue;
    kuce.push([s, u]);
    const w = (5 + r() * 2.5) * nagibKuce(nagib(c, s)), d = 5 + r(), m = mjesto(c, s, u, w, d, 0.85);
    Z.kuca(c.chunk(s, true), m.base, r, { simple: true, w, d, tlo: m.tlo, uz: m.uz, stil: od(o.stil ?? ['bosanska'], r) });
  }
  const p = new THREE.Vector3();
  for (let n = 0; n < o.trees * k; n++) {
    const s = S_MIN + r() * (TR.end - S_MIN), side = r() < 0.5 ? -1 : 1;
    const u = side * (minU(side) - 3 + Math.pow(r(), 0.8) * 56);
    if (c.onStreet(s, 4) || o.skip?.(s, u)) continue;
    c.wpos(s, u, c.ground(u, s), p);
    Z.cetinar(c.chunk(s, true), p.x, p.y - 0.3, p.z, 0.8 + r() * 0.7, r, true);
  }
  for (let n = 0; n < (o.plast ?? 0) * k; n++) {
    const s = S_MIN + r() * (TR.end - S_MIN), side = r() < 0.5 ? -1 : 1, u = side * (minU(side) - 2 + r() * 16);
    if (!c.onStreet(s, 4) && !o.skip?.(s, u)) c.M.plast(c.chunk(s, true), naTlu(c, s, u, false));
  }
}

function lamps(c: EnvCtx, every: number, u: number, lantern = false) {
  for (let s = 22, k = 0; s < c.TR.end - 20; s += every, k++) {
    const side = k % 2 ? 1 : -1, uu = side * u;
    if (c.onStreet(s, 1)) continue;
    c.Z.lampa(c.chunk(s), c.baseAt(s, uu, c.ground(uu, s), side < 0), lantern);
  }
}

const SIJALICE = ['#f6d48a', '#e8895a', '#f6d48a', '#8fb7c9', '#f6d48a', '#d8646a'];

/** Niz žica sa sijalicama preko staze, između drvenih stubova uz ogradu. */
function sijalice(c: EnvCtx, s0: number, n: number, razmak: number, boje: readonly string[] = SIJALICE, u = 8.45) {
  for (let k = 0; k < n; k++) {
    const s = s0 + k * razmak;
    if (s > c.TR.end - 10 || !slobodno(c, s, 1) || lom(c, s, 40) > 0.16) continue;
    const vrh = NAD_STAZOM + 1.3, B = c.chunk(s);
    c.preko.push(s);
    for (const side of [-1, 1]) {
      const g = c.ground(side * u, s), lit = placer(B.lit, c.baseAt(s, side * u, g, side < 0));
      lit(c.GEO.stub6, TAMNO_DRVO, 0, (vrh - g) / 2 - 0.3, 0, 0.2, vrh - g + 0.7, 0.2);
      lit(c.GEO.kvrga, BIJELO, 0, vrh - g + 0.03, 0, 0.32, 0.16, 0.32);
    }
    // tanka žica ne baca sjenu (sjena od par centimetara bi samo treperila na ledu)
    c.M.sijalice(c.chunk(s, true), c.wpos(s, -u, vrh - 0.1), c.wpos(s, u, vrh - 0.1), 1.0, boje);
  }
}

/** Natkriven drveni prelaz preko staze (kao čardak nad sokakom), na kamenim stubovima. */
function prolaz(c: EnvCtx, s: number, r: R, kamen: string) {
  const { GEO } = c, B = c.chunk(s), base = c.baseAt(s, 0, 0), lit = placer(B.lit, base), P = plohe(B.lit, base);
  const u = 11.2, y = NAD_STAZOM;
  c.preko.push(s);
  for (const side of [-1, 1]) {
    const dno = Math.min(c.ground(side * u, s), c.ground(side * u, s + 1.6)) - 2.2;
    lit(GEO.zid, kamen, side * u, (y + dno) / 2, 0, 2.6, y - dno, 3.2);
    lit(GEO.box, '#b7aa94', side * u, y - 0.1, 0, 3.0, 0.3, 3.6);
  }
  lit(GEO.box, TAMNO_DRVO, 0, y + 0.2, 0, 2 * u + 2.6, 0.36, 3.0);
  for (const z of [-1.4, 1.4]) {
    lit(GEO.zid, '#7a5236', 0, y + 0.85, z, 2 * u + 2.4, 0.94, 0.12);
    for (let k = -3; k <= 3; k++) lit(GEO.zid, TAMNO_DRVO, k * 3.7, y + 1.54, z, 0.2, 2.32, 0.3);
  }
  krov(P, r, { oblik: 'dvovodni', os: 'x', x: 0, y: y + 2.6, z: 0, D: 2 * u + 4, W: 4.4, H: 1.5, boja: KROVOVI[1], snijeg: 0.7, n: 6, zabat: { boja: '#7a5236', kraj: 0.6, strana: 0.7 } });
}

/** Parkirano auto uz stazu (paralelno s njom), rijetko i samo na blažoj strmini. */
function auto(c: EnvCtx, s: number, u: number, r: R) {
  const VRSTE: readonly VehicleType[] = ['golf', 'fico', 'jugo', 'stojadin', 'mercedes', 'niva', 'karavan', 'kombi'];
  const v = od(VRSTE, r), uu = Math.abs(u) - 0.8, h = c.ground(Math.sign(u) * uu, s) + 0.06;
  vozilo(placer(c.chunk(s).auta, c.baseAt(s, u, h, r() < 0.5, true)), c.GEO, v, bojaVozila(v, r()));
}

/** Mala stvar između nasipa i ograde (`u` ≈ 8,2): prolazi tik pored Pahuljka. */
function uzStazu(c: EnvCtx, s: number, side: Strana, r: R, sta: readonly string[]) {
  const { M, Z } = c, g = nagib(c, s), B = c.chunk(s), u = side * 8.25;
  const vrsta = od(sta, r);
  if (vrsta === 'jelka') {
    const p = c.wpos(s, u, c.ground(u, s));
    Z.cetinar(B, p.x, p.y - 0.1, p.z, 0.34 + r() * 0.16, r);
  } else if (vrsta === 'gomila') placer(B.lit, naTlu(c, s, u))(c.GEO.kapa, BIJELO, 0, -0.1, 0, 1.3, 0.7 + r() * 0.3, 2 + r());
  else if (g > 0.4) return;
  else if (vrsta === 'drva') M.drva(B, naTlu(c, s, side * 8.12), r, 2 + r() * 1.4, side);
  else if (vrsta === 'klupa') M.klupa(B, naTlu(c, s, u));
  else if (vrsta === 'sanke') for (let k = 0; k < 2 + r() * 2; k++) M.sanke(B, naTlu(c, s + k * 0.8, side * 8.5), r);
  else if (vrsta === 'bure') for (let k = 0; k < 1 + r() * 2; k++) M.bure(B, naTlu(c, s + k * 0.85, side * 8.4, false), r);
  else if (vrsta === 'sanducic') M.sanducic(B, naTlu(c, s, u, false));
  else if (vrsta === 'cesma') Z.cesma(B, naTlu(c, s, side * 7.85, false), r);
  else if (vrsta === 'kamen') kamen(placer(B.lit, naTlu(c, s, u)), c.GEO);
  else if (vrsta.startsWith('p-')) M.putokaz(B, naTlu(c, s, side * 8.0, false), vrsta, side);
}

/** Red sitnica uz stazu, naizmjenično lijevo i desno, na svakih `od`–`do` metara. */
function redSitnica(c: EnvCtx, r: R, min: number, max: number, sta: readonly string[], blokirano: (s: number, side: Strana) => boolean = () => false) {
  for (const side of [-1, 1] as const) {
    for (let s = c.level.start + 10 + r() * min; s < c.TR.end - 10; s += min + r() * (max - min)) {
      if (slobodno(c, s, 2) && !blokirano(s, side)) uzStazu(c, s, side, r, sta);
    }
  }
}

// ---------------------------------------------------------------- 1 mahala

/** Avlija između kuća: voćke, veš, bunar, šupa s drvima, snježna tvrđava, auto ili trafika. */
function avlija(c: EnvCtx, s: number, side: Strana, w: number, r: R) {
  const { Z, M } = c, B = c.chunk(s), g = nagib(c, s);
  const vocka = (q: number, u: number) => Z.vocka(c.chunk(q), c.baseAt(q, side * u, c.ground(side * u, q)), r);
  if (g > 0.36) {
    vocka(s - w * 0.25, 10.5 + r() * 2);
    vocka(s + w * 0.25, 11 + r() * 3);
    return;
  }
  const k = r();
  if (k < 0.2) {
    M.ves(B, naTlu(c, s, side * (10.2 + r())), r, Math.min(5.5, w - 1.5));
    vocka(s + 1, 13 + r() * 2);
  } else if (k < 0.36) {
    M.bunar(B, naTlu(c, s, side * 11, false, -0.1), r);
    vocka(s + w * 0.36, 11 + r() * 2);
  } else if (k < 0.54) {
    const m = mjesto(c, s, side * 11.6, 3, 2);
    M.supa(B, m.base, r, Math.max(0, -m.tlo(0, -m.uz * 1.6)) + 0.4);
    M.drva(B, naTlu(c, s + w * 0.38, side * 10.6), r, 2.4, side);
  } else if (k < 0.7) {
    M.tvrdjava(B, naTlu(c, s - 1.4, side * 10.6), r);
    snjesko(placer(B.lit, c.baseAt(s + w * 0.32, side * 10.4, c.ground(side * 10.4, s + w * 0.32), side < 0)), c.GEO, 0.9);
  } else if (k < 0.86) {
    auto(c, s, side * 10.9, r);
    if (w > 8) vocka(s + w * 0.42, 12.5);
  } else if (k < 0.92) {
    M.trafika(B, naTlu(c, s, side * 11, false, -0.15));
    M.klupa(B, naTlu(c, s + 3, side * 10.4));
  } else {
    vocka(s - w * 0.22, 10.6 + r());
    vocka(s + w * 0.25, 12 + r() * 2);
  }
}

function mahala(c: EnvCtx) {
  const { level, TR, Z, M, ground } = c;
  const r = rng(2024 + level.finish);
  const L = level.finish - level.start;
  const kapije: Record<string, number[]> = { '-1': [], '1': [] };
  const mosqueS = najravnije(c, level.start + L * 0.6, 60), prolazS = najravnije(c, level.start + L * 0.36, 70);
  const radnje = ['pekara', 'cevabdzinica', 'kafana', 'granap', 'mesnica', 'slasticarna', 'frizer', 'obucar'];
  let radnja = (r() * radnje.length) | 0, doRadnje = 1;
  for (const side of [-1, 1] as const) {
    let s = -28 + r() * 6;
    while (s < TR.end - 12) {
      const g = nagib(c, s + 4), slaz = r();
      if (Math.abs(s - prolazS) < 7) {
        s = prolazS + 7.1;
        continue;
      }
      if (slaz < 0.24 && s > level.start) {
        const w = 7 + r() * 3.5, sc = s + w / 2;
        if (!c.onStreet(sc, w / 2 + 1) && Math.abs(sc - prolazS) > w / 2 + 3) avlija(c, sc, side, w, r);
        s += w + 1;
        continue;
      }
      const w = (6 + r() * 3) * nagibKuce(g), sc = s + w / 2;
      if (c.onStreet(sc, w / 2 + 1) || Math.abs(sc - prolazS) < w / 2 + 3) {
        s += w + 1.6;
        continue;
      }
      const u = side * (11.4 + r() * 3.2), d = 5 + r() * 2, m = mjesto(c, sc, u, w, d);
      const opt: KucaOpt = { w, d, tlo: m.tlo, uz: m.uz };
      const st = r();
      opt.stil = st < 0.7 ? 'bosanska' : st < 0.9 ? 'bojena' : 'cigla';
      const otvorena = --doRadnje <= 0 && g < 0.3 && w > 6.4 && sc > level.start + 6;
      if (otvorena) {
        opt.radnja = radnje[radnja++ % radnje.length];
        opt.two = r() < 0.7;
        doRadnje = 5 + ((r() * 3) | 0);
      }
      Z.kuca(c.chunk(sc), otvorena ? mjesto(c, sc, side * 11.2, w, d).base : m.base, r, opt);
      if (otvorena) kapije[side].push(sc, sc - 2.2, sc + 2.2);
      else if (r() < 0.4 && sc > level.start + 14 && g < 0.26) {
        const gs = sc + (r() - 0.5) * w * 0.4, gu = side * 8.9;
        Z.kapija(c.chunk(gs), c.baseAt(gs, gu, ground(gu, gs), side < 0), od(KROVOVI, r), r);
        kapije[side].push(gs);
        if (r() < 0.5) M.sanducic(c.chunk(gs), naTlu(c, gs + 2.1, side * 8.4, false));
      }
      s += w + 1.4 + r() * 3.6;
    }
  }
  const kodKapije = (s: number, side: Strana, d: number) => kapije[side].some((g) => Math.abs(g - s) < d);
  for (const side of [-1, 1] as const) {
    let style: FenceStyle = 'plot', left = 0;
    fence(c, side, 8.9, (s) => {
      if (left <= 0) {
        style = r() < 0.6 ? 'plot' : 'zid';
        left = 16 + r() * 30;
      }
      left -= DS;
      return kodKapije(s, side, 2.4) || Math.abs(s - prolazS) < 2.5 ? null : style;
    }, r);
  }
  redSitnica(c, r, 8, 17, ['drva', 'gomila', 'klupa', 'sanke', 'bure', 'jelka', 'gomila', 'sanducic', 'drva', 'sanke', 'jelka', 'p-carsija', 'p-skola', 'p-polako', 'cesma'],
    (s, side) => kodKapije(s, side, 3.4) || Math.abs(s - prolazS) < 5);
  lamps(c, 38, 7.9);
  prolaz(c, prolazS, r, '#cfc5b3');
  for (const t of [0.05, 0.5, 0.78]) sijalice(c, level.start + L * t, 3, 13);
  sijalice(c, level.finish - 44, 3, 14);
  const dz = mjesto(c, mosqueS, 26, 13, 11);
  Z.dzamija(c.chunk(mosqueS), dz.base, r, dz.tlo);
  hills(c, r, {
    houses: 84, trees: 500, plast: 14, stil: ['bosanska', 'bosanska', 'bosanska', 'bojena', 'cigla'], minU: () => 24,
    skip: (s, u) => Math.abs(s - mosqueS) < 24 && u > 0 && u < 44,
  });
}

// ---------------------------------------------------------------- 2 čaršija

function carsija(c: EnvCtx) {
  const { level, TR, Z, M, ground } = c;
  const r = rng(3033 + level.finish);
  const L = level.finish - level.start;
  const kulaS = najravnije(c, level.start + L * 0.35, 50), mosqueS = najravnije(c, level.start + L * 0.7, 50);
  const sebiljS = najravnije(c, level.start + L * 0.2, 40), prolazS = najravnije(c, level.start + L * 0.52, 40);
  const table = ['cevabdzinica', 'kujundzija', 'ascinica', 'cilimi', 'kafa', 'buregdzinica', 'sarac', 'zlatar', 'slasticarna', 'obucar'];
  let ti = (r() * table.length) | 0;
  for (const side of [-1, 1] as const) {
    let s = -26 + r() * 4, doTable = 2;
    while (s < TR.end - 8) {
      const g = nagib(c, s + 2), w = (4.2 + r() * 2.2) * nagibKuce(g), sc = s + w / 2;
      if (c.onStreet(sc, w / 2 + 1) || Math.abs(sc - prolazS) < w / 2 + 2.6) {
        s += w / 2 + 1;
        continue;
      }
      if (side < 0 && Math.abs(sc - sebiljS) < w / 2 + 6) {
        s = sebiljS + 6.2;
        continue;
      }
      if (r() < 0.07 && g < 0.3) {
        // proširenje: kafanski stolovi, trafika ili auto
        const k = r(), q = s + 3;
        if (k < 0.45) for (const dz of [-1.6, 1.6]) M.sto(c.chunk(q), naTlu(c, q + dz, side * (10 + r()), false));
        else if (k < 0.7) M.trafika(c.chunk(q), naTlu(c, q, side * 10.6, false, -0.15));
        else auto(c, q, side * 10.3, r);
        s += 7;
        continue;
      }
      const m = mjesto(c, sc, side * (10.3 + r() * 0.6), w, 4.5);
      const ime = --doTable <= 0 && g < 0.45 ? table[ti++ % table.length] : undefined;
      if (ime) doTable = 2 + ((r() * 3) | 0);
      Z.ducan(c.chunk(sc), m.base, r, w, { tlo: m.tlo, uz: m.uz, ime, sprat: r() < 0.3 });
      if (r() < 0.2 && slobodno(c, sc)) {
        const gu = side * (8.6 + r() * 0.6);
        Z.golubovi(c.chunk(sc), c.baseAt(sc, gu, ground(gu, sc), side < 0, true), r);
      }
      s += w + 0.3 + r() * 1.2;
    }
    // drugi red: hanovi s kubetima i kuće
    let s2 = -20 + r() * 20;
    while (s2 < TR.end - 12) {
      const han = r() < 0.35 && nagib(c, s2) < 0.3, n = 1 + ((r() * 3) | 0), pola = han ? n * 3 : 5;
      s2 += pola;
      const u = side * (17.5 + r() * 3), g = nagib(c, s2);
      if (!c.onStreet(s2, pola + 3) && Math.abs(s2 - kulaS) > pola + 4 && Math.abs(s2 - mosqueS) > pola + 13) {
        if (han) {
          const m = mjesto(c, s2, u, 6 * n, 6);
          Z.kubeta(c.chunk(s2), m.base, r, m.tlo, n);
        } else {
          const w = (6 + r() * 3) * nagibKuce(g), d = 5 + r() * 2, m = mjesto(c, s2, u, w, d);
          Z.kuca(c.chunk(s2), m.base, r, { simple: r() < 0.6, w, d, tlo: m.tlo, uz: m.uz, stil: r() < 0.8 ? 'bosanska' : 'bojena' });
        }
      }
      s2 += pola + 1 + r() * 7;
    }
  }
  const seb = mjesto(c, sebiljS, -12.4, 5, 0);
  Z.sebilj(c.chunk(sebiljS), seb.base);
  for (const dz of [-3.4, 3.2]) Z.golubovi(c.chunk(sebiljS), naTlu(c, sebiljS + dz, -9.6), r);
  const ku = mjesto(c, kulaS, 16, 4, 4);
  Z.kula(c.chunk(kulaS), ku.base, r, ku.tlo, ku.uz);
  const dz = mjesto(c, mosqueS, -27, 13, 11);
  Z.dzamija(c.chunk(mosqueS), dz.base, r, dz.tlo);
  prolaz(c, prolazS, r, '#cdbfa8');
  redSitnica(c, r, 14, 30, ['klupa', 'cesma', 'bure', 'gomila', 'sanducic', 'p-most', 'bure'], (s) => Math.abs(s - prolazS) < 5);
  lamps(c, 30, 8.0);
  for (const t of [0.04, 0.27, 0.44, 0.62, 0.8]) sijalice(c, level.start + L * t, 3, 11, ['#f6d48a']);
  sijalice(c, level.finish - 40, 3, 13);
  hills(c, r, { houses: 100, trees: 300, minU: () => 30, stil: ['bosanska', 'bosanska', 'bojena'] });
}

// ---------------------------------------------------------------- 3 stari most

/** Rijeka pod ledom teče lijevo od staze: od u = −16 do −38 (vidi `makeGround`). */
export const RIVER = { from: -38, to: -16, bed: -3 };

function stariMost(c: EnvCtx) {
  const { level, TR, Z, M, ground } = c;
  const r = rng(4044 + level.finish);
  const L = level.finish - level.start, p = new THREE.Vector3();
  // kameni most preko staze i rijeke, i mostovi samo preko rijeke
  const nadS = najravnije(c, level.start + L * 0.42, 60, 10);
  const cempres = (s: number, u: number, sc = 0.75 + r() * 0.35) => {
    c.wpos(s, u, ground(u, s), p);
    Z.cempres(c.chunk(s), p.x, p.y, p.z, sc, r);
  };
  // desna strana: kamene kuće i avlijski zidovi
  let s = -28 + r() * 6, doTable = 3, ti = 0;
  while (s < TR.end - 12) {
    const g = nagib(c, s + 4), w = (6 + r() * 3) * nagibKuce(g), sc = s + w / 2;
    if (c.onStreet(sc, w / 2 + 1) || Math.abs(sc - nadS) < w / 2 + 6.5) {
      s += w / 2 + 1.6;
      continue;
    }
    const k = r();
    if (k < 0.12) for (let q = 0; q < 3; q++) cempres(sc + (q - 1) * 2.3, 10.4 + r() * 2.5);
    else if (k < 0.24) Z.vocka(c.chunk(sc), c.baseAt(sc, 11 + r() * 2, ground(11.5, sc)), r);
    else if (k < 0.3 && g < 0.3) auto(c, sc, 10.8, r);
    else if (k < 0.36 && g < 0.3) M.bunar(c.chunk(sc), naTlu(c, sc, 10.9, false, -0.1), r);
    else {
      const d = 5 + r() * 2, m = mjesto(c, sc, 11.4 + r() * 3, w, d);
      const ime = --doTable <= 0 && g < 0.3 && w > 6.4 ? ['konak', 'restoran', 'kafana', 'pekara'][ti++ % 4] : undefined;
      if (ime) doTable = 5;
      Z.kamenaKuca(c.chunk(sc), m.base, r, { w, d, tlo: m.tlo, uz: m.uz, radnja: ime });
    }
    s += w + 1.6 + r() * 4;
  }
  const mostovi = [0.16, 0.66, 0.9].map((t) => najravnije(c, level.start + L * t, 30, 10));
  const kodMosta = (q: number) => Math.abs(q - nadS) < 5;
  fence(c, 1, 8.9, (q) => (kodMosta(q) ? null : 'kamen'), r);
  // lijevo: kameni zid uz obalu, čempresi, klupe i čamci; preko rijeke kamene kuće okrenute prema stazi
  fence(c, -1, 9.2, (q) => (Math.floor(q / 30) % 3 === 2 || kodMosta(q) || mostovi.some((m) => Math.abs(q - m) < 7) ? null : 'kamen'), r);
  for (s = -10; s < TR.end - 10; s += 7 + r() * 11) {
    if (c.onStreet(s, 4) || [nadS, ...mostovi].some((m) => Math.abs(s - m) < 8)) continue;
    const k = r();
    if (k < 0.5) cempres(s, -(11 + r() * 2.4));
    else if (k < 0.68 && nagib(c, s) < 0.3) M.camac(c.chunk(s), c.baseAt(s, -13, ground(-13, s) - 0.05, false, true), r);
    else if (k < 0.84) Z.vocka(c.chunk(s), c.baseAt(s, -12, ground(-12, s)), r);
  }
  s = -20;
  while (s < TR.end - 12) {
    const w = (6 + r() * 3) * nagibKuce(nagib(c, s + 4)), sc = s + w / 2, u = -(43 + r() * 4), d = 5 + r() * 2;
    if (!c.onStreet(sc, 6)) {
      const m = mjesto(c, sc, u, w, d);
      Z.kamenaKuca(c.chunk(sc, true), m.base, r, { w, d, simple: r() < 0.6, tlo: m.tlo, uz: m.uz });
    }
    s += w + 2 + r() * 8;
  }
  const mid = (RIVER.from + RIVER.to) / 2, span = RIVER.to - RIVER.from + 2;
  for (const ms of mostovi) {
    const yb = Math.max(ground(RIVER.to + 3, ms), ground(RIVER.from - 3, ms));
    Z.most(c.chunk(ms), c.baseAt(ms, mid, 0), r, span, ground(mid, ms), yb);
  }
  Z.most(c.chunk(nadS), c.baseAt(nadS, 0, 0), r, 27, 0.3, 4.6, RIVER.bed - 1);
  c.preko.push(nadS);
  const ms = Math.round(level.start + L * 0.32), mu = mjesto(c, ms, -52, 3, 3);
  Z.munara(placer(c.chunk(ms).lit, mu.base), 0, 0, mu.tlo);
  redSitnica(c, r, 13, 26, ['klupa', 'kamen', 'gomila', 'bure', 'klupa', 'cesma', 'gomila', 'sanke', 'p-most', 'p-vrelo', 'p-polako'], (q, side) => Math.abs(q - nadS) < 5 || (side < 0 && mostovi.some((m) => Math.abs(q - m) < 7)));
  lamps(c, 34, 7.9);
  for (const t of [0.05, 0.75]) sijalice(c, level.start + L * t, 3, 13, ['#f6c98a']);
  sijalice(c, level.finish - 40, 3, 13, ['#f6c98a']);
  hills(c, r, { houses: 70, trees: 230, stil: ['kamena'], minU: (side) => (side < 0 ? 52 : 24) });
}

// ---------------------------------------------------------------- 4 planina

/** Vučnica uz stazu: stubovi, sajla i sidra koja vuku skijaše. */
function vucnica(c: EnvCtx, od_: number, do_: number, u: number) {
  const { GEO } = c, tacke: THREE.Vector3[] = [];
  for (let s = od_; s <= do_; s += 26) {
    if (c.onStreet(s, 1)) continue;
    const g = c.ground(u, s), H = 6.2, lit = placer(c.chunk(s).lit, c.baseAt(s, u, g, u < 0));
    lit(GEO.stub6, '#5b6470', 0, (H - 0.89) / 2, 0, 0.3, H + 0.71, 0.3);
    lit(GEO.box, '#5b6470', -0.5, H, 0, 1.6, 0.18, 0.18);
    lit(GEO.stub6, K.bordo, -1.2, H + 0.02, 0, 0.5, 0.16, 0.5, 0, 0, Math.PI / 2);
    lit(GEO.kvrga, BIJELO, 0, H + 0.08, 0, 0.6, 0.18, 0.4);
    tacke.push(c.wpos(s, u - Math.sign(u) * 1.2, g + H));
  }
  for (let i = 1; i < tacke.length; i++) {
    const a = tacke[i - 1], b = tacke[i], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz);
    if (L > 60) continue;
    const B = c.chunk(od_ + (i - 0.5) * 26, true);
    B.lit.add(GEO.zid, '#2b2f36', T((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, Math.atan2(dx, dz), 0.06, 0.06, L, -Math.asin(dy / L)));
    for (const k of [0.33, 0.8]) {
      const x = a.x + dx * k, y = a.y + dy * k, z = a.z + dz * k, ry = Math.atan2(dx, dz);
      B.lit.add(GEO.zid, '#2b2f36', T(x, y - 1.5, z, ry, 0.05, 3, 0.05));
      B.lit.add(GEO.box, '#c06b2c', T(x, y - 3, z, ry, 1.1, 0.1, 0.12));
    }
  }
}

function planina(c: EnvCtx) {
  const { level, TR, Z, M, ground } = c;
  const r = rng(5055 + level.finish);
  const p = new THREE.Vector3(), L = level.finish - level.start;
  const cabins: { s: number; side: Strana }[] = [];
  for (let s = 34 + r() * 40; s < TR.end - 20; s += 60 + r() * 60) cabins.push({ s, side: cabins.length % 2 ? 1 : -1 });
  const lift = [[level.start + L * 0.08, level.start + L * 0.42, 11], [level.start + L * 0.56, level.start + L * 0.94, -11]] as const;
  const uLiftu = (s: number, u: number) => lift.some(([a, b, q]) => s > a - 4 && s < b + 4 && Math.sign(q) === Math.sign(u) && Math.abs(u) < 14);
  // gusta šuma uz stazu, prvi red niskih jela tik uz nasip
  for (const side of [-1, 1] as const) {
    for (let s = S_MIN; s < TR.end - 4; s += 3.4 + r() * 3.6) {
      const u = side * (10 + r() * 12);
      if (c.onStreet(s, 3) || cabins.some((x) => x.side === side && Math.abs(x.s - s) < 9) || uLiftu(s, u)) continue;
      c.wpos(s, u, ground(u, s), p);
      Z.cetinar(c.chunk(s), p.x, p.y - 0.3, p.z, 0.75 + r() * 0.6, r, Math.abs(u) > 16);
    }
  }
  cabins.forEach(({ s, side }, k) => {
    if (c.onStreet(s, 6)) return;
    const u = side * (13.4 + r() * 2.4), w = 7, m = mjesto(c, s, u, w, 6);
    Z.vikendica(c.chunk(s), m.base, r, m.tlo);
    if (nagib(c, s) > 0.36) return;
    M.drva(c.chunk(s), naTlu(c, s + 5.6, side * 11), r, 2.8, side);
    if (k % 3 === 0 && slobodno(c, s + 9)) M.putokaz(c.chunk(s), naTlu(c, s + 9, side * 8.2, false), k % 2 ? 'caj' : 'dom', side, 2.6, 0.65);
    else for (let q = 0; q < 3; q++) M.sanke(c.chunk(s), naTlu(c, s - 5 - q * 0.8, side * 10.4), r, false);
  });
  for (const [a, b, u] of lift) vucnica(c, a, b, u);
  // žičara preko staze: dva stuba, uže i kabine
  for (const t of [0.3, 0.72]) {
    const s = najravnije(c, level.start + L * t, 30), H = 16;
    const A = c.wpos(s, -26, ground(-26, s) + H), B = c.wpos(s, 26, ground(26, s) + H);
    for (const u of [-26, 26]) Z.stubZicare(c.chunk(s), c.baseAt(s, u, ground(u, s), u < 0), H);
    const ch = c.chunk(s), f = trackAt(TR, s);
    for (const dz of [-1.8, 1.8]) {
      const a = A.clone(), b = B.clone(), ox = -Math.sin(f.heading) * dz, oz = Math.cos(f.heading) * dz;
      a.x += ox;
      b.x += ox;
      a.z += oz;
      b.z += oz;
      const d = b.clone().sub(a), len = d.length(), ry = Math.atan2(d.x, d.z);
      ch.lit.add(c.GEO.zid, '#2b2f36', T((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, ry, 0.07, 0.07, len, -Math.asin(d.y / len)));
      for (const k of dz < 0 ? [0.28, 0.7] : [0.5]) {
        const q = a.clone().lerp(b, k);
        ch.lit.add(c.GEO.zid, '#2b2f36', T(q.x, q.y - 1.0, q.z, 0, 0.06, 2.1, 0.06));
        ch.lit.add(c.GEO.izboj4, '#7d1f2c', T(q.x, q.y - 3.45, q.z, ry, 1.6, 0.9, 1.6));
        ch.glow.add(c.GEO.zid, '#f4cf86', T(q.x, q.y - 2.7, q.z, ry, 1.5, 0.6, 1.5));
        ch.lit.add(c.GEO.box, '#7d1f2c', T(q.x, q.y - 2.31, q.z, ry, 1.6, 0.18, 1.6));
        ch.lit.add(c.GEO.kvrga, BIJELO, T(q.x, q.y - 2.23, q.z, ry + Math.PI / 4, 2.0, 0.24, 2.0));
      }
    }
  }
  fence(c, -1, 9.0, (s) => (Math.floor(s / 50) % 4 === 1 && !uLiftu(s, -9) ? 'plot' : null), r);
  fence(c, 1, 9.0, (s) => (Math.floor(s / 50) % 4 === 3 && !uLiftu(s, 9) ? 'plot' : null), r);
  redSitnica(c, r, 7, 15, ['jelka', 'jelka', 'jelka', 'gomila', 'kamen', 'drva', 'p-dom', 'p-planina', 'p-polako', 'klupa'], (s) => cabins.some((x) => Math.abs(x.s + 9 - s) < 2));
  hills(c, r, { houses: 0, trees: 720, minU: () => 24 });
  sijalice(c, level.finish - 40, 3, 13);
}

// ---------------------------------------------------------------- 5 bob-staza

/** Betonski portal preko staze sa svjetlom; niz njih daje osjećaj tunela. */
function portal(c: EnvCtx, s: number, r: R, svjetlo: string) {
  const { GEO } = c, B = c.chunk(s), base = c.baseAt(s, 0, 0), lit = placer(B.lit, base), glow = placer(B.glow, base), u = 8.9, y = NAD_STAZOM;
  c.preko.push(s);
  for (const side of [-1, 1]) {
    const dno = c.ground(side * u, s) - 1;
    lit(GEO.zid, BETON, side * u, (y + dno) / 2, 0, 0.8, y - dno, 0.9);
    lit(GEO.zid, '#7d8388', side * (u - 1.1), y - 0.9, 0, 0.5, 2.4, 0.5, 0, 0, side * 0.8);
  }
  lit(GEO.box, BETON, 0, y + 0.45, 0, 2 * u + 1.4, 0.9, 1.0);
  lit(GEO.kapa8k, BIJELO, 0, y + 0.9, 0, 2 * u + 1.2, 0.2 + r() * 0.1, 0.9);
  for (const x of [-4.4, 0, 4.4]) glow(GEO.box, svjetlo, x, y - 0.12, 0, 1.6, 0.18, 0.3);
}

function bobStaza(c: EnvCtx) {
  const { TR, Z, M, GEO, ground, level } = c;
  const r = rng(6066 + level.finish);
  const p = new THREE.Vector3(), L = level.finish - level.start;
  for (const side of [-1, 1] as const) fence(c, side, 7.7, () => 'beton', r);
  lamps(c, 26, 8.6, true);
  const zauzeto: { s: number; side: Strana; w: number }[] = [];
  // tribine sa snijegom, sudijske kućice i reflektori
  for (let s = level.start + 30 + r() * 30, k = 0; s < level.finish; s += 55 + r() * 50, k++) {
    const side: Strana = k % 2 ? 1 : -1;
    if (c.onStreet(s, 8) || nagib(c, s) > 0.34) continue;
    zauzeto.push({ s, side, w: 8 });
    const m = mjesto(c, s, side * 10.4, 10, 5), B = c.chunk(s), lit = placer(B.lit, m.base), glow = placer(B.glow, m.base);
    if (k % 3 === 1) {
      Z.temelj(lit, m.tlo, 0, 3.2, 3.6, 0.4, '#7d8388');
      lit(GEO.zid, '#6a4630', 1.6, 1.9, 0, 3.0, 3.1, 3.4);
      lit(GEO.okvir2, '#e9e1d2', 0.1, 2.3, 0, 0.1, 1.3, 2.4);
      glow(GEO.staklo2, '#f4cf86', 0.1, 2.3, 0, 0.1, 1.3, 2.4);
      krov(plohe(B.lit, m.base), r, { oblik: 'jednovodni', x: 1.4, y: 3.42, z: 0, D: 4.2, W: 4.4, H: 0.8, boja: '#5f6468', snijeg: 0.85, streha: '#4a4f57' });
      Z.tabla(B, m.base, k % 2 ? 'sudije' : 'zabranjeno', -0.6, 4.0, 0, 2.8, 0.7, m.uz * 0.6);
    } else {
      for (let q = 0; q < 4; q++) {
        let dno = 0;
        for (const z of [-4.5, 4.5]) dno = Math.min(dno, m.tlo(q, z), m.tlo(q + 1, z));
        lit(GEO.blok, q % 2 ? '#7d8388' : BETON, 0.6 + q * 1.1, (0.7 + q * 0.6 + dno - 0.6) / 2, 0, 1.1, 0.7 + q * 0.6 - dno + 0.6, 9);
        lit(GEO.blok, BIJELO, 0.66 + q * 1.1, 0.78 + q * 0.6, 0.4 - (q % 2) * 0.9, 0.8, 0.16, 7.4 - q * 0.5);
      }
    }
    const h = 8.5, rs = s + 6.4, base = c.baseAt(rs, side * 9.6, ground(side * 9.6, rs), side < 0), ref = placer(c.chunk(rs).lit, base);
    ref(GEO.stub6, '#4a4f57', 0, h / 2 - 0.5, 0, 0.26, h + 1, 0.26);
    ref(GEO.box, '#2b2f36', -0.2, h + 0.2, 0, 0.3, 0.8, 1.9);
    placer(c.chunk(rs).glow, base)(GEO.ploca, '#fbeecb', -0.29, h + 0.2, 0, 0.3, 0.6, 1.7);
  }
  // portali preko staze, u nizovima
  for (const t of [0.12, 0.38, 0.64, 0.86]) {
    const s0 = najravnije(c, level.start + L * t, 40);
    for (let k = 0; k < 4; k++) {
      const s = s0 + (k - 1.5) * 9;
      if (!c.onStreet(s, 2) && lom(c, s, 40) < 0.2) portal(c, s, r, k % 2 ? '#ffd9a0' : '#ffb45c');
    }
  }
  for (const side of [-1, 1] as const) {
    for (let s = S_MIN; s < TR.end - 4; s += 3.8 + r() * 4.6) {
      const u = side * (10.5 + r() * 14);
      if (c.onStreet(s, 3) || zauzeto.some((z) => z.side === side && Math.abs(z.s - s) < z.w && Math.abs(u) < 17)) continue;
      c.wpos(s, u, ground(u, s), p);
      Z.cetinar(c.chunk(s), p.x, p.y - 0.3, p.z, 0.8 + r() * 0.7, r, Math.abs(u) > 16);
    }
  }
  for (let s = level.start + 24; s < level.finish; s += 90 + r() * 60) if (!c.onStreet(s, 2)) M.putokaz(c.chunk(s), naTlu(c, s, 8.7, false, 0.5), 'p-bob', 1);
  hills(c, r, { houses: 0, trees: 600, minU: () => 27 });
}
