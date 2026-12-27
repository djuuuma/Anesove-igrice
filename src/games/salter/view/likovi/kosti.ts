/** Kosti lika. Sve su djeca grupe, osim dijelova lica, koji su djeca glave. */
export const K = {
  trup: 0,
  grudi: 1,
  vrat: 2,
  glava: 3,
  okoL: 4,
  okoD: 5,
  kapakL: 6,
  kapakD: 7,
  donjiL: 8,
  donjiD: 9,
  obrvaL: 10,
  obrvaD: 11,
  ustaL: 12,
  ustaD: 13,
  usna: 14,
  nadlakticaL: 15,
  nadlakticaD: 16,
  podlakticaL: 17,
  podlakticaD: 18,
  sakaL: 19,
  sakaD: 20,
  kaziprstL: 21,
  kaziprstD: 22,
  prstiL: 23,
  prstiD: 24,
  /** Rekviziti: predmet u lijevoj ruci, u desnoj, na stolu i još jedan slobodan. */
  uLijevoj: 25,
  uDesnoj: 26,
  naStolu: 27,
  dodatak: 28,
} as const;
export const BROJ_KOSTIJU = 29;

/** Mjere ruku (dm): rame, dužina nadlaktice i podlaktice. */
export const RUKA = { x: 1.62, y: 1.72, z: 0.02, nad: 1.5, pod: 1.42 } as const;
