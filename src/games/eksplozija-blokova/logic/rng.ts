/**
 * Deterministički generator slučajnih brojeva (mulberry32).
 * Stanje je obični broj, pa se partija može ponoviti iz istog seed-a
 * (korisno za kasniju provjeru rezultata na serveru).
 */
export function nextRandom(state: number): [value: number, nextState: number] {
  const s = (state + 0x6d2b79f5) | 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, s];
}

/** Mala pomoćna klasa za uzastopno izvlačenje brojeva iz stanja. */
export class Rng {
  constructor(public state: number) {}

  next(): number {
    const [v, s] = nextRandom(this.state);
    this.state = s;
    return v;
  }

  /** Cijeli broj u [0, max). */
  int(max: number): number {
    return Math.floor(this.next() * max);
  }
}
