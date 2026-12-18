import type { LeaderboardRow } from '../lib/scores';

/** Rang-lista koju igra sama učitava (npr. iz svoje tabele napretka). */
export interface CustomLeaderboard {
  /** Kratki natpis iznad liste, npr. „Nivo na kojem je igrač“. */
  note: string;
  /** Učitaj najviše `limit` redova, već poredanih. */
  load(limit: number): Promise<LeaderboardRow[]>;
  /**
   * Vrijednost prijavljenog igrača za karticu na početnom ekranu (ista mjera kao `load`,
   * prikazuje se kroz `format`); null = još nema.
   */
  loadMine(): Promise<number | null>;
  /** Kako se prikazuje vrijednost reda, npr. „Nivo 37“. */
  format(value: number): string;
}

/** Rezultat jedne odigrane partije koji igra javlja launcheru. */
export interface GameResult {
  score: number;
  durationMs: number;
  /** Mod u kojem je rezultat postignut (GameMode.id). Bez njega se čuva pod slugom igre. */
  mode?: string;
}

/** Mod igre s vlastitim rekordom i rang-listom. */
export interface GameMode {
  /** games.id u bazi; ne mijenjati nakon prvih rezultata. */
  id: string;
  name: string;
}

/** Ono što launcher daje igri kad je pokrene. */
export interface GameContext {
  /** Najbolji rezultat trenutnog korisnika (null ako još nema). */
  bestScore: number | null;
  /** Rekordi ove igre po ID-u (slug ili GameMode.id), samo za one koji postoje. */
  bestScores: Readonly<Record<string, number>>;
  /** ID prijavljenog igrača (null = gost). Igra ga koristi za lokalno pamćenje po igraču. */
  playerId: string | null;
  /** Da li je zvuk uključen (postavka launchera). */
  soundOn: boolean;
  /** Da li je vibracija uključena (postavka launchera). */
  vibrationOn: boolean;
  /** Igra s modovima javlja koji je otvoren (null = izbor moda), za dugme rang-liste. */
  onModeChange(mode: string | null): void;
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
   * 'wins' = ukupan broj pobjeda u dvobojima (samo za igru koja koristi tabelu `duels`),
   * ili vlastita rang-lista igre (CustomLeaderboard).
   */
  leaderboard?: 'best' | 'wins' | CustomLeaderboard;
  /**
   * Statistika u Postavkama: riječ za broj upisanih rezultata, za 1, 2–4 i 5+ (npr. ['nivo',
   * 'nivoa', 'nivoa'] kad igra upisuje rezultat po riješenom nivou). Podrazumijevano
   * partija / partije / partija; igre s drugom riječi ne ulaze u „Ukupno partija“.
   */
  statsUnit?: readonly [one: string, few: string, many: string];
  /**
   * Statistika u Postavkama: rezultat od kojeg je partija pobjeda, po ID-u rezultata (slug ili
   * mod), npr. { soliter: 1000 }. Tada se uz partije pokaže i postotak pobjeda.
   */
  statsWinScore?: Readonly<Record<string, number>>;
  /** Modovi s odvojenim rezultatima. ID prvog mora biti isti kao slug. */
  modes?: readonly GameMode[];
  /**
   * Da li ovaj igrač (null = gost) ima započetu partiju koju bi igra nastavila; tada kartica na
   * početnom ekranu pokazuje „Nastavi“. Mora biti brzo i sinhrono i nikad ne baca grešku
   * (localStorage čitati u try/catch).
   */
  hasSavedRun?(playerId: string | null): boolean;
  /** Pokreni igru u zadatom elementu; vraća funkciju za gašenje. */
  mount(container: HTMLElement, ctx: GameContext): () => void;
}
