/** Oblici riječi uz broj: za 1, za 2–4 i za 5+ (npr. partija / partije / partija). */
export type WordForms = readonly [one: string, few: string, many: string];

/** Oblik riječi za broj: 1 (21, 31…), 2–4 (22–24…), ostalo; 11–14 uvijek treći oblik. */
export function countWord(n: number, forms: WordForms): string {
  const d = n % 10;
  const dd = n % 100;
  if (dd >= 11 && dd <= 14) return forms[2];
  if (d === 1) return forms[0];
  if (d >= 2 && d <= 4) return forms[1];
  return forms[2];
}
