import type { StrankaId } from '../ugovor';

/**
 * Šest stranaka koje se vraćaju (docs/plan-salter.md §7). `prica` ide kroz cijelu karijeru po
 * `POGLAVLJA` i ima kraj; između se vrti `uzgred`. Svi su izmišljeni; šala je o papirima, a nikad o
 * tome ko je odakle.
 */
export interface TekstStranke {
  ime: string;
  prica: readonly string[];
  uzgred: readonly string[];
  /** Kad strpljenje padne pri kraj. */
  nestrpljivo: readonly string[];
}

/** Od kojeg dolaska važi koji nastavak. Stranka u jednom mjestu dođe oko 60 puta, pa priča završi u Sarajevu. */
export const POGLAVLJA = [1, 4, 10, 18, 30, 46, 66, 92, 126, 170, 230, 310] as const;

/** Koliko je nastavaka do sada ispričano (0 = stranka još nije dolazila). */
export const poglavlje = (dolazaka: number): number => POGLAVLJA.filter((p) => p <= dolazaka).length;

export const STRANKE_TEKST: Readonly<Record<StrankaId, TekstStranke>> = {
  sefika: {
    ime: 'nana Šefika',
    prica: [
      'Sine, je l’ ovo pošta?',
      'Na pošti kažu da pitam ovdje. Usput, donijela sam pitu.',
      'Pita je sirnica. Za krompirušu je valjda drugi šalter.',
      'Bila sam i u Katastru. Fini ljudi. Nisu znali šta će sa mnom.',
      'Dali su mi broj 847. Je l’ to kućni?',
      'Samo da platim struju. Nije ovdje? A gdje sam je ja plaćala prošli put?',
      'Izdali su mi dozvolu za balkon. A ja u prizemlju.',
      'Evo opet mene. Sad znam šta tražim, ali ne znam gdje.',
      'Našla sam pravi šalter! Zatvoren je. Ali je pravi.',
      'Ma ne treba meni ništa, sine. Ovdje je toplo i svi me saslušaju.',
      'Našla sam poštu! Dvadeset metara odavde. Kažu da pitam ovdje.',
      'Platila sam struju, sine. Sad dolazim samo da vidim jeste li jeli.',
    ],
    uzgred: [
      'Je l’ ovo red ili svi samo ovako stoje?',
      'Došla sam po tepsiju od prošli put.',
      'Naočale su mi kod kuće. Pročitajte Vi meni, pa ću ja reći slažem li se.',
      'A gdje je ona mala što je ovdje radila? U penziji? Vidi ti nje.',
    ],
    nestrpljivo: ['Polako, sine. Samo da znate da i ja starim.', 'Pita se ohladila. Ja nisam ništa rekla.'],
  },
  milan: {
    ime: 'stric Milan',
    prica: [
      'Došao sam za garažu. Predmet je iz 1998.',
      'Fali mi saglasnost komšije. Komšija sam ja, kupio sam i to.',
      'Donio sam sliku garaže. Ovo je temelj, ostalo je dobra volja.',
      'Šalter koji me poslao više ne postoji. Garaža postoji.',
      'Dobio sam mišljenje. Mišljenje je da mi treba mišljenje.',
      'Rekli ste da čekam. Čekao sam. Nije mi se dalo sjediti, pa sam izlio ploču.',
      'Garaža sad ima prozor. I kupatilo. Čisto radi provjetravanja.',
      'Treba li garaži balkon? Pitam za garažu.',
      'Komisija je izašla na teren. Sjeli su u garažu i pitali gdje je garaža.',
      'Stiglo je rješenje, ali glasi na kiosk. Kiosk nemam. Još.',
      'Stigao papir! Dvadeset i osam godina! Držite me da ga ne savijem.',
      'Uramio sam ga. Visi u garaži. Samo mi recite treba li dozvola za ekser.',
    ],
    uzgred: [
      'Privremeni objekat je sve dok ga neko ne pogleda.',
      'Ova fascikla je starija od Vašeg kolege.',
      'Garaža je legalna. Papir je divlji.',
      'Auto nikad nisam ni kupio. Ali garaža mora biti uredna.',
      'Nije to sprat. To je krov s pogledom.',
    ],
    nestrpljivo: ['Čekam od 1998. Mogu ja još pet minuta. Možda i šest.', 'Dok ovo potpišete, eto meni i drugog sprata.'],
  },
  zvonko: {
    ime: 'Zvonko iz Stuttgarta',
    prica: [
      'Ja sam ovdje do petka. Šta može da se završi do petka?',
      'U Stuttgartu ovo traje četiri minute. I to se smatra skandalom.',
      'Pitao sam ima li termin preko interneta. Ima, ali se po njega dolazi lično.',
      'Donio sam čokoladu za cijelu kancelariju. Je l’ sad ovo cijela kancelarija?',
      'Šef je pristao do ponedjeljka. U ponedjeljak moram biti i tamo i ovdje.',
      'Tražite prevedenu potvrdu. Imam prevod. Original se zagubio u prevodu.',
      'Petak je. Zovem šefa da pomjeri petak.',
      'Prijavio sam se kao gost u vlastitoj kući. Išlo je brže.',
      'Šef je došao sa mnom. Hoće da vidi kako to izgleda.',
      'Šef je ostao ovdje. Kaže da ga prvi put niko ne požuruje.',
      'Rekao sam da se vraćam na ljeto. Evo me. Čuvali ste mi mjesto u redu!',
      'Petak je i sve je gotovo! Zvali iz Stuttgarta: po njihovu potvrdu moram lično.',
    ],
    uzgred: [
      'Kod nas je red jedan po jedan. Ovdje je, vidim, više kao ansambl.',
      'Parkirao sam na dva mjesta, da bude jedno sigurno.',
      'Samo da pitam: ovaj sat na zidu, je l’ on radi ili pozira?',
      'Uzeo sam slobodno da bih radio ovo. Umorio sam se.',
    ],
    nestrpljivo: ['Znate li Vi koliko je do petka?', 'Aber… dobro. Dobro. Čekam.'],
  },
  dino: {
    ime: 'student Dino',
    prica: [
      'Dobar dan, treba mi papir za studentski dom. Rekli su samo jedan.',
      'Ima ih četrnaest. Imam tri. Semestar je počeo.',
      'Treći je istekao dok sam vadio peti.',
      'Treba mi potvrda da nemam potvrdu. Imate li potvrdu?',
      'Sedam od četrnaest! Pola sobe je moje, spavam do pojasa.',
      'Profesor priznaje čekanje u redu kao praksu. Nosi šest bodova.',
      'Po uvjerenju o prebivalištu živim u ovom hodniku. Nije daleko od istine.',
      'Trinaest. Fali još onaj da sam student.',
      'Četrnaest! Primljen sam u dom. Diplomiram za tri sedmice.',
      'Diplomirao sam. Sad mi treba papir da sam predao papire.',
      'Traže pripravnika s pet godina iskustva. Imam pet godina ovog hodnika.',
      'Primljen sam! Od ponedjeljka sam s one strane stakla. Obećao sam da ću biti brz.',
    ],
    uzgred: [
      'Učim dok čekam. Položio sam upravno pravo.',
      'Može li slika s telefona? Ne može. A telefon sa slike?',
      'Ako umjesto mene čeka cimer, je l’ to zastupanje?',
      'Skripta kaže da ste vi efikasni. Skripta je iz 1984.',
    ],
    nestrpljivo: ['Imam ispit u dva. U dva prošle srijede.', 'Baterija mi je na tri posto. Strpljenje isto.'],
  },
  vesna: {
    ime: 'profesorica Vesna',
    prica: [
      'Na vratima piše „neradimo“. Spojeno. Ostavila sam ispravku.',
      'Piše „podnosioc“. Pravilno je „podnosilac“. Ostalo je nepravilno.',
      'Ovaj obrazac je dvojka. Izvući ću ga na tri ako popravite zaglavlje.',
      'Ko je pisao uputstvo? Neka dođe s roditeljem.',
      'Ova rečenica ima četiri reda i nijedan glagol.',
      '„U vezi vašeg dopisa.“ U vezi s čim, molim lijepo? S!',
      'Vi ste bili moj đak. Poznajem rukopis. Nažalost.',
      'Donijela sam rezervnu crvenu olovku. Prva se istrošila u Prijemnoj.',
      'Popravili ste tablu! Sad piše „ne radimo“. Pismeno je, ali žalosno.',
      'Pet! Prvi obrazac bez ijedne greške. Šteta što je prazan.',
      'Predložila sam taksu po pravopisnoj grešci. Budžet je spašen do srijede.',
      'Pregledala sam Vaš potpis. Nemam primjedbi. Idite kući, zaslužili ste.',
    ],
    uzgred: [
      'Ne grickajte olovku. Vidim ja sve.',
      'Tišina u redu! Vi pozadi, i Vama govorim.',
      'Tačka na kraju rečenice, kolega. Nije skupa.',
      'Zadaću ste predali na vrijeme? Eto, onda može i uvjerenje.',
    ],
    nestrpljivo: ['Čekam dok se ne smirite. Mogu ja cijeli čas.', 'Neopravdano kasnite. Sve je upisano.'],
  },
  camil: {
    ime: 'komšija Ćamil',
    prica: [
      'Prijavljujem komšiju. Razlog ću dostaviti naknadno.',
      'I on je prijavio mene. Neka bude izjednačeno.',
      'Njegova trešnja gleda u moje dvorište.',
      'Prijavio me da ga prijavljujem. Istina je, ali gdje to piše?',
      'Okrenuo je kućicu za ptice prema meni. Ptice su na mojoj strani.',
      'Došli smo zajedno, jednim autom. On prijavljuje na dvojci, ja ovdje.',
      'Treba nam isti obrazac. Ja ću prvi, da ne prepisuje.',
      'Komšija je na moru. Dosadno mi je. Mogu li ga prijaviti unaprijed?',
      'Pomirili smo se. Sad zajedno prijavljujemo onog trećeg.',
      'Treći se odselio. Vraćamo se na staro. Molim dva obrasca.',
      'Prijavio me za najboljeg komšiju. Sad moram i ja njega.',
      'Trešnju smo obrali zajedno. Prijavljujemo vrapce.',
    ],
    uzgred: [
      'Kosi travu tačno kad ja mislim da je kosim.',
      'Ne kažem ja ništa. Zato i pišem.',
      'Pozajmio mi je merdevine. Sumnjivo rado.',
      'Popunio bih i njegovu prijavu, sporo piše.',
    ],
    nestrpljivo: ['Prijavio bih i ovaj red, ako ima obrazac.', 'Komšija je već gotov. To se ne smije dozvoliti.'],
  },
};
