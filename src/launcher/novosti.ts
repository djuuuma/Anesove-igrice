/**
 * „Šta je novo“ u Postavkama: kratke novosti za igrače, najnovija verzija je na vrhu.
 *
 * Ovo nije kopija CHANGELOG.md (tamo su i tehničke izmjene). Ovdje upiši samo ono što igrač
 * primijeti, u jednoj do tri kratke stavke. Verzije bez vidljivih promjena se preskaču.
 */
export interface Novost {
  version: string;
  /** GGGG-MM-DD, kao u CHANGELOG.md */
  date: string;
  items: string[];
}

export const NOVOSTI: Novost[] = [
  {
    version: '1.13.0',
    date: '2027-01-01',
    items: [
      'Nova igra: Ne ljuti se! Obiđi krug prije ostalih, na četiri različite table i s figurama koje se stvarno ljute.',
      'Kutije iznenađenja: zavrti kolo i dobij jednu od 13 moći, dobru ili lošu.',
      'Igraj protiv Amre, Dede i Komšije, s prijateljima za istim telefonom ili uživo preko koda.',
    ],
  },
  {
    version: '1.12.0',
    date: '2027-01-01',
    items: [
      'Čuvari čaršije: 18 kratkih zadataka s neobičnim pravilima. Otvore se kad prvi put pobijediš na mapi, a za svaki se dobije pečat.',
      'Novi majstor: Šahisti s Trga iznose velike figure na put i čekaju da policija naleti. Otključaš ih na Drveniji.',
      'Pečati se na rang-listi broje kao medalje i imaju svoju značku.',
    ],
  },
  {
    version: '1.11.0',
    date: '2026-12-30',
    items: [
      'Čuvari čaršije: protivnici sada imaju slojeve! Kad jači padne, iz njega izađe slabiji, sve do Parking kontrolora.',
      'Dodirni protivnika u najavi talasa da vidiš ko se krije ispod.',
      'Započete partije se nastavljaju i dobiju nov povratak poslije poraza. Medalje i rekordi ostaju.',
    ],
  },
  {
    version: '1.10.0',
    date: '2026-12-30',
    items: [
      'Čuvari čaršije: jedno dugme pokupi KM iz kasa svih Suvenirnica.',
      'Turistička tura umjesto novčića po mapi: Suvenirnica zarađuje više kad su oko nje različiti majstori.',
    ],
  },
  {
    version: '1.9.0',
    date: '2026-12-29',
    items: [
      'Sevdah: sada pjevaš svojim glasom u mikrofon, a pjesma se prilagodi tebi. Snimak se nigdje ne čuva.',
      '16 poznatih pjesama po žanrovima: od „Kad ja pođoh na Bembašu“ do „Bella ciao“ i „Jingle Bells“.',
    ],
  },
  {
    version: '1.8.0',
    date: '2026-12-29',
    items: [
      'Čuvari čaršije: nova četvrt Stari grad s tri mape: Bezistan, Vijećnica i Drvenija.',
      'Novi majstori: Kazandžija baca tacne kroz gužvu, a Harmonikaš svira svima u krugu.',
      'Pazi na Velikog pauka: odnosi tornjeve na parking!',
    ],
  },
  {
    version: '1.7.1',
    date: '2026-12-29',
    items: ['Čuvari čaršije: dodir na toranj više ga ne može slučajno prodati.'],
  },
  {
    version: '1.7.0',
    date: '2026-12-29',
    items: [
      'Nova igra: Sevdah! Prati prstom traku melodije, a pjesma koju pogodiš procvjeta u vez.',
      'Deset starih narodnih pjesama iz Bosne i Hercegovine i jedna nova, uz saz, glas i violinu.',
      'Tri nove značke i rang-lista po meraku.',
    ],
  },
  {
    version: '1.6.0',
    date: '2026-12-29',
    items: [
      'Čuvari čaršije: protivnike sada lako razlikuješ po boji, opremi i hodu.',
      'Prije svakog talasa vidiš ko dolazi, pa znaš kojeg majstora da postaviš.',
      'Brzina ×3 i dugme koje samo pušta talase, a stane pred bossom.',
    ],
  },
  {
    version: '1.5.1',
    date: '2026-12-29',
    items: [
      'Aplikacija i igre se brže otvaraju, a telefon se manje grije i troši manje baterije.',
      'Block Escape: savjet više ne zaledi ekran, pa možeš igrati dok ga tražiš.',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-12-29',
    items: [
      'Nova igra: Klikeri! Povuci kliker unazad, pusti i izbij sedam iz kruga prije komšije.',
      'Riješi 40 izazova u četiri dvorišta ili igraj udvoje na istom telefonu.',
      'Pobjedama i zvjezdicama puniš kesu s 24 staklena klikera, a tu su i tri nove značke.',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12-29',
    items: [
      'Nova igra: Sudoku! 20 nivoa od lakog do majstorskog, a svaka težina ima svoju boju.',
      'Zapeo si? Savjet ti objasni zašto broj ide baš tu.',
      'Skupljaj zvjezdice za rang-listu i tri nove značke.',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-27',
    items: [
      'Ludi spust ima zvuk: led pod sankama, vjetar, kovanice, ubrzivač, velike strmine, skokovi i udarci.',
      'Ludi spust: auta i tramvaj se jave prije nego što pređu stazu, a na cilju sviraju trubači.',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-27',
    items: [
      'Čuvari čaršije: potpuno novi izgled, s novim svjetlom za dan, sumrak i noć i mnogo više animacija.',
      'Čuvari čaršije: zumiraj mapu prstima ili dugmadima + i −, a trake pokazuju zdravlje protivnika.',
      'Čuvari čaršije: tornjevi su veći i svaki ima svoju boju.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-27',
    items: [
      'Šalter: napredak se čuva na tvom nalogu, pa nastavljaš na bilo kojem telefonu ili računaru.',
      'Šalter: pet novih znački. Priznaje se i sve dosadašnje igranje.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-27',
    items: [
      'Nova igra: Šalter! Udaraj pečate, zaposli rodbinu i napreduj od podruma u Varešu do Sarajeva.',
      'Šalter: na kraju mandata čekaju sjednica Predsjedništva, izborna noć i koalicioni pregovori.',
    ],
  },
  {
    version: '0.57.0',
    date: '2026-12-24',
    items: [
      'Ludi spust: novi nivoi s velikim strminama, pravim kovanicama od 1 i 2 KM i autima kao što su Golf 2 i Fićo.',
      'Ludi spust: magnet, štit, raketa, dvostruke marke i leteći ćilim na stazi.',
      'Ludi spust: krovovi više ne trepere, a brzina se mnogo bolje osjeti.',
    ],
  },
  {
    version: '0.56.0',
    date: '2026-12-24',
    items: ['Novi ulazak u igre: svaka igra ima svoju animaciju, a dodir je preskače.'],
  },
  {
    version: '0.55.1',
    date: '2026-12-24',
    items: ['Na iPhoneu ime i profil na vrhu početne više nisu zamućeni.'],
  },
  {
    version: '0.55.0',
    date: '2026-12-24',
    items: [
      'Nova početna: Sarajevo sa žičarom i sve igre na jednom ekranu.',
      'Dnevni izazov ima sedmicu kao ćilim i slavlje kad ga ispuniš.',
      '„Odjava“ je sada na tvom profilu.',
    ],
  },
  {
    version: '0.54.0',
    date: '2026-12-24',
    items: [
      'Dnevni izazov je sada jedna igra i jedan cilj, npr. 10.000 bodova u Block Blastu.',
      'Igraj koliko hoćeš puta; kad ga ispuniš, dobiješ XP za nivo.',
    ],
  },
  {
    version: '0.53.0',
    date: '2026-12-19',
    items: [
      'Dnevni izazov: svaki dan svi igraju istu podjelu u Soliteru (Klasični i Spider) i iste komade u Block Blastu.',
      'Jedan pokušaj dnevno. Traka je na početnom ekranu, a dnevna lista pokazuje danas i juče.',
    ],
  },
  {
    version: '0.50.0',
    date: '2026-12-19',
    items: [
      'Značke! Dodirni svoje ime gore lijevo: profil sa 30 znački iz svih igara (bronza, srebro, zlato i nekoliko tajnih).',
      'Značke skupljaju bodove za nivo, a viši nivo otključava okvir za avatar. Avatar biraš na profilu.',
      'Značke se broje od danas, pa svi kreću od nule.',
    ],
  },
  {
    version: '0.48.0',
    date: '2026-12-19',
    items: [
      'Nova igra Ludi spust: sankaj se kroz 50 nivoa, od mahale do noćne bob-staze.',
      'Skupljaj pečene kestene i u garaži uzmi bolja sanjkala, sve do sanki s raketom.',
    ],
  },
  {
    version: '0.47.0',
    date: '2026-12-19',
    items: [
      'Soliter: novi zvukovi — marimba i zvončići.',
      'Soliter Spider: nova animacija između etapa i više savjeta za dobijenu etapu (+2, +3, +4, pa +5).',
    ],
  },
  {
    version: '0.46.0',
    date: '2026-12-18',
    items: [
      'Kartica igre pokazuje „Nastavi“ kad imaš nedovršenu partiju.',
      'Soliter: u statistici u Postavkama vidiš postotak pobjeda.',
    ],
  },
  {
    version: '0.45.0',
    date: '2026-12-18',
    items: [
      'Čuvari čaršije: na slabijem telefonu izaberi „Grafika: Niska“ u meniju igre — igra je tada brža.',
    ],
  },
  {
    version: '0.44.0',
    date: '2026-12-18',
    items: [
      'Block Escape: zapeo si? Dugme Savjet pokaže sljedeći potez (tri po pokušaju, uz savjet najviše dvije zvjezdice).',
    ],
  },
  {
    version: '0.43.0',
    date: '2026-12-18',
    items: [
      'Soliter: novi mod Spider 2 boje — teži Spider s pikom i srcem, s posebnom rang-listom.',
    ],
  },
  {
    version: '0.42.0',
    date: '2026-12-18',
    items: [
      'Soliter: novi mod Tri karte — iz špila se otvaraju po tri karte, s posebnom rang-listom.',
    ],
  },
  {
    version: '0.41.0',
    date: '2026-12-18',
    items: [
      'Slagalica: grupa i dvoboj sada imaju svaki svoj rekord.',
    ],
  },
  {
    version: '0.40.0',
    date: '2026-12-18',
    items: [
      'Slagalica: Revanš! Na kraju partije jednim dodirom igrate ponovo.',
    ],
  },
  {
    version: '0.38.0',
    date: '2026-12-18',
    items: [
      'Bolja statistika u Postavkama: pobjede i porazi u Slagalici i riješeni nivoi u Block Escapeu.',
    ],
  },
  {
    version: '0.37.0',
    date: '2026-12-18',
    items: [
      'Nova sedmična rang-lista: tab „Ova sedmica“ — svakog ponedjeljka svi kreću ispočetka.',
    ],
  },
  {
    version: '0.36.0',
    date: '2026-12-18',
    items: [
      'Rezultat se više ne gubi kad nema interneta — sačuva se na telefonu i pošalje kad se veza vrati.',
    ],
  },
  {
    version: '0.35.10',
    date: '2026-12-18',
    items: [
      'Soliter Spider: nove karte možeš podijeliti i kad imaš prazne kolone.',
    ],
  },
  {
    version: '0.35.8',
    date: '2026-12-18',
    items: [
      'Slagalica: prijatelju možeš poslati link — jedan dodir i već je u tvojoj sobi.',
    ],
  },
  {
    version: '0.35.4',
    date: '2026-12-18',
    items: [
      'Na ekranu prijave piše kome se javiti kad zaboraviš lozinku.',
    ],
  },
  {
    version: '0.35.0',
    date: '2026-12-11',
    items: [
      'Nova igra Čuvari čaršije: postavi ćevabdžije, nane i golubare uz stvarne ulice Sarajeva i ne daj policiji da prođe kroz čaršiju.',
      'Tri mape, tri težine i medalje; rang-lista po broju medalja.',
    ],
  },
  {
    version: '0.34.0',
    date: '2026-12-10',
    items: [
      'Kartica Slagalice sada pokazuje tvoje pobjede, a Block Escape nivo na kojem si — isto kao rang-lista.',
      'Test nalozi više nisu na rang-listama.',
    ],
  },
  {
    version: '0.33.0',
    date: '2026-12-09',
    items: [
      'Slagalica, grupna igra: sada je puna partija — uz Slagalicu i Moj broj tu su Skocko, Parovi, Ko ne zna ne zna i Asocijacije.',
      'U Asocijacijama se igra redom, a svako jednom počinje kao domaćin.',
    ],
  },
  {
    version: '0.29.0',
    date: '2026-12-09',
    items: ['Slagalica: nova tabla u dvoboju — vidi se ko vodi, koliko je vremena ostalo i koje si runde dobio.'],
  },
  {
    version: '0.28.0',
    date: '2026-12-09',
    items: [
      'Slagalica: nova Grupna igra za 2–6 igrača — napravi sobu i pošalji kod društvu.',
      'U grupi se za sada igraju Slagalica i Moj broj, a pobjede se broje u rang listi.',
    ],
  },
  {
    version: '0.27.0',
    date: '2026-12-09',
    items: ['Asocijacije: 50 novih asocijacija o Sarajevu — od Baščaršije i ćevapa do Dine Merlina.'],
  },
  {
    version: '0.26.10',
    date: '2026-12-09',
    items: ['Parovi: 40 novih kompleta, među njima pjesme i izvođači.'],
  },
  {
    version: '0.26.9',
    date: '2026-12-08',
    items: ['Skočko: klikni na uneseni znak da ga obrišeš.'],
  },
  {
    version: '0.26.8',
    date: '2026-12-03',
    items: ['Asocijacije: odgovor kucaš direktno u izabranu kolonu ili konačno rješenje.'],
  },
  {
    version: '0.26.7',
    date: '2026-12-03',
    items: ['Skočko: više vremena — 90 s za pogađanje i 25 s za protivnikov pokušaj.'],
  },
  {
    version: '0.26.6',
    date: '2026-12-03',
    items: ['Block Escape: nova animacija ulaska, balon izlazi iz oblaka.'],
  },
  {
    version: '0.26.5',
    date: '2026-12-03',
    items: ['Soliter: nova animacija ulaska s lepezom asova.'],
  },
  {
    version: '0.26.4',
    date: '2026-12-03',
    items: ['Slagalica: nova animacija ulaska, pločice slažu ime igre.'],
  },
  {
    version: '0.26.3',
    date: '2026-12-03',
    items: ['Soliter Spider: na početku imaš 5 savjeta, svaka dobijena etapa donosi još jedan, a neiskorišteni se prenose.'],
  },
  {
    version: '0.26.2',
    date: '2026-12-02',
    items: ['Block Escape: rang-lista sada pokazuje do kojeg je nivoa ko stigao.'],
  },
  {
    version: '0.26.0',
    date: '2026-12-02',
    items: ['Nova igra Block Escape: 100 nivoa na putu od vrta do svemira.', 'Izvedi blokove kroz vrata njihove boje i skupljaj zvjezdice.'],
  },
  {
    version: '0.25.0',
    date: '2026-12-02',
    items: ['Slagalica: rang-lista sada pokazuje ko ima najviše pobjeda.'],
  },
  {
    version: '0.24.0',
    date: '2026-12-02',
    items: ['Soliter: novi mod Spider, s etapama i posebnom rang-listom.', 'Dosadašnji Soliter je sada mod „Klasični“.'],
  },
  {
    version: '0.23.0',
    date: '2026-11-30',
    items: ['Block Blast: bodovi su 5 puta veći — i stari rekordi i rang-lista su pomnoženi.'],
  },
  { version: '0.22.7', date: '2026-11-30', items: ['Postavke: pregled novosti po verzijama.'] },
  {
    version: '0.22.6',
    date: '2026-11-30',
    items: ['Nove ikonice u cijeloj aplikaciji.', 'Rang-lista: zlato, srebro i bronza za prva tri mjesta.'],
  },
  {
    version: '0.22.5',
    date: '2026-11-30',
    items: ['Slagalica: bodovi i bonusi na kraju runde prikazuju se odvojeno.'],
  },
  { version: '0.22.0', date: '2026-11-30', items: ['Block Blast: veliko slavlje za novi rekord.'] },
  { version: '0.21.0', date: '2026-11-30', items: ['Nova igra: Soliter.'] },
  {
    version: '0.20.3',
    date: '2026-11-30',
    items: ['Block Blast: komadi koji se nikako ne mogu postaviti sada su vrlo rijetki.'],
  },
  {
    version: '0.20.0',
    date: '2026-11-30',
    items: ['Slagalica: na kraju partije vide se bodovi po igrama.', 'Nova animacija pobjede s medaljom i konfetama.'],
  },
  {
    version: '0.19.0',
    date: '2026-11-29',
    items: ['Slagalica: nova mini-igra Skocko.', 'Eksplozija Blokova se sada zove Block Blast.'],
  },
  {
    version: '0.18.0',
    date: '2026-11-28',
    items: ['Slagalica: Parovi, Asocijacije i Ko ne zna, ne zna kreću sami nakon 5 sekundi.'],
  },
  { version: '0.17.0', date: '2026-11-28', items: ['Slagalica: nova mini-igra Ko ne zna, ne zna.'] },
  { version: '0.16.0', date: '2026-11-28', items: ['Slagalica: nova mini-igra Asocijacije.'] },
  { version: '0.14.0', date: '2026-11-28', items: ['Slagalica: nova mini-igra Parovi.'] },
  { version: '0.11.0', date: '2026-11-28', items: ['Block Blast: 12 novih stilova blokova.'] },
  { version: '0.10.0', date: '2026-11-28', items: ['Nova mini-igra: složi najdužu riječ od 12 slova.'] },
  {
    version: '0.9.0',
    date: '2026-11-28',
    items: ['Nove animacije pri prijavi i ulasku u aplikaciju.'],
  },
  { version: '0.8.0', date: '2026-11-28', items: ['Novi izgled ekrana za prijavu.'] },
  { version: '0.7.0', date: '2026-11-28', items: ['Novi izgled početnog ekrana.'] },
  {
    version: '0.6.0',
    date: '2026-11-28',
    items: ['Nova igra: dvoboj uživo za dva igrača.', 'Prva mini-igra: Moj broj.'],
  },
  {
    version: '0.5.1',
    date: '2026-11-28',
    items: ['Postavke: promjena lozinke, vibracija i tema „Auto“.', 'Postavke: lična statistika po igri.'],
  },
  { version: '0.5.0', date: '2026-11-28', items: ['Block Blast: lakši početak i postepeno teža igra.'] },
  { version: '0.4.0', date: '2026-11-28', items: ['Block Blast: animiran kraj igre i vibracija za combo.'] },
  { version: '0.3.0', date: '2026-11-28', items: ['Block Blast: nastavak nedovršene partije.'] },
  { version: '0.2.0', date: '2026-11-28', items: ['Nova ikona aplikacije.'] },
  {
    version: '0.1.0',
    date: '2026-11-28',
    items: ['Prva verzija aplikacije i prva igra: Eksplozija Blokova.', 'Lični rekordi i rang-lista.'],
  },
];
