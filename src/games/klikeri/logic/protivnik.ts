/**
 * Protivnik: isproba udarce kroz istu fiziku kao igrač i uzme najbolji, uz malo drhtanje ruke. Nema pomoći koju igrač
 * nema. `razmisli` je generator: ekran ga vrti po komadima između kadrova, pa ništa ne zastane.
 */
import type { Rng } from '../../../lib/rng';
import { doKraja } from './fizika';
import { CRTA_DO, CRTA_OD, CRTA_Y, KRUG, TEREN, tijela, type Partija } from './partija';
import { brzina, type Udarac } from './udarac';

export type Tezina = 'lako' | 'srednje' | 'tesko';

interface Osobine {
  /** Koliko udaraca isproba. */
  proba: number;
  /** Najveće odstupanje smjera (radijani) i jačine. */
  drhti: number;
  snaga: number;
}

export const OSOBINE: Readonly<Record<Tezina, Osobine>> = {
  lako: { proba: 4, drhti: 0.11, snaga: 0.16 },
  srednje: { proba: 9, drhti: 0.06, snaga: 0.1 },
  tesko: { proba: 24, drhti: 0.03, snaga: 0.05 },
};

const izmedju = (rng: Rng, a: number, b: number) => a + rng.next() * (b - a);

/** Koliko vrijedi stanje poslije udarca. */
function vrijednost(p: Partija, L: ReturnType<typeof tijela>): number {
  let v = 0, najdalji = 0;
  for (let i = 0; i < p.klikeri.length; i++) {
    const m = L[i]!;
    if (m.van) continue;
    const d = Math.sqrt((m.x - KRUG.x) ** 2 + (m.y - KRUG.y) ** 2) / KRUG.r;
    if (d >= 1) v += 1;
    else if (d > najdalji) najdalji = d;
  }
  // izbijen je sve, a kliker ostavljen uz ivicu vrijedi malo kad gađa ponovo, a šteti kad ode red
  return v > 0 ? v + najdalji * 0.2 : -najdalji * 0.2;
}

export interface Potez extends Udarac {
  /** Mjesto na crti. */
  x: number;
}

export function* razmisli(p: Partija, tezina: Tezina, rng: Rng): Generator<undefined, Potez, unknown> {
  const o = OSOBINE[tezina], r = p.igraci[p.naRedu].r, cilj = p.klikeri.filter((m) => !m.van);
  let naj = { v: -Infinity, x: KRUG.x as number, ugao: -Math.PI / 2, jacina: 0.8 };
  for (let i = 0; i < o.proba; i++) {
    const m = cilj[i % cilj.length]!, x = izmedju(rng, CRTA_OD, CRTA_DO), dx = m.x - x, dy = m.y - CRTA_Y, daleko = Math.sqrt(dx * dx + dy * dy);
    // pun pogodak ili dodir sa strane, najviše koliko su dva klikera široka
    const ugao = Math.atan2(dy, dx) + Math.asin(Math.min(1, (m.r + r) / Math.max(daleko, m.r + r))) * izmedju(rng, -0.75, 0.75);
    const jacina = izmedju(rng, 0.4, 1);
    const L = tijela(p).map((t) => ({ ...t })), t = L[p.klikeri.length + p.naRedu]!;
    t.x = x;
    t.vx = Math.cos(ugao) * brzina(jacina);
    t.vy = Math.sin(ugao) * brzina(jacina);
    doKraja(L, TEREN);
    const v = vrijednost(p, L);
    if (v > naj.v) naj = { v, x, ugao, jacina };
    yield;
  }
  const ugao = naj.ugao + izmedju(rng, -o.drhti, o.drhti);
  return { x: naj.x, dx: Math.cos(ugao), dy: Math.sin(ugao), jacina: Math.min(1, Math.max(0.2, naj.jacina + izmedju(rng, -o.snaga, o.snaga))) };
}

/** Odjednom, za testove i skriptu. */
export function smisli(p: Partija, tezina: Tezina, rng: Rng): Potez {
  const g = razmisli(p, tezina, rng);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}
