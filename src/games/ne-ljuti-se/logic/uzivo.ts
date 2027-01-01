/**
 * Partija uživo: baza čuva samo redom upisane odluke i uz svaku svjež slučajni broj, a svaki telefon iz njih
 * računa istu partiju istim pravilima. Zato pravila ne postoje i u SQL-u, niko ne zna unaprijed šta će pasti, a
 * pogrešan ili tuđi upis ne može ništa pokvariti. Na kraju svaki telefon pošalje svoj `sazetak`; baza broji samo
 * partiju u kojoj se oni slažu.
 */
import { jePitanje, partija, type Dogadjaj, type Odgovor, type Pitanje } from './pravila';
import { odluci } from './racunar';
import { gotova, novaPartija, type Kutija, type Stanje } from './stanje';
import { STRANE, type Strana } from './table';

/** Povećati kad se promijeni bilo šta što mijenja tok partije: u jednoj sobi svi moraju imati ista pravila. */
export const VERZIJA_PRAVILA = 1;
/** Koliko se čeka na odluku, u sekundama; poslije toga odluči računar. */
export const ROK_S = 20;
/** Poslije toliko propuštenih odluka zaredom računar igra bez čekanja, dok se igrač ne vrati. */
const PROPUSTA = 2;

/** `istek`, `izlaz` i `povratak` upisuje samo baza, a ostalo igrač. */
export type Odluka = Odgovoreno | 'istek' | 'izlaz' | 'povratak';
/** Ono što igrač sam odluči. */
export type Odgovoreno = Odgovor | 'baci';
export interface Upis {
  /** Redni broj od 1. */
  n: number;
  /** Ko je upisao; kod isteka null. */
  strana: Strana | null;
  sta: Odluka;
  rng: number;
}
export type Mjesto = { id: string; ime: string } | { racunar: true } | null;
export interface Soba {
  tabla: string;
  cilj: 2 | 4;
  kutija: Kutija;
  seed: number;
  /** Po strani. */
  mjesta: readonly Mjesto[];
}
export const jeIgrac = (m: Mjesto | undefined): m is { id: string; ime: string } => !!m && 'id' in m;
export const ljudi = (mjesta: readonly Mjesto[]): Strana[] => STRANE.filter((s) => jeIgrac(mjesta[s]));
export const pocetnoStanje = (s: Soba): Stanje => novaPartija({ tabla: s.tabla, cilj: s.cilj, kutija: s.kutija, seed: s.seed, igraju: STRANE.filter((x) => s.mjesta[x]) });

export type DogadjajUzivo =
  | Dogadjaj
  /** Partija stoji dok ne stigne sljedeći upis; `pitanje` je null kad se baca kocka. `ponovo`: prošli upis nije odgovorio na njega. */
  | { vrsta: 'ceka'; strana: Strana; pitanje: Pitanje | null; ponovo: boolean }
  | { vrsta: 'otisao'; strana: Strana }
  | { vrsta: 'vratio'; strana: Strana };
/** `prekid`: niko od ljudi više ne igra. */
export type TokUzivo = Generator<DogadjajUzivo, 'kraj' | 'prekid', Upis | undefined>;

export function* uzivo(st: Stanje, igraci: readonly Strana[]): TokUzivo {
  const tok = partija(st), odsutni = new Set<Strana>(), propusteno = [0, 0, 0, 0];
  let odgovor: Odgovor | undefined;
  for (;;) {
    const { value: d, done } = tok.next(odgovor);
    odgovor = undefined;
    if (done) return 'kraj';
    let pitanje: Pitanje | null = null;
    if (jePitanje(d)) pitanje = d;
    else {
      yield d;
      if (d.vrsta !== 'baci') continue;
    }
    const s = d.strana;
    let sta: Odgovoreno | 'istek' = 'istek', ponovo = false;
    while (igraci.includes(s) && !odsutni.has(s)) {
      const u = yield { vrsta: 'ceka', strana: s, pitanje, ponovo };
      ponovo = true;
      if (!u) throw new Error('uživo: treba upis');
      st.rng = u.rng;
      const ko = u.strana;
      if (u.sta === 'povratak' || u.sta === 'izlaz') {
        if (ko === null || !igraci.includes(ko) || odsutni.has(ko) === (u.sta === 'izlaz')) continue;
        propusteno[ko] = 0;
        if (u.sta === 'povratak') odsutni.delete(ko);
        else odsutni.add(ko);
        if (odsutni.size === igraci.length) return 'prekid';
        yield { vrsta: u.sta === 'povratak' ? 'vratio' : 'otisao', strana: ko };
      } else if (u.sta === 'istek') {
        if (++propusteno[s]! >= PROPUSTA) {
          odsutni.add(s);
          if (odsutni.size === igraci.length) return 'prekid';
          yield { vrsta: 'otisao', strana: s };
        }
        break;
      } else if (ko === s) {
        propusteno[s] = 0;
        sta = u.sta;
        break;
      }
    }
    if (pitanje) odgovor = sta === 'istek' || sta === 'baci' ? odluci(st, pitanje) : sta;
  }
}

export interface Sazetak {
  kraj: 'traje' | 'prekid' | 'kraj';
  /** Prazno dok partija traje. */
  igraci: { strana: Strana; pobjeda: boolean; vracene: number; kutije: number; mirna: boolean }[];
}
/** Cijela partija iz upisa. Mirna = puna partija dobijena a da igrača niko nije vratio kući. */
export function sazetak(soba: Soba, upisi: readonly Upis[]): Sazetak {
  const st = pocetnoStanje(soba), igraci = ljudi(soba.mjesta), tok = uzivo(st, igraci);
  const vracene = [0, 0, 0, 0], kutije = [0, 0, 0, 0], stradao = [0, 0, 0, 0], tu = new Set(igraci);
  let upis: Upis | undefined, n = 0;
  for (;;) {
    const { value: d, done } = tok.next(upis);
    upis = undefined;
    if (done) {
      if (d === 'prekid') return { kraj: d, igraci: [] };
      return {
        kraj: d,
        igraci: igraci.map((s) => {
          const pobjeda = gotova(st, s) && tu.has(s);
          return { strana: s, pobjeda, vracene: vracene[s]!, kutije: kutije[s]!, mirna: pobjeda && soba.cilj === 4 && !stradao[s] };
        }),
      };
    }
    if (d.vrsta === 'ceka') {
      upis = upisi[n++];
      if (!upis) return { kraj: 'traje', igraci: [] };
    } else if (d.vrsta === 'otisao') tu.delete(d.strana);
    else if (d.vrsta === 'vratio') tu.add(d.strana);
    // broji se samo ono što igrač uradi dok je za stolom
    else if (d.vrsta === 'kutija' && tu.has(d.strana)) kutije[d.strana]!++;
    else if (d.vrsta === 'vracena' && d.ko !== null) {
      stradao[d.strana]!++;
      if (tu.has(d.ko)) vracene[d.ko]!++;
    }
  }
}
