import type { IconName } from '../lib/icons';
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
  /** Stari dnevni izazov (vidi `DnevniIzazov`); launcher ga više ne čita. */
  dnevni?: string;
}

/**
 * Stari dnevni izazov (ista podjela, jedan pokušaj; docs/plan-dnevni-izazov.md). Launcher ga više
 * ne pokreće: izazov je sada cilj u običnoj partiji (docs/plan-dnevni-cilj.md) i igra o njemu ne
 * zna ništa. Ovaj tip i polja `dnevni` ostaju dok ih Soliter i Block Blast ne izbace (TODO).
 */
export interface DnevniIzazov {
  /** Dan, `GGGG-MM-DD` po sarajevskom vremenu. */
  dan: string;
  /** ID rezultata (slug ili GameMode.id), npr. 'soliter-spider'. */
  igra: string;
  /** Seed podjele: `dnevniSeed(dan, igra)` iz src/lib/dnevni.ts. */
  seed: number;
}

/** Mod igre s vlastitim rekordom i rang-listom. */
export interface GameMode {
  /** games.id u bazi; ne mijenjati nakon prvih rezultata. */
  id: string;
  name: string;
}

/**
 * Značka (dostignuće) igre, za profil igrača (plan: docs/plan-dostignuca.md). Pragove, izvor i
 * bodove drži baza (`dostignuca_spisak`, 0047); igra daje samo tekst i ikonicu.
 */
export interface GameAchievement {
  /** `<games.id>.<ime>`, npr. 'slozi.kombo'; nikad se ne mijenja nakon objave. */
  id: string;
  name: string;
  icon: IconName;
  /** Šta se broji, ispod imena u detalju značke, npr. „pobjede u dvoboju i grupi“. */
  description: string;
  /**
   * Uslov jednog stepena: `{n}` = prag, `{w}` = riječ iz `words` za taj broj, npr.
   * „{n} {w}“ → „10 pobjeda“. Podvig (jedna značka) obično nema broja: „Skocko iz prve“.
   */
  goal: string;
  /** Oblici riječi za 1 / 2–4 / 5+, npr. ['pobjeda', 'pobjede', 'pobjeda']. */
  words?: readonly [one: string, few: string, many: string];
  /** Kako se prikazuje broj (prag i napredak); podrazumijevano „10 000“. Npr. vrijeme „3:00“. */
  format?: (n: number) => string;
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
  /**
   * Igra javlja vrijednost za svoju značku s izvorom „igra“ (npr. ('slozi.kombo', 5), za podvig
   * bez broja samo ID). Smije javljati više puta i bilo kad; launcher šalje samo veću vrijednost
   * od već poslane (gost i isključen sistem: ništa).
   */
  onAchievement(id: string, value?: number): void;
  /** Igra je sačuvala napredak na nalogu (npr. Block Escape): launcher ponovo provjeri značke. */
  onProgressSaved(): void;
  /** Stari dnevni izazov (vidi `DnevniIzazov`); launcher ga više ne šalje. */
  dnevni?: DnevniIzazov | null;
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
   * vlastita rang-lista igre (CustomLeaderboard), ili 'nema' = igra bez rang-liste: launcher tada
   * ne pokazuje trofej, a adresa rang-liste vodi na igru.
   */
  leaderboard?: 'best' | 'wins' | 'nema' | CustomLeaderboard;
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
  /** Značke igre redom kako se prikazuju na profilu (tekst; pravila su u bazi). */
  achievements?: readonly GameAchievement[];
  /** Stari dnevni izazov (vidi `DnevniIzazov`); launcher ga više ne čita. */
  dnevni?: readonly string[];
  /**
   * Pokreni igru u zadatom elementu; vraća funkciju za gašenje. Igra koja kod učitava tek ovdje
   * dotle pokazuje samo tekst „Učitavam…“: launcher iznad nje drži uvod dok taj tekst ne nestane.
   * Ako se poslije koda još sprema prizor, njen element do prvog kadra nosi `data-ucitava`.
   * Uvod pri ulasku pravi launcher (`launcher/uvod/`), pa ga igra nema.
   */
  mount(container: HTMLElement, ctx: GameContext): () => void;
}
