/**
 * Zapis na uređaju (plan §12). Učitava se zajedno s launcherom, pa ovdje nema nijednog uvoza; provjera i
 * popravka sadržaja je u `ocisti.ts`. Ništa odavde ne baca grešku.
 */
export const VERZIJA_ZAPISA = 1;

export const kljucZapisa = (igrac: string | null) => `igrice.salter.v1.${igrac ?? 'gost'}`;

/** Sirov, neprovjeren zapis; null kad ga nema ili se ne može pročitati. */
export function procitajZapis(igrac: string | null): Record<string, unknown> | null {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(kljucZapisa(igrac)) ?? 'null');
    return typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Puna memorija ili privatni način: igra radi dalje, samo se ne pamti. */
export function upisiZapis(igrac: string | null, zapis: object): boolean {
  try {
    localStorage.setItem(kljucZapisa(igrac), JSON.stringify(zapis));
    return true;
  } catch {
    return false;
  }
}

/** Za „Nastavi ▶“ na početnoj: tek kad je Karijera stvarno počela, a ne kad je igra samo otvorena. */
export const imaZapis = (igrac: string | null): boolean => procitajZapis(igrac)?.pocela === true;

/* ───────────── veza s nalogom (docs/plan-salter-nalog.md) ───────────── */

/** Odvojeno od zapisa: iz kojeg je izdanja na nalogu nastao i šta od tada još nije poslano. */
export interface Veza {
  /** Izdanje na nalogu; 0 = ovaj zapis još nije nijedno. */
  osnova: number;
  /** Aktivna igra (ms) i broj „važnih“ stvari koje nalog još nema. */
  neposlanoMs: number;
  vazno: number;
  /** Kad je zadnji put zavedeno na nalog (ms); 0 = nikad. */
  kad: number;
}

const kljucVeze = (igrac: string | null) => `igrice.salter.nalog.v1.${igrac ?? 'gost'}`;
const KLJUC_UREDJAJA = 'igrice.salter.uredjaj';

export function procitajVezu(igrac: string | null): Veza | null {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(kljucVeze(igrac)) ?? 'null');
    if (typeof x !== 'object' || x === null) return null;
    const n = (polje: keyof Veza) => Math.max(0, Math.floor(Number((x as Record<string, unknown>)[polje]) || 0));
    return { osnova: n('osnova'), neposlanoMs: n('neposlanoMs'), vazno: n('vazno'), kad: n('kad') };
  } catch {
    return null;
  }
}

export function upisiVezu(igrac: string | null, v: Veza): boolean {
  try {
    localStorage.setItem(kljucVeze(igrac), JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

/** Upisuje se odmah, pa se zna i kad se aplikacija naglo ugasi. */
export function dodajNeposlano(igrac: string | null, ms: number, vazno = 0): void {
  const v = procitajVezu(igrac) ?? { osnova: 0, neposlanoMs: 0, vazno: 0, kad: 0 };
  upisiVezu(igrac, { ...v, neposlanoMs: v.neposlanoMs + ms, vazno: v.vazno + vazno });
}

/**
 * Nalog je primio ono što je bilo neposlano u času slanja (`poslano`); odigrano poslije toga ostaje neposlano.
 * Ako je u međuvremenu upisan drugi spis, odgovor više ne važi.
 */
export function upisiPoslano(igrac: string | null, poslano: Veza, izdanje: number, kad: number): void {
  const v = procitajVezu(igrac);
  if (v?.osnova !== poslano.osnova) return;
  upisiVezu(igrac, { osnova: izdanje, neposlanoMs: Math.max(0, v.neposlanoMs - poslano.neposlanoMs), vazno: Math.max(0, v.vazno - poslano.vazno), kad });
}

/** Slučajna oznaka ovog uređaja, ista za sve igrače na njemu. */
export function oznakaUredjaja(): string {
  try {
    const ima = localStorage.getItem(KLJUC_UREDJAJA);
    if (ima && /^[a-z0-9-]{8,40}$/.test(ima)) return ima;
    // `crypto.randomUUID` ne postoji kad se proba na telefonu preko http adrese.
    const nova = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(KLJUC_UREDJAJA, nova);
    return nova;
  } catch {
    // Bez memorije nema ni zapisa, pa se ovo nikad ne pošalje.
    return 'bez-memorije';
  }
}
