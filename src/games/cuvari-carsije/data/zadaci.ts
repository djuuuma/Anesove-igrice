import type { Dodaci, Grupa, VrstaProtivnika, VrstaTornja } from '../logic/types';
import type { Zadatak } from '../logic/zadaci';

/**
 * Zadaci (prošireni plan §7): po tri na svakoj mapi, otvore se poslije prve pobjede na njoj. Svaki ima jedno
 * neobično pravilo, a uspjeh donosi pečat. Novac, fildžani i talasi su naštimani botom: `logic/rjesenja.zadaci.ts`
 * ima redoslijed gradnje kojim se zadatak prođe.
 */

const g = (vrsta: VrstaProtivnika, broj: number, razmak: number, od = 0, dodaci: Dodaci = {}): Grupa => ({ vrsta, broj, razmak, od, ...dodaci });
/** `broj` talasa po pravilu `f`; grupe bez ijednog protivnika se izostave. */
const talasi = (broj: number, f: (n: number) => Grupa[]): Grupa[][] => Array.from({ length: broj }, (_, i) => f(i + 1).filter((x) => x.broj > 0));
/** Nijedan do talasa `prvi`, tada `broj`, pa po jedan više na svakih `svakih` talasa. */
const od = (n: number, prvi: number, svakih = 1, broj = 1): number => (n < prvi ? 0 : broj + Math.floor((n - prvi) / svakih));
const CIVIL: Dodaci = { civil: true };

const OSNOVNI: VrstaTornja[] = ['cevabdzija', 'nana', 'golubar', 'sebilj', 'suvenirnica'];
const SVI: VrstaTornja[] = [...OSNOVNI, 'kazandzija', 'harmonikas', 'sahisti'];

export const ZADACI: readonly Zadatak[] = [
  // ---------------- Baščaršija ----------------
  {
    id: 'nane', mapa: 'bascarsija', naziv: 'Samo nane', opis: 'Čaršiju danas čuvaju samo nane. Dolaze oni koje oklagija može stići.',
    novac: 1100, zivoti: 25, tornjevi: ['nana'], pravila: {},
    talasi: talasi(12, (n) => [
      g('parking', 12 + 3 * n, Math.max(0.35, 0.8 - n * 0.04)), g('patrola', od(n, 2, 1, 4), 0.9, 4), g('saobracajac', od(n, 3, 1, 2), 1.1, 6),
      g('dezurni', od(n, 5, 2, 2), 1.5, 8), g('pauk', od(n, 7, 3), 4, 10), g('sef', od(n, 9, 3), 5, 12), g('marica', od(n, 12), 4, 16),
    ]),
  },
  {
    id: 'roj', mapa: 'bascarsija', naziv: 'Roj nad Sebiljem', opis: 'Sve što dolazi leti: prvo dronovi, pa helikopteri.',
    novac: 1600, zivoti: 25, tornjevi: ['cevabdzija', 'golubar', 'sebilj'], pravila: {},
    talasi: talasi(10, (n) => [...Array.from({ length: 2 + Math.floor(n / 3) }, (_, k) => g('dron', 4 + n, 0.3, k * 6)), g('helikopter', od(n, 8, 2), 10, 8)]),
  },
  {
    id: 'fildzan', mapa: 'bascarsija', naziv: 'Jedan fildžan', opis: 'Ostao je samo jedan fildžan, pa niko ne smije proći.',
    novac: 1500, zivoti: 1, tornjevi: OSNOVNI, pravila: {}, talasi: { od: 5, broj: 10 },
  },
  // ---------------- Ferhadija ----------------
  {
    id: 'suprotno', mapa: 'ferhadija', naziv: 'Suprotan smjer', opis: 'Policija ulazi tamo gdje inače izlazi, a na kraju se razdvoji na dvije strane.',
    novac: 2000, zivoti: 30, tornjevi: OSNOVNI, pravila: { obrnuto: true }, talasi: { od: 8, broj: 12 },
  },
  {
    id: 'racija', mapa: 'ferhadija', naziv: 'Racija', opis: 'Talasi idu bez pauze: sljedeći krene dok je prethodni još na putu.',
    novac: 2400, zivoti: 30, tornjevi: OSNOVNI, pravila: { bezPauze: true }, talasi: { od: 8, broj: 12 },
  },
  {
    id: 'sezona', mapa: 'ferhadija', naziv: 'Sezona', opis: 'Turisti su tu: zaradi 5.000 KM do kraja 12. talasa.',
    novac: 1600, zivoti: 40, tornjevi: OSNOVNI, pravila: {}, cilj: { vrsta: 'zarada', iznos: 5000 }, talasi: { od: 1, broj: 12 },
  },
  // ---------------- Obala Miljacke ----------------
  {
    id: 'cetiri', mapa: 'obala', naziv: 'Četiri majstora', opis: 'Na mapi smiju biti najviše 4 tornja, pa pametno biraj nadogradnje.',
    novac: 2000, zivoti: 30, tornjevi: SVI, pravila: { najviseTornjeva: 4 }, talasi: { od: 14, broj: 15 },
  },
  {
    id: 'komandiri', mapa: 'obala', naziv: 'Dva komandira', opis: 'Četiri mala talasa za pripremu, a u petom stižu dva Komandira s megafonom.',
    novac: 3000, zivoti: 40, tornjevi: SVI, pravila: {},
    talasi: talasi(5, (n) => n < 5
      ? [g('parking', 15 + 10 * n, 0.5), g('patrola', 5 * n, 0.8, 4), g('saobracajac', 3 * n, 1, 6)]
      : [g('patrola', 20, 0.6), g('komandir', 2, 6, 4), g('dezurni', 8, 1.5, 10), g('specijalci', 4, 3, 14)]),
  },
  {
    id: 'nocna', mapa: 'obala', naziv: 'Noćna smjena', opis: 'Počinješ od 20. talasa, sa 5.000 KM i bez ijednog tornja.',
    novac: 5000, zivoti: 30, tornjevi: SVI, pravila: {}, talasi: { od: 20, broj: 10 },
  },
  // ---------------- Bezistan ----------------
  {
    id: 'golubari', mapa: 'bezistan', naziv: 'Golubarev dan', opis: 'Samo Golubari, a dolaze i dronovi i SIPA u civilu.',
    novac: 1500, zivoti: 30, tornjevi: ['golubar'], pravila: {},
    talasi: talasi(12, (n) => [
      g('parking', 12 + 2 * n, 0.7), g('patrola', od(n, 2, 1, 4), 0.9, 4), g('dron', n % 2 ? 0 : 6 + n, 0.3, 6),
      g('saobracajac', od(n, 4, 1, 2), 1.1, 8), g('sipa', od(n, 6, 1, 2), 1.3, 10), g('dezurni', od(n, 8, 2, 2), 1.6, 10), g('sef', od(n, 12), 5, 12),
    ]),
  },
  {
    id: 'skupo', mapa: 'bezistan', naziv: 'Skupa čaršija', opis: 'Sve košta duplo: i tornjevi i nadogradnje.',
    novac: 2400, zivoti: 40, tornjevi: SVI, pravila: { mnozilacCijena: 2 }, talasi: { od: 7, broj: 12 },
  },
  {
    id: 'suprotno', mapa: 'bezistan', naziv: 'Suprotan smjer', opis: 'Policija prolazi kroz Bezistan s druge strane.',
    novac: 1200, zivoti: 30, tornjevi: SVI, pravila: { obrnuto: true }, talasi: { od: 7, broj: 12 },
  },
  // ---------------- Vijećnica ----------------
  {
    id: 'osnovno', mapa: 'vijecnica', naziv: 'Bez nadogradnji', opis: 'Majstori rade kako znaju: nadogradnji nema.',
    novac: 1200, zivoti: 30, tornjevi: SVI, pravila: { bezNadogradnji: true }, talasi: { od: 9, broj: 10 },
  },
  {
    id: 'ministar', mapa: 'vijecnica', naziv: 'Ministar dolazi', opis: 'Imaš 8.000 KM da dočekaš Ministrovu kolonu. Ako prođe, gotovo je.',
    novac: 8000, zivoti: 50, tornjevi: SVI, pravila: {},
    talasi: talasi(5, (n) => n < 5
      ? [g('parking', 20 + 10 * n, 0.4), g('patrola', 6 * n, 0.7, 4), g('dezurni', 2 * n, 1.5, 6)]
      : [g('patrola', 25, 0.5), g('kolona', 1, 1, 4), g('saobracajac', 10, 2, 8)]),
  },
  {
    id: 'povratak', mapa: 'vijecnica', naziv: 'Nema povratka', opis: 'Svaki toranj smiješ postaviti samo jednom, a prodaje nema.',
    novac: 1500, zivoti: 30, tornjevi: SVI, pravila: { poJedan: true, bezProdaje: true }, talasi: { od: 12, broj: 12 },
  },
  // ---------------- Drvenija ----------------
  {
    id: 'svirka', mapa: 'drvenija', naziv: 'Svirka', opis: 'Barem pola štete mora nanijeti Harmonikaš svojom svirkom.',
    novac: 1000, zivoti: 25, tornjevi: SVI, pravila: {}, cilj: { vrsta: 'steta', tip: 'zvuk', dio: 0.5 }, talasi: { od: 13, broj: 12 },
  },
  {
    id: 'tajna', mapa: 'drvenija', naziv: 'Tajna služba', opis: 'Svi su u civilu. Vide ih samo tornjevi koji znaju gledati.',
    novac: 3000, zivoti: 40, tornjevi: ['cevabdzija', 'golubar', 'sebilj', 'kazandzija', 'harmonikas', 'sahisti'], pravila: {},
    talasi: talasi(10, (n) => [
      g('parking', 10 + 5 * n, 0.6, 0, CIVIL), g('patrola', 2 * n, 0.9, 4, CIVIL), g('sipa', od(n, 3, 1, 2), 1.1, 6),
      g('saobracajac', od(n, 5, 1, 2), 1.1, 8, CIVIL), g('dezurni', od(n, 7, 1, 2), 1.5, 10, CIVIL), g('pauk', od(n, 9), 5, 12, CIVIL), g('marica', od(n, 10), 5, 14, CIVIL),
    ]),
  },
  {
    id: 'zurba', mapa: 'drvenija', naziv: 'Žurba', opis: 'Svi su u žurbi: idu 30 % brže nego inače.',
    novac: 1800, zivoti: 40, tornjevi: SVI, pravila: { mnozilacBrzine: 1.3 }, talasi: { od: 9, broj: 12 },
  },
];

export const zadaciMape = (mapa: string): Zadatak[] => ZADACI.filter((z) => z.mapa === mapa);
