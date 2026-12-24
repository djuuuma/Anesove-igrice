/**
 * Dnevni izazov — čista logika, bez mreže (plan: docs/plan-dnevni-cilj.md): dan po sarajevskom
 * vremenu, kratki datum, vrijeme do novog izazova i prikaz cilja. Cilj dana, moj napredak i XP
 * računa baza (0050), pozivi su u dnevniApi.ts.
 */

const ZONA = 'Europe/Sarajevo';
const DAN = /^(\d{4})-(\d{2})-(\d{2})$/;
const SAT_MS = 3_600_000;
const DAN_MS = 86_400_000;

/** Današnji dan izazova, `GGGG-MM-DD` po sarajevskom vremenu (mijenja se u ponoć, i ljeti i zimi). */
export function danas(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Dan pomjeren za `dana` (npr. −1 = juče). */
export function pomakniDan(dan: string, dana: number): string {
  const m = DAN.exec(dan);
  if (!m) return dan;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + dana)).toISOString().slice(0, 10);
}

export const juce = (dan: string): string => pomakniDan(dan, -1);

/**
 * Seed podjele starog izazova (docs/plan-dnevni-izazov.md): 32-bitni FNV-1a od
 * `dnevni:v1:<dan>:<igra>`. Koriste ga još samo testovi igara; briše se s čišćenjem iz TODO.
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

// ---------------------------------------------------------------------------
// Cilj dana
// ---------------------------------------------------------------------------

/** Ispunjen izazov kako ga javi provjera poslije partije. */
export interface IspunjenIzazov {
  dan: string;
  /** ID rezultata (slug ili mod), npr. 'soliter-spider'. */
  igra: string;
  tekst: string;
  xp: number;
}

export interface Izazov extends IspunjenIzazov {
  /** 'bodovi' = najveći rezultat, 'partije' = broj partija, 'vrijeme' = najkraća partija u ms. */
  mjera: 'bodovi' | 'partije' | 'vrijeme';
  cilj: number;
  /** Moja vrijednost tog dana; null = još ništa. */
  vrijednost: number | null;
  ispunjen: boolean;
  /** Ko ga je ispunio, redom (bez skrivenih naloga). */
  igraci: { id: string; ime: string; at: string }[];
  /** Moji ispunjeni dani u sedmici tog dana (za ćilim). */
  sedmica: string[];
  /** Prvi dan kad je igrač mogao igrati izazov; null = nepoznato (stari zapis s telefona). */
  od: string | null;
}

const MJERE = ['bodovi', 'partije', 'vrijeme'];

/** Odgovor baze (ili zapis s telefona) → izazov; null za sve neispravno i za dan bez cilja. */
export function parseIzazov(data: unknown): Izazov | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (typeof d.dan !== 'string' || !DAN.test(d.dan) || typeof d.igra !== 'string' || typeof d.tekst !== 'string') return null;
  if (typeof d.mjera !== 'string' || !MJERE.includes(d.mjera)) return null;
  if (typeof d.cilj !== 'number' || !(d.cilj > 0) || typeof d.xp !== 'number') return null;
  const igraci = Array.isArray(d.igraci) ? (d.igraci as Record<string, unknown>[]) : [];
  return {
    dan: d.dan,
    igra: d.igra,
    tekst: d.tekst,
    xp: d.xp,
    mjera: d.mjera as Izazov['mjera'],
    cilj: d.cilj,
    vrijednost: typeof d.vrijednost === 'number' ? d.vrijednost : null,
    ispunjen: d.ispunjen === true,
    igraci: igraci.map((i) => ({ id: String(i.id), ime: String(i.ime), at: String(i.at) })),
    sedmica: Array.isArray(d.sedmica) ? d.sedmica.filter((x): x is string => typeof x === 'string' && DAN.test(x)) : [],
    od: typeof d.od === 'string' && DAN.test(d.od) ? d.od : null,
  };
}

export type StanjeDana = 'ispunjen' | 'propusten' | 'danas' | 'prazan';

/**
 * Sedam dana sedmice u kojoj je `dan`, od ponedjeljka (ćilim na kartici). `prazan` = tek dolazi,
 * ili je prije `od`, kad igrač još nije mogao igrati izazov, pa ga nije ni propustio.
 */
export function sedmicaIzazova(dan: string, sedmica: readonly string[], od: string | null): { dan: string; stanje: StanjeDana }[] {
  const m = DAN.exec(dan);
  if (!m) return [];
  const uSedmici = (new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const d = pomakniDan(dan, i - uSedmici);
    const stanje: StanjeDana = sedmica.includes(d)
      ? 'ispunjen'
      : d === dan
        ? 'danas'
        : d > dan || od === null || d < od
          ? 'prazan'
          : 'propusten';
    return { dan: d, stanje };
  });
}

/** „10.000“, isto kao u tekstu cilja (bez lokala: neki preglednici nemaju bs-BA pa pišu zarez). */
export const broj = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

function trajanje(ms: number): string {
  // Naniže, da „3:59,9“ ne piše kao 4:00.
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Napredak za karticu: `udio` 0…1 za traku i tekst, npr. „7.400 / 10.000“ ili „Najbrže 4:35“. */
export function napredakIzazova(i: Pick<Izazov, 'mjera' | 'cilj' | 'vrijednost' | 'ispunjen'>): { udio: number; tekst: string } {
  const v = i.vrijednost;
  if (i.mjera === 'vrijeme') {
    const udio = i.ispunjen ? 1 : v === null ? 0 : Math.min(i.cilj / v, 0.99);
    return { udio, tekst: v === null ? 'Još nema pobjede danas' : `Najbrže ${trajanje(v)}` };
  }
  const udio = i.ispunjen ? 1 : Math.min((v ?? 0) / i.cilj, 1);
  return { udio, tekst: `${broj(v ?? 0)} / ${broj(i.cilj)}` };
}

/** Naslov ispunjenog izazova: „Ispunjeno: 12.480“, „Ispunjeno: 3:41“ ili samo „Ispunjeno!“. */
export function ispunjenoTekst(i: Pick<Izazov, 'mjera' | 'vrijednost'>): string {
  if (i.vrijednost === null || i.mjera === 'partije') return 'Ispunjeno!';
  return `Ispunjeno: ${i.mjera === 'vrijeme' ? trajanje(i.vrijednost) : broj(i.vrijednost)}`;
}

/** Sat i minut (sarajevsko vrijeme) kad je izazov ispunjen, npr. „18:42“. */
export function satTekst(iso: string): string {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t);
}
