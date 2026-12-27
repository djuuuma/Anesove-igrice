import type { Jezik, MjestoId, NivoId, OpcinaSarajevaId, StanjePapira, TekstPapira } from '../ugovor';
import { MJESTA_TEKST } from './mjesta';
import { NADLEZNI } from './politicari';
import { cirilica, izaberi, mijesaj, udio } from './pomoc';

/** Naslov i jedan ili dva kratka reda (red do oko 30 znakova, da stane na papir). */
type Zahtjev = readonly [naslov: string, red1: string, red2?: string];

/** Zahtjevi koji stižu u svakom mjestu. */
export const ZAHTJEVI: readonly Zahtjev[] = [
  ['ZAHTJEV', 'za izdavanje uvjerenja', 'o neposjedovanju uvjerenja'],
  ['POTVRDA', 'da je potvrda', 'stvarno potvrđena'],
  ['UVJERENJE', 'da stranka', 'nije neko drugi'],
  ['IZVOD', 'iz matične knjige,', 'ne stariji od sutra'],
  ['SAGLASNOST', 'komšije', 'da ima komšiju'],
  ['IZJAVA', 'pod punom odgovornošću', 'drugog lica'],
  ['MOLBA', 'za prijem molbe', 'i odgovor na molbu'],
  ['ZAHTJEV', 'da se zahtjev smatra', 'podnesenim juče'],
  ['POTVRDA', 'o prijemu potvrde', 'o prijemu'],
  ['PRIJAVA', 'nepoznatog lica', 'koje svi znaju'],
  ['ŽALBA', 'na rješenje', 'koje još nije doneseno'],
  ['PRIGOVOR', 'na brzinu', 'kojom je predmet riješen'],
  ['UVJERENJE', 'da je kopija vjerna', 'drugoj kopiji'],
  ['OVJERA', 'potpisa službenika', 'koji ovjerava potpise'],
  ['ZAHTJEV', 'za uvid u spis', 'koji je neko već uvidio'],
  ['IZJAVA', 'da ovu izjavu', 'nisam dao ja'],
  ['POTVRDA', 'da je šalter radio', 'dok nije radio'],
  ['MOLBA', 'za produženje roka', 'koji je istekao u redu'],
  ['PUNOMOĆ', 'da rodica čeka', 'umjesto mene'],
  ['SAGLASNOST', 'za davanje', 'saglasnosti'],
  ['ZAHTJEV', 'za zamjenu obrasca', 'istim obrascem'],
  ['UVJERENJE', 'da je stranka bila', 'na pogrešnom šalteru'],
  ['DOPIS', 'kojim se odgovara', 'na dopis bez pitanja'],
  ['ZAHTJEV', 'za upis na spisak', 'onih koji nisu na spisku'],
  ['POTVRDA', 'da je lice čekalo', 'lično i strpljivo'],
  ['IZJAVA', 'o broju članova', 'domaćinstva nedjeljom u podne'],
  ['ZAHTJEV', 'za tumačenje', 'uputstva za tumačenje'],
  ['PRIJAVA', 'boravka u hodniku', 'ispred šaltera'],
  ['MOLBA', 'da se parking vrati', 'onome ko ga je čuvao'],
  ['DOZVOLA', 'za postavljanje stolice', 'na parking mjesto'],
  ['ZAHTJEV', 'za klimu,', 'ali da ne bude promaje'],
  ['UVJERENJE', 'da promaja', 'nije bila namjerna'],
  ['RJEŠENJE', 'kojim se rješava', 'da se riješi kasnije'],
  ['ZAPISNIK', 'sa sastanka', 'na kojem se čekao sastanak'],
  ['ZAHTJEV', 'za pristup informaciji', 'da informacije nema'],
  ['POTVRDA', 'da pečat', 'odgovara pečatu'],
  ['IZJAVA', 'da sam pročitao', 'ono što potpisujem'],
  ['SAGLASNOST', 'stanara', 'da lift ne radi'],
  ['PRIJAVA', 'komšijskog roštilja', 'na koji nisam pozvan'],
  ['ZAHTJEV', 'da se vrati hemijska', 'posuđena na šalteru 2'],
  ['UVJERENJE', 'da je bušilica', 'posuđena privremeno 2009.'],
  ['MOLBA', 'da se red', 'računa od mene'],
  ['ZAHTJEV', 'za drugi primjerak', 'prvog primjerka'],
  ['POTVRDA', 'o plaćenoj taksi', 'za potvrdu o taksi'],
  ['IZVOD', 'iz izvoda,', 'skraćen pa dopunjen'],
  ['ŽALBA', 'na visinu pulta', 'i dubinu ladice'],
  ['DOZVOLA', 'za gradnju', 'već sagrađene terase'],
  ['PRIJAVA', 'privremenog objekta', 'starijeg od podnosioca'],
  ['UVJERENJE', 'da lice ne duguje', 'ništa osim objašnjenja'],
  ['ZAHTJEV', 'za odsustvo', 'zbog prisustva'],
  ['POTVRDA', 'da je adresa', 'tu gdje je i bila'],
  ['MOLBA', 'da se sasluša', 'i druga rodbina'],
  ['IZJAVA', 'dva svjedoka', 'da ih je bilo dvoje'],
  ['ZAHTJEV', 'za ispravku', 'tačnog podatka'],
  ['DOPIS', 'da Vaš dopis', 'nismo dobili'],
  ['UVJERENJE', 'da se ovo uvjerenje', 'nigdje ne traži'],
  ['PRIJAVA', 'kvara na aparatu', 'za prijavu kvara'],
  ['SAGLASNOST', 'svih prisutnih,', 'jer niko nije pitan'],
  ['ZAHTJEV', 'za prednost u redu,', 'ali pošteno'],
  ['OTPREMNICA', 'za predmet', 'koji nije ni stigao'],
  ['POZIV', 'stranci da pozove', 'radi zakazivanja poziva'],
  ['UVJERENJE', 'da fali', 'još samo jedan papir'],
];

/** Zahtjevi samo za to mjesto. */
export const ZAHTJEVI_MJESTA: Readonly<Record<MjestoId, readonly Zahtjev[]>> = {
  vares: [
    ['POTVRDA', 'da je rudnik', 'otvoren'],
    ['POTVRDA', 'da je rudnik', 'zatvoren'],
    ['ZAHTJEV', 'da se snijeg čisti', 'i s one strane ulice'],
    ['MOLBA', 'da se vrati autobus', 'u 6:15'],
    ['SAGLASNOST', 'da snijeg smije pasti', 'prije ponedjeljka'],
    ['PRIJAVA', 'komšijine lopate', 'u mom snijegu'],
    ['UVJERENJE', 'da je uzbrdica', 'uzbrdica i u povratku'],
    ['ZAHTJEV', 'za pomjeranje brda', 'radi signala na telefonu'],
    ['POTVRDA', 'da je Vareš blizu,', 'samo je put dalek'],
    ['DOZVOLA', 'za sanke', 'kao prevoz do općine'],
  ],
  visoko: [
    ['DOZVOLA', 'za iskop,', 'bez navođenja razloga'],
    ['DOZVOLA', 'za zatrpavanje iskopa', 'iz prethodne dozvole'],
    ['PRIJAVA', 'da je i komšijina šupa', 'piramida'],
    ['DOZVOLA', 'za gradnju objekta', 'starog 12.000 godina'],
    ['UVJERENJE', 'da je brdo tu bilo', 'i prije podnosioca'],
    ['ZAHTJEV', 'da se brdo okrene', 'prema parkingu'],
    ['POTVRDA', 'da je kamen', 'privremeno samo kamen'],
    ['PRIJAVA', 'viška energije', 'u dnevnom boravku'],
    ['MOLBA', 'da vodič priča kraće,', 'jer autobus čeka'],
  ],
  neum: [
    ['DOZVOLA', 'za peškir', 'u prvom redu'],
    ['PRIJAVA', 'peškira bez vlasnika', 'od 6 ujutro'],
    ['KONCESIJA', 'za jedan suncobran', 'i pola njegove sjene'],
    ['POTVRDA', 'da je ovo zaista', 'naše more'],
    ['ZAHTJEV', 'za proširenje obale,', 'ali samo u augustu'],
    ['UVJERENJE', 'da soba ima pogled,', 'ako se gost nagne'],
    ['IZJAVA', 'da gost u sobi 4', 'nije rodbina'],
    ['PRIJAVA', 'boravka galeba', 'na tuđem balkonu'],
    ['MOLBA', 'da zima počne', 'tek poslije sezone'],
  ],
  trebinje: [
    ['POTVRDA', 'o godištu', '(vina, ne stranke)'],
    ['SAGLASNOST', 'platana', 'za klupu u njegovom hladu'],
    ['ZAHTJEV', 'da se predmet', 'još malo ostavi'],
    ['ŽALBA', 'da je riješeno', 'prebrzo'],
    ['UVJERENJE', 'da je sir odležao', 'duže od predmeta'],
    ['PRIJAVA', 'cvrčka zbog buke', 'u vrijeme odmora'],
    ['DOZVOLA', 'da se sto pomjera', 'kako se pomjera hlad'],
    ['IZJAVA', 'da je kilogram', 'na pijaci puni kilogram'],
    ['MOLBA', 'da se rok računa', 'od berbe'],
  ],
  'banja-luka': [
    ['REGISTRACIJA', 'dajaka', 'kao drugog vozila'],
    ['ZAHTJEV', 'da se ćevapi', 'računaju po pločici'],
    ['DOZVOLA', 'za hlad', 'u aleji'],
    ['PRIJAVA', 'komšije', 'koji vesla protiv struje'],
    ['ZAHTJEV', 'za parking', 'na rijeci'],
    ['POTVRDA', 'da je Vrbas zelen', 'i bez projekta'],
    ['MOLBA', 'da kesten pada', 'samo vikendom'],
    ['UVJERENJE', 'da je motka', 'produžena ruka'],
    ['SAGLASNOST', 'ribe', 'da se čamac veže tu'],
  ],
  sarajevo: [
    ['ZAHTJEV', 'da se utvrdi', 'ko je nadležan'],
    ['DOPIS', 'da nismo', 'nadležni'],
    ['DOPIS', 'da ste', 'ipak vi'],
    ['POTVRDA', 'da je magla', 'opravdan razlog'],
    ['SAGLASNOST', 'četiri općine', 'za jednu klupu'],
    ['PRIJAVA', 'da je sirnica', 'predstavljena kao burek'],
    ['ZAHTJEV', 'za žičaru', 'do trećeg sprata općine'],
    ['UVJERENJE', 'da se grad vidio', 'prošlog četvrtka'],
    ['MOLBA', 'da se sačuva mjesto', 'u redu za somun'],
  ],
};

/** Veliki predmet: isti list ide kroz četiri nivoa, a svaki naslov je odgovor na prethodni. */
const VELIKI: Readonly<Record<NivoId, { zahtjev: Zahtjev; napomena: string }>> = {
  opcina: { zahtjev: ['ZAHTJEV', 'da se utvrdi', 'ko je nadležan'], napomena: 'Riješiti ili proslijediti. Kod nas je red.' },
  grad: { zahtjev: ['DOPIS', 'da općina nije nadležna,', 'pa ste možda vi'], napomena: 'Općina kaže grad. Grad gleda kroz prozor.' },
  kanton: { zahtjev: ['DOPIS', 'da ni grad nije nadležan,', 'ali šalje pozdrav'], napomena: 'Prilog je teži od predmeta.' },
  federacija: { zahtjev: ['DOPIS', 'da nadležnih više nema,', 'vidi prvu stranu'], napomena: 'Ako se vrati u općinu, nismo se vidjeli.' },
};
/** Oko čega se vodi: općina ostaje ista na svim nivoima, pa i stvar o kojoj se piše. */
const PREDMET_O: Readonly<Record<OpcinaSarajevaId, string>> = {
  'stari-grad': 'stepenice, donja pola', centar: 'semafor koji žmirka', 'novo-sarajevo': 'klupa na granici općina', 'novi-grad': 'rupa s dva vlasnika',
};
const OPCINE: Readonly<Record<OpcinaSarajevaId, string>> = {
  'stari-grad': 'Općina Stari Grad', centar: 'Općina Centar', 'novo-sarajevo': 'Općina Novo Sarajevo', 'novi-grad': 'Općina Novi Grad',
};
const NIVO_UPRAVA: Readonly<Record<Exclude<NivoId, 'opcina'>, string>> = { grad: 'Grad Sarajevo', kanton: 'Vlada Kantona Sarajevo', federacija: 'Vlada Federacije BiH' };

/** Na listu je samo ime i funkcija onoga kome je upućen; gdje ime nije potvrđeno, stoji samo kabinet. */
function velikiPredmet(p: StanjePapira, { nivo, opcina }: NonNullable<StanjePapira['predmet']>): TekstPapira {
  const { zahtjev: [naslov, ...redovi], napomena } = VELIKI[nivo];
  const prima = nivo === 'opcina' ? NADLEZNI[opcina] : NADLEZNI[nivo];
  return {
    naslov,
    podnaslov: redovi.flatMap((r) => (r ? [r] : [])),
    zaglavlje: nivo === 'opcina' ? OPCINE[opcina] : NIVO_UPRAVA[nivo],
    broj: broj(p),
    polja: [
      { ime: 'Prima', vrijednost: prima?.ime ?? 'Kabinet premijera' },
      { ime: 'Funkcija', vrijednost: prima?.funkcija ?? (nivo === 'kanton' ? 'premijer Kantona' : 'premijer Federacije') },
      { ime: 'Predmet', vrijednost: PREDMET_O[opcina] },
    ],
    napomena,
  };
}

/** Rukom dopisano na papiru. */
export const NAPOMENE: readonly string[] = [
  'Fali Vam još jedan papir.',
  'To Vam je sprat iznad.',
  'To Vam je bio sprat ispod.',
  'Dođite u ponedjeljak. Ne ovaj.',
  'Popunite sva tri. Ista su, ali popunite sva tri.',
  'Kolega je na terenu.',
  'Teren je na godišnjem.',
  'Prepisati čitko, pa zagubiti.',
  'Vidi poleđinu.',
  'Vidi prednju stranu.',
  'Hitno. Od marta.',
  'Potpisati gore, dolje i malo sa strane.',
  'Nije moja smjena.',
  'Obrazac je stari, ali je i novi takav.',
  'Stranka ljubazna. Sumnjivo.',
  'Provjeriti kod Ruže.',
  'Ruža kaže da je u redu.',
  'Tintu štedjeti! Ovo je tuđa.',
  'Datum upisati kasnije, ali raniji.',
  'Priložena pita. Evidentirano.',
  'Zvati poslije kafe.',
  'Kafa još traje.',
  'Zapeta na pogrešnom mjestu.',
  'Ne savijati! (Već savijeno.)',
  'Odložiti u ladicu „kasnije“.',
  'Doći će komisija. Ne zna se koja.',
  'Važi 30 dana. Prošlih 30.',
  'Ovjereno bez čitanja.',
  'Pročitano bez ovjere.',
  'Isti broj kao i prošli predmet.',
  'Spajalica je inventarska! Vratiti.',
  'Stranka tvrdi da je ovo već predala. Jeste.',
  'Taksa plaćena dvaput. Hvala.',
  'Pečat preko potpisa, potpis preko pečata.',
  'Nije do nas. Nije ni do njih.',
  'Čekati da sistem proradi ili stranka odustane.',
  'Sistem proradio. Stranka odustala.',
  'Riješeno usmeno. Usmeno i zaboravljeno.',
  'Slati nadležnom, čim se utvrdi ko je.',
  'Original kod stranke, stranka kod originala.',
];

/**
 * Tri verzije istog obrasca. Razlike su stvarne i male, a kad ih nema, to je i poenta. Srpska je
 * ijekavska, kako se piše u BiH; `cir` = ćirilicom.
 */
interface TriVerzije {
  bs: Zahtjev;
  hr: Zahtjev;
  sr: Zahtjev;
  cir: boolean;
}

export const TRI_VERZIJE: readonly TriVerzije[] = [
  {
    bs: ['UVJERENJE', 'da je uvjerenje tačno', 'i da je neko to provjerio'],
    hr: ['UVJERENJE', 'da je uvjerenje točno', 'i da je netko to provjerio'],
    sr: ['UVJERENJE', 'da je uvjerenje tačno', 'i da je neko to provjerio'],
    cir: true,
  },
  {
    bs: ['ZAHTJEV', 'da općina odgovori', 'ko je nadležan'],
    hr: ['ZAHTJEV', 'da općina odgovori', 'tko je nadležan'],
    sr: ['ZAHTJEV', 'da opština odgovori', 'ko je nadležan'],
    cir: true,
  },
  {
    bs: ['MOLBA', 'za drugu kafu', 'u radno vrijeme'],
    hr: ['MOLBA', 'za drugu kavu', 'u radno vrijeme'],
    sr: ['MOLBA', 'za drugu kafu', 'u radno vrijeme'],
    cir: true,
  },
  {
    bs: ['POTVRDA', 'da sistem ne radi', 'od januara'],
    hr: ['POTVRDA', 'da sustav ne radi', 'od siječnja'],
    sr: ['POTVRDA', 'da sistem ne radi', 'od januara'],
    cir: false,
  },
  {
    bs: ['PRIJAVA', 'voza koji kasni', 'hiljadu minuta'],
    hr: ['PRIJAVA', 'vlaka koji kasni', 'tisuću minuta'],
    sr: ['PRIJAVA', 'voza koji kasni', 'hiljadu minuta'],
    cir: true,
  },
  {
    bs: ['IZVJEŠTAJ', 'o tačnom broju', 'netačnih izvještaja'],
    hr: ['IZVJEŠĆE', 'o točnom broju', 'netočnih izvješća'],
    sr: ['IZVJEŠTAJ', 'o tačnom broju', 'netačnih izvještaja'],
    cir: false,
  },
  {
    bs: ['SAGLASNOST', 'za svjež zrak', 'u općoj upravi'],
    hr: ['SUGLASNOST', 'za svjež zrak', 'u općoj upravi'],
    sr: ['SAGLASNOST', 'za svjež vazduh', 'u opštoj upravi'],
    cir: true,
  },
  {
    bs: ['IZJAVA', 'ko je uzeo kašiku', 'iz čajne kuhinje'],
    hr: ['IZJAVA', 'tko je uzeo žlicu', 'iz čajne kuhinje'],
    sr: ['IZJAVA', 'ko je uzeo kašiku', 'iz čajne kuhinje'],
    cir: false,
  },
  {
    bs: ['ŽALBA', 'protiv zapete', 'u općem interesu'],
    hr: ['ŽALBA', 'protiv zareza', 'u općem interesu'],
    sr: ['ŽALBA', 'protiv zapete', 'u opštem interesu'],
    cir: true,
  },
  {
    bs: ['DOPIS', 'da su sve tri verzije', 'jednako tačne'],
    hr: ['DOPIS', 'da su sve tri verzije', 'jednako točne'],
    sr: ['DOPIS', 'da su sve tri verzije', 'jednako tačne'],
    cir: true,
  },
];

export const JEZIK_IME: Readonly<Record<Jezik, string>> = { bs: 'bosanski', hr: 'hrvatski', sr: 'srpski' };

/** Izmišljeni podnosioci, ujednačeno iz cijele zemlje. */
const LJUDI = [
  'Hasan M.', 'Ruža K.', 'Mirko P.', 'Fata M.', 'Ivan B.', 'Slavica R.', 'Emina H.', 'Ante Z.', 'Dragan S.', 'Mujo K.',
  'Kata L.', 'Radmila T.', 'Suljo A.', 'Jozo M.', 'Nada V.', 'Zlata Š.', 'Marko D.', 'Boro N.', 'Lejla Č.', 'Stipe J.', 'Gordana Ž.',
  'Esma D.', 'Luca P.', 'Nenad G.',
] as const;

const POLJA: readonly (readonly [ime: string, vrijednosti: readonly string[]])[] = [
  ['Adresa', [
    'kod pošte, pa lijevo', 'iza škole, zelena kapija', 'ista kao prošli put', 'treća kuća, pitati Fatu', 'gdje je bila pekara',
    'drugi ulaz, ne radi zvono', 'privremeno, od 2009.', 'preko puta sebe',
  ]],
  ['Razlog', [
    'rekli mi na šalteru 3', 'da imam, nek se nađe', 'treba mi za drugi papir', 'ne znam, ali traže', 'komšija ima, ja nemam',
    'vidi pod „Prilog“', 'u svrhu svrhe', 'jer je petak',
  ]],
  ['Prilog', [
    'sve u tri primjerka', 'kopija kopije', 'original (kopija)', 'lična i strpljenje', 'uplatnica, malo vlažna',
    'vidi pod „Razlog“', 'spisak priloga', 'slika, nisam spreman',
  ]],
  ['Rok', ['juče', 'do petka, do 14 h', 'hitno, nije žurba', 'čim stignete', 'kad i komšiji', 'poslije kafe']],
  ['Svjedok', ['gospodin iza mene', 'rodica iz Katastra', 'isti kao podnosilac', 'nije ništa vidio', 'komšija, protiv volje']],
  ['Kontakt', ['zvati komšiju', 'bolje predveče', 'telefon je kod sina', 'viknuti s ceste']],
];

const TRI_POLJA: Readonly<Record<Jezik, { podnosilac: string; adresa: string; prilog: string; vrijednost: string; ovo: readonly string[] }>> = {
  bs: { podnosilac: 'Podnosilac', adresa: 'Adresa', prilog: 'Prilog', vrijednost: 'ostala dva primjerka', ovo: ['Primjerak 1 od 3.', 'Isto kao i druga dva.'] },
  hr: { podnosilac: 'Podnositelj', adresa: 'Adresa', prilog: 'Privitak', vrijednost: 'preostala dva primjerka', ovo: ['Primjerak 2 od 3.', 'Isto kao i prethodni.'] },
  sr: { podnosilac: 'Podnosilac', adresa: 'Adresa', prilog: 'Prilog', vrijednost: 'preostala dva primjerka', ovo: ['Primjerak 3 od 3.', 'Isto kao i prva dva.'] },
};

/* ───────────── vrh mandata ───────────── */

/**
 * Saglasnost Predsjedništva: isti papir u tri primjerka, a u svakom ista zapeta (u hrvatskom zarez). Sadržaj bira samo
 * `sjeme`, pa su sve tri verzije uvijek jednake, osim jezika i pisma.
 */
const SAGLASNOSTI: readonly TriVerzije[] = [
  {
    bs: ['SAGLASNOST', 'da zapeta ostaje,', 'iza riječi „ostaje“'],
    hr: ['SUGLASNOST', 'da zarez ostaje,', 'iza riječi „ostaje“'],
    sr: ['SAGLASNOST', 'da zapeta ostaje,', 'iza riječi „ostaje“'],
    cir: true,
  },
  {
    bs: ['SAGLASNOST', 's tekstom u kojem se', 'mijenja samo zapeta'],
    hr: ['SUGLASNOST', 's tekstom u kojem se', 'mijenja samo zarez'],
    sr: ['SAGLASNOST', 's tekstom u kojem se', 'mijenja samo zapeta'],
    cir: true,
  },
  {
    bs: ['SAGLASNOST', 'da je zapeta,', 'na svom mjestu'],
    hr: ['SUGLASNOST', 'da je zarez,', 'na svom mjestu'],
    sr: ['SAGLASNOST', 'da je zapeta,', 'na svom mjestu'],
    cir: false,
  },
  {
    bs: ['SAGLASNOST', 'na papir koji glasi isto,', 'ali sa zapetom'],
    hr: ['SUGLASNOST', 'na papir koji glasi isto,', 'ali sa zarezom'],
    sr: ['SAGLASNOST', 'na papir koji glasi isto,', 'ali sa zapetom'],
    cir: true,
  },
  {
    bs: ['SAGLASNOST', 'za brisanje zapete,', 'koja je već obrisana'],
    hr: ['SUGLASNOST', 'za brisanje zareza,', 'koji je već obrisan'],
    sr: ['SAGLASNOST', 'za brisanje zapete,', 'koja je već obrisana'],
    cir: false,
  },
  {
    bs: ['SAGLASNOST', 'da se zapeta vrati,', 'odakle je i sklonjena'],
    hr: ['SUGLASNOST', 'da se zarez vrati,', 'odakle je i sklonjen'],
    sr: ['SAGLASNOST', 'da se zapeta vrati,', 'odakle je i sklonjena'],
    cir: true,
  },
];

const SAGLASNOST_POLJA: Readonly<Record<Jezik, { sporno: string; primjerak: string; napomene: readonly string[] }>> = {
  bs: { sporno: 'zapeta', primjerak: '1 od 3', napomene: ['Ista zapeta kao i u druga dva.', 'Zapeta se pomjera za pola mjesta.', 'Zapeta je privremena.', 'Prije zapete pauza.'] },
  hr: { sporno: 'zarez', primjerak: '2 od 3', napomene: ['Isti zarez kao i u druga dva.', 'Zarez se pomiče za pola mjesta.', 'Zarez je privremen.', 'Prije zareza stanka.'] },
  sr: { sporno: 'zapeta', primjerak: '3 od 3', napomene: ['Ista zapeta kao i u druga dva.', 'Zapeta se pomjera za pola mjesta.', 'Zapeta je privremena.', 'Prije zapete pauza.'] },
};

function saglasnost(p: StanjePapira, jezik: Jezik): TekstPapira {
  const t = izaberi(SAGLASNOSTI, p.sjeme, 1);
  const c = jezik === 'sr' && t.cir ? cirilica : (x: string) => x;
  const f = SAGLASNOST_POLJA[jezik];
  const [naslov, ...redovi] = t[jezik];
  return {
    naslov: c(naslov),
    podnaslov: redovi.flatMap((r) => (r ? [c(r)] : [])),
    zaglavlje: c('Predsjedništvo BiH · sjednica'),
    broj: broj(p),
    polja: [
      { ime: c('Predmet'), vrijednost: c('jedan papir') },
      { ime: c('Sporno'), vrijednost: c(f.sporno) },
      { ime: c('Primjerak'), vrijednost: c(f.primjerak) },
    ],
    napomena: c(izaberi(f.napomene, p.sjeme, 3)),
  };
}

const LISTIC_NAPOMENE = [
  'Hemijska je privezana. Vi niste.', 'Presavijte listić, pa ispravite.', 'Naslon nije predmet izbora.', 'Dopisivanje nove stolice nije moguće.', 'Sjedenje na listiću nije glasanje.',
] as const;

/** Glasački listić izborne noći: bira se stolica. */
const listic = (p: StanjePapira): TekstPapira => ({
  naslov: 'GLASAČKI LISTIĆ',
  podnaslov: ['za izbor stolice', 'Zaokružite jednu.'],
  zaglavlje: 'Izborna noć · Biračko mjesto 1',
  broj: broj(p),
  polja: [
    { ime: '1', vrijednost: 'Stara stolica' },
    { ime: '2', vrijednost: 'Nova stolica (ista)' },
    { ime: '3', vrijednost: 'Stolica na točkiće' },
  ],
  napomena: izaberi(LISTIC_NAPOMENE, p.sjeme, 3),
});

const broj = (p: StanjePapira) => `01-${100 + (mijesaj(p.sjeme, 9) % 880)}/26`;

function triVerzije(p: StanjePapira, jezik: Jezik, mjesto: MjestoId): TekstPapira {
  const t = izaberi(TRI_VERZIJE, p.sjeme, 1);
  const c = jezik === 'sr' && t.cir ? cirilica : (x: string) => x;
  const [naslov, ...redovi] = t[jezik];
  const f = TRI_POLJA[jezik];
  const uprava = MJESTA_TEKST[mjesto].uprava;
  return {
    naslov: c(naslov),
    podnaslov: redovi.flatMap((r) => (r ? [c(r)] : [])),
    zaglavlje: `${c(jezik === 'sr' ? uprava.replace('Općina', 'Opština') : uprava)} · ${c('Šalter')} 1`,
    broj: broj(p),
    polja: [
      { ime: c(f.podnosilac), vrijednost: c(izaberi(LJUDI, p.sjeme, 2)) },
      { ime: c(f.adresa), vrijednost: c('kod pošte, pa lijevo') },
      { ime: c(f.prilog), vrijednost: c(f.vrijednost) },
    ],
    napomena: c(izaberi(f.ovo, p.sjeme, 3)),
  };
}

/** Sve riječi na jednom papiru; isto `sjeme` uvijek daje isti papir. */
export function tekstPapira(p: StanjePapira, mjesto: MjestoId): TekstPapira {
  if (p.vrsta === 'saglasnost') return saglasnost(p, p.jezik ?? 'bs');
  if (p.vrsta === 'listic') return listic(p);
  if (p.jezik) return triVerzije(p, p.jezik, mjesto);
  if (p.predmet) return velikiPredmet(p, p.predmet);
  const domaci = ZAHTJEVI_MJESTA[mjesto];
  const [naslov, ...redovi] = udio(p.sjeme, 4) < 0.3 ? izaberi(domaci, p.sjeme, 5) : izaberi(ZAHTJEVI, p.sjeme, 1);
  // Dva od šest polja ispod imena, uvijek različita.
  const prvo = mijesaj(p.sjeme, 6) % POLJA.length;
  const drugo = (prvo + 1 + (mijesaj(p.sjeme, 7) % (POLJA.length - 1))) % POLJA.length;
  const tekst: TekstPapira = {
    naslov,
    podnaslov: redovi.flatMap((r) => (r ? [r] : [])),
    zaglavlje: `${MJESTA_TEKST[mjesto].uprava} · Šalter 1`,
    broj: broj(p),
    polja: [
      { ime: 'Podnosilac', vrijednost: izaberi(LJUDI, p.sjeme, 2) },
      ...[prvo, drugo].map((n) => ({ ime: POLJA[n]![0], vrijednost: izaberi(POLJA[n]![1], p.sjeme, 10 + n) })),
    ],
  };
  if (udio(p.sjeme, 8) < 0.42) tekst.napomena = izaberi(NAPOMENE, p.sjeme, 3);
  return tekst;
}
