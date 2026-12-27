import type { Alat } from '../alat';

/** Posao u malim koracima: `yield` je mjesto gdje smije stati do sljedećeg kadra. */
export type Posao<T> = Generator<void, T, void>;

export function dokraja<T>(p: Posao<T>): T {
  for (;;) {
    const k = p.next();
    if (k.done) return k.value;
  }
}

/** Radi najviše oko `ms`; null dok ima još posla. */
export function radi<T>(p: Posao<T>, ms: number): { gotovo: T } | null {
  const kraj = performance.now() + ms;
  do {
    const k = p.next();
    if (k.done) return { gotovo: k.value };
  } while (performance.now() < kraj);
  return null;
}

/** Priprema kao generator: jedan komad po `yield`. Ako se prekine, sljedeći nastavi odakle je stalo. */
export function* poKomad(pripremaj: (ms: number) => boolean): Posao<void> {
  while (!pripremaj(0)) yield;
}

/**
 * Stvari koje se prave unaprijed, po malo u svakom kadru, i čekaju da ih neko uzme. Ko ih uzme prije
 * nego što su gotove, dovrši ih odjednom.
 */
export class Priprema<K, T extends { unisti(): void }> {
  private red = new Map<K, { alat: Alat; posao: Posao<T>; gotovo?: T }>();

  constructor(private napravi: (k: K, alat: Alat) => Posao<T>) {}

  private nadji(k: K, alat: Alat) {
    let r = this.red.get(k);
    // Poslije ponovnog pokretanja scene stari alat više ne važi.
    if (r && r.alat !== alat) {
      r.gotovo?.unisti();
      r = undefined;
    }
    if (!r) this.red.set(k, (r = { alat, posao: this.napravi(k, alat) }));
    return r;
  }

  /** Jedan korak od najviše oko `ms`; true kad je sve gotovo. */
  pripremaj(k: K, alat: Alat, ms: number): boolean {
    const r = this.nadji(k, alat);
    r.gotovo ??= radi(r.posao, ms)?.gotovo;
    return r.gotovo !== undefined;
  }

  uzmi(k: K, alat: Alat): T {
    const r = this.nadji(k, alat);
    this.red.delete(k);
    return r.gotovo ?? dokraja(r.posao);
  }
}
