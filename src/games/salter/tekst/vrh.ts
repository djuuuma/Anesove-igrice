import type { FazaVrha, MjestoPravila } from '../ugovor';
import { FOTELJA_X, PARTNER_X, RESOR_CIJENA_X } from '../data/koalicija';

/**
 * Vrh mandata (docs/plan-salter.md §6 i §8): sjednica, izborna noć, pregovori i kraj. Šala je uvijek o sjednici, papiru
 * i stolici. Sve što stoji uz stvarnu osobu ista je rečenica za svakoga, pa se nigdje ne bira po imenu.
 */

/* ───────────── izborna noć: TV i natpisi, crta ih scena ───────────── */

/** Slika na TV-u izborne noći. Bez stranaka, imena i stvarnih rezultata: takmiče se stolice. */
export interface TvSlika {
  /** Velika riječ na ekranu, do 3 reda. */
  naslov: readonly string[];
  /** Tekst koji klizi dnom. */
  traka: string;
  /** Do tri stupca; `dio` je 0–1. */
  stupci: readonly { ime: string; dio: number }[];
}

const STARA = 'Stara stolica';
const NOVA = 'Nova stolica';
const TOCKICI = 'Stolica na točkiće';

const TV: readonly TvSlika[] = [
  {
    naslov: ['IZBORNA NOĆ', 'Obrađeno 12 %'], traka: 'Čekamo prve rezultate. Prvi rezultati čekaju nas.',
    stupci: [{ ime: STARA, dio: 0.34 }, { ime: NOVA, dio: 0.33 }, { ime: TOCKICI, dio: 0.33 }],
  },
  {
    naslov: ['TIJESNO!', 'Obrađeno 12 %'], traka: 'Stolica na točkiće povela, pa se otkotrljala.',
    stupci: [{ ime: STARA, dio: 0.42 }, { ime: NOVA, dio: 0.43 }, { ime: TOCKICI, dio: 0.15 }],
  },
  {
    naslov: ['UŽIVO', 'Obrađeno 12 %'], traka: 'Nova stolica je, kako saznajemo, stara stolica s novom navlakom.',
    stupci: [{ ime: STARA, dio: 0.5 }, { ime: `${NOVA} (ista)`, dio: 0.5 }],
  },
  {
    naslov: ['PRESJEK', 'I dalje 12 %'], traka: 'Stručnjak u studiju objašnjava rezultate. Rezultata još nema.',
    stupci: [{ ime: 'Sjedi se', dio: 0.71 }, { ime: 'Ne ustaje se', dio: 0.7 }],
  },
  {
    naslov: ['POBIJEDILA', 'JE STOLICA'], traka: 'Nova vlast, stara stolica. Obrađeno 12 %.',
    stupci: [{ ime: 'Stolica', dio: 1 }],
  },
];

/** `dio` 0–1 = koliko je izborne noći prošlo. Isti ulaz uvijek da istu sliku; mijenja se četiri puta za cijelu noć. */
export const tvSlika = (dio: number): TvSlika => TV[dio >= 1 ? TV.length - 1 : Math.max(0, Math.floor(dio * (TV.length - 1)))]!;

/** Natpisi u prostoru, koje crta scena. */
export const VRH_NATPISI = {
  dvorana: 'PREDSJEDNIŠTVO BOSNE I HERCEGOVINE',
  /** Izbornih plakata nema sa stvarnim strankama. */
  plakati: ['STARA STOLICA', 'NOVA STOLICA', 'STOLICA NA TOČKIĆE'] as readonly string[],
  pregovori: 'SASTANAK O SASTANKU',
} as const;

/* ───────────── ulaz: pozivnica i najava na zatamnjenom ekranu ───────────── */

export const POZIVNICA = {
  naslov: 'POZIVNICA',
  dolazim: 'Dolazim',
  kasnije: 'Ne još',
  /** Na karti i na rješenju. */
  stigla: 'Stigla je pozivnica',
} as const;

interface TekstFaze {
  /** „… na“ šta se zove. */
  na: string;
  opis: string;
  /** Dva reda preko crnog ekrana, dok se scena sprema. */
  najava: readonly [string, string];
}
export const FAZE_VRHA: Readonly<Record<FazaVrha, TekstFaze>> = {
  sjednica: { na: 'na sjednicu Predsjedništva', opis: 'Dnevni red: jedan papir i jedna zapeta. Predviđeno trajanje: kako kome.', najava: ['SJEDNICA', 'Dnevni red: jedna zapeta'] },
  izbori: { na: 'na izbornu noć', opis: 'Rezultati se očekuju. Stolica se nada najboljem.', najava: ['IZBORNA NOĆ', 'Obrađeno 12 %'] },
  koalicija: { na: 'na sastanak o sastanku', opis: 'Dnevni red: ko sjedi pored koga.', najava: ['PREGOVORI', 'Dnevni red: ko sjedi pored koga'] },
  kraj: { na: 'po rješenje o penziji', opis: 'Ponijeti sve papire. I onaj za koji Vam je rečeno da ne treba.', najava: ['PENZIJA', 'Molimo sačekajte da Vas prozovu'] },
};
export const NAJAVA_MANDATA = ['DRUGI MANDAT', 'Nova vlast, stara stolica'] as const;

export const IZLAZ = { dugme: 'Izlaz', stvarno: 'Stvarno?', pazi: 'Ako sada izađete, sjednica počinje ispočetka.' } as const;

/* ───────────── sjednica ───────────── */

export const SJEDNICA = {
  uputa: 'Udarite kad su sve tri igle u zelenom. Kafa smiruje.',
  primjerak: (n: number) => `${n}/3`,
  zapeta: 'Nisu svi u zelenom. Zapeta se vraća na doradu.',
  rotacija: 'Rotacija! Stolica ide dalje ukrug.',
  /** Ko drži prst na papiru umjesto da udari. */
  drzi: 'Ovdje se ne drži. Ovdje se udari, pa se čeka.',
  krug: ['Prvi primjerak je usaglašen. U drugom je zapeta ista.', 'Drugi primjerak je usaglašen. Zapeta ide i u treći.'],
  /** Pauzu niko ne traži imenom. */
  pauza: [
    'Zatražena je pauza. Usvojena je jednoglasno.',
    'Pauza za konsultacije. Prvo se konsultuje kafa.',
    'Pauza. Zapeta ostaje da čuva mjesto.',
    'Pauza od pet minuta, u prosjeku.',
  ],
  naslov: 'SAGLASNI',
  /** Cijeli sadržaj saglasnosti; u sredini je zapeta. */
  recenica: ['Saglasni smo', ',', 'sa zapetom.'],
  izmjena: 'jedina izmjena',
  /** Saopćenje poslije sjednice; bira se po broju pečata. */
  saopcenje: [
    'Saopćenje: usvojena su sva tri primjerka. Razlika je u rednom broju.',
    'Saopćenje: zapeta ostaje tamo gdje je i bila.',
    'Saopćenje: postignuta je saglasnost da je bila sjednica.',
  ],
} as const;

/* ───────────── izborna noć ───────────── */

export const IZBORI = {
  uputa: 'Ubacujte listiće. Svaki ubrza brojanje, a nijedan rezultat.',
  novine: 'DNEVNI ŠALTER',
  izdanje: 'vanredno izdanje · cijena: jedna kafa',
  naslov: 'NOVA VLAST',
  podnaslov: 'STARA STOLICA',
  slika: 'Na slici: pobjednik izbora.',
  dugme: 'Na pregovore',
} as const;

/* ───────────── pregovori i koalicija ───────────── */

const posto = (x: number): string => `${Math.round((x - 1) * 100)} %`;
const puta = (x: number): string => `×${String(x).replace('.', ',')}`;

export const PREGOVORI = {
  uputa: 'Izaberite dvoje za stolom. Svi nude isto.',
  ceka: 'Sporazum čeka Vaš pečat.',
  prazno: 'prazna stolica',
  trazi: 'traži resor',
  /** Isto na svakoj vizitkarti, ma čija bila. */
  daje: `Donosi ${puta(PARTNER_X)} na šaltere.`,
  dovodi: `U resor dovodi svoje, pa su tamo zaposleni ${posto(RESOR_CIJENA_X)} skuplji.`,
  izaberi: 'Neka sjedne',
  ustani: 'Neka ustane',
  umjesto: (stranka: string) => `Umjesto ${stranka}`,
  prethodni: 'Prethodna vizitkarta',
  sljedeci: 'Sljedeća vizitkarta',
} as const;

export const SPORAZUM = {
  mali: 'Primjerak 1 od 3 · ostali su isti',
  naslov: 'SPORAZUM',
  tekst: 'Strane su se dogovorile da su se dogovorile.',
  resor: 'resor',
  /** Šta se briše, a šta ostaje. */
  posljedica: `Počinje drugi mandat: KM, šalteri i pečati za uspjeh idu ispočetka. Štele i poznanici ostaju, a fotelja šalterima trajno daje ${puta(FOTELJA_X)}.`,
  mjesto: 'ovdje udarite pečat',
  nazad: 'Još malo pregovora',
} as const;

export const DRUGI_MANDAT = 'Drugi mandat. Stolica Vas je odmah prepoznala.';

/** Drugo pravilo mjesta u drugom mandatu: kako piše na nalogu i kako se objasni kad se prvi put pojavi. */
export const KOALICIJA_DODAJE: Readonly<Record<MjestoPravila, string>> = {
  visoko: 'iskop, kao u Visokom',
  neum: 'sezona, kao u Neumu',
  trebinje: 'ladice, kao u Trebinju',
  'banja-luka': 'takt, kao u Banjoj Luci',
  sarajevo: 'nadležnost, kao u Sarajevu',
};
export const KOALICIJA_NALOG = 'Koalicija dodaje';
export const koalicijaUvod = (m: MjestoPravila): string => `Po koalicionom sporazumu ovdje važi i ${KOALICIJA_DODAJE[m]}.`;

/* ───────────── kraj: rješenje o penziji ───────────── */

export const PENZIJA = {
  mali: 'Obrazac 1 · predaje se posljednji',
  naslov: 'RJEŠENJE O PENZIJI',
  mandati: 'Mandata',
  pecati: 'Pečata',
  uspjeh: 'Pečata za uspjeh',
  stele: 'Štela',
  rodbina: 'Zaposlene rodbine',
  mjesto: 'ovdje udarite pečat',
  odbijeno: 'ODBIJENO',
  fali: 'Fali Vam još jedan papir. Izdaje se na Vašem šalteru.',
  dugme: 'Nazad za šalter',
} as const;
