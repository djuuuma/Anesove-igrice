/**
 * Mjesto natpisa uz traku: svaki slog stoji lijevo ili desno od trake, uz visinu na kojoj počinje. Strana se bira tako
 * da natpis ne ulazi pod traku, ne izlazi s ekrana i ne dodiruje susjedni slog. Sve je u pikselima, y raste prema gore.
 */
export interface Slovo { y: number; sirina: number }
export interface Mjesto { x: number; lijevo: boolean }
export interface Tok { x: number; y: number }

/** Pola visine natpisa i najmanji razmak dva natpisa jedan iznad drugog. */
const POLA = 12, RED = 27, RUB = 6;

export function rasporediNatpise(slova: readonly Slovo[], traka: readonly Tok[], poluprecnik: number, w: number): Mjesto[] {
  const r = poluprecnik;
  let od = 0;
  const izbor = slova.map(({ y, sirina }) => {
    // koliko natpis mora biti udaljen da ni zaobljena ivica trake ne uđe u njega
    let lijevo = Infinity, desno = -Infinity, blizu = 0, naj = Infinity;
    while (od < traka.length && traka[od]!.y < y - POLA - r) od++;
    for (let i = od; i < traka.length && traka[i]!.y <= y + POLA + r; i++) {
      const p = traka[i]!, dy = Math.abs(p.y - y), van = Math.max(0, dy - POLA), dx = Math.sqrt(Math.max(0, r * r - van * van));
      lijevo = Math.min(lijevo, p.x - dx);
      desno = Math.max(desno, p.x + dx);
      if (dy < naj) { naj = dy; blizu = p.x; }
    }
    return [true, false].map((l) => {
      const x = l ? lijevo : desno, a = l ? x - sirina : x, b = l ? x : x + sirina, van = Math.max(0, RUB - a) + Math.max(0, b - (w - RUB));
      // udaljen natpis se teže čita uz traku; malo prednosti strani na kojoj je više mjesta
      return { x, lijevo: l, y, a, b, cijena: van * 40 + Math.max(0, Math.abs(x - blizu) - r) + (l === blizu > w * 0.52 ? 0 : 14) };
    });
  });
  // najjeftiniji niz strana: dodir sa susjednim natpisom košta koliko se preklapaju
  const put: { cijena: number; prije: number }[][] = [];
  izbor.forEach((par, i) => put.push(par.map((m) => {
    if (!i) return { cijena: m.cijena, prije: 0 };
    const l = izbor[i - 1]!.map((p, j) => {
      const visoko = RED - Math.abs(m.y - p.y), siroko = Math.min(m.b, p.b) - Math.max(m.a, p.a);
      return put[i - 1]![j]!.cijena + (visoko > 0 && siroko > -4 ? 120 + visoko * 6 : 0);
    });
    const prije = l[0]! <= l[1]! ? 0 : 1;
    return { cijena: l[prije]! + m.cijena, prije };
  })));
  const kraj = put.at(-1);
  const izlaz: Mjesto[] = [];
  for (let i = slova.length - 1, j = kraj && kraj[1]!.cijena < kraj[0]!.cijena ? 1 : 0; i >= 0; i--) {
    const { x, lijevo } = izbor[i]![j]!;
    izlaz.unshift({ x, lijevo });
    j = put[i]![j]!.prije;
  }
  return izlaz;
}
