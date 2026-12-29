/**
 * Savjet: jedan broj koji se može upisati odmah, s objašnjenjem zašto. Polazi samo od tačnih brojeva
 * na tabli, ne od igračevih bilješki.
 */
import { JEDINICE, bit, jediniceOd } from './tabla';
import { novoStanje, primijeni, sljedeciKorak, type Brisanje, type Upis } from './rjesavac';

export interface Savjet {
  polje: number;
  broj: number;
  tekst: string;
  oznacena: number[];
  /** Tekst govori o „označenim poljima“; inače je označen samo red, kolona ili kutija. */
  obrazac: boolean;
}

const spoji = (brojevi: readonly number[]) =>
  brojevi.length < 2 ? String(brojevi[0]) : `${brojevi.slice(0, -1).join(', ')} i ${brojevi[brojevi.length - 1]}`;
const vrsta = (u: number) => (u < 9 ? 0 : u < 18 ? 1 : 2);
const U_OVOM = ['u ovom redu', 'u ovoj koloni', 'u ovoj kutiji'];
const DRUGDJE = ['u ostatku tog reda', 'u ostatku te kolone', 'u ostatku te kutije'];
const velikoSlovo = (t: string) => t[0].toUpperCase() + t.slice(1);

function tekstUpisa(k: Upis): string {
  return k.jedinica === null ? `ovdje može samo ${k.broj}` : `${U_OVOM[vrsta(k.jedinica)]} broj ${k.broj} može samo ovdje`;
}

function tekstBrisanja(k: Brisanje): string {
  const [d] = k.brojevi, u = vrsta(k.jedinica ?? 0), v = vrsta(k.drugaJedinica ?? 0);
  switch (k.tehnika) {
    case 'blok':
      return `Broj ${d} mora biti na jednom od označenih polja, pa ga ${DRUGDJE[v]} nema.`;
    case 'par':
      return `Na dva označena polja idu ${spoji(k.brojevi)}, pa ih ${DRUGDJE[u]} nema.`;
    case 'trojka':
      return `Na tri označena polja idu ${spoji(k.brojevi)}, pa ih ${DRUGDJE[u]} nema.`;
    case 'skriveniPar':
      return `Brojevi ${spoji(k.brojevi)} mogu samo na dva označena polja, pa tu ne može ništa drugo.`;
    case 'xkrilo':
    case 'sabljarka': {
      const n = k.tehnika === 'xkrilo' ? ['dva', 'dvije'] : ['tri', 'tri'];
      return u === 0
        ? `Broj ${d} u ${n[0]} reda može samo u iste ${n[1]} kolone (označena polja), pa ga drugdje u tim kolonama nema.`
        : `Broj ${d} u ${n[1]} kolone može samo u ista ${n[0]} reda (označena polja), pa ga drugdje u tim redovima nema.`;
    }
    case 'ykrilo':
      return `Kako god se popune tri označena polja, ${d} je na jednom od dva kraja, pa ga nema na poljima koja vide oba.`;
  }
}

/** Da li je brisanje pomoglo da se dođe do ovog upisa. */
function pomoglo(b: Brisanje, k: Upis): boolean {
  if (k.jedinica === null) return b.obrisano.has(k.polje);
  return JEDINICE[k.jedinica].some((i) => i !== k.polje && ((b.obrisano.get(i) ?? 0) & bit(k.broj)) !== 0);
}

/** Lagan upis na polju koje je igrač već izabrao, da savjet ne skače po tabli bez potrebe. */
function naIzabranom(polja: readonly number[], izabrano: number, broj: number): Upis | null {
  const { moguci } = novoStanje(polja), osnova = { vrsta: 'upis', polje: izabrano, broj } as const;
  for (const u of [...jediniceOd(izabrano)].reverse()) {
    if (JEDINICE[u].every((i) => i === izabrano || !(moguci[i] & bit(broj)))) return { ...osnova, tehnika: u >= 18 ? 'kutija' : 'red', jedinica: u };
  }
  return moguci[izabrano] === bit(broj) ? { ...osnova, tehnika: 'jedini', jedinica: null } : null;
}

/** null samo kad na tabli nema praznog polja. */
export function nadjiSavjet(polja: readonly number[], rjesenje: readonly number[], izabrano: number): Savjet | null {
  const tacna = polja.map((d, i) => (d === rjesenje[i] ? d : 0));
  const odmah = tacna[izabrano] ? null : naIzabranom(tacna, izabrano, rjesenje[izabrano]);
  const brisanja: Brisanje[] = [];
  let upis = odmah, s = novoStanje(tacna);
  while (!upis) {
    const k = sljedeciKorak(s);
    if (!k) break;
    if (k.vrsta === 'upis') upis = k;
    else { brisanja.push(k); s = primijeni(s, k); }
  }
  if (!upis) return null;
  const { polje, broj } = upis;
  const razlog = brisanja.filter((b) => pomoglo(b, upis)).at(-1);
  if (razlog) return { polje, broj, tekst: `${tekstBrisanja(razlog)} Zato ${tekstUpisa(upis)}.`, oznacena: razlog.razlog, obrazac: true };
  const dodatak = upis.jedinica === null ? ' Ostali brojevi su već u istom redu, koloni ili kutiji.' : '';
  return { polje, broj, tekst: `${velikoSlovo(tekstUpisa(upis))}.${dodatak}`, oznacena: upis.jedinica === null ? [] : [...JEDINICE[upis.jedinica]], obrazac: false };
}
