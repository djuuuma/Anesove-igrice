/**
 * Značke Slagalice koje javlja igra (docs/plan-dostignuca.md §6, §8): složena riječ (broj
 * pločica), Skocko pogođen u prvom pokušaju i tačan broj u Mom broju. Samo ono što je igrač sam
 * uradio u rundi koja je upravo otkrivena (faza `reveal`); čisto, bez mreže.
 */
import type { Duel, Side } from './duel';
import type { Grupa } from './grupa';

/** [ID značke, vrijednost] za `ctx.onAchievement`. */
export type Javljanje = readonly [id: string, vrijednost: number];

/** Najduža riječ koju baza prima (dostignuca_spisak.granica). */
const MAX_RIJEC = 12;

function rijec(res: { valid: boolean; len: number } | undefined): Javljanje[] {
  return res && res.valid && res.len > 0 ? [['sestoboj.rijec', Math.min(res.len, MAX_RIJEC)]] : [];
}

/** Ključ runde: javlja se jednom po rundi. */
export const rundaKljuc = (id: string, stage: number) => `${id}:${stage}`;

/** Dvoboj: šta javiti za moju stranu kad je runda otkrivena. */
export function duelZnacke(d: Pick<Duel, 'phase' | 'stageData' | 'stageResult'>, side: Side): Javljanje[] {
  const r = d.stageResult;
  if (d.phase !== 'reveal' || !r) return [];
  switch (r.type) {
    case 'rijec':
      return rijec(r[side]);
    case 'broj':
      return d.stageData?.type === 'broj' && r[side].value !== null && r[side].value === d.stageData.target
        ? [['sestoboj.moj-broj', 1]]
        : [];
    case 'sifra':
      return r.solvedBy === side && r.attempt === 1 ? [['sestoboj.skocko', 1]] : [];
    default:
      return [];
  }
}

/** Grupa: šta javiti za moje mjesto kad je runda otkrivena. */
export function grupaZnacke(g: Pick<Grupa, 'phase' | 'stageData' | 'stageResult'>, seat: number): Javljanje[] {
  const r = g.stageResult;
  if (g.phase !== 'reveal' || !r) return [];
  switch (r.type) {
    case 'rijec':
      return rijec(r.igraci[seat]);
    case 'broj': {
      const moj = r.igraci[seat];
      return g.stageData?.type === 'broj' && moj && moj.value !== null && moj.value === g.stageData.target
        ? [['sestoboj.moj-broj', 1]]
        : [];
    }
    case 'sifra':
      return r.igraci[seat]?.attempt === 1 ? [['sestoboj.skocko', 1]] : [];
    default:
      return [];
  }
}
