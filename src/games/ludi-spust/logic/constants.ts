/**
 * Brojevi koji određuju vožnju. Sve je u metrima i sekundama, u koordinatama staze:
 * `s` = pređeni put uz središnju liniju, `x` = bočni pomak (plus = desno), `h` = visina iznad leda.
 * Promjena ovih brojeva mijenja težinu svih nivoa (i provjeru da se nivoi mogu preći).
 */

/** Fizika se računa u fiksnim koracima od 1/120 s, pa ista vožnja daje isti rezultat na svakom telefonu. */
export const FIXED_DT = 1 / 120;

/** Razmak tačaka središnje linije staze (m). Dužine komada staze moraju biti djeljive s njim. */
export const DS = 2;
/** Staza počinje ovoliko metara prije starta, da kamera i praćka imaju mjesta iza Pahuljka. */
export const S_MIN = -30;
/** Iza cilja treba ostati bar ovoliko staze da Pahuljko stane. */
export const RUNOUT = 60;

/** Ubrzanje niz strminu: a = GRAV · strmina. */
export const GRAV = 13;
/** Otpor zraka i leda: a = −DRAG · v². */
export const DRAG = 0.004;
/** Najmanja brzina u vožnji (ni na ravnom se ne staje). */
export const VMIN = 11;
/** Najveća brzina bez ubrzivača. */
export const VMAX = 33;
/**
 * Velika strmina: na nagibu od STRM_OD do STRM_DO najveća brzina raste do VMAX + STRM_VMAX, a
 * Pahuljko dodatno ubrzava do STRM_ACC (m/s²), da se pad osjeti odmah. S ubrzivačem na strmini
 * najviše VTOP. Na ravnijem se višak postepeno izgubi (OVERSPEED_DECAY).
 */
export const STRM_OD = 0.35;
export const STRM_DO = 0.65;
export const STRM_VMAX = 9;
export const STRM_ACC = 4;
export const VTOP = 44;
/**
 * Greben (ravnije, pa naglo strmije): gdje strmina raste brže od CREST_K po metru, Pahuljko se u
 * brzini odlijepi od leda. Mjera je k · v² (k = rast strmine po metru): ispod CREST_ACC ne skače,
 * iznad toga skoči brzinom uvis CREST_VH · k · v² (najviše CREST_VH_MAX, oko 0,6 s u zraku).
 */
export const CREST_K = 0.01;
export const CREST_ACC = 8;
export const CREST_VH = 0.5;
export const CREST_VH_MAX = 7.5;
/** Mjesto skoka: na ovom dijelu dužine grebena. */
export const CREST_AT = 0.4;
/** Najveći nagib komada staze (0,9 ≈ 42°). */
export const MAX_GRADE = 0.9;
/** Najveća brzina dok traje ubrzivač. */
export const VBOOST = 38;
/** Brzina pri izbacivanju praćkom punom snagom (bez bonusa za savršen start). */
export const VLAUNCH = 27;
/** Uobičajena brzina vožnje; od nje se računa skok s rampe i bodovi za vrijeme. */
export const VREF = 30;

/** Pola širine ledenog korita u kojoj se Pahuljko kreće. */
export const XMAX = 4.25;
/** Koliko se cilj upravljanja pomjeri kad se prst prevuče preko cijele širine ekrana. */
export const STEER_PER_SCREEN = 11;
/** Brzina pomjeranja cilja upravljanja strelicama (m/s). */
export const STEER_KEYS = 8;
/** Krivina gura prema vanjskoj ivici: pomak cilja = −krivina · v² · DRIFT po sekundi. */
export const DRIFT = 0.2;
/** Gravitacija u skoku (jača od prave, da skokovi budu kratki i čvrsti). */
export const GA = 24;
/** Usporavanje uz nasip korita (dio brzine po sekundi). */
export const WALL_DRAG = 0.06;

/** Praćka: ispod ove snage puštanje se ne računa. */
export const PULL_MIN = 0.1;
/** Praćka: od ove snage start je savršen (+10 % brzine i bonus bodovi). */
export const PULL_PERFECT = 0.9;
/** Praćka: koliko sekundi se smije držati puna snaga prije nego uže popusti. */
export const HOLD_SLIP = 1.5;
/** Praćka: najveća snaga kad je uže popustilo. */
export const PULL_SLIPPED = 0.8;
/** Praćka: za koliko metara se Pahuljko povuče unazad pri punoj snazi (samo za prikaz). */
export const PULL_BACK = 2.2;

/** U zraku se upravlja samo ovim dijelom bočne brzine. */
export const AIR_STEER = 0.35;

/** Rampa: dužina, visina na kraju i pola širine (m). */
export const RAMP_LEN = 4;
export const RAMP_H = 1.1;
export const RAMP_HW = 1.5;
/** Na rampu se ulazi samo u prvom dijelu njene dužine (sa strane se prođe pored nje). */
export const RAMP_MOUNT = 0.5;
/** Brzina uvis pri skoku s kraja rampe: RAMP_VH + RAMP_VH2 · v / VREF. */
export const RAMP_VH = 7;
export const RAMP_VH2 = 5;

/** Ubrzivač (strelice na ledu): dužina i pola širine (m), trajanje (s). */
export const BOOST_LEN = 4;
export const BOOST_HW = 1.2;
export const BOOST_TIME = 2;
/** Na ubrzivaču brzina skoči za ovoliko (+30 %, najviše do VBOOST)… */
export const BOOST_GAIN = 1.3;
/** …i dok traje, Pahuljko ubrzava bar ovoliko (m/s²). */
export const BOOST_ACC = 4;
/** Kad ubrzivač prestane, višak brzine iznad VMAX nestaje ovom brzinom (m/s²). */
export const OVERSPEED_DECAY = 4;

/** Kesten: zadana visina sredine kestena iznad leda (m). */
export const KES_Y = 0.75;
/** Sredina Pahuljka je ovoliko iznad sanki (za uzimanje kestena). */
export const RIDER_MID = 0.6;
/** Kesten se uzme kad mu je Pahuljko bliže od ovoga: uz stazu, bočno i po visini (m). */
export const KES_HIT_S = 1.1;
export const KES_HIT_X = 0.9;
export const KES_HIT_H = 1.0;
/** Pojačanje se uzme kad mu je Pahuljko bliže od ovoga: uz stazu, bočno i po visini (m). */
export const POW_HIT_S = 1.2;
export const POW_HIT_X = 1.1;
export const POW_HIT_H = 1.6;
/** Koliko sekundi traje magnet, dvostruke marke, raketa i leteći ćilim (štit traje do prvog udarca). */
export const MAGNET_TIME = 8;
export const DUPLO_TIME = 10;
export const RAKETA_TIME = 3;
export const CILIM_TIME = 4;
/** Magnet privlači kovanice bliže od ovoga: naprijed, bočno i po visini (m). */
export const MAGNET_S = 8;
export const MAGNET_X = 12;
export const MAGNET_H = 6;
/** Leteći ćilim nosi Pahuljka na ovoj visini (iznad svih prepreka) i diže ga ovom brzinom (1/s). */
export const CILIM_H = 3.8;
export const CILIM_RISE = 5;
/** Dok se ćilim diže, Pahuljko ovoliko sekundi ne može udariti. */
export const CILIM_IMMUNE = 0.8;
/** Ćilim se ne spušta na prepreku: nosi dalje dok pred Pahuljkom nije slobodno za ovoliko sekundi vožnje. */
export const CILIM_LAND = 1.2;
/** …i dok mu u toj putanji nema prepreke bliže od ovoga bočno (m, preko širine sudara). */
export const CILIM_LAND_SIDE = 0.4;
/** Zlatnih kovanica (2 KM) po nivou. */
export const GOLDEN_PER_LEVEL = 3;

/** Korito (polucijev): koliko metara traje prelaz iz obične staze u korito i nazad. */
export const PIPE_EASE = 12;
/** U koritu se Pahuljko može popeti uz zid do ovog bočnog pomaka (preko ivice ne može). */
export const XMAX_PIPE = 5.6;
/** Penjanje uz zid korita troši brzinu (v² −= 2 · PIPE_G · visina · PIPE_UP), silazak je vraća cijelu. */
export const PIPE_G = 9.8;
export const PIPE_UP = 0.55;
/** Na zidu korita cilj upravljanja klizi prema dnu: nagib zida · PIPE_SLIDE (m/s). */
export const PIPE_SLIDE = 1.5;

// ---------- bodovi ----------
/** Zadano „brzo“ vrijeme nivoa = dužina / (FAST_VREF · VREF), „sporo“ = dužina / (SLOW_VREF · VREF). */
export const FAST_VREF = 0.93;
export const SLOW_VREF = 0.6;
