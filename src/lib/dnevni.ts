/**
 * Dnevni izazov — čista logika, bez mreže (plan: docs/plan-dnevni-izazov.md): dan po sarajevskom
 * vremenu, seed podjele, kratki datum, vrijeme do novog izazova i red rezultata koji čekaju
 * slanje. Baza (0049) prima samo igre iz `DNEVNE_IGRE` i samo danas i juče.
 */

/** ID-evi rezultata (slug ili mod) koji imaju dnevni izazov; isti spisak je u checku 0049. */
export const DNEVNE_IGRE = ['soliter', 'soliter-spider', 'slozi'] as const;
export type DnevnaIgra = (typeof DNEVNE_IGRE)[number];

export function jeDnevnaIgra(id: unknown): id is DnevnaIgra {
  return typeof id === 'string' && (DNEVNE_IGRE as readonly string[]).includes(id);
}

const ZONA = 'Europe/Sarajevo';
const DAN = /^(\d{4})-(\d{2})-(\d{2})$/;
const SAT_MS = 3_600_000;
const DAN_MS = 86_400_000;

/** Današnji dan izazova, `GGGG-MM-DD` po sarajevskom vremenu (mijenja se u ponoć, i ljeti i zimi). */
export function danas(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Da li je tekst ispravan dan oblika `GGGG-MM-DD` (postojeći datum). */
export function jeDan(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = DAN.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === s;
}

/** Dan pomjeren za `dana` (npr. −1 = juče). */
export function pomakniDan(dan: string, dana: number): string {
  const m = DAN.exec(dan);
  if (!m) return dan;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + dana)).toISOString().slice(0, 10);
}

export const juce = (dan: string): string => pomakniDan(dan, -1);

/**
 * Seed podjele: 32-bitni FNV-1a od `dnevni:v1:<dan>:<igra>`. Promjena načina dijeljenja u igri
 * ide uz `v2` (od sljedećeg dana), inače bi dvije verzije aplikacije dale različite podjele.
 */
export function dnevniSeed(dan: string, igra: string): number {
  let h = 0x811c9dc5;
  for (const ch of `dnevni:v1:${dan}:${igra}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h | 0;
}

/** Kratki datum za natpis, npr. „19. 12.“. */
export function kratkiDatum(dan: string): string {
  const m = DAN.exec(dan);
  return m ? `${Number(m[3])}. ${Number(m[2])}.` : dan;
}

/** Milisekundi do sljedeće ponoći po sarajevskom vremenu (i na dan promjene sata). */
export function doNovogIzazova(now: Date = new Date()): number {
  const dio = (type: string, parts: Intl.DateTimeFormatPart[]) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const odPonoci = ((dio('hour', parts) * 60 + dio('minute', parts)) * 60 + dio('second', parts)) * 1000 + now.getMilliseconds();
  // Ponoć je uvijek na punom satu (pomak zone je cijeli broj sati), pa se dan promjene sata
  // (23 ili 25 sati) ispravi za jedan sat.
  const sad = danas(now);
  let t = now.getTime() + DAN_MS - odPonoci;
  if (danas(new Date(t)) === sad) t += SAT_MS;
  else if (t - SAT_MS > now.getTime() && danas(new Date(t - SAT_MS)) !== sad) t -= SAT_MS;
  return Math.max(t - now.getTime(), 0);
}

/** „Novi izazov za 5 h 12 min“. */
export function tekstDoNovog(ms: number): string {
  const min = Math.ceil(ms / 60_000);
  if (min <= 1) return 'Novi izazov za manje od minute';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `Novi izazov za ${h > 0 ? `${h} h ` : ''}${m > 0 || h === 0 ? `${m} min` : ''}`.trimEnd();
}

/** Trajanje pokušaja za listu: „4:05“ ili „1:02:03“. */
export function trajanje(ms: number): string {
  const s = Math.max(Math.round(ms / 1000), 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

// ---------------------------------------------------------------------------
// Rezultati koji čekaju slanje (nema interneta): mali red samo za izazov, po igraču
// ---------------------------------------------------------------------------

export interface NeposlanDnevni {
  igra: DnevnaIgra;
  dan: string;
  score: number;
  durationMs: number;
}

export type DnevniStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function defaultStorage(): DnevniStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export const neposlanoKljuc = (userId: string): string => `dnevni.neposlano.${userId}`;

function jeNeposlan(v: unknown): v is NeposlanDnevni {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    jeDnevnaIgra(o.igra) &&
    jeDan(o.dan) &&
    Number.isInteger(o.score) && (o.score as number) >= 0 && (o.score as number) <= 10_000_000 &&
    Number.isInteger(o.durationMs) && (o.durationMs as number) >= 0 && (o.durationMs as number) <= 86_400_000
  );
}

/** Red sa uređaja; samo ispravne stavke iz dana koje baza još prima (danas i juče). */
export function ucitajNeposlane(userId: string, danasDan: string = danas(), storage = defaultStorage()): NeposlanDnevni[] {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(neposlanoKljuc(userId)) ?? '[]');
    if (!Array.isArray(raw)) return [];
    const od = juce(danasDan);
    return raw.filter(jeNeposlan).filter((n) => n.dan >= od && n.dan <= danasDan);
  } catch {
    return [];
  }
}

function sacuvaj(userId: string, red: readonly NeposlanDnevni[], storage: DnevniStorage | null): boolean {
  if (!storage) return false;
  try {
    if (red.length === 0) storage.removeItem(neposlanoKljuc(userId));
    else storage.setItem(neposlanoKljuc(userId), JSON.stringify(red));
    return true;
  } catch {
    return false;
  }
}

/**
 * Stavi rezultat u red. Računa se prvi završeni pokušaj, pa postojeća stavka za istu igru i dan
 * ostaje. false = telefon ne da pisati.
 */
export function staviNeposlan(
  userId: string,
  item: Omit<NeposlanDnevni, 'igra'> & { igra: string },
  danasDan: string = danas(),
  storage = defaultStorage(),
): boolean {
  if (!jeNeposlan(item)) return false;
  const red = ucitajNeposlane(userId, danasDan, storage);
  if (red.some((n) => n.igra === item.igra && n.dan === item.dan)) return true;
  return sacuvaj(userId, [...red, item], storage);
}

/** Ukloni poslanu (ili odbijenu) stavku. */
export function ukloniNeposlan(
  userId: string,
  igra: string,
  dan: string,
  danasDan: string = danas(),
  storage = defaultStorage(),
): void {
  const red = ucitajNeposlane(userId, danasDan, storage);
  sacuvaj(userId, red.filter((n) => !(n.igra === igra && n.dan === dan)), storage);
}
