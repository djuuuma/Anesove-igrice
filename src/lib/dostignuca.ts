/**
 * Značke (dostignuća), nivo i avatar — čista logika, bez mreže (plan: docs/plan-dostignuca.md).
 * Pravila znački (pragovi, izvor) su u bazi (0047, Šalter 0051, Sudoku 0052, Klikeri 0054); ovdje su bodovi, nivoi, tekst zajedničkih i
 * tajnih znački, stanje značke za prikaz i red vrijednosti koje javljaju igre.
 * Bodovi i nivoi moraju biti isti kao u migraciji 0047 (`_dostignuca_bodovi_stepena`,
 * `_dostignuca_nivo`, `_dostignuca_okvir`).
 */
import type { GameAchievement, GameModule } from '../games/types';
import { countWord, type WordForms } from './rijeci';

/**
 * Prekidač za objavu (plan §12), uključen u 0.50.0 (baza: 0048_dostignuca_on.sql). Kad je false,
 * aplikacija izgleda kao prije značaka (nema profila ni avatara, Postavke imaju nalog i
 * statistiku, `onAchievement` ne radi ništa); tada se značke mogu probati na jednom uređaju:
 * localStorage `igrice.dostignuca.proba` = '1'. Uklanja se u čišćenju poslije objave (TODO).
 */
export const DOSTIGNUCA_UKLJUCENA = true;
export const PROBA_KLJUC = 'igrice.dostignuca.proba';

export function dostignucaUkljucena(): boolean {
  if (DOSTIGNUCA_UKLJUCENA) return true;
  try {
    return localStorage.getItem(PROBA_KLJUC) === '1';
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Bodovi i nivoi
// ---------------------------------------------------------------------------

/** Bodovi stepena: bronza 10, srebro 25, zlato 50; podvig i tajna (jedna značka) 25. */
export function bodoviStepena(brojStepena: number, stepen: number): number {
  if (brojStepena === 1) return 25;
  return stepen === 1 ? 10 : stepen === 2 ? 25 : 50;
}

/** Ukupno bodova potrebno za nivo n: 5·(n−1)·(n+2). */
export function bodoviZaNivo(n: number): number {
  return 5 * (n - 1) * (n + 2);
}

/** Najveći nivo za te bodove (najmanje 1). */
export function nivoIzBodova(bodovi: number): number {
  let n = 1;
  while (bodoviZaNivo(n + 1) <= bodovi) n++;
  return n;
}

const IMENA_NIVOA: readonly [od: number, ime: string][] = [
  [14, 'Legenda mahale'],
  [11, 'Gazda'],
  [8, 'Domaćin'],
  [5, 'Stalni gost'],
  [3, 'Komšija'],
  [1, 'Novajlija'],
];

export function imeNivoa(n: number): string {
  return IMENA_NIVOA.find(([od]) => n >= od)?.[1] ?? 'Novajlija';
}

/** Okviri avatara: 0 bez, 1 bronzani, 2 srebrni, 3 zlatni, 4 zlatni sa sjajem. */
export const OKVIRI: readonly { id: number; ime: string; odNivoa: number }[] = [
  { id: 0, ime: 'bez okvira', odNivoa: 1 },
  { id: 1, ime: 'bronzani', odNivoa: 5 },
  { id: 2, ime: 'srebrni', odNivoa: 8 },
  { id: 3, ime: 'zlatni', odNivoa: 11 },
  { id: 4, ime: 'sa sjajem', odNivoa: 14 },
];

/** Najbolji okvir koji nivo otključava. */
export function okvirZaNivo(n: number): number {
  return [...OKVIRI].reverse().find((o) => n >= o.odNivoa)?.id ?? 0;
}

/** Napredak do sljedećeg nivoa: koliko bodova ima i treba unutar nivoa (za traku). */
export function napredakNivoa(bodovi: number): { nivo: number; od: number; do: number } {
  const nivo = nivoIzBodova(bodovi);
  return { nivo, od: bodoviZaNivo(nivo), do: bodoviZaNivo(nivo + 1) };
}

// ---------------------------------------------------------------------------
// Avatar
// ---------------------------------------------------------------------------

/** Ikonice avatara (null = slovo imena). Isti spisak je u bazi (profiles_avatar_check). */
export const AVATARI = ['fildzan', 'dzezva', 'sebilj', 'most', 'golub', 'tramvaj', 'lopta', 'macka', 'zvijezda'] as const;
export type AvatarIkonica = (typeof AVATARI)[number];

/** Boje avatara (isti ID-evi kao u bazi). */
export const BOJE_AVATARA: Readonly<Record<string, string>> = {
  plava: '#2549c4',
  ljubicasta: '#8a2bd6',
  petrolej: '#2b94ac',
  zelena: '#2f8f5b',
  bakar: '#a35b2b',
  crvena: '#c0392b',
  oker: '#b8860b',
  grafit: '#4a5260',
};
export const BOJE_ID = Object.keys(BOJE_AVATARA);

/** Boja novog igrača (nije izabrao): uvijek ista za isti ID, ništa se ne upisuje. */
export function bojaIzId(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return BOJE_ID[h % BOJE_ID.length];
}

export function isAvatarIkonica(v: unknown): v is AvatarIkonica {
  return typeof v === 'string' && (AVATARI as readonly string[]).includes(v);
}

// ---------------------------------------------------------------------------
// Spisak za prikaz (tekst) i grupe
// ---------------------------------------------------------------------------

/** Značke za sve igre (tekst; pragovi su u bazi). */
export const ZAJEDNICKE: readonly GameAchievement[] = [
  {
    id: 'zajednicko.dani',
    name: 'Vjeran',
    icon: 'kalendar',
    description: 'dani zaredom s bar jednom partijom',
    goal: '{n} {w} zaredom',
    words: ['dan', 'dana', 'dana'],
  },
  {
    id: 'zajednicko.partije',
    name: 'Zaigran',
    icon: 'igra',
    description: 'partije u svim igrama',
    goal: '{n} {w}',
    words: ['partija', 'partije', 'partija'],
  },
  {
    id: 'zajednicko.svestrani',
    name: 'Svestrani',
    icon: 'asocijacije',
    description: 'bar jedna partija u svakoj igri',
    goal: 'Partija u svakoj igri s početnog ekrana',
  },
];

/** Tajne značke: uslov se ne vidi dok se ne otključaju. */
export const TAJNE: readonly GameAchievement[] = [
  {
    id: 'tajno.nocna-ptica',
    name: 'Noćna ptica',
    icon: 'mjesec',
    description: 'partija kasno u noć',
    goal: 'Partija završena između 1 i 5 ujutro',
  },
  {
    id: 'tajno.docek',
    name: 'Doček',
    icon: 'prasak',
    description: 'partija za Novu godinu',
    goal: 'Partija oko ponoći za Novu godinu',
  },
  {
    id: 'tajno.za-dlaku',
    name: 'Za dlaku',
    icon: 'rekord',
    description: 'pobjeda u dvoboju Slagalice',
    goal: 'Pobjeda u dvoboju s jednim bodom razlike',
  },
  {
    id: 'tajno.ne-predaje-se',
    name: 'Ne predaje se',
    icon: 'stit',
    description: 'pobjeda u Slagalici',
    goal: 'Pobjeda odmah poslije 5 poraza zaredom',
  },
  {
    id: 'salter.garaza',
    name: 'Legalizovano',
    icon: 'garaza',
    description: 'garaža strica Milana u Šalteru',
    goal: 'Ispraćena cijela priča strica Milana',
  },
];

export interface GrupaZnacki {
  /** Slug igre, 'zajednicko' ili 'tajno'. */
  id: string;
  name: string;
  /** Dvije boje emajla (svjetlija, tamnija). */
  boje: readonly [string, string];
  znacke: readonly GameAchievement[];
}

const BOJE_ZAJEDNICKE: readonly [string, string] = ['#857a92', '#2a2430'];
const BOJE_TAJNE: readonly [string, string] = ['#3e3160', '#120e1c'];

/** Boje emajla iz `accent` igre: prva boja malo posvijetljena, druga kakva jeste. */
export function bojeIzAccenta(accent: string): readonly [string, string] {
  const hex = accent.match(/#[0-9a-f]{6}\b/gi) ?? [];
  const [prva, druga = prva] = hex;
  if (!prva || !druga) return BOJE_ZAJEDNICKE;
  return [posvijetli(prva, 0.18), druga];
}

/** Pomiješaj boju s bijelom (k = 0…1). */
export function posvijetli(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (255 - c) * k));
  return '#' + ch.map((c) => c.toString(16).padStart(2, '0')).join('');
}

/** Grupe znački redom kao kartice na početnom ekranu, pa „Sve igre“ i „Tajne“. */
export function grupeZnacki(games: readonly Pick<GameModule, 'slug' | 'name' | 'accent' | 'achievements'>[]): GrupaZnacki[] {
  const out: GrupaZnacki[] = [];
  for (const g of games) {
    if (g.achievements?.length) out.push({ id: g.slug, name: g.name, boje: bojeIzAccenta(g.accent), znacke: g.achievements });
  }
  out.push({ id: 'zajednicko', name: 'Sve igre', boje: BOJE_ZAJEDNICKE, znacke: ZAJEDNICKE });
  out.push({ id: 'tajno', name: 'Tajne', boje: BOJE_TAJNE, znacke: TAJNE });
  return out;
}

/** Značka po ID-u iz grupa, s grupom kojoj pripada. */
export function nadjiZnacku(grupe: readonly GrupaZnacki[], id: string): { grupa: GrupaZnacki; znacka: GameAchievement } | null {
  for (const grupa of grupe) {
    const znacka = grupa.znacke.find((z) => z.id === id);
    if (znacka) return { grupa, znacka };
  }
  return null;
}

/** Broj za prikaz: „10 000“. */
export function brojTekst(n: number): string {
  return Math.round(n).toLocaleString('bs-BA');
}

/** Vrijeme iz milisekundi: „3:00“, „1:30“. */
export function vrijemeTekst(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Uslov stepena, npr. „10 pobjeda“, „Pobjeda za manje od 3:00“. */
export function uslovTekst(z: GameAchievement, prag: number): string {
  const n = (z.format ?? brojTekst)(prag);
  const w = z.words ? countWord(prag, z.words) : '';
  const t = z.goal.replace('{n}', n).replace('{w}', w).replace(/\s+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const IMENA_STEPENA = ['bronza', 'srebro', 'zlato'] as const;

// ---------------------------------------------------------------------------
// Stanje značke (iz podataka profila)
// ---------------------------------------------------------------------------

/** Pravilo značke kako ga vraća baza (`profil().spisak`). */
export interface PraviloZnacke {
  id: string;
  pragovi: readonly number[];
  manje: boolean;
  tajna: boolean;
}

export interface OtkljucanStepen {
  id: string;
  stepen: number;
  at: string;
}

export interface StanjeZnacke {
  pravilo: PraviloZnacke;
  /** 1 = podvig ili tajna, 3 = bronza/srebro/zlato. */
  brojStepena: number;
  /** Najveći otključan stepen (0 = ništa). */
  stepen: number;
  /** Kad je otključan koji stepen (indeks = stepen − 1). */
  datumi: readonly (string | null)[];
  /** Trenutna vrijednost mjere (null = još ništa ili tajna). */
  vrijednost: number | null;
  /** Napredak do sljedećeg stepena, 0…1 (1 kad je sve otključano). */
  napredak: number;
}

/** Napredak vrijednosti prema pragu: više je bolje → v / prag; manje je bolje → prag / v. */
export function napredakPrema(prag: number, vrijednost: number | null, manje: boolean): number {
  if (vrijednost === null || !(prag > 0)) return 0;
  const k = manje ? (vrijednost > 0 ? prag / vrijednost : 1) : vrijednost / prag;
  return Math.max(0, Math.min(1, k));
}

export function stanjeZnacke(
  pravilo: PraviloZnacke,
  otkljucano: readonly OtkljucanStepen[],
  vrijednost: number | null | undefined,
): StanjeZnacke {
  const brojStepena = pravilo.pragovi.length;
  const datumi = pravilo.pragovi.map((_, i) => otkljucano.find((o) => o.id === pravilo.id && o.stepen === i + 1)?.at ?? null);
  let stepen = 0;
  datumi.forEach((d, i) => {
    if (d) stepen = Math.max(stepen, i + 1);
  });
  const v = vrijednost ?? null;
  const napredak = stepen >= brojStepena ? 1 : napredakPrema(pravilo.pragovi[stepen], v, pravilo.manje);
  return { pravilo, brojStepena, stepen, datumi, vrijednost: v, napredak };
}

// ---------------------------------------------------------------------------
// Poruka o novim značkama
// ---------------------------------------------------------------------------

export interface NovaZnacka {
  id: string;
  stepen: number;
}

/** Bodovi za nove stepene (prema spisku iz baze ili, ako ga nema, kao stepen od 3). */
export function bodoviNovih(novo: readonly NovaZnacka[], brojStepena: (id: string) => number): number {
  return novo.reduce((s, z) => s + bodoviStepena(brojStepena(z.id), z.stepen), 0);
}

const ZNACKE_RIJECI: WordForms = ['nova značka', 'nove značke', 'novih znački'];

/** „3 nove značke“, „5 novih znački“. */
export function novihZnackiTekst(n: number): string {
  return `${n} ${countWord(n, ZNACKE_RIJECI)}`;
}

// ---------------------------------------------------------------------------
// Red vrijednosti koje javljaju igre (čisto; čuvanje je u dostignucaApi.ts)
// ---------------------------------------------------------------------------

export type Mjere = Record<string, number>;

/** Najviše mjera u jednom pozivu (isto kao u bazi). */
export const MJERA_U_POZIVU = 20;

/** Pročitaj sačuvane mjere; sve neispravno se odbacuje. */
export function parseMjere(raw: string | null): Mjere {
  if (!raw) return {};
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: Mjere = {};
    for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
      if (/^[a-z0-9-]{1,40}\.[a-z0-9-]{1,40}$/.test(k) && typeof n === 'number' && Number.isInteger(n) && n >= 0) out[k] = n;
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Dodaj vrijednost u red ako je veća od svega već poslanog i već u redu; inače null (nema šta
 * slati). Neispravan ID ili vrijednost → null.
 */
export function dodajMjeru(red: Mjere, poslano: Mjere, id: string, vrijednost: number): Mjere | null {
  if (!/^[a-z0-9-]{1,40}\.[a-z0-9-]{1,40}$/.test(id)) return null;
  const v = Math.floor(vrijednost);
  if (!Number.isFinite(v) || v < 0) return null;
  if (v <= Math.max(red[id] ?? -1, poslano[id] ?? -1)) return null;
  return { ...red, [id]: v };
}

/** Šta poslati sada: najviše MJERA_U_POZIVU iz reda. */
export function zaSlanje(red: Mjere): Mjere {
  return Object.fromEntries(Object.entries(red).slice(0, MJERA_U_POZIVU));
}

/** Poslije uspješnog slanja: iz reda izlazi poslano (osim ako je u međuvremenu stiglo veće). */
export function poslijeSlanja(red: Mjere, poslano: Mjere, poslato: Mjere): { red: Mjere; poslano: Mjere } {
  const noviRed: Mjere = {};
  for (const [k, v] of Object.entries(red)) if (!(k in poslato) || v > poslato[k]) noviRed[k] = v;
  const novoPoslano: Mjere = { ...poslano };
  for (const [k, v] of Object.entries(poslato)) novoPoslano[k] = Math.max(novoPoslano[k] ?? 0, v);
  return { red: noviRed, poslano: novoPoslano };
}
