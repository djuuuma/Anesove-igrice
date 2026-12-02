/** Rezultat jedne odigrane partije koji igra javlja launcheru. */
export interface GameResult {
  score: number;
  durationMs: number;
}

/** Ono što launcher daje igri kad je pokrene. */
export interface GameContext {
  /** Najbolji rezultat trenutnog korisnika (null ako još nema). */
  bestScore: number | null;
  /** ID prijavljenog igrača (null = gost). Igra ga koristi za lokalno pamćenje po igraču. */
  playerId: string | null;
  /** Da li je zvuk uključen (postavka launchera). */
  soundOn: boolean;
  /** Da li je vibracija uključena (postavka launchera). */
  vibrationOn: boolean;
  /** Igra ovo pozove kad partija završi. */
  onGameOver(result: GameResult): void;
  /** Igra traži povratak na početni ekran launchera. */
  onExit(): void;
}

/** Svaka igra u launcheru implementira ovaj interfejs. */
export interface GameModule {
  slug: string;
  name: string;
  /** Kratki opis (ne prikazuje se na početnom ekranu). */
  description: string;
  /** Boja kartice u launcheru. */
  accent: string; // CSS background: boja ili gradijent, dovoljno taman za bijeli tekst
  /** URL logoa igre (kvadratna slika, prikazuje se na kartici). */
  logo: string;
  /**
   * Šta rang-lista broji: 'best' = najbolji rezultat (podrazumijevano),
   * 'wins' = ukupan broj pobjeda u dvobojima (samo za igru koja koristi tabelu `duels`).
   */
  leaderboard?: 'best' | 'wins';
  /** Pokreni igru u zadatom elementu; vraća funkciju za gašenje. */
  mount(container: HTMLElement, ctx: GameContext): () => void;
}
