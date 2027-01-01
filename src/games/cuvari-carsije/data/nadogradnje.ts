import type { VrstaStete, VrstaTornja } from '../logic/types';

/**
 * Nadogradnje i sposobnosti (plan §6). Svaki toranj ima granu A i B po 4 koraka; dozvoljeno je
 * najviše 4/2 ili 2/4. Nazivi i opisi su iz plana; cijene i brojke su prvi prijedlog i štimaju
 * se botom za balans (korak 6).
 *
 * Svaki korak mijenja **statistiku** tornja (`izmjene`): koraci se primjenjuju redom A1…An pa
 * B1…Bn, a kasniji korak prepisuje isto polje. Logika čita samo statistiku (`logic/statistika.ts`).
 */

/** Izgled projektila (za prikaz). */
export type Oblik =
  | 'cevap' | 'somun' | 'zar' | 'burek' | 'sirnica' | 'krompirusa' | 'papuca'
  | 'voda' | 'mlaz' | 'golub' | 'pismo' | 'paket'
  | 'tacna' | 'cekic' | 'kazan'
  | 'nota' | 'suze'
  | 'figura';

/** Šta pogodak uradi protivniku (i svima u krugu, ako je `krug` > 0). */
export interface Udar {
  steta: number;
  tip: VrstaStete;
  /** Šteta u krugu oko mjesta pogotka (m); 0 = samo meta. */
  krug: number;
  /** Pali: vatra kroz vrijeme (šteta u sekundi, trajanje). */
  pali?: { dps: number; trajanje: number };
  /** Usporava: brzina × (1 − k) na `trajanje` s. */
  uspori?: { k: number; trajanje: number };
  /** Prekine obnavljanje (Dežurni) na 3 s, kao vatra (papuča, plan §5). */
  prekiniObnovu?: boolean;
  /** Omami (stane) na toliko s; bossove ne. */
  omami?: number;
  /** Zaledi na toliko s; bossove samo uspori 50 %. */
  zaledi?: number;
  /** Vrati protivnika toliko sekundi hoda unazad, svakog samo jednom; bossove ne. */
  vrati?: number;
  /** Prvi udarac ovog tornja odgurne protivnika toliko metara unazad (svakog jednom); bossove ne. */
  odgurni?: number;
  /** Označi: toliko s prima `mnozilac` puta više štete od svih. */
  oznaci?: { trajanje: number; mnozilac: number };
  /** Spusti helikopter na toliko s (gađaju ga i zemaljski tornjevi); dron odmah obori. */
  prizemlji?: number;
  /** Obori (bez obzira na zdravlje) sloj običnog protivnika koji ima najviše ovoliko punog zdravlja (do Dežurnog). */
  sitneObara?: number;
  /** Skida oklop (Pauk) zauvijek. */
  topiOklop?: boolean;
  /** Na prvoj meti se raspadne u toliko ćevapa na sve strane (Somun-bomba). */
  rasprsni?: number;
  /** Iskre: zapali sve u krugu `r` oko pogođenog, i kad sam udarac ne prođe (štit Specijalaca). */
  iskre?: { r: number; dps: number; trajanje: number };
  /** Prikuje za tlo na toliko s (obični, boss); poslije toga se nakratko ne može ponovo zadržati. */
  zakuj?: { obicni: number; boss: number };
  /** Toliko s ga ne štiti štit: udarci mu ne mogu ništa samo dok ga ima (Specijalci). */
  bezStita?: number;
  /** Uz `krug`: onaj koga projektil gađa primi ovoliko, a ostali u krugu `steta`. */
  sredina?: number;
}

export type KodSposobnosti = 'kisa-cevapa' | 'nana-ljuta' | 'sofra' | 'zima' | 'poplava' | 'jato' | 'pazar' | 'kazan' | 'sevdalinka' | 'koncert' | 'sah-mat';

export interface Sposobnost {
  kod: KodSposobnosti;
  naziv: string;
  /** Punjenje u sekundama igre (teče samo za vrijeme talasa) ili u talasima (`uTalasima`). */
  punjenje: number;
  uTalasima?: boolean;
}

/** Statistika tornja poslije nadogradnji. Polja bez vrijednosti znače „nema toga“. */
export interface Statistika {
  domet: number;
  interval: number;
  /** Glavni napad (pogodak). */
  udar: Udar;
  zrak: boolean;
  vidi: boolean;
  /** Koliko meta odjednom (golubovi). */
  meta: number;
  /** Brzina projektila (m/s); 0 = udarac izbliza. */
  projektil: number;
  oblik: Oblik;
  /** Projektil leti pravo (ne prati metu) i prolazi kroz toliko protivnika. */
  probija: number;
  /** Koliko projektila u lepezi. */
  lepeza: number;
  /** Somun-bomba: srednji projektil je somun koji se na prvoj meti raspadne u toliko ćevapa. */
  somun: number;
  /** Udarac izbliza pogađa sve u luku ispred (pola ugla, radijani); 0 = samo metu. */
  luk: number;
  /** Gađa cijelu mapu (domet se ne gleda). */
  cijelaMapa: boolean;
  /** Golubije oko: otkriva nevidljive u dometu svim tornjevima. */
  otkriva: boolean;
  /** Tornjevi u dometu napadaju toliko brže (0,1 = 10 %); ne sabira se. */
  ubrzava: number;
  /** Dodatni napadi koji idu uz glavni, svaki sa svojim punjenjem. */
  papuca?: Dodatni;
  pite?: Dodatni & { redom: Udar[]; oblici: Oblik[] };
  prska?: Dodatni;
  pismo?: Dodatni;
  paket?: Dodatni;
  mangal?: Dodatni & { ispred: number };
  /** Muzika: umjesto jedne mete, svaki napad (takt) udari sve u dometu. */
  takt?: boolean;
  /** Svaki 4. takt svi u dometu stanu i plaču toliko s (bossovi ne). */
  dert?: number;
  /** Tacne koje stalno kruže oko tornja i udaraju sve u dometu. */
  tacne?: Dodatni;
  /** Zamke na putu: najviše `najvise` figura odjednom, a svaki put iznese `odjednom`. `probija` je koliko protivnika figura izdrži. */
  figure?: { najvise: number; odjednom: number };
  /** Savjetnici: ko je uz figuru, ide toliko sporije (0,25 = 25 %). */
  savjetnici?: number;
  /** Dama stalno šeta putem (`brzina` je u m/s) i udara sve na zemlji do `domet` metara od sebe. */
  dama?: Dodatni;
  /** Pravi projektil (ili figura kad padne) se od pogođenog odbije ka sljedećem, najviše toliko puta. */
  skokova?: number;
  /** Uz svaki pravi projektil ide i jedan na suprotnu stranu. */
  suprotno?: boolean;
  /** KM na kraju svakog talasa (Suvenirnica). */
  zarada: number;
  /** Zarada ide u kasu koja svaki talas raste (`rast`) do `max`; igrač je pokupi. */
  kasa?: { rast: number; max: number };
  /** Svaki protivnik koji padne u dometu daje toliko KM više. */
  mjenjacnica: number;
  /** Turisti obilaze majstore: svaka druga vrsta tornja u dometu donosi `iznos` više po talasu, najviše za `vrsta` vrsta. */
  tura?: { iznos: number; vrsta: number };
  /** Sve Suvenirnice zarađuju toliko više (0,2 = 20 %); ne sabira se. */
  sezona: number;
  sposobnost?: Sposobnost;
}

/** Dodatni napad: domet, punjenje i udar (projektil ako je `brzina` > 0, inače odmah u krugu). */
export interface Dodatni {
  domet: number;
  interval: number;
  udar: Udar;
  brzina: number;
  oblik: Oblik;
  /** Gađa i leteće. */
  zrak: boolean;
}

export type Izmjene = Partial<Statistika>;

export interface Korak {
  naziv: string;
  opis: string;
  cijena: number;
  izmjene: Izmjene;
}

export interface Grana {
  naziv: string;
  koraci: [Korak, Korak, Korak, Korak];
}

/** Najveći dozvoljeni manji nivo: 4/2 ili 2/4 (plan §6). */
export const MANJA_GRANA = 2;

const udar = (steta: number, tip: VrstaStete = 'udarac', o: Partial<Udar> = {}): Udar => ({ steta, tip, krug: 0, ...o });

// zajednički udari (prepisuju se cijeli, pa se i kombinacije grana pišu ovdje)
const PITE = {
  burek: udar(2, 'udarac', { krug: 4 }),
  sirnica: udar(1, 'udarac', { krug: 4, uspori: { k: 0.4, trajanje: 2 } }),
  krompirusa: udar(1, 'udarac', { krug: 4, omami: 0.8 }),
};
const TEPSIJA = (u: Udar): Udar => ({ ...u, krug: 8, steta: u.steta + 1, sitneObara: 7 });

export const NADOGRADNJE: Record<VrstaTornja, [Grana, Grana]> = {
  cevabdzija: [
    {
      naziv: 'Desetka',
      koraci: [
        { naziv: 'Pola porcije', opis: 'Baca 3 ćevapa u lepezi.', cijena: 100, izmjene: { lepeza: 3 } },
        { naziv: 'Probija', opis: 'Ćevap prolazi kroz 3 protivnika.', cijena: 180, izmjene: { probija: 3 } },
        { naziv: 'Somun-bomba', opis: 'U sredini leti somun koji se na meti raspadne u 10 ćevapa.', cijena: 450, izmjene: { interval: 0.85, somun: 10 } },
        {
          naziv: 'Majstor sa čaršije', opis: 'Dugme: kiša ćevapa po cijelom putu u dometu.', cijena: 1700,
          izmjene: { interval: 0.7, sposobnost: { kod: 'kisa-cevapa', naziv: 'Kiša ćevapa', punjenje: 45 } },
        },
      ],
    },
    {
      naziv: 'Roštilj',
      koraci: [
        { naziv: 'Vrelo s roštilja', opis: 'Ćevapi pale; Dežurni se ne obnavlja.', cijena: 150, izmjene: {} },
        { naziv: 'S lukom', opis: 'Od luka suze: pogođeni uspore 25 %.', cijena: 200, izmjene: {} },
        { naziv: 'Žar', opis: 'Baca žar koji prsne u krug; vatra pogađa i Specijalce.', cijena: 550, izmjene: { oblik: 'zar' } },
        {
          naziv: 'Mangal', opis: 'Stalni plamen ispred sebe; topi oklop Pauku.', cijena: 2000,
          izmjene: { mangal: { domet: 16, interval: 0.2, brzina: 0, oblik: 'zar', zrak: true, ispred: 9, udar: udar(1.5, 'vatra', { krug: 7, topiOklop: true }) } },
        },
      ],
    },
  ],
  nana: [
    {
      naziv: 'Oklagija',
      koraci: [
        { naziv: 'Široki zamah', opis: 'Udara sve u luku ispred sebe.', cijena: 150, izmjene: { luk: Math.PI / 3 } },
        {
          naziv: 'Papuča', opis: 'Baca papuču daleko i omami na 1 s.', cijena: 280,
          izmjene: { papuca: { domet: 34, interval: 2.5, brzina: 35, oblik: 'papuca', zrak: false, udar: udar(1, 'udarac', { omami: 1, prekiniObnovu: true }) } },
        },
        { naziv: 'Ko je ovo napravio?!', opis: 'Prvi udarac vrati protivnika malo unazad.', cijena: 650, izmjene: {} },
        {
          naziv: 'Nana se naljutila', opis: 'Dugme: vrtlog oklagijom oko sebe, velika šteta bossovima.', cijena: 2400,
          izmjene: { interval: 0.9, sposobnost: { kod: 'nana-ljuta', naziv: 'Nana se naljutila', punjenje: 40 } },
        },
      ],
    },
    {
      naziv: 'Pita',
      koraci: [
        {
          naziv: 'Burek', opis: 'Baca pitu izdaleka; šteta u krug.', cijena: 200,
          izmjene: { pite: { domet: 30, interval: 1.6, brzina: 28, oblik: 'burek', zrak: false, udar: PITE.burek, redom: [PITE.burek], oblici: ['burek'] } },
        },
        {
          naziv: 'Tri pite', opis: 'Redom burek (šteta), sirnica (usporava) i krompiruša (omami).', cijena: 350,
          izmjene: { pite: { domet: 30, interval: 1.3, brzina: 28, oblik: 'burek', zrak: false, udar: PITE.burek, redom: [PITE.burek, PITE.sirnica, PITE.krompirusa], oblici: ['burek', 'sirnica', 'krompirusa'] } },
        },
        { naziv: 'Tepsija', opis: 'Cijela tepsija: veliki krug, sitne obara.', cijena: 850, izmjene: {} },
        {
          naziv: 'Sofra', opis: 'Dugme: sofra na putu; obični protivnici stanu da jedu 3 s.', cijena: 2600,
          izmjene: { sposobnost: { kod: 'sofra', naziv: 'Sofra', punjenje: 50 } },
        },
      ],
    },
  ],
  golubar: [
    {
      naziv: 'Jato',
      koraci: [
        { naziv: 'Veće jato', opis: '4 goluba umjesto 2.', cijena: 150, izmjene: { meta: 4 } },
        { naziv: 'Golubije oko', opis: 'Vidi SIPU u civilu i otkriva je svim tornjevima u dometu.', cijena: 300, izmjene: { vidi: true, otkriva: true } },
        { naziv: 'Iznenađenje odozgo', opis: 'Pogođeni prima 25 % više štete od svih 3 s.', cijena: 650, izmjene: {} },
        { naziv: 'Nebo nad Baščaršijom', opis: '20 golubova kruži nad cijelom mapom.', cijena: 2800, izmjene: { cijelaMapa: true, meta: 8, interval: 0.7 } },
      ],
    },
    {
      naziv: 'Pismonoša',
      koraci: [
        { naziv: 'Hitna pošta', opis: 'Tornjevi u dometu napadaju 10 % brže.', cijena: 180, izmjene: { ubrzava: 0.1 } },
        {
          naziv: 'Preporučeno', opis: 'Golub nosi „pismo“ do bilo kojeg protivnika na mapi.', cijena: 350,
          izmjene: { pismo: { domet: Infinity, interval: 2, brzina: 32, oblik: 'pismo', zrak: true, udar: udar(3) } },
        },
        {
          naziv: 'Paket s kajmakom', opis: 'Pada paket: usporava i nanosi štetu u krug.', cijena: 700,
          izmjene: { paket: { domet: 33, interval: 3, brzina: 26, oblik: 'paket', zrak: false, udar: udar(3, 'udarac', { krug: 5, uspori: { k: 0.3, trajanje: 2 } }) } },
        },
        {
          naziv: 'Jato s Vijećnice', opis: 'Dugme: sva jata se obruše na najjačeg protivnika.', cijena: 2500,
          izmjene: { sposobnost: { kod: 'jato', naziv: 'Jato s Vijećnice', punjenje: 45 } },
        },
      ],
    },
  ],
  sebilj: [
    {
      naziv: 'Hladna voda',
      koraci: [
        {
          naziv: 'Prskalica', opis: 'Prska u krug: malo štete svima.', cijena: 200,
          izmjene: { prska: { domet: 16, interval: 1.2, brzina: 0, oblik: 'voda', zrak: false, udar: udar(1, 'voda') } },
        },
        { naziv: 'Ledena voda', opis: 'Voda usporava 40 %.', cijena: 330, izmjene: {} },
        { naziv: 'Zaleđeno', opis: 'Prskalica zaledi na 1,5 s (bossove samo uspori).', cijena: 850, izmjene: {} },
        {
          naziv: 'Sarajevska zima', opis: 'Dugme: svi protivnici na mapi se zalede na 3 s.', cijena: 3000,
          izmjene: { sposobnost: { kod: 'zima', naziv: 'Sarajevska zima', punjenje: 60 } },
        },
      ],
    },
    {
      naziv: 'Ko se napije…',
      koraci: [
        { naziv: 'Mlaz', opis: 'Jak mlaz u liniju: prolazi kroz sve, gađa i zrak.', cijena: 250, izmjene: { zrak: true, probija: 12, oblik: 'mlaz', projektil: 70 } },
        { naziv: 'Vrati se!', opis: 'Pogođene (ne bossove) vraća 2 s unazad, svakog jednom.', cijena: 400, izmjene: {} },
        { naziv: 'Prizemljeno', opis: 'Obara dronove; helikopter spusti na 3 s, pa ga gađaju svi.', cijena: 900, izmjene: {} },
        {
          naziv: 'Miljacka nadošla', opis: 'Dugme: val niz cijeli put vrati obične 5 s unazad.', cijena: 2800,
          izmjene: { sposobnost: { kod: 'poplava', naziv: 'Miljacka nadošla', punjenje: 60 } },
        },
      ],
    },
  ],
  suvenirnica: [
    {
      naziv: 'Turisti',
      koraci: [
        { naziv: 'Razglednice', opis: '140 KM po talasu.', cijena: 300, izmjene: { zarada: 140 } },
        { naziv: 'Džezve i fildžani', opis: '230 KM po talasu.', cijena: 650, izmjene: { zarada: 230 } },
        { naziv: 'Turistička tura', opis: '380 KM i još 25 KM za svaku drugu vrstu majstora u krugu (do 100 KM).', cijena: 1500, izmjene: { zarada: 380, domet: 30, tura: { iznos: 25, vrsta: 4 } } },
        { naziv: 'Sezona na čaršiji', opis: '780 KM, a sve Suvenirnice zarađuju 20 % više.', cijena: 5500, izmjene: { zarada: 780, sezona: 0.2 } },
      ],
    },
    {
      naziv: 'Kasa',
      koraci: [
        { naziv: 'Kasa', opis: 'Zarada ide u kasu koja raste 10 % po talasu (do 3000 KM).', cijena: 400, izmjene: { kasa: { rast: 0.1, max: 3000 } } },
        { naziv: 'Mjenjačnica', opis: 'Svaki protivnik koji padne u dometu daje +1 KM.', cijena: 800, izmjene: { mjenjacnica: 1, domet: 25 } },
        { naziv: 'Zlatarska radnja', opis: 'Kasa do 10 000 KM, raste 15 %.', cijena: 2000, izmjene: { kasa: { rast: 0.15, max: 10000 } } },
        {
          naziv: 'Pazarni dan', opis: 'Dugme: odmah isplati 1500 KM; puni se 5 talasa.', cijena: 4500,
          izmjene: { sposobnost: { kod: 'pazar', naziv: 'Pazarni dan', punjenje: 5, uTalasima: true } },
        },
      ],
    },
  ],
  kazandzija: [
    {
      naziv: 'Tacne',
      koraci: [
        { naziv: 'Bakrena tacna', opis: 'Velika tacna se vrti i prolazi kroz 6 protivnika.', cijena: 150, izmjene: { probija: 6 } },
        { naziv: 'Odbija se', opis: 'Tacna skače s protivnika na protivnika, do 4 puta.', cijena: 280, izmjene: { skokova: 4 } },
        { naziv: 'Dvije ruke', opis: 'Baca dvije tacne odjednom, na suprotne strane; obje su teže.', cijena: 700, izmjene: { suprotno: true } },
        {
          naziv: 'Krug od bakra', opis: '8 tacni stalno kruži oko njega i udara sve što priđe.', cijena: 2600,
          izmjene: { tacne: { domet: 17, interval: 0.4, brzina: 0, oblik: 'tacna', zrak: true, udar: udar(2) } },
        },
      ],
    },
    {
      naziv: 'Čekić',
      koraci: [
        { naziv: 'Kovani čekić', opis: 'Jači udarac; svaki pogodak skida oklop.', cijena: 180, izmjene: {} },
        { naziv: 'Iskre', opis: 'Od udarca lete iskre i pale protivnike okolo, i Specijalce.', cijena: 280, izmjene: {} },
        { naziv: 'Zakivanje', opis: 'Baca teški čekić: prikuje protivnika za tlo 1,2 s (bossa 0,4 s).', cijena: 850, izmjene: { oblik: 'cekic' } },
        {
          naziv: 'Kazan', opis: 'Dugme: ogroman bakreni kazan padne na najjačeg protivnika.', cijena: 2800,
          izmjene: { interval: 1.1, sposobnost: { kod: 'kazan', naziv: 'Kazan', punjenje: 60 } },
        },
      ],
    },
  ],
  harmonikas: [
    {
      naziv: 'Sevdah',
      koraci: [
        { naziv: 'Tužna pjesma', opis: 'Ko je čuje, ide 20 % sporije.', cijena: 200, izmjene: {} },
        { naziv: 'Dert', opis: 'Svaki 4. takt svi u krugu sjednu i plaču 1 s (bossovi ne).', cijena: 400, izmjene: { dert: 1 } },
        { naziv: 'Rasplakani', opis: 'Nevidljivi u krugu brizgnu u plač, pa ih vide svi tornjevi. Niko se u krugu ne obnavlja.', cijena: 700, izmjene: { otkriva: true, vidi: true } },
        {
          naziv: 'Sevdalinka cijele mahale', opis: 'Dugme: svi na mapi idu upola sporije 6 s, i bossovi.', cijena: 2200,
          izmjene: { sposobnost: { kod: 'sevdalinka', naziv: 'Sevdalinka', punjenje: 45 } },
        },
      ],
    },
    {
      naziv: 'Rok',
      koraci: [
        { naziv: 'Pojačalo', opis: 'Dvostruko jači zvuk.', cijena: 250, izmjene: {} },
        { naziv: 'Dugi ton', opis: 'Jači zvuk, čuje se dalje i malo odgurne protivnike (svakog jednom).', cijena: 350, izmjene: { domet: 24 } },
        { naziv: 'Rif koji probija štit', opis: 'Jači zvuk. Specijalci 3 s ostanu bez štita, a Pauk bez oklopa.', cijena: 800, izmjene: {} },
        {
          naziv: 'Koncert na stadionu', opis: 'Dugme: veliki udarni val, šteta i omamljivanje 2 s.', cijena: 2700,
          izmjene: { sposobnost: { kod: 'koncert', naziv: 'Koncert', punjenje: 50 } },
        },
      ],
    },
  ],
  sahisti: [
    {
      naziv: 'Otvaranje',
      koraci: [
        { naziv: 'Dva pješaka', opis: 'Iznose po dvije figure odjednom.', cijena: 250, izmjene: { figure: { najvise: 6, odjednom: 2 } } },
        { naziv: 'Top', opis: 'Figura izdrži tri protivnika prije nego što padne.', cijena: 400, izmjene: { probija: 3 } },
        { naziv: 'Lovac', opis: 'Udarac figure ide u krug 5 m.', cijena: 850, izmjene: {} },
        {
          naziv: 'Dama', opis: 'Jedna velika figura stalno šeta cijelim putem i udara sve.', cijena: 2800,
          izmjene: { dama: { domet: 3.5, interval: 0.5, brzina: 9, oblik: 'figura', zrak: false, udar: udar(8) } },
        },
      ],
    },
    {
      naziv: 'Publika',
      koraci: [
        { naziv: 'Savjetnici', opis: 'Uz svaku figuru se neko raspravlja: protivnici tu idu 25 % sporije.', cijena: 200, izmjene: { savjetnici: 0.25 } },
        { naziv: 'Skakač', opis: 'Kad padne, figura skoči na sljedećeg protivnika, do 2 puta.', cijena: 350, izmjene: { skokova: 2 } },
        { naziv: 'Pat', opis: 'Ko naleti na figuru, stane 1,5 s (boss samo uspori).', cijena: 800, izmjene: {} },
        {
          naziv: 'Šah-mat', opis: 'Dugme: najjači običan protivnik na zemlji pada sa svima u sebi, a bossovi gube 15 % zdravlja.', cijena: 2800,
          izmjene: { sposobnost: { kod: 'sah-mat', naziv: 'Šah-mat', punjenje: 50 } },
        },
      ],
    },
  ],
};

/** Brojke sposobnosti (prvi prijedlog). */
export const SPOSOBNOSTI = {
  'kisa-cevapa': { trajanje: 3, svakih: 0.25, steta: 2 },
  'nana-ljuta': { trajanje: 3, svakih: 0.2, steta: 2, r: 18, bossovima: 5 },
  sofra: { trajanje: 12, jede: 3, r: 3 },
  zima: { trajanje: 3 },
  poplava: { sekundi: 5 },
  jato: { steta: 120, poGolubaru: 40 },
  pazar: { iznos: 1500 },
  kazan: { steta: 150, okolo: 30, r: 7 },
  sevdalinka: { trajanje: 6, sporije: 0.5 },
  koncert: { steta: 80, r: 45, omama: 2, bezStita: 3 },
  'sah-mat': { boss: 0.15 },
} as const;

/**
 * Udari koji zavise od obje grane (kombinacije), da se ne prepisuju jedan drugom:
 * Ćevabdžija (pali, luk, žar), Nana (pite + tepsija, odgurni), Golubar (oznaka),
 * Sebilj (led, zaleđivanje, vraćanje, prizemljenje), Kazandžija (težina, oklop, iskre, zakivanje),
 * Harmonikaš (usporavanje, jačina, odgurivanje, štitovi), Šahisti (krug, zadržavanje).
 */
export function udariGrana(vrsta: VrstaTornja, a: number, b: number, s: Statistika): void {
  if (vrsta === 'cevabdzija') {
    let u = { ...s.udar };
    if (b >= 1) u.pali = { dps: 1, trajanje: 3 };
    if (b >= 2) u.uspori = { k: 0.25, trajanje: 1.5 };
    if (b >= 3) u = { ...u, tip: 'vatra', krug: 5, steta: 2 };
    s.udar = u;
  } else if (vrsta === 'nana') {
    if (a >= 3) s.udar = { ...s.udar, odgurni: 4 };
    if (s.pite && b >= 3) s.pite = { ...s.pite, oblik: 'burek', redom: s.pite.redom.map(TEPSIJA), udar: TEPSIJA(s.pite.udar) };
  } else if (vrsta === 'golubar') {
    if (a >= 3) s.udar = { ...s.udar, oznaci: { trajanje: 3, mnozilac: 1.25 } };
  } else if (vrsta === 'sebilj') {
    const led = a >= 2 ? { uspori: { k: 0.4, trajanje: 2 } } : {};
    let u: Udar = { ...s.udar, ...led };
    if (b >= 2) u.vrati = 2;
    if (b >= 3) u.prizemlji = 3;
    s.udar = u;
    if (s.prska) s.prska = { ...s.prska, udar: { ...s.prska.udar, ...led, ...(a >= 3 ? { zaledi: 1.5 } : {}) } };
  } else if (vrsta === 'suvenirnica') {
    if (a >= 3 && b >= 2) s.domet = 30; // Tura ide šire od Mjenjačnice; toranj ima jedan krug
  } else if (vrsta === 'kazandzija') {
    const u: Udar = { ...s.udar, steta: s.udar.steta + (a >= 3 ? 1 : 0) + [0, 1, 1, 2, 3][b] };
    if (b >= 1) u.topiOklop = true;
    if (b >= 2) u.iskre = { r: 4, dps: 1, trajanje: 3 };
    if (b >= 3) u.zakuj = { obicni: 1.2, boss: 0.4 };
    s.udar = u;
  } else if (vrsta === 'harmonikas') {
    const u: Udar = { ...s.udar, steta: s.udar.steta * [1, 2, 3, 5, 7][b] };
    // usporavanje traje od takta do takta
    if (a >= 1) u.uspori = { k: 0.2, trajanje: s.interval + 0.3 };
    if (a >= 3) u.prekiniObnovu = true;
    if (b >= 2) u.odgurni = 4;
    if (b >= 3) { u.bezStita = 3; u.topiOklop = true; }
    s.udar = u;
  } else if (vrsta === 'sahisti') {
    const u: Udar = { ...s.udar };
    if (a >= 3) u.krug = 5;
    // boss ne stane, samo uspori
    if (b >= 3) { u.zakuj = { obicni: 1.5, boss: 0 }; u.uspori = { k: 0.4, trajanje: 1.5 }; }
    s.udar = u;
  }
}
