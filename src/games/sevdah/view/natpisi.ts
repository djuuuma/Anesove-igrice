/**
 * Mjesto natpisa uz traku: svaki slog stoji lijevo ili desno od trake, uz visinu na kojoj počinje ili malo iznad nje. Strana se bira tako
 * da natpis ne ulazi pod traku, ne izlazi s ekrana i ne dodiruje susjedni slog. Sve je u pikselima, y raste prema gore.
 */
import type { Izvedba, SlogU } from '../logic/pjesma';

/** `duzina` je visina sloga na traci: dotle natpis smije kliznuti uz njega. */
export interface Slovo { y: number; sirina: number; duzina?: number }
export interface Mjesto { x: number; y: number; lijevo: boolean }
export interface Tok { x: number; y: number }

/** Pola visine natpisa i najmanji razmak dva natpisa jedan iznad drugog. */
const POLA = 12, RED = 27, RUB = 6;
/** Gdje slog počinje skokom, natpis može stajati malo više, tamo gdje se traka smirila. */
const POMACI = [0, 10, 20, 30, 40] as const;

/** Dio ekrana koji traka pređe u sekundi: u brzoj pjesmi malo više, da slogovi ne stoje zbijeni. */
export function hodTrake({ fraze }: Pick<Izvedba, 'fraze'>): number {
  const d = fraze.flatMap((f) => f.slogovi.map((s) => s.d)).sort((a, b) => a - b);
  return Math.max(0.19, Math.min(0.24, 0.085 / d[d.length >> 1]!));
}

/** Slog koji nema mjesta ni prema prethodnom ni prema sljedećem piše se uz svoju riječ: „Sre-“ i kratko „tan“ kao „Sretan“. */
export function spojiSlogove(slogovi: readonly SlogU[], brzina: number): SlogU[] {
  const l: SlogU[] = [];
  for (const s of slogovi) {
    const p = l[l.length - 1];
    if (p?.tekst.endsWith('-') && Math.min(s.t - p.t, s.d) * brzina < RED) l[l.length - 1] = { t: p.t, d: s.t + s.d - p.t, tekst: p.tekst.slice(0, -1) + s.tekst };
    else l.push(s);
  }
  return l;
}

export function rasporediNatpise(slova: readonly Slovo[], traka: readonly Tok[], poluprecnik: number, w: number): Mjesto[] {
  const r = poluprecnik;
  let od = 0;
  const izbor = slova.map(({ y: pocetak, sirina, duzina = 0 }) => {
    while (od < traka.length && traka[od]!.y < pocetak - POLA - r) od++;
    return POMACI.filter((d) => !d || d < duzina - POLA).flatMap((pomak) => {
      const y = pocetak + pomak;
      // koliko natpis mora biti udaljen da ni zaobljena ivica trake ne uđe u njega
      let lijevo = Infinity, desno = -Infinity, blizu = 0, naj = Infinity;
      for (let i = od; i < traka.length && traka[i]!.y <= y + POLA + r; i++) {
        const p = traka[i]!, dy = Math.abs(p.y - y), van = Math.max(0, dy - POLA);
        if (van > r) continue;
        const dx = Math.sqrt(r * r - van * van);
        lijevo = Math.min(lijevo, p.x - dx);
        desno = Math.max(desno, p.x + dx);
        if (dy < naj) { naj = dy; blizu = p.x; }
      }
      return [true, false].map((l) => {
        const x = l ? lijevo : desno, a = l ? x - sirina : x, b = l ? x : x + sirina, van = Math.max(0, RUB - a) + Math.max(0, b - (w - RUB));
        // udaljen ili pomjeren natpis se teže čita uz traku; malo prednosti strani na kojoj je više mjesta
        return { x, y, lijevo: l, a, b, cijena: van * 40 + pomak * 3 + Math.max(0, Math.abs(x - blizu) - r) + (l === blizu > w * 0.52 ? 0 : 14) };
      });
    });
  });
  // najjeftiniji niz mjesta: dodir sa susjednim natpisom košta koliko se preklapaju
  const put: { cijena: number; prije: number }[][] = [];
  izbor.forEach((mjesta, i) => put.push(mjesta.map((m) => {
    if (!i) return { cijena: m.cijena, prije: 0 };
    let cijena = Infinity, prije = 0;
    izbor[i - 1]!.forEach((p, j) => {
      const visoko = RED - Math.abs(m.y - p.y), siroko = Math.min(m.b, p.b) - Math.max(m.a, p.a);
      const c = put[i - 1]![j]!.cijena + (visoko > 0 && siroko > -4 ? 120 + visoko * 6 : 0);
      if (c < cijena) { cijena = c; prije = j; }
    });
    return { cijena: cijena + m.cijena, prije };
  })));
  const izlaz: Mjesto[] = [];
  let j = put.at(-1)?.reduce((n, p, i, l) => (p.cijena < l[n]!.cijena ? i : n), 0) ?? 0;
  for (let i = slova.length - 1; i >= 0; i--) {
    const { x, y, lijevo } = izbor[i]![j]!;
    izlaz.unshift({ x, y, lijevo });
    j = put[i]![j]!.prije;
  }
  return izlaz;
}
