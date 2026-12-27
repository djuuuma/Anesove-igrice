/** Sitni alat za tekst: izbor po sjemenu (isto sjeme = isti papir) i ćirilica. */

/** Miješa sjeme i „so“ u cijeli broj 0 … 2³²−1. Radi i za decimalno sjeme. */
export function mijesaj(sjeme: number, so: number): number {
  let h = (Math.imul(Math.floor(sjeme) ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(so + 1, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

export const izaberi = <T>(lista: readonly T[], sjeme: number, so = 0): T => lista[mijesaj(sjeme, so) % lista.length]!;

/** 0 … 1 po sjemenu. */
export const udio = (sjeme: number, so: number): number => mijesaj(sjeme, so) / 4294967296;

const SLOVA: Readonly<Record<string, string>> = {
  a: 'а', b: 'б', v: 'в', g: 'г', d: 'д', đ: 'ђ', e: 'е', ž: 'ж', z: 'з', i: 'и', j: 'ј', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о',
  p: 'п', r: 'р', s: 'с', t: 'т', ć: 'ћ', u: 'у', f: 'ф', h: 'х', c: 'ц', č: 'ч', š: 'ш', lj: 'љ', nj: 'њ', dž: 'џ',
};

/** Latinica → ćirilica (lj, nj i dž su jedno slovo). */
export function cirilica(t: string): string {
  return t.replace(/lj|nj|dž|[a-zčćžšđ]/gi, (s) => {
    const c = SLOVA[s.toLowerCase()];
    if (!c) return s;
    return s[0] === s[0]!.toLowerCase() ? c : c.toUpperCase();
  });
}
