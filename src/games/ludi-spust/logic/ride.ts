import {
  AIR_STEER, BOOST_ACC, BOOST_GAIN, BOOST_HW, BOOST_LEN, BOOST_TIME, CILIM_H, CILIM_IMMUNE, CILIM_LAND, CILIM_LAND_SIDE,
  CILIM_RISE, CILIM_TIME, CREST_ACC, CREST_VH, CREST_VH_MAX, DRAG, DRIFT, DUPLO_TIME, GA, GRAV, KES_HIT_H, KES_HIT_S, KES_HIT_X, MAGNET_H, MAGNET_S, MAGNET_TIME, MAGNET_X,
  OVERSPEED_DECAY, PIPE_G, PIPE_SLIDE, PIPE_UP, RAMP_H, RAMP_HW, RAMP_LEN, RAMP_MOUNT, RAMP_VH, RAMP_VH2,
  POW_HIT_H, POW_HIT_S, POW_HIT_X, RAKETA_TIME, RIDER_MID, STEER_PER_SCREEN, STRM_ACC, STRM_DO, STRM_OD, STRM_VMAX, VBOOST, VMAX,
  VMIN, VREF, VTOP, WALL_DRAG, XMAX,
} from './constants';
import { checkMovers, checkObstacles, MAX_HD, RIDER_HD, RIDER_HW } from './collisions';
import { MOVER_SIZE, OBSTACLE_SIZE, type Hit, type Level, type PowerType } from './level';
import { clamp, damp } from './math';
import { SLEDS, type Sled } from './sleds';
import { surfaceHeight, surfaceSlope, xLimit } from './surface';
import { gradeCurvatureAt } from './track';

/**
 * Faze vožnje: `start` (Pahuljko u praćki), `voznja`, `pad` (udario je u prepreku; prikaz
 * pokazuje grudvu, pa nivo kreće ispočetka) i `cilj` (prešao je liniju cilja i usporava).
 */
export type RidePhase = 'start' | 'voznja' | 'pad' | 'cilj';

/**
 * Stanje jedne vožnje. Fizika ga mijenja na mjestu (zbog brzine; korak je 120 puta u sekundi).
 * Kopira se s `cloneRide` (lista uzetih kestenova se ne smije dijeliti).
 */
export interface RideState {
  phase: RidePhase;
  /** Pređeni put uz stazu (m). */
  s: number;
  /** Bočni pomak (m, plus = desno), uvijek unutar ±XMAX (u koritu ±XMAX_PIPE). */
  x: number;
  /** Bočni pomak prema kojem igrač upravlja. */
  target: number;
  /** Bočna brzina (m/s). */
  xv: number;
  /** Brzina niz stazu (m/s; poslije udarca kratko negativna, jer se odbije). */
  v: number;
  /** Visina iznad leda i vertikalna brzina (na rampi i u skoku). */
  h: number;
  vh: number;
  air: boolean;
  /** Indeks rampe po kojoj se Pahuljko upravo penje, ili −1. */
  ramp: number;
  /** Da li je Pahuljko uz nasip korita (usporava; prikaz baca snijeg). */
  wall: boolean;
  /** Koliko još sekundi traje ubrzivač. */
  boost: number;
  /** Praćka: snaga zatezanja 0–1, koliko dugo se drži puna snaga, da li je uže popustilo. */
  pull: number;
  hold: number;
  slipped: boolean;
  /** Snaga kojom je izbačen i da li je start bio savršen. */
  launchPull: number;
  perfect: boolean;
  /** Vrijeme od izbacivanja do cilja (s); za bodove. */
  time: number;
  /** Sat od izbacivanja koji teče i poslije pada i cilja (za pokretne prepreke). */
  clock: number;
  /** Sekunde od pada / od prelaska cilja (za animacije). */
  tumble: number;
  endT: number;
  /** Uzeti kestenovi: broj običnih i zlatnih, i za svaki kesten nivoa 1 ako je uzet. */
  kest: number;
  gold: number;
  got: Uint8Array;
  /** Marke preko običnih, samo za garažu: 2 KM po zlatnoj i sve duplo dok traje `duplo`. */
  bonus: number;
  /** Pojačanja: koliko još sekundi traju, da li ima štit, i za svako pojačanje nivoa 1 ako je uzeto. */
  magnet: number;
  duplo: number;
  raketa: number;
  cilim: number;
  stit: number;
  gotPow: Uint8Array;
  /** Indeksi od kojih se dalje provjeravaju prepreke, kestenovi, rampe i grebeni, i posljednji uzeti ubrzivač. */
  next: number;
  nextKes: number;
  nextPow: number;
  nextRamp: number;
  nextCrest: number;
  lastBoost: number;
  /** Sanjkalo i njegove osobine; koliko još udaraca preživi i koliko je još sekundi zaštićen poslije odbijanja. */
  sled: Sled;
  shield: number;
  immune: number;
}

export type RideEvent =
  | { type: 'start'; perfect: boolean }
  | { type: 'uze' }
  | { type: 'pad'; obstacle: Hit }
  | { type: 'odbijanje'; obstacle: Hit }
  | { type: 'skok' }
  | { type: 'doskok'; impact: number }
  | { type: 'kesten'; index: number; golden: boolean }
  | { type: 'ubrzanje' }
  | { type: 'pojacanje'; power: PowerType; index: number }
  | { type: 'pojacanje-kraj'; power: PowerType }
  | { type: 'cilj' };

export type OnRideEvent = (e: RideEvent) => void;

export function newRide(level: Level, sled: Sled = SLEDS[0]): RideState {
  return {
    phase: 'start', s: level.start, x: 0, target: 0, xv: 0, v: 0, h: 0, vh: 0, air: false, ramp: -1, wall: false, boost: 0,
    pull: 0, hold: 0, slipped: false, launchPull: 0, perfect: false, time: 0, clock: 0, tumble: 0, endT: 0,
    kest: 0, gold: 0, got: new Uint8Array(level.chestnuts.length), bonus: 0,
    magnet: 0, duplo: 0, raketa: 0, cilim: 0, stit: 0, gotPow: new Uint8Array(level.powers.length),
    next: 0, nextKes: 0, nextPow: 0, nextRamp: 0, nextCrest: 0, lastBoost: -1,
    sled, shield: sled.shield, immune: 0,
  };
}

/** Nezavisna kopija stanja (npr. da autopilot isproba vožnju bez mijenjanja prave). */
export function cloneRide(c: RideState): RideState {
  return { ...c, got: c.got.slice(), gotPow: c.gotPow.slice() };
}

/** Prevlačenje prstom: `dxScreens` = pomak prsta kao dio širine ekrana (plus = desno). */
export function steerBy(c: RideState, level: Level, dxScreens: number): void {
  if (c.phase !== 'voznja') return;
  const lim = xLimit(level.pipes, c.s);
  c.target = clamp(c.target + dxScreens * STEER_PER_SCREEN, -lim, lim);
}

/** Najveća bočna brzina raste s brzinom vožnje. */
const lateralMax = (v: number): number => 3 + 0.32 * v;
/** Koliko brzo bočni pomak sustiže cilj upravljanja. */
const LATERAL_GAIN = 9;
/** Usporavanje poslije pada i poslije cilja (m/s²). */
const STOP_AFTER_CRASH = 16;
const STOP_AFTER_FINISH = 20;
/** Pri udarcu se odbije unazad ovim dijelom brzine (najviše BOUNCE_MAX m/s). */
const BOUNCE = 0.15;
const BOUNCE_MAX = 3;
/** Guma: poslije odbijanja je ovoliko sporiji, ovoliko sekundi ne može udariti i skrene ovoliko dalje od ivice prepreke. */
const SHIELD_SLOW = 0.55;
const SHIELD_IMMUNE = 0.6;
const SHIELD_SIDE = 0.4;
/** Do nasipa je Pahuljko kad mu je ivica na ovoliko od kraja korita. */
const WALL_EPS = 0.06;

function fall(c: RideState, dt: number, on?: OnRideEvent): void {
  if (!c.air) return;
  c.vh -= GA * dt;
  c.h += c.vh * dt;
  if (c.h <= 0) {
    const impact = -c.vh;
    c.h = 0;
    c.vh = 0;
    c.air = false;
    on?.({ type: 'doskok', impact });
  }
}

/** Nova brzina: ubrzanje `a`, ali ne preko `cap`; višak iznad `cap` (poslije ubrzivača) nestaje postepeno. */
function nextSpeed(v: number, a: number, dt: number, cap: number): number {
  let nv = v + a * dt;
  if (nv > cap) nv = v > cap ? Math.max(cap, v - OVERSPEED_DECAY * dt) : cap;
  return Math.max(VMIN, nv);
}

/** Greben pred velikom strminom: ko je dovoljno brz, odlijepi se od leda i kratko leti. */
function crests(c: RideState, level: Level, on?: OnRideEvent): void {
  const list = level.crests;
  while (c.nextCrest < list.length && list[c.nextCrest].s <= c.s) {
    const a = list[c.nextCrest++].k * c.v * c.v;
    if (a < CREST_ACC || c.air || c.ramp >= 0 || c.cilim > 0) continue;
    c.air = true;
    c.vh = Math.min(CREST_VH_MAX, CREST_VH * a);
    on?.({ type: 'skok' });
  }
}

/** Rampa: penjanje po njoj, skok s kraja (ili pad sa strane), pa let; na rampu se ulazi samo sprijeda. */
function ramps(c: RideState, level: Level, dt: number, on?: OnRideEvent): void {
  const list = level.ramps;
  if (c.ramp >= 0) {
    const r = list[c.ramp];
    const t = (c.s - r.s) / RAMP_LEN;
    if (t >= 1 || Math.abs(c.x - r.x) > RAMP_HW) {
      c.ramp = -1;
      c.air = true;
      c.h = RAMP_H * clamp(t, 0, 1);
      c.vh = t >= 1 ? RAMP_VH + (RAMP_VH2 * c.v) / VREF : 0;
      if (t >= 1) on?.({ type: 'skok' });
    } else c.h = RAMP_H * t;
    return;
  }
  fall(c, dt, on);
  if (c.air) return;
  while (c.nextRamp < list.length && list[c.nextRamp].s + RAMP_LEN < c.s) c.nextRamp++;
  for (let i = c.nextRamp; i < list.length && list[i].s <= c.s; i++) {
    const r = list[i];
    const t = (c.s - r.s) / RAMP_LEN;
    if (t < RAMP_MOUNT && Math.abs(c.x - r.x) < RAMP_HW) {
      c.ramp = i;
      c.h = RAMP_H * t;
      return;
    }
  }
}

/** Da li ćilim smije spustiti Pahuljka: u pravcu u kojem leti nema prepreke, rampe ni ulice u blizini. */
function landingClear(c: RideState, level: Level): boolean {
  const to = c.s + c.v * CILIM_LAND;
  for (let i = c.next; i < level.obstacles.length && level.obstacles[i].s - MAX_HD < to; i++) {
    const o = level.obstacles[i];
    if (o.s - o.hd < to && o.s + o.hd + RIDER_HD > c.s && Math.abs(c.x - o.x) < o.hw + RIDER_HW + CILIM_LAND_SIDE) return false;
  }
  for (const r of level.ramps) if (r.s < to && r.s + RAMP_LEN > c.s && Math.abs(c.x - r.x) < RAMP_HW + RIDER_HW) return false;
  for (const m of level.movers) if (m.s - m.hd < to && m.s + m.hd + RIDER_HD > c.s) return false;
  return true;
}

/**
 * Leteći ćilim: podigne se iznad prepreka i drži visinu; kad istekne, Pahuljko pada na led. Ako bi
 * pao na prepreku, ćilim ga nosi još malo dalje (nikad ne kazni onoga ko ga je uzeo).
 */
function flyCarpet(c: RideState, level: Level, dt: number, on?: OnRideEvent): void {
  c.ramp = -1;
  c.air = false;
  c.vh = 0;
  c.h += (CILIM_H - c.h) * Math.min(1, CILIM_RISE * dt);
  c.cilim = Math.max(0, c.cilim - dt);
  if (c.cilim === 0 && !landingClear(c, level)) c.cilim = dt;
  if (c.cilim === 0) {
    c.air = true;
    on?.({ type: 'pojacanje-kraj', power: 'cilim' });
  }
}

function countDown(c: RideState, k: 'magnet' | 'duplo' | 'raketa', dt: number, on?: OnRideEvent): void {
  c[k] = Math.max(0, c[k] - dt);
  if (c[k] === 0) on?.({ type: 'pojacanje-kraj', power: k });
}

/** Ubrzivač ili raketa: +30 % brzine (do VBOOST; ko je na strmini već brži, ne uspori) i `time` sekundi ubrzavanja. */
function kick(c: RideState, time: number): void {
  c.boost = Math.max(c.boost, time);
  c.v = Math.max(c.v, Math.min(VBOOST, c.v * BOOST_GAIN));
}

/** Pojačanja na stazi: uzmu se dodirom, a vremenska se odbrojavaju. */
function powers(c: RideState, level: Level, dt: number, on?: OnRideEvent): void {
  if (c.magnet > 0) countDown(c, 'magnet', dt, on);
  if (c.duplo > 0) countDown(c, 'duplo', dt, on);
  if (c.raketa > 0) countDown(c, 'raketa', dt, on);
  const list = level.powers;
  while (c.nextPow < list.length && list[c.nextPow].s < c.s - POW_HIT_S) c.nextPow++;
  for (let i = c.nextPow; i < list.length && list[i].s <= c.s + POW_HIT_S; i++) {
    const p = list[i];
    if (c.gotPow[i] || Math.abs(c.x - p.x) >= POW_HIT_X) continue;
    if (Math.abs(surfaceHeight(level.pipes, c.s, c.x) + c.h + RIDER_MID - p.top) >= POW_HIT_H) continue;
    c.gotPow[i] = 1;
    switch (p.type) {
      case 'magnet': c.magnet = MAGNET_TIME; break;
      case 'duplo': c.duplo = DUPLO_TIME; break;
      case 'stit': c.stit = 1; break;
      case 'raketa':
        c.raketa = RAKETA_TIME;
        kick(c, RAKETA_TIME);
        break;
      case 'cilim':
        c.cilim = CILIM_TIME;
        c.immune = Math.max(c.immune, CILIM_IMMUNE);
        break;
    }
    on?.({ type: 'pojacanje', power: p.type, index: i });
  }
}

/** Ubrzivač: na ledu (ne u zraku) preko strelica → +30 % brzine i 2 s ubrzavanja. Svaki djeluje jednom. */
function boosts(c: RideState, level: Level, on?: OnRideEvent): void {
  if (c.air || c.cilim > 0) return;
  const list = level.boosts;
  for (let i = c.lastBoost + 1; i < list.length && list[i].s <= c.s; i++) {
    const b = list[i];
    if (c.s - b.s < BOOST_LEN && Math.abs(c.x - b.x) < BOOST_HW) {
      c.lastBoost = i;
      kick(c, BOOST_TIME);
      on?.({ type: 'ubrzanje' });
      return;
    }
  }
}

/** Kestenovi blizu Pahuljka (i po visini: u skoku se kupe oni u zraku). */
function chestnuts(c: RideState, level: Level, on?: OnRideEvent): void {
  const list = level.chestnuts;
  const mag = c.magnet > 0;
  const hs = mag ? MAGNET_S : KES_HIT_S, hx = mag ? MAGNET_X : KES_HIT_X, hh = mag ? MAGNET_H : KES_HIT_H;
  while (c.nextKes < list.length && list[c.nextKes].s < c.s - KES_HIT_S) c.nextKes++;
  let top = NaN;
  for (let i = c.nextKes; i < list.length && list[i].s <= c.s + hs; i++) {
    const k = list[i];
    if (c.got[i] || Math.abs(c.x - k.x) >= hx) continue;
    if (Number.isNaN(top)) top = surfaceHeight(level.pipes, c.s, c.x) + c.h + RIDER_MID;
    if (Math.abs(top - k.top) >= hh) continue;
    c.got[i] = 1;
    if (k.golden) c.gold++;
    else c.kest++;
    c.bonus += (k.golden ? 2 : 0) + (c.duplo > 0 ? (k.golden ? 2 : 1) : 0);
    on?.({ type: 'kesten', index: i, golden: k.golden });
  }
}

/** Udarac dok ima štit (pa guma): odbije se pored prepreke, na onu stranu gdje ima mjesta, i vozi dalje sporije. */
function bounceOff(c: RideState, hit: Hit, lim: number, on?: OnRideEvent): void {
  if (c.stit > 0) {
    c.stit--;
    on?.({ type: 'pojacanje-kraj', power: 'stit' });
  } else c.shield--;
  c.immune = SHIELD_IMMUNE;
  c.v = Math.max(VMIN, c.v * SHIELD_SLOW);
  const hw = (OBSTACLE_SIZE as Record<string, { hw: number }>)[hit.type]?.hw ?? MOVER_SIZE[hit.type as keyof typeof MOVER_SIZE].hw;
  const off = hw + RIDER_HW + SHIELD_SIDE;
  let side = c.x >= hit.x ? 1 : -1;
  // uz nasip nema mjesta da prođe: skrene na drugu stranu
  if (Math.abs(hit.x + side * off) > lim + SHIELD_SIDE && Math.abs(hit.x - side * off) <= lim) side = -side;
  c.target = clamp(hit.x + side * off, -lim, lim);
  on?.({ type: 'odbijanje', obstacle: hit });
}

/** Jedan korak fizike (`dt` je uvijek FIXED_DT; prikaz pušta onoliko koraka koliko je vremena prošlo). */
export function step(c: RideState, level: Level, dt: number, on?: OnRideEvent): void {
  if (c.phase !== 'start') c.clock += dt;
  switch (c.phase) {
    case 'start':
      return;
    case 'voznja': {
      c.time += dt;
      const f = gradeCurvatureAt(level.track, c.s);
      const sl = c.sled;
      let a = GRAV * f.grade - DRAG * sl.drag * c.v * c.v;
      const boosting = c.boost > 0;
      if (boosting) {
        c.boost = Math.max(0, c.boost - dt);
        a = Math.max(a, BOOST_ACC);
      }
      const strm = clamp((f.grade - STRM_OD) / (STRM_DO - STRM_OD), 0, 1);
      a += STRM_ACC * strm;
      c.v = nextSpeed(c.v, a, dt, Math.min(VTOP, (boosting ? VBOOST : VMAX) + STRM_VMAX * strm) * sl.vmax);

      const pipes = level.pipes;
      const lim = xLimit(pipes, c.s);
      const inPipe = lim > XMAX;
      const flying = c.cilim > 0;
      if (!c.air && !flying) {
        // krivina gura prema vanjskoj ivici; u zraku nema trenja pa ni guranja
        c.target -= f.curvature * c.v * c.v * DRIFT * dt;
        // na zidu korita cilj klizi prema dnu
        if (inPipe) c.target -= surfaceSlope(pipes, c.s, c.x) * PIPE_SLIDE * dt;
      }
      c.target = clamp(c.target, -lim, lim);
      const lat = lateralMax(c.v) * sl.steer * (c.air ? AIR_STEER : 1);
      c.xv = clamp((c.target - c.x) * LATERAL_GAIN, -lat, lat);
      const x0 = c.x;
      c.x = clamp(c.x + c.xv * dt, -lim, lim);
      c.wall = !c.air && !flying && Math.abs(c.x) > lim - WALL_EPS;
      if (c.wall) c.v = Math.max(VMIN, c.v - c.v * WALL_DRAG * sl.wallDrag * dt);
      if (inPipe && !c.air && !flying && c.ramp < 0) {
        // penjanje uz zid korita troši brzinu, silazak je vraća (malo više nego što je uzeo)
        const dh = surfaceHeight(pipes, c.s, c.x) - surfaceHeight(pipes, c.s, x0);
        if (dh !== 0) c.v = Math.max(VMIN, Math.sqrt(Math.max(0, c.v * c.v - 2 * PIPE_G * dh * (dh > 0 ? PIPE_UP * sl.pipeUp : 1))));
      }
      c.s += c.v * dt;

      if (flying) flyCarpet(c, level, dt, on);
      else ramps(c, level, dt, on);
      crests(c, level, on);
      powers(c, level, dt, on);
      boosts(c, level, on);
      chestnuts(c, level, on);
      const hit = checkObstacles(c, level) ?? checkMovers(c, level);
      if (c.immune > 0) {
        c.immune = Math.max(0, c.immune - dt);
        // zaštita ne istekne dok je još u prepreci od koje se odbio
        if (hit && c.immune === 0) c.immune = dt;
      } else if (hit && (c.stit > 0 || c.shield > 0)) bounceOff(c, hit, lim, on);
      else if (hit) {
        c.phase = 'pad';
        c.tumble = 0;
        c.ramp = -1;
        c.boost = c.magnet = c.duplo = c.raketa = c.cilim = 0;
        // odbije se malo unazad, da grudva ne prođe kroz prepreku
        c.v = -Math.min(c.v * BOUNCE, BOUNCE_MAX);
        if (c.h > 0) c.air = true;
        on?.({ type: 'pad', obstacle: hit });
        return;
      }
      if (c.s >= level.finish) {
        c.phase = 'cilj';
        c.endT = 0;
        // sa ćilima se na cilju spusti na led
        if (c.cilim > 0) c.air = true;
        c.boost = c.magnet = c.duplo = c.raketa = c.cilim = 0;
        on?.({ type: 'cilj' });
      }
      return;
    }
    case 'pad':
      c.tumble += dt;
      c.v = c.v < 0 ? Math.min(0, c.v + STOP_AFTER_CRASH * dt) : Math.max(0, c.v - STOP_AFTER_CRASH * dt);
      c.s += c.v * dt;
      fall(c, dt);
      return;
    case 'cilj':
      c.endT += dt;
      c.v = Math.max(0, c.v - STOP_AFTER_FINISH * dt);
      c.s += c.v * dt;
      c.x = damp(c.x, 0, 1.5, dt);
      c.target = c.x;
      if (c.ramp >= 0) {
        // cilj na rampi ne bi trebao biti (provjera nivoa to ne dozvoljava), ali za svaki slučaj
        c.ramp = -1;
        c.air = true;
      }
      fall(c, dt);
      return;
  }
}
