import type { ClanId, LiderId, MjestoId, NivoId, OpcinaSarajevaId } from '../ugovor';

/**
 * Stvarni ljudi na stvarnim funkcijama (docs/plan-salter.md §6). Jedini fajl koji se mijenja kad se
 * promijeni ko je na funkciji. Prije svake objave ponovo provjeriti sve redove, posebno one gdje je
 * `neprovjereno` popunjeno. Ništa se ne dodaje bez izvora.
 */
export interface Politicar {
  ime: string;
  funkcija: string;
  /** Skraćenica stranke; null = nije utvrđena. */
  stranka: string | null;
  izvor: string;
  /** Kad je izvor zadnji put pogledan (GGGG-MM-DD). */
  provjereno: string;
  /** Šta u ovom redu nije potvrđeno iz izvora. */
  neprovjereno?: string;
}

const PLAN = '2026-12-24';
const SADA = '2026-12-25';
const VRH = '2026-12-27';
const ZAKLETVA = 'https://www.slobodnaevropa.org/a/bih-predsjednistvo-bih-zakletve/33899568.html';

export const CELNICI: Readonly<Record<MjestoId, Politicar>> = {
  vares: {
    ime: 'Malik Rizvanović', funkcija: 'načelnik Općine Vareš', stranka: 'SDA', provjereno: SADA,
    izvor: 'https://fena.ba/article/1668138/early-election-results-confirmed-for-vares-mayor-malik-rizvanovic-elected-new-mayor',
  },
  visoko: {
    ime: 'Almir Ljeskovica', funkcija: 'v. d. gradonačelnika Visokog', stranka: null, provjereno: SADA,
    izvor: 'https://visoko.ba/almir-ljeskovica-preuzeo-funkciju-v-d-gradonacelnika-visokog/',
    neprovjereno: 'stranka (SDA ga je predložila za v. d., članstvo nije potvrđeno); prijevremeni izbori se očekuju početkom 2027., pa se ime može promijeniti',
  },
  neum: {
    ime: 'Dragan Jurković', funkcija: 'načelnik Općine Neum', stranka: 'HDZ BiH', provjereno: SADA,
    izvor: 'https://www.hercegovina.info/vijesti/bih/neum-zeli-preciznije-odrediti-gdje-se-moze-graditi-jurkovic-tvrdi-da-ce-plan-biti-prvi-takav-u-bih/266946/',
  },
  trebinje: {
    ime: 'Mirko Ćurić', funkcija: 'gradonačelnik Trebinja', stranka: 'SNSD', provjereno: PLAN,
    izvor: 'https://trebinjelive.info/2026/04/18/gradonacelnik-curic-najavio-veliki-projekat-na-konferenciji-gradimo-region/',
    neprovjereno: 'zadnji nađeni izvor s datumom je iz aprila 2026.',
  },
  'banja-luka': {
    ime: 'Draško Stanivuković', funkcija: 'gradonačelnik Banje Luke', stranka: 'PSS', provjereno: SADA,
    izvor: 'https://www.glassrpske.com/lat/novosti/politika/stanivukovic-najavio-javno-prozivanje-zakupio-bilborde-za-papke-i-preletace/660876',
  },
  sarajevo: {
    ime: 'Samir Avdić', funkcija: 'gradonačelnik Sarajeva', stranka: 'NiP', provjereno: SADA,
    izvor: 'https://www.sarajevo.ba/en/article/15316/samir-avdic-novi-gradonacelnik-sarajeva',
  },
};

/**
 * Kome je upućen veliki predmet u Sarajevu. Na papiru stoje ime i funkcija, bez stranke, a šala je o predmetu i nadležnosti.
 * Ko nije siguran, nema imena, nego na papiru stoji samo kabinet:
 * - Kanton: Faruk Kapidžić je u novembru 2026. bio mandatar, ali potvrda nove vlade nije nađena.
 * - Federacija: Nermin Nikšić je u tehničkom mandatu, a 2026-12-23 je javljeno da je optužnica protiv njega
 *   potvrđena i da tužilaštvo traži zabranu obavljanja dužnosti (beta.rs). Ime ovdje ne ide.
 * Prethodni kantonalni premijer je otišao poslije tramvajske nesreće u kojoj je bilo žrtava, pa se o tramvaju
 * u igri ne šali.
 */
export const NADLEZNI: Readonly<Record<OpcinaSarajevaId | Exclude<NivoId, 'opcina'>, Politicar | null>> = {
  'stari-grad': {
    ime: 'Irfan Čengić', funkcija: 'načelnik Starog Grada', stranka: null, provjereno: SADA,
    izvor: 'https://www.klix.ba/vijesti/bih/cengic-predstavio-rezultate-rada-opcine-stari-grad-otplaceno-46-miliona-km-dugovanja/261222326',
  },
  centar: {
    ime: 'Srđan Mandić', funkcija: 'načelnik Centra', stranka: null, provjereno: SADA,
    izvor: 'https://radiosarajevo.ba/vijesti/lokalne-teme/mandic-nakon-drama-pozorista-borba-drzave-sa-uzurpatorom/666117',
  },
  'novo-sarajevo': {
    ime: 'Benjamina Karić', funkcija: 'načelnica Novog Sarajeva', stranka: null, provjereno: SADA,
    izvor: 'https://istinomjer.ba/benjamina-karic-ostaje-nacelnica-novog-sarajeva/',
  },
  'novi-grad': {
    ime: 'Semir Efendić', funkcija: 'načelnik Novog Grada', stranka: null, provjereno: SADA,
    izvor: 'https://www.federalna.ba/na-dan-opcine-novi-grad-sarajevo-otvoren-memorijalni-centar-ahatovici-1garo',
  },
  grad: { ...CELNICI.sarajevo, stranka: null },
  kanton: null,
  federacija: null,
};

/**
 * Predsjedništvo (§6): svi imaju istu ulogu i istu skalu, a šala je o sjednici. Funkcija je napisana onako kako je navodi
 * predsjednistvobih.ba (26.12.2026.), a na koje je mjesto ko izabran piše u izvještaju sa zakletve 16.11.2026. (izvor).
 * Predsjedavajuća je sada Željka Cvijanović, ali se to mijenja svakih osam mjeseci, pa ne stoji ovdje. U igri se funkcija
 * ne ispisuje: ispod sve tri slike piše isto.
 */
export const PREDSJEDNISTVO: Readonly<Record<ClanId, Politicar>> = {
  bosnjacki: { ime: 'Denis Bećirović', funkcija: 'član Predsjedništva BiH', stranka: null, provjereno: VRH, izvor: ZAKLETVA },
  srpski: { ime: 'Željka Cvijanović', funkcija: 'srpski član Predsjedništva BiH', stranka: null, provjereno: VRH, izvor: ZAKLETVA },
  hrvatski: { ime: 'Darijana Filipović', funkcija: 'hrvatska članica Predsjedništva BiH', stranka: null, provjereno: VRH, izvor: ZAKLETVA },
};

/** Lideri stranaka: „Sastanak lidera“ (uvijek slučajna trojka) i pregovori o koaliciji. Svi s istom ulogom i istim bonusom. */
export const LIDER: Readonly<Record<LiderId, Politicar>> = {
  hdz: {
    ime: 'Dragan Čović', funkcija: 'lider stranke', stranka: 'HDZ BiH', provjereno: VRH,
    izvor: 'https://www.slobodnaevropa.org/a/milorad-dodik-bakir-izetbegovic-snsd-sda-sastanak-savjet-ministara-bih/33926692.html',
  },
  snsd: {
    ime: 'Milorad Dodik', funkcija: 'lider stranke', stranka: 'SNSD', provjereno: VRH,
    izvor: 'https://www.slobodnaevropa.org/a/milorad-dodik-bakir-izetbegovic-snsd-sda-sastanak-savjet-ministara-bih/33926692.html',
  },
  sda: {
    ime: 'Bakir Izetbegović', funkcija: 'lider stranke', stranka: 'SDA', provjereno: VRH,
    izvor: 'https://www.slobodnaevropa.org/a/milorad-dodik-bakir-izetbegovic-snsd-sda-sastanak-savjet-ministara-bih/33926692.html',
  },
  nip: {
    ime: 'Elmedin Konaković', funkcija: 'lider stranke', stranka: 'NiP', provjereno: VRH,
    izvor: 'https://www.narodipravda.ba/',
    neprovjereno: 'stranica stranke ga 27.12.2026. navodi kao predsjednika, ali po statutu je kongres trebao biti u novembru 2026. (stav.ba, 12.10.2026.), a ishod nije nađen',
  },
  sdp: {
    ime: 'Nermin Nikšić', funkcija: 'lider stranke', stranka: 'SDP BiH', provjereno: SADA,
    izvor: 'https://www.tportal.hr/vijesti/clanak/premijer-bih-zaratio-sa-sefom-obavjestajaca-zali-se-na-pravosudni-pogon-20261208',
    neprovjereno: 'na čelu stranke je po izvoru od 8.12.2026.; 2026-12-23 je javljeno da je optužnica protiv njega potvrđena, pa šala ostaje samo na sastancima',
  },
  pss: {
    ime: 'Draško Stanivuković', funkcija: 'lider stranke', stranka: 'PSS', provjereno: VRH,
    izvor: 'https://mondo.ba/Info/Politika/a1521462/stanivukovic-pss-se-nece-odazvati-pozivu-mandatara.html',
  },
};
export const LIDERI: readonly Politicar[] = Object.values(LIDER);

/** Dugme čelnika (§6): ime i kratko objašnjenje. */
export const CELNIK_DUGME: Readonly<Record<MjestoId, { ime: string; opis: string }>> = {
  vares: { ime: 'Sanacija budžeta', opis: 'Popust na sljedeće kupovine.' },
  visoko: { ime: 'Privremeno rješenje', opis: 'Sve je brže, do daljnjeg.' },
  neum: { ime: 'Turistička taksa', opis: 'Svaka stranka plaća dodatno.' },
  trebinje: { ime: 'Novo Trebinje', opis: 'Besplatni zaposleni u Urbanizmu.' },
  'banja-luka': { ime: 'Uživo na mreži', opis: 'Pečati vrijede više.' },
  sarajevo: { ime: 'Svečana sjednica', opis: 'Veliki predmet stiže odmah.' },
};

/**
 * Izmišljena saopćenja iz Kabineta. Šala je o funkciji, a ne o osobi: ime se u njima ne pominje, pa
 * ostaju iste i kad dođe neko drugi. Vlasnik ih čita prije objave.
 */
export const CELNIK_SALE: Readonly<Record<MjestoId, readonly string[]>> = {
  vares: [
    'Načelnik je danas svečano otvorio vrata. Kvaka je druga faza projekta.',
    'Načelnik je potpisao odluku kojom se odluke potpisuju.',
    'Saopćenje iz Kabineta: saopćenja danas neće biti.',
    'Budžet je saniran. Zašiven je koncem iz Javnih nabavki.',
    'Načelnik je presjekao vrpcu na novom magacinu vrpci.',
    'Načelnik je obišao šaltere i rukovao se sa svima, pa i s vješalicom.',
  ],
  visoko: [
    'Gradonačelnik je položio kamen temeljac. Arheolozi su ga odmah iskopali.',
    'Privremeno rješenje je produženo. Privremeno, do daljnjeg.',
    'Saopćenje iz Kabineta: o brdu će se izjasniti brdo.',
    'Potpisan je sporazum o saradnji s komisijom za saradnju.',
    'Gradonačelnik je otvorio izložbu kopanja. Ulaz je i izlaz.',
    'Gradonačelnik je obišao šaltere i uzeo broj. Prozvan je u utorak.',
  ],
  neum: [
    'Načelnik je otvorio sezonu. Ključ je kod spasioca.',
    'Taksa je usvojena jednoglasno. Turisti nisu glasali.',
    'Saopćenje iz Kabineta: more je i dalje na istom mjestu.',
    'Načelnik je presjekao vrpcu na suncobranu. Suncobran se zatvorio.',
    'Zimski plan je usvojen u julu, da se stigne odgoditi.',
    'Načelnik je obišao plažu u cipelama i utvrdio da šljunak postoji.',
  ],
  trebinje: [
    'Gradonačelnik je predstavio maketu. Maketa je gotova prije roka.',
    'Odluka je odležala tri mjeseca i sad ima punoću.',
    'Saopćenje iz Kabineta: platani su saglasni, ali šute.',
    'Gradonačelnik je otvorio novu klupu. Prvi je sjeo fotograf.',
    'Potpisan je ugovor o hladu. Sunce se nije pojavilo na sastanku.',
    'Gradonačelnik je obišao pijacu i pohvalio vagu na suzdržanosti.',
  ],
  'banja-luka': [
    'Gradonačelnik se javio uživo. Veza je pukla, a aplauz je ostao.',
    'Odluka je prvo dobila srce, a tek onda broj protokola.',
    'Saopćenje iz Kabineta: saopćenje je snimljeno. Zvuk stiže sutra.',
    'Otvorena je klupa u aleji. Snimljena je iz tri ugla i iz zraka.',
    'Gradonačelnik je obišao gradilište. Bager je mahnuo prvi.',
    'Sjednica je prenošena uživo. Dnevni red je imao tri pregleda.',
  ],
  sarajevo: [
    'Svečana sjednica je svečano odgođena za svečaniji dan.',
    'Gradonačelnik je primio delegaciju. Delegacija je tražila kanton.',
    'Saopćenje iz Kabineta: za ovo saopćenje nismo nadležni.',
    'Uručen je ključ grada. Vrata se još traže.',
    'Plaketa je dodijeljena komisiji koja dodjeljuje plakete.',
    'Gradonačelnik je obišao šaltere. Na svakom su mu rekli: sprat iznad.',
  ],
};
