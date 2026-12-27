import type { DogadjajId } from '../ugovor';

export interface TekstDogadjaja {
  naslov: string;
  /** Na privjesku predmeta dok čeka dodir. */
  ponuda: string;
  /** Jedna rečenica za vrijeme događaja, najviše dva kratka reda. */
  tok: readonly string[];
  /** Šta piše na monitoru. */
  redovi?: readonly string[];
  uspjeh: string;
  /** Kad igrač ne reaguje. Kazne nema. */
  propusten: string;
  /** Ime pojačanja kad se dodirne. */
  sat: string;
}

export const DOGADJAJI_TEKST: Readonly<Record<DogadjajId, TekstDogadjaja>> = {
  kafa: {
    naslov: 'Kafa', ponuda: 'Voda je provrila. Sjedite s nama?',
    tok: ['Osam sekundi se ne radi ništa. Po propisu.', 'Ko sad traži pečat, nema dušu.'],
    uspjeh: 'Popijeno. Sad svi rade kao da neko gleda.', propusten: 'Kafa popijena bez Vas. Ostao je talog i prekor.', sat: 'Kafa',
  },
  'pao-sistem': {
    naslov: 'Pao sistem', ponuda: 'Sistem je pao. Prvi put danas.',
    tok: ['Šalteri stoje, a ručni pečat vrijedi šest puta više!'],
    redovi: ['Server na pauzi.', 'Nema greške.', 'Pokušajte juče.', '99 % … 98 %', 'Još malo: da.', 'Pitajte Sabinu.'],
    uspjeh: 'Sistem je ustao. Pita šta je propustio.', propusten: 'Sistem se podigao sam. Niko to ne želi komentarisati.', sat: 'Pao sistem',
  },
  'nestalo-papira': {
    naslov: 'Nestalo papira', ponuda: 'Nema papira. Ima kalendara iz 1998.',
    tok: ['Zadnja strana je čista. Prednja je historija.', 'Nabavka je odmah postala jeftinija.'],
    uspjeh: 'Papir je stigao. Kalendari idu u arhivu, na svoje mjesto.', propusten: 'Papir se našao. Bio je u printeru.', sat: 'Kalendar',
  },
  inspekcija: {
    naslov: 'Inspekcija', ponuda: 'Inspekcija je na parkingu. Traži mjesto.',
    tok: ['Tapkajte da izgleda kao da se radi!'],
    uspjeh: 'Inspektor je zadivljen. Takvu buku odavno nije zatekao.', propusten: 'Zapisnik: „Zatečeno stanje je zatečeno.“', sat: 'Inspekcija',
  },
  'fali-papir': {
    naslov: 'Fali Vam papir', ponuda: 'Stranka je donijela sve. Sumnjivo.',
    tok: ['Stranka ima dva papira. Tražite joj onaj treći.'],
    uspjeh: 'Bez toga se ne može. Ni s tim se ne može, ali je urednije.', propusten: 'To stranka ima. U dva primjerka.', sat: 'Fali papir',
  },
  rodjendan: {
    naslov: 'Rođendan u kancelariji', ponuda: 'Senadu je pedeset. Torta je na registratoru.',
    tok: ['Dok traje torta, rodbina pristaje i na manje.', 'Senad: „Samo da završim ovu krišku.“'],
    uspjeh: 'Torta je pojedena. Ostala je jedna kriška i jedno pitanje.', propusten: 'Torta je pojedena. Vaša kriška je zavedena.', sat: 'Rođendan',
  },
  strucnjak: {
    naslov: 'Došao pravi stručnjak', ponuda: 'Mladić s laptopom kaže da ovo može i brže.',
    tok: ['„Šta ako se papir ne isprinta, pa ne skenira?“', '„A da stranka dođe samo jednom?“', '„To može i preko telefona.“'],
    uspjeh: 'Svi su se slatko nasmijali. Stručnjak je dobio zahvalnicu.', propusten: 'Stručnjak je otišao. Ostavio je punjač i nadu.', sat: 'Stručnjak',
  },
  'sastanak-lidera': {
    naslov: 'Sastanak lidera', ponuda: 'Stigla su tri lidera. Kafa je skuhana za dva.',
    tok: ['Dnevni red, prva tačka: dnevni red.', 'Razgovara se o tome o čemu će se razgovarati.', 'Mineralna je načeta. Pozicije nisu.'],
    uspjeh: 'Konstruktivno. Nastavak u utorak. Koji utorak, javit će se.', propusten: 'Sastanak je održan u hodniku. Hodnik je bio konstruktivan.', sat: 'Sastanak',
  },
  kolona: {
    naslov: 'Kolona', ponuda: 'Pod prozorom prolaze crni automobili. Svi su ustali.',
    tok: ['Hvatajte papire!'],
    uspjeh: 'Svi papiri su na broju. Broj je nov.', propusten: 'Papiri su odletjeli u kolonu. Vratit će se kao zakon.', sat: 'Kolona',
  },
  vrpca: {
    naslov: 'Vrpca', ponuda: 'Isti printer se otvara treći put. Fale makaze.',
    tok: ['Prevucite makaze preko vrpce!'],
    uspjeh: 'Printer je svečano otvoren. Papir je druga faza.', propusten: 'Vrpca je ostala cijela. Printer je i dalje zatvoren.', sat: 'Vrpca',
  },
};

/** „Sastanak lidera“: jednom u deset puta se desi dogovor (nagrada `sve ×10`). */
export const DOGOVOR = 'Dogovor! Niko ne zna šta sad da radi s rukama.';

/** Događaj „Fali Vam papir“: iz ovoga se bira šta je stranka donijela i šta joj fali. */
export const PAPIRI_STRANKE: readonly string[] = [
  'kopija lične karte', 'kopija kopije', 'uplatnica', 'izvod iz matične', 'slika 3,5 × 4,5', 'račun za struju', 'izjava dva svjedoka',
  'saglasnost komšije', 'garantni list za bojler', 'potvrda o potvrdi', 'nalaz komisije', 'dozvola za dozvolu', 'uvjerenje o uvjerenju',
  'plan parcele', 'članska iz biblioteke', 'taksena marka',
];

/** Listovi kalendara iz 1998. (stvarni dani u sedmici te godine). */
export const KALENDAR_1998: readonly (readonly [dan: string, broj: string, mjesec: string])[] = [
  ['ponedjeljak', '3', 'august'], ['utorak', '14', 'april'], ['srijeda', '7', 'oktobar'], ['petak', '13', 'mart'],
  ['subota', '30', 'maj'], ['četvrtak', '24', 'decembar'], ['nedjelja', '5', 'juli'],
];

export const SMIJEH = ['Ha!', 'Ha ha!', 'Joj…', 'Dobar je!', 'Ha ha ha!', 'Brže, kaže!'] as const;
