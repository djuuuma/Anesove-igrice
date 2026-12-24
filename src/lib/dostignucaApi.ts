/**
 * Značke i profil: pozivi baze (0047) i red vrijednosti iz igara na telefonu.
 * Čista logika (bodovi, nivoi, red) je u dostignuca.ts.
 */
import { withTimeout } from './async';
import type { IspunjenIzazov } from './dnevni';
import {
  dodajMjeru,
  parseMjere,
  poslijeSlanja,
  zaSlanje,
  type Mjere,
  type NovaZnacka,
  type OtkljucanStepen,
  type PraviloZnacke,
} from './dostignuca';
import { supabase } from './supabase';

const TIMEOUT_MS = 8000;

type Raw = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? (v as Raw[]) : []);

export interface Provjera {
  /** Novi stepeni; stepena = 1 za podvig i tajnu, 3 za bronzu/srebro/zlato. */
  novo: (NovaZnacka & { at: string; stepena: number; tajna: boolean })[];
  /** Dnevni izazovi ispunjeni baš ovom provjerom (0050); XP je već u `bodovi`. */
  izazov: IspunjenIzazov[];
  /** Bodovi (XP) za nivo: značke i dnevni izazovi. */
  bodovi: number;
  /** false = sistem je u bazi još isključen (prije objave). */
  ukljuceno: boolean;
}

function parseProvjera(data: unknown): Provjera {
  const d = (data ?? {}) as { novo?: Raw[]; izazov?: Raw[]; bodovi?: number; ukljuceno?: boolean };
  return {
    novo: Array.isArray(d.novo)
      ? d.novo.map((z) => ({
          id: String(z.id),
          stepen: num(z.stepen),
          at: String(z.at),
          stepena: num(z.stepena) || 3,
          tajna: z.tajna === true,
        }))
      : [],
    izazov: arr(d.izazov).map((i) => ({
      dan: String(i.dan),
      igra: String(i.igra),
      tekst: String(i.tekst),
      xp: num(i.xp),
    })),
    bodovi: Number(d.bodovi ?? 0),
    ukljuceno: d.ukljuceno === true,
  };
}

/** Provjeri značke prijavljenog igrača (upiše nove stepene) i vrati nove i ukupne bodove. */
export async function provjeriZnacke(): Promise<Provjera> {
  if (!supabase) throw new Error('not_configured');
  const { data, error } = await withTimeout(supabase.rpc('dostignuca_provjeri'), TIMEOUT_MS);
  if (error) throw error;
  return parseProvjera(data);
}

async function javiMjere(mjere: Mjere): Promise<Provjera> {
  if (!supabase) throw new Error('not_configured');
  const { data, error, status } = await withTimeout(supabase.rpc('dostignuca_javi', { p_mjere: mjere }), TIMEOUT_MS);
  if (error) throw Object.assign(new Error(error.message), { code: error.code, status });
  return parseProvjera(data);
}

// ---------------------------------------------------------------------------
// Profil i avatar
// ---------------------------------------------------------------------------

export interface StatistikaIgre {
  igra: string;
  rekord: number;
  partija: number;
  zadnja: string;
  /** Broj pobjeda za igre iz statsWinScore (inače null). */
  pobjede: number | null;
}

export interface ProfilPodaci {
  id: string;
  ime: string;
  avatar: string | null;
  boja: string | null;
  /** Okvir koji se crta (auto razriješen). */
  okvir: number;
  /** Izbor igrača: null = auto. */
  okvirIzbor: number | null;
  clanOd: string;
  ja: boolean;
  ukljuceno: boolean;
  bodovi: number;
  znacke: OtkljucanStepen[];
  mjere: Record<string, number>;
  spisak: PraviloZnacke[];
  imaju: { id: string; stepen: number; broj: number }[];
  igraca: number;
  statistika: StatistikaIgre[];
  slagalica: { pobjede: number; porazi: number; nerijeseno: number };
}

/** Profil: moj (ime null) ili tuđi; null = igrač ne postoji ili je skriven. */
export async function fetchProfil(ime: string | null, pobjede: Record<string, number>): Promise<ProfilPodaci | null> {
  if (!supabase) return null;
  const { data, error } = await withTimeout(supabase.rpc('profil', { p_ime: ime, p_pobjede: pobjede }), TIMEOUT_MS);
  if (error) throw error;
  if (!data) return null;
  const d = data as Raw;
  const sl = (d.slagalica ?? {}) as Raw;
  return {
    id: String(d.id),
    ime: String(d.ime),
    avatar: typeof d.avatar === 'string' ? d.avatar : null,
    boja: typeof d.boja === 'string' ? d.boja : null,
    okvir: num(d.okvir),
    okvirIzbor: d.okvir_izbor === null || d.okvir_izbor === undefined ? null : num(d.okvir_izbor),
    clanOd: String(d.clan_od),
    ja: d.ja === true,
    ukljuceno: d.ukljuceno === true,
    bodovi: num(d.bodovi),
    znacke: arr(d.znacke).map((z) => ({ id: String(z.id), stepen: num(z.stepen), at: String(z.at) })),
    mjere: Object.fromEntries(Object.entries((d.mjere ?? {}) as Raw).map(([k, v]) => [k, num(v)])),
    spisak: arr(d.spisak).map((s) => ({
      id: String(s.id),
      pragovi: arr(s.pragovi).map(num),
      manje: s.manje === true,
      tajna: s.tajna === true,
    })),
    imaju: arr(d.imaju).map((x) => ({ id: String(x.id), stepen: num(x.stepen), broj: num(x.broj) })),
    igraca: num(d.igraca),
    statistika: arr(d.statistika).map((s) => ({
      igra: String(s.igra),
      rekord: num(s.rekord),
      partija: num(s.partija),
      zadnja: String(s.zadnja),
      pobjede: s.pobjede === null || s.pobjede === undefined ? null : num(s.pobjede),
    })),
    slagalica: { pobjede: num(sl.pobjede), porazi: num(sl.porazi), nerijeseno: num(sl.nerijeseno) },
  };
}

/** Promijeni moj avatar (okvir null = auto). Greška `okvir_zakljucan` kad nivo nije dovoljan. */
export async function urediAvatar(avatar: string | null, boja: string | null, okvir: number | null): Promise<void> {
  if (!supabase) throw new Error('not_configured');
  const { error } = await withTimeout(
    supabase.rpc('profil_uredi', { p_avatar: avatar, p_boja: boja, p_okvir: okvir }),
    TIMEOUT_MS,
  );
  if (error) throw error;
}

export interface AvatarPodaci {
  userId: string;
  avatar: string | null;
  boja: string | null;
  okvir: number;
  bodovi: number;
  /** Vrijeme moje najnovije značke (samo u mom redu). */
  najnovija: string | null;
}

/** Avatari za listu igrača (najviše 100): { userId: podaci }. */
export async function fetchAvatari(ids: readonly string[]): Promise<Record<string, AvatarPodaci>> {
  if (!supabase || ids.length === 0) return {};
  const { data, error } = await withTimeout(supabase.rpc('avatari', { p_ids: ids.slice(0, 100) }), TIMEOUT_MS);
  if (error) throw error;
  const out: Record<string, AvatarPodaci> = {};
  for (const r of arr(data)) {
    const id = String(r.user_id);
    out[id] = {
      userId: id,
      avatar: typeof r.avatar === 'string' ? r.avatar : null,
      boja: typeof r.boja === 'string' ? r.boja : null,
      okvir: num(r.okvir),
      bodovi: num(r.bodovi),
      najnovija: typeof r.najnovija === 'string' ? r.najnovija : null,
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tačkica „novo“: vrijeme najnovije značke koju je igrač vidio na profilu
// ---------------------------------------------------------------------------

const vidjenoKey = (uid: string) => `igrice.dostignuca.vidjeno.${uid}`;

export function getVidjeno(uid: string): string | null {
  try {
    return localStorage.getItem(vidjenoKey(uid));
  } catch {
    return null;
  }
}

export function setVidjeno(uid: string, iso: string): void {
  try {
    const prev = localStorage.getItem(vidjenoKey(uid));
    if (!prev || Date.parse(iso) > Date.parse(prev)) localStorage.setItem(vidjenoKey(uid), iso);
  } catch {
    /* privatni prozor */
  }
}

/** Ima li značka novija od viđene (prvi put bez zapisa: ima, ako uopšte postoji značka). */
export function imaNevidjeno(uid: string, najnovija: string | null): boolean {
  if (!najnovija) return false;
  const v = getVidjeno(uid);
  return !v || Date.parse(najnovija) > Date.parse(v);
}

// ---------------------------------------------------------------------------
// Red vrijednosti iz igara (bez interneta čekaju na telefonu)
// ---------------------------------------------------------------------------

const redKey = (uid: string) => `igrice.dostignuca.red.${uid}`;
const poslanoKey = (uid: string) => `igrice.dostignuca.poslano.${uid}`;

function read(key: string): Mjere {
  try {
    return parseMjere(localStorage.getItem(key));
  } catch {
    return {};
  }
}

function write(key: string, m: Mjere): void {
  try {
    if (Object.keys(m).length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(m));
  } catch {
    /* privatni prozor: vrijednost se izgubi, igra će je javiti ponovo */
  }
}

/** Zapamti vrijednost iz igre; true = nova (veća od već poslane), treba je poslati. */
export function zapamtiMjeru(uid: string, id: string, vrijednost: number): boolean {
  const red = dodajMjeru(read(redKey(uid)), read(poslanoKey(uid)), id, vrijednost);
  if (!red) return false;
  write(redKey(uid), red);
  return true;
}

const running = new Map<string, Promise<Provjera | null>>();

/**
 * Pošalji vrijednosti iz reda (najviše 20 u pozivu) i vrati nove značke. null = nije poslano
 * (prazan red, nema veze, druga prijava…); vrijednosti tada ostaju u redu. Nikad ne baca.
 * Odbijene vrijednosti (nepoznat ID, preko granice) se brišu iz reda.
 */
export function posaljiMjere(uid: string): Promise<Provjera | null> {
  const current = running.get(uid);
  if (current) return current.then(() => posaljiMjere(uid));
  const job = (async (): Promise<Provjera | null> => {
    const red = read(redKey(uid));
    const salji = zaSlanje(red);
    if (!supabase || Object.keys(salji).length === 0) return null;
    try {
      // Red šalje samo njegov igrač (baza upisuje prijavljenom).
      const { data } = await supabase.auth.getSession();
      if (data.session?.user.id !== uid) return null;
      const r = await javiMjere(salji);
      const next = poslijeSlanja(read(redKey(uid)), read(poslanoKey(uid)), salji);
      write(redKey(uid), next.red);
      write(poslanoKey(uid), next.poslano);
      return r;
    } catch (err) {
      if ((err as { code?: string }).code === '22023') {
        // Baza ih nikad neće primiti (npr. značka još nije u bazi): ne šalji ponovo.
        const next = poslijeSlanja(read(redKey(uid)), read(poslanoKey(uid)), salji);
        write(redKey(uid), next.red);
        console.warn('Značke iz igre odbijene:', salji, err);
      } else {
        console.warn('Slanje znački iz igre nije uspjelo (pokušaće se kasnije):', err);
      }
      return null;
    }
  })().finally(() => running.delete(uid));
  running.set(uid, job);
  return job;
}

/** Ima li išta u redu za slanje. */
export function imaURedu(uid: string): boolean {
  return Object.keys(read(redKey(uid))).length > 0;
}
