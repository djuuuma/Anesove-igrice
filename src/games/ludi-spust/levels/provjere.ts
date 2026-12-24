import { MAX_HD, RIDER_HD, RIDER_HW } from '../logic/collisions';
import { BOOST_LEN, CILIM_TIME, CREST_VH_MAX, FIXED_DT, GA, POW_HIT_X, RAMP_HW, RAMP_LEN } from '../logic/constants';
import type { Level, Obstacle } from '../logic/level';
import { newRide, step } from '../logic/ride';
import { SLEDS, sledById, type Sled } from '../logic/sleds';
import { release, setPull } from '../logic/slingshot';
import { xLimit } from '../logic/surface';
import { trackAt } from '../logic/track';
import { jumpHeight, jumpLength } from './kit';

/**
 * Provjere nivoa, zajedničke za test i alat `scripts/ludi-spust-nivoi.mjs`: prolaz kroz svaki red
 * prepreka, skok i doskok s rampe pri svakoj brzini, vidljivost prepreka (naročito iza ruba
 * strmine), slobodan prolaz ispod lukova, dostupna pojačanja i trajanje nivoa.
 */

/** Najuži dozvoljeni prolaz kroz red prepreka (od ivice do ivice): 1,5 Pahuljka sa sanjkama. */
export const PASSAGE_MIN = 1.5 * 2 * RIDER_HW;
/** Nivo traje između ovoliko sekundi (vožnja autopilota). */
export const LEVEL_TIME: readonly [number, number] = [35, 70];
/** Prepreka se mora vidjeti bar ovoliko sekundi prije udarca, pri stvarnoj brzini. */
export const SEE_MIN = 1.8;
/** Ovoliko metara iza svakog grebena (ruba strmine) nema prepreka ni ulica. */
export const BRINK_FREE = 45;
/** Luk na startu je ovoliko metara iza starta, a drugi je na cilju (kao u `view/world.ts`). */
const ARCH_START = 20;
/** Ispod natpisa na luku prođe Pahuljko koji je najviše ovoliko iznad staze (m). */
const ARCH_FREE = 2.6;
/** Poslije doskoka treba ovoliko sekundi slobodnog puta (da se stigne skrenuti). */
const AFTER_LANDING = 0.45;
/** Preko prepreke se mora preletjeti bar ovoliko iznad nje (m). */
const CLEAR = 0.1;

// ---------------------------------------------------------------- brzina uz stazu

/** Brzina i vrijeme na svakom metru od starta do cilja, pri vožnji sredinom prazne staze. */
export interface Profile {
  start: number;
  v: Float64Array;
  t: Float64Array;
}

/**
 * Vožnja sredinom staze bez prepreka i skokova, pravom fizikom. `boosts` = uzima sve ubrzivače i
 * rakete. Daje brzinu i vrijeme za provjere (koliko se daleko skače, kad se prepreka vidi).
 */
export function profile(level: Level, { pull = 1, boosts = true, sled = SLEDS[0] }: { pull?: number; boosts?: boolean; sled?: Sled } = {}): Profile {
  const clean: Level = {
    ...level, obstacles: [], movers: [], chestnuts: [], ramps: [], crests: [],
    boosts: boosts ? level.boosts.map((b) => ({ s: b.s, x: 0 })) : [],
    powers: boosts ? level.powers.filter((p) => p.type === 'raketa').map((p) => ({ ...p, x: 0 })) : [],
  };
  const n = Math.ceil(level.finish - level.start) + 1;
  const v = new Float64Array(n), t = new Float64Array(n);
  const c = newRide(clean, sled);
  setPull(c, pull);
  release(c);
  let i = 0;
  while (c.phase === 'voznja' && i < n) {
    while (i < n && level.start + i <= c.s) {
      v[i] = c.v;
      t[i++] = c.time;
    }
    c.target = 0;
    step(c, clean, FIXED_DT);
  }
  for (; i < n; i++) {
    v[i] = c.v;
    t[i] = c.time;
  }
  return { start: level.start, v, t };
}

const at = (a: Float64Array, i: number): number => a[Math.max(0, Math.min(a.length - 1, Math.round(i)))];
export const speedAt = (p: Profile, s: number): number => at(p.v, s - p.start);
export const timeAt = (p: Profile, s: number): number => at(p.t, s - p.start);

/** Najsporija i najbrža razumna vožnja: slab start sporim sanjkama bez ubrzivača, i pun start brzim sa svime. */
export interface Speeds {
  slow: Profile;
  fast: Profile;
}

export const speeds = (level: Level): Speeds => ({
  slow: profile(level, { pull: 0.4, boosts: false, sled: sledById('lavor') }),
  fast: profile(level, { sled: sledById('tepsija') }),
});

/** Brzine skoka s rampe na `s` koje provjere isprobaju (od najsporije do najbrže). */
function jumpSpeeds(sp: Speeds, s: number): number[] {
  const a = speedAt(sp.slow, s), b = Math.max(a, speedAt(sp.fast, s));
  return Array.from({ length: 6 }, (_, k) => a + ((b - a) * k) / 5);
}

/** Da li skok brzinom `v` preleti cijelu prepreku od `d0` do `d1` metara iza rampe. */
const clears = (v: number, d0: number, d1: number, h: number): boolean =>
  d0 > 0 && jumpHeight(v, d0) > h + CLEAR && jumpHeight(v, d1) > h + CLEAR;

// ---------------------------------------------------------------- prolazi i skokovi

const SAMPLE = 0.25;

/**
 * Najuži prolaz na stazi (širina od ivice do ivice, m) i gdje je. Red koji se s rampe ispred njega
 * preleti pri svakoj brzini ne treba prolaz.
 */
export function narrowestPassage(level: Level, sp: Speeds = speeds(level)): { s: number; width: number } {
  const obs = level.obstacles;
  let worst = { s: NaN, width: Infinity };
  if (!obs.length) return worst;
  const jumped = new Set<Obstacle>();
  for (const r of level.ramps) {
    const end = r.s + RAMP_LEN, vs = jumpSpeeds(sp, end);
    for (const o of obs) {
      const d0 = o.s - o.hd - RIDER_HD - end, d1 = o.s + o.hd + RIDER_HD - end;
      if (d0 > 0 && d1 < 60 && vs.every((v) => clears(v, d0, d1, o.h))) jumped.add(o);
    }
  }
  const reach = MAX_HD + RIDER_HD;
  let first = 0;
  for (let s = obs[0].s - reach; s <= obs[obs.length - 1].s + reach; s += SAMPLE) {
    while (first < obs.length && obs[first].s + reach < s) first++;
    const act: Obstacle[] = [];
    for (let i = first; i < obs.length && obs[i].s - reach < s; i++) {
      if (Math.abs(s - obs[i].s) < obs[i].hd + RIDER_HD) act.push(obs[i]);
    }
    if (!act.length || act.every((o) => jumped.has(o))) continue;
    const lim = xLimit(level.pipes, s);
    const blocked = act.map((o) => [o.x - o.hw - RIDER_HW, o.x + o.hw + RIDER_HW]).sort((a, b) => a[0] - b[0]);
    let best = 0, cur = -lim;
    for (const [a, b] of blocked) {
      if (a > cur) best = Math.max(best, Math.min(a, lim) - cur);
      cur = Math.max(cur, b);
      if (cur >= lim) break;
    }
    if (cur < lim) best = Math.max(best, lim - cur);
    const width = best + 2 * RIDER_HW;
    if (width < worst.width) worst = { s, width };
  }
  return worst;
}

/**
 * Rampe s kojih se pri nekoj brzini udari: prepreka u pravcu rampe mora se cijela preletjeti ili biti
 * dovoljno iza doskoka; ulica (pokretna prepreka) mora biti iza doskoka.
 */
export function badLandings(level: Level, sp: Speeds = speeds(level)): number[] {
  return level.ramps.filter((r) => {
    const end = r.s + RAMP_LEN;
    return jumpSpeeds(sp, end).some((v) => {
      const free = jumpLength(v) + v * AFTER_LANDING;
      return level.obstacles.some((o) => {
        const d0 = o.s - o.hd - RIDER_HD - end, d1 = o.s + o.hd + RIDER_HD - end;
        if (d1 <= 0 || d0 >= free || Math.abs(o.x - r.x) >= o.hw + RAMP_HW + RIDER_HW) return false;
        return !clears(v, d0, d1, o.h);
      }) || level.movers.some((m) => m.s + m.hd > r.s && m.s - m.hd < end + free);
    });
  }).map((r) => r.s);
}

/** Rampe i ubrzivači koje bi Pahuljko preletio u skoku s grebena (tu se ne mogu uzeti). */
export function lostAfterCrest(level: Level, sp: Speeds = speeds(level)): number[] {
  return level.crests.flatMap((k) => {
    const to = k.s + speedAt(sp.fast, k.s + 10) * ((2 * CREST_VH_MAX) / GA);
    return [
      ...level.ramps.filter((r) => r.s + RAMP_LEN > k.s && r.s < to).map((r) => r.s),
      ...level.boosts.filter((b) => b.s + BOOST_LEN > k.s && b.s < to).map((b) => b.s),
    ];
  });
}

// ---------------------------------------------------------------- vidljivost

/**
 * Kamera iza Pahuljka i iznad staze (m): najniži i najbliži položaj, pri velikoj brzini. Dizanje kamere
 * pred prelomom se ne računa, jer kasni za Pahuljkom.
 */
const CAM_BACK = 5.7;
const CAM_UP = 2.35;
/** Dokle se gleda unazad, i korak provjere (m). */
const SEE_FAR = 170;
const SEE_STEP = 2;

/** Da li se iz kamere, kad je Pahuljko na `s`, preko leda vidi tačka na `to`, `h` metara iznad staze. */
function visible(level: Level, s: number, to: number, h: number): boolean {
  const a = s - CAM_BACK;
  const ya = trackAt(level.track, a).y + CAM_UP, yb = trackAt(level.track, to).y + h;
  for (let q = a + SEE_STEP; q < to; q += SEE_STEP) {
    if (trackAt(level.track, q).y > ya + ((yb - ya) * (q - a)) / (to - a)) return false;
  }
  return true;
}

/**
 * Prepreke i ulice koje se u najbržoj vožnji vide kraće od SEE_MIN sekundi prije udarca (led na
 * prelomu staze ih zakloni), ili su bliže od BRINK_FREE iza grebena.
 */
export function blindSpots(level: Level, p: Profile = speeds(level).fast): { s: number; sees: number }[] {
  const out: { s: number; sees: number }[] = [];
  const check = (front: number, h: number, s: number) => {
    let from = front - SEE_STEP;
    while (from > level.start && front - from < SEE_FAR && visible(level, from - SEE_STEP, front, h)) from -= SEE_STEP;
    const sees = timeAt(p, front) - timeAt(p, from);
    const brink = level.crests.some((k) => front > k.s && front - k.s < BRINK_FREE);
    if (brink || (from > level.start && sees < SEE_MIN)) out.push({ s, sees: Math.round(sees * 100) / 100 });
  };
  for (const o of level.obstacles) check(o.s - o.hd, Math.min(1, o.h * 0.6), o.s);
  for (const m of level.movers) check(m.s - m.hd, 1, m.s);
  return out;
}

/**
 * Ćilimi i rampe s kojih bi Pahuljko udario u natpis na luku (na startu ili cilju). Let na ćilimu se
 * odvozi pravom fizikom, najsporije i najbrže, u svakoj traci: ćilim nosi i dalje dok nema gdje sletjeti.
 */
export function archHits(level: Level, sp: Speeds = speeds(level)): number[] {
  const arches = [level.start + ARCH_START, level.finish];
  const flies = (i: number, v: number, x: number): boolean => {
    const p = level.powers[i], c = newRide(level, sledById('tepsija'));
    c.phase = 'voznja';
    c.s = p.s;
    c.x = c.target = x;
    c.v = v;
    c.h = p.top;
    c.cilim = CILIM_TIME;
    c.gotPow[i] = 1;
    while (c.phase === 'voznja' && (c.cilim > 0 || c.air)) {
      const from = c.s;
      c.target = x;
      step(c, level, FIXED_DT);
      if ((c.cilim > 0 || c.h > ARCH_FREE) && arches.some((a) => a > from && a <= c.s)) return true;
    }
    return false;
  };
  const carpets = level.powers.filter((p, i) => {
    if (p.type !== 'cilim') return false;
    const lim = xLimit(level.pipes, p.s);
    for (let x = -lim; x <= lim; x += lim / 4) {
      if (flies(i, speedAt(sp.fast, p.s), x) || flies(i, speedAt(sp.slow, p.s), x)) return true;
    }
    return false;
  });
  const jumps = level.ramps.filter((r) => {
    const end = r.s + RAMP_LEN;
    return arches.some((a) => a > end && jumpSpeeds(sp, end).some((v) => jumpHeight(v, a - end) > ARCH_FREE));
  });
  return [...carpets, ...jumps].map((o) => o.s);
}

/** Pojačanja do kojih se ne može doći jer ih zatvara prepreka. */
export function blockedPowers(level: Level): number[] {
  return level.powers.filter((p) => {
    if (p.top > 2) return false;
    const act = level.obstacles.filter((o) => Math.abs(o.s - p.s) < o.hd + RIDER_HD);
    const lim = xLimit(level.pipes, p.s), reach = POW_HIT_X - 0.2;
    for (let x = Math.max(-lim, p.x - reach); x <= Math.min(lim, p.x + reach); x += 0.1) {
      if (!act.some((o) => Math.abs(x - o.x) < o.hw + RIDER_HW)) return false;
    }
    return true;
  }).map((p) => p.s);
}

/** Najveća strmina nivoa između starta i cilja i ukupna dužina velike strmine (nagib preko `over`). */
export function steepest(level: Level, over = 0.4): { grade: number; length: number } {
  let grade = 0, length = 0;
  for (let s = level.start; s < level.finish; s += 2) {
    const g = trackAt(level.track, s).grade;
    grade = Math.max(grade, g);
    if (g > over) length += 2;
  }
  return { grade, length };
}
