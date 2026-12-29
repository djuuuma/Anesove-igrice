/**
 * Četvrti: grupe od po tri mape, redom kojim se otvaraju (prošireni plan §2). Svaka ima svoj spisak
 * talasa (`data/talasi.ts`). Četvrt se dodaje ovdje tek kad joj mape postoje.
 */
export const CETVRTI = [
  { id: 'carsija', naziv: 'Čaršija' },
  { id: 'stari-grad', naziv: 'Stari grad' },
] as const;

export type Cetvrt = (typeof CETVRTI)[number]['id'];

export const nazivCetvrti = (id: string): string => CETVRTI.find((c) => c.id === id)?.naziv ?? id;
