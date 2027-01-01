/**
 * Tok partije kao generator: javlja redom šta se desilo, a stane kad neko mora nešto izabrati. Isti generator vodi
 * ekran, računare i testove. Sve slučajno ide iz `stanje.rng`, pa sačuvana partija poslije nastavka ide isto.
 */
import { Rng } from '../../../lib/rng';
import { BUREK, korakNa, merhamet, metePauka, meteZamjene, moguce, pauk, propuh, type Meta, type MocId } from './moci';
import { cekaSesticu, cilj, gotova, polje, potezi, praznaPolja, prevoz, PUN_ZIVAC, smije, STIT, tudja, type Stanje } from './stanje';
import { tablaPo, type Strana } from './table';

/** Pitanja: partija stoji dok ne dobije odgovor (`Odgovor`). Na pogrešan odgovor se uzme prva mogućnost. */
export type Pitanje =
  /** Broj figure, 'udari' (samo uz `udarac`) ili null kad nema čime. */
  | { vrsta: 'biraj'; strana: Strana; broj: number; figure: number[]; udarac: boolean }
  /** Namještena kocka: broj od 1 do 6. */
  | { vrsta: 'namjesti'; strana: Strana }
  /** Polje za zamku. */
  | { vrsta: 'gdje'; strana: Strana; polja: number[] }
  /** Redni broj iz `mete`; null = odustajem (samo Zamjena). */
  | { vrsta: 'koga'; strana: Strana; figura: number; moc: 'pauk' | 'zamjena'; mete: Meta[] };
export type Odgovor = number | 'udari' | null;

export type Dogadjaj =
  /** Počinje potez; stanje u ovom trenutku je ono što se čuva. */
  | { vrsta: 'red'; strana: Strana }
  /** Nova kutija na polju. */
  | { vrsta: 'pala'; strana: Strana; polje: number }
  /** Pije kafu. */
  | { vrsta: 'preskace'; strana: Strana }
  /** Čeka da igrač baci kocku. */
  | { vrsta: 'baci'; strana: Strana; zasto: 'prvo' | 'pokusaj' | 'sestica' }
  | { vrsta: 'palo'; strana: Strana; broj: number; kako: 'bacanje' | 'udarac' | 'izbor' }
  | { vrsta: 'korak'; strana: Strana; figura: number; od: number; do: number }
  /** Čamac ili led je odveo figuru dalje. */
  | { vrsta: 'prevezena'; strana: Strana; figura: number; od: number; do: number; kako: 'camac' | 'led' }
  /** `ko` je null kad je kriva Pegla. */
  | { vrsta: 'vracena'; strana: Strana; figura: number; od: number; ko: Strana | null }
  /** Figura je otvorila kutiju i u njoj je `moc`. */
  | { vrsta: 'kutija'; strana: Strana; figura: number; moc: MocId }
  /** Figura je stala u zamku strane `ko`; zatim je `vracena`. */
  | { vrsta: 'zamka'; strana: Strana; figura: number; ko: Strana }
  | { vrsta: 'postavljena'; strana: Strana; polje: number }
  | { vrsta: 'prebacena'; strana: Strana; figura: number; od: number; do: number; kako: 'teleport' | 'propuh' | 'pauk' }
  | { vrsta: 'zamjena'; strana: Strana; figura: number; od: number; s: Meta; sOd: number }
  | { vrsta: 'nista'; strana: Strana; broj: number }
  | { vrsta: 'zivac'; strana: Strana }
  | { vrsta: 'kraj'; strana: Strana };
export type Tok<T = void> = Generator<Dogadjaj | Pitanje, T, Odgovor | undefined>;

export const jePitanje = (d: Dogadjaj | Pitanje): d is Pitanje => d.vrsta === 'biraj' || d.vrsta === 'namjesti' || d.vrsta === 'gdje' || d.vrsta === 'koga';

const naljuti = (st: Stanje, strana: Strana) => { st.zivci[strana] = Math.min(PUN_ZIVAC, st.zivci[strana]! + 1); };

/** Cijeli broj od 0 do `koliko` - 1. */
function slucajno(st: Stanje, koliko: number): number {
  const rng = new Rng(st.rng), n = rng.int(koliko);
  st.rng = rng.state;
  return n;
}
const bacanje = (st: Stanje) => 1 + slucajno(st, 6);

function* vrati(st: Stanje, strana: Strana, figura: number, ko: Strana | null): Tok {
  const od = st.figure[strana]![figura]!;
  st.figure[strana]![figura] = -1;
  st.stit[strana]![figura] = 0;
  naljuti(st, strana);
  yield { vrsta: 'vracena', strana, figura, od, ko };
}

/** Figura je stigla kretanjem naprijed (kocka, Burek, Štela): vrati tuđu, odvezi se, upadni u zamku, otvori kutiju. */
function* stani(st: Stanje, strana: Strana, figura: number): Tok {
  const korak = st.figure[strana]![figura]!, gdje = polje(strana, korak), meta = tudja(st, strana, korak);
  if (gdje < 0) return;
  if (meta) yield* vrati(st, ...meta, strana);
  const jos = prevoz(st, gdje);
  if (jos && smije(st, strana, korak + jos)) {
    st.figure[strana]![figura] = korak + jos;
    yield { vrsta: 'prevezena', strana, figura, od: korak, do: korak + jos, kako: tablaPo(st.tabla)!.prevoz!.kako };
    return yield* stani(st, strana, figura);
  }
  const zamka = st.zamke.find((z) => z.polje === gdje && z.strana !== strana);
  if (zamka) {
    st.zamke = st.zamke.filter((z) => z !== zamka);
    yield { vrsta: 'zamka', strana, figura, ko: zamka.strana };
    return yield* vrati(st, strana, figura, zamka.strana);
  }
  if (!st.kutije.includes(gdje)) return;
  st.kutije = st.kutije.filter((p) => p !== gdje);
  yield* otvori(st, strana, figura);
}

function* pomakni(st: Stanje, strana: Strana, figura: number, novi: number): Tok {
  const od = st.figure[strana]![figura]!;
  st.figure[strana]![figura] = novi;
  yield { vrsta: 'korak', strana, figura, od, do: novi };
}
function* prebaci(st: Stanje, strana: Strana, figura: number, novi: number, kako: 'teleport' | 'propuh' | 'pauk'): Tok {
  const od = st.figure[strana]![figura]!;
  st.figure[strana]![figura] = novi;
  yield { vrsta: 'prebacena', strana, figura, od, do: novi, kako };
}

function* otvori(st: Stanje, strana: Strana, figura: number): Tok {
  const izbor = moguce(st, strana, figura), moc = izbor[slucajno(st, izbor.length)]!, korak = st.figure[strana]![figura]!;
  // ono što samo čeka upiše se odmah, pa se vidi čim se kolo skloni
  if (moc === 'hamajlija') st.stit[strana]![figura] = STIT;
  if (moc === 'kafa') st.kafa[strana] = true;
  if (moc === 'feferon') st.feferon[strana] = true;
  if (moc === 'kocka') st.namjestena[strana] = true;
  yield { vrsta: 'kutija', strana, figura, moc };
  switch (moc) {
    case 'pegla': return yield* vrati(st, strana, figura, null);
    case 'burek':
      yield* pomakni(st, strana, figura, korak + BUREK);
      return yield* stani(st, strana, figura);
    case 'stela': {
      const nova = st.figure[strana]!.indexOf(-1);
      yield* pomakni(st, strana, nova, 0);
      return yield* stani(st, strana, nova);
    }
    case 'propuh': return yield* prebaci(st, strana, figura, propuh(st, strana, figura)!, moc);
    case 'teleport': {
      const polja = praznaPolja(st);
      return yield* prebaci(st, strana, figura, korakNa(strana, polja[slucajno(st, polja.length)]!), moc);
    }
    case 'merhamet': {
      const { meta: [s, i], do: novi } = merhamet(st, strana)!;
      return yield* pomakni(st, s, i, novi);
    }
    case 'zamka': {
      const polja = praznaPolja(st), o = yield { vrsta: 'gdje', strana, polja }, gdje = typeof o === 'number' && polja.includes(o) ? o : polja[0]!;
      st.zamke = [...st.zamke.filter((z) => z.strana !== strana), { polje: gdje, strana }];
      yield { vrsta: 'postavljena', strana, polje: gdje };
      return;
    }
    case 'pauk': {
      const mete = metePauka(st, strana), o = yield { vrsta: 'koga', strana, figura, moc, mete }, meta = mete[typeof o === 'number' ? o : 0] ?? mete[0]!;
      return yield* prebaci(st, ...meta, pauk(st, meta)!, moc);
    }
    case 'zamjena': {
      const mete = meteZamjene(st, strana, figura), o = yield { vrsta: 'koga', strana, figura, moc, mete };
      if (o === null) return;
      const s = mete[typeof o === 'number' ? o : 0] ?? mete[0]!, sOd = st.figure[s[0]]![s[1]]!;
      st.figure[strana]![figura] = korakNa(strana, polje(s[0], sOd));
      st.figure[s[0]]![s[1]] = korakNa(s[0], polje(strana, korak));
      yield { vrsta: 'zamjena', strana, figura, od: korak, s, sOd };
    }
  }
}

function* potez(st: Stanje, strana: Strana): Tok {
  st.stit[strana] = st.stit[strana]!.map((n) => Math.max(0, n - 1));
  if (st.kafa[strana]) {
    st.kafa[strana] = false;
    yield { vrsta: 'preskace', strana };
    return;
  }
  let pokusaja = cekaSesticu(st, strana) ? 3 : 1, zasto: 'prvo' | 'pokusaj' | 'sestica' = 'prvo';
  for (;;) {
    const samoSestica = cekaSesticu(st, strana);
    let broj: number, figura: number | null = null;
    if (st.namjestena[strana]) {
      const o = yield { vrsta: 'namjesti', strana };
      broj = typeof o === 'number' && Number.isInteger(o) && o >= 1 && o <= 6 ? o : 6;
      st.namjestena[strana] = false;
      yield { vrsta: 'palo', strana, broj, kako: 'izbor' };
    } else {
      yield { vrsta: 'baci', strana, zasto };
      broj = bacanje(st);
      yield { vrsta: 'palo', strana, broj, kako: 'bacanje' };
    }
    pokusaja--;
    for (;;) {
      const figure = potezi(st, strana, broj), udarac = st.zivci[strana] === PUN_ZIVAC;
      // jedan jedini potez se odigra sam, osim kad se može i udariti o sto
      if (!udarac && figure.length < 2) { figura = figure[0] ?? null; break; }
      const odgovor = yield { vrsta: 'biraj', strana, broj, figure, udarac };
      if (udarac && odgovor === 'udari') {
        st.zivci[strana] = 0;
        broj = bacanje(st);
        yield { vrsta: 'palo', strana, broj, kako: 'udarac' };
        continue;
      }
      figura = typeof odgovor === 'number' && figure.includes(odgovor) ? odgovor : figure[0] ?? null;
      break;
    }
    if (figura !== null) {
      const novi = cilj(st, strana, figura, broj)!;
      st.feferon[strana] = false; // prije kutije, jer u njoj može biti novi
      yield* pomakni(st, strana, figura, novi);
      yield* stani(st, strana, figura);
      if (gotova(st, strana)) return;
    } else if (!samoSestica) {
      // inače bi figura kojoj treba tačno 1 zauvijek stajala: dupli broj nikad nije 1
      st.feferon[strana] = false;
      yield { vrsta: 'nista', strana, broj };
    }
    if (broj === 6) {
      pokusaja = cekaSesticu(st, strana) ? 3 : 1;
      zasto = 'sestica';
      continue;
    }
    if (pokusaja > 0 && cekaSesticu(st, strana)) { zasto = 'pokusaj'; continue; }
    if (samoSestica && figura === null) {
      naljuti(st, strana);
      yield { vrsta: 'zivac', strana };
    }
    return;
  }
}

function* novaKutija(st: Stanje): Tok {
  const polja = st.kutije.length < st.kutija ? praznaPolja(st) : [];
  if (!polja.length) return;
  const gdje = polja[slucajno(st, polja.length)]!;
  st.kutije = [...st.kutije, gdje];
  yield { vrsta: 'pala', strana: st.naRedu, polje: gdje };
}

/** Cijela partija od igrača koji je na redu do pobjede; mijenja `st`. */
export function* partija(st: Stanje): Tok {
  for (;;) {
    const strana = st.naRedu;
    yield { vrsta: 'red', strana };
    if (strana === st.prvi) yield* novaKutija(st);
    yield* potez(st, strana);
    if (gotova(st, strana)) {
      yield { vrsta: 'kraj', strana };
      return;
    }
    st.naRedu = st.igraju[(st.igraju.indexOf(strana) + 1) % st.igraju.length]!;
  }
}
