/**
 * Pjesma kao podaci i kriva glasa koju igrač prati. Čisto računanje: bez DOM-a, zvuka i vremena.
 *
 * Note se pišu imenom i oktavom („A4“, „G#4“, „Bb4“), da se mogu uporediti sa zapisom iz kojeg su prepisane.
 */

/** Slog, trajanje u dobama i tonovi. Više tonova dijeli trajanje („C5:3 B4“ = omjer 3 : 1), „~“ treperi, „-“ je dah. */
export type Slog = readonly [tekst: string, doba: number, tonovi: string];

/** Žanrovi redom kako stoje na spisku. */
export const ZANROVI = { nase: 'Naše i komšijske', slavlje: 'Za slavlje', svijet: 'Znaju ih svi', djeca: 'Za najmlađe' } as const;

export interface Pjesma {
  /** Ne mijenjati: na njega je vezan upisani merak. */
  id: string;
  ime: string;
  zanr: keyof typeof ZANROVI;
  /** Npr. „narodna iz Italije“. */
  vrsta: string;
  /** Jedna rečenica o pjesmi, pred pjevanje. */
  prica: string;
  bpm: number;
  /** Doba u taktu i koliko ih je prije prvog punog takta. */
  takt: number;
  predtakt?: number;
  /** Kad se takt mijenja: dužine taktova poslije predtakta, redom i u krug. `takt` tada važi za uvod. */
  taktovi?: readonly number[];
  /** Za koliko polutonova se pjeva više ili niže od zapisa, da napjev stane u glas. Note ostaju kako su zapisane. */
  ton?: number;
  /** Slog koji se nastavlja u istoj riječi završava crticom. */
  stihovi: readonly (readonly Slog[])[];
  /** Akordi redom s trajanjem u dobama: „Am:4 E7:2 Am:2“. */
  akordi: string;
  /** Odakle su napjev i tekst. Piše i igraču, pred pjevanje. */
  izvor: string;
}

/** Visina je u polutonovima od A4 (440 Hz), vrijeme u sekundama. */
export interface Nota { s: number; d: number; p: number; treperi: boolean; /** Polovina klizanja s prethodnog tona. */ k: number }
export interface SlogU { t: number; d: number; tekst: string }
export interface Fraza { od: number; do: number; note: Nota[]; slogovi: SlogU[] }
export interface Akord { od: number; do: number; /** Osnovni ton, 0 = A. */ ton: number; mol: boolean; septima: boolean }
export interface Izvedba {
  pjesma: Pjesma;
  doba: number;
  traje: number;
  /** Dionice bez daha: svaka je jedna neprekinuta traka. */
  fraze: Fraza[];
  stihovi: { od: number; do: number; tekst: string }[];
  akordi: Akord[];
  najnize: number;
  najvise: number;
}

const POLUTON: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
const KLIZI = 0.17;

export function visinaTona(ime: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(ime);
  if (!m) throw new Error(`nepoznat ton: ${ime}`);
  return POLUTON[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
}

function tonovi(zapis: string) {
  return zapis.split(' ').map((z) => {
    const m = /^([A-G][#b]?\d)(?::(\d+(?:\.\d+)?))?(~?)$/.exec(z);
    if (!m) throw new Error(`nepoznat zapis: ${z}`);
    return { p: visinaTona(m[1]!), udio: Number(m[2] ?? 1), treperi: m[3] === '~' };
  });
}

/**
 * Strofe na isti napjev. Red napjeva su slogovi odvojeni uspravnom crtom: trajanje u dobama pa tonovi, ili „-“ za dah
 * („1 A4 | 2/3 C5 B4 | .5 -“). Riječi se dijele crticom: „Dje-voj-či-ca“.
 */
export function strofe(napjev: readonly string[], ...tekst: readonly (readonly string[])[]): Slog[][] {
  return tekst.flatMap((strofa) => {
    if (strofa.length !== napjev.length) throw new Error(`strofa ima ${strofa.length} stihova, a napjev ${napjev.length}`);
    return strofa.map((stih, i) => {
      const slogovi = stih.replace(/-/g, '- ').split(' ').filter(Boolean);
      const red = napjev[i]!.split('|').map((z): Slog => {
        const [doba, ...note] = z.trim().split(' '), [a, b = 1] = doba!.split('/').map(Number), t = note.join(' ');
        return [t === '-' ? '' : slogovi.shift() ?? '', a! / b, t];
      });
      if (slogovi.length || red.some(([s, , t]) => !s && t !== '-')) throw new Error(`slogovi i note se ne slažu: ${stih}`);
      return red;
    });
  });
}

/** Stih kao običan tekst: slogovi s crticom se spoje. */
export const tekstStiha = (stih: readonly Slog[]) =>
  stih.filter(([, , t]) => t !== '-').map(([s]) => (s.endsWith('-') ? s.slice(0, -1) : `${s} `)).join('').trim();

export function razvij(pjesma: Pjesma): Izvedba {
  const doba = 60 / pjesma.bpm, { ton = 0 } = pjesma;
  const fraze: Fraza[] = [], stihovi: Izvedba['stihovi'] = [];
  let b = 0, f: Fraza | null = null, prosla: Nota | null = null;
  for (const stih of pjesma.stihovi) {
    let od = -1, kraj = 0;
    for (const [tekst, trajanje, zapis] of stih) {
      const t = b * doba, d = trajanje * doba;
      b += trajanje;
      if (zapis === '-') { f = prosla = null; continue; }
      if (!f) { f = { od: t, do: t, note: [], slogovi: [] }; fraze.push(f); }
      if (od < 0) od = t;
      f.slogovi.push({ t, d, tekst });
      const l = tonovi(zapis), ukupno = l.reduce((z, n) => z + n.udio, 0);
      let s = t;
      for (const n of l) {
        const dn = (d * n.udio) / ukupno;
        prosla = { s, d: dn, p: n.p + ton, treperi: n.treperi, k: prosla ? Math.min(KLIZI, dn / 2, prosla.d / 2) : 0 };
        f.note.push(prosla);
        s += dn;
      }
      f.do = kraj = t + d;
    }
    stihovi.push({ od, do: kraj, tekst: tekstStiha(stih) });
  }
  let ba = 0;
  const akordi = pjesma.akordi.trim().split(/\s+/).map((z): Akord => {
    const m = /^([A-G][#b]?)(m?)(7?):(\d*\.?\d+)$/.exec(z);
    if (!m) throw new Error(`nepoznat akord: ${z}`);
    const od = ba * doba;
    ba += Number(m[4]);
    return { od, do: ba * doba, ton: (visinaTona(`${m[1]}4`) + ton + 24) % 12, mol: m[2] === 'm', septima: m[3] === '7' };
  });
  const p = fraze.flatMap((x) => x.note.map((n) => n.p));
  return { pjesma, doba, traje: fraze[fraze.length - 1]!.do, fraze, stihovi, akordi, najnize: Math.min(...p), najvise: Math.max(...p) };
}

export const frazaU = (iz: Izvedba, t: number): Fraza | null => iz.fraze.find((f) => t >= f.od && t < f.do) ?? null;

const glatko = (u: number) => u * u * (3 - 2 * u);
const izmedju = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Visina glasa u trenutku `t`: tonovi su stepenice, prelazi klize, a dugi ton zatreperi kad se smiri. */
export function visina(f: Fraza, t: number): number {
  const n = f.note;
  let i = n.length - 1;
  while (i > 0 && n[i]!.s > t) i--;
  const a = n[i]!, sljedeca = n[i + 1], naz = t - a.s, kr = a.s + a.d - t;
  let p = a.p;
  if (i > 0 && naz < a.k) p = n[i - 1]!.p + (a.p - n[i - 1]!.p) * glatko(0.5 + naz / a.k / 2);
  else if (sljedeca && kr < sljedeca.k) p = a.p + (sljedeca.p - a.p) * glatko(0.5 - kr / sljedeca.k / 2);
  if (a.treperi) {
    const jacina = izmedju((naz - 0.42) / 0.5, 0, 1) * izmedju((kr - 0.12) / 0.35, 0, 1);
    p += Math.sin((naz - 0.42) * Math.PI * 2 * 1.35) * 1.05 * jacina;
  }
  return p;
}
