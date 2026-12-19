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
export const OVERSPEED_DECAY = 5;

/** Kesten: zadana visina sredine kestena iznad leda (m). */
export const KES_Y = 0.75;
/** Sredina Pahuljka je ovoliko iznad sanki (za uzimanje kestena). */
export const RIDER_MID = 0.6;
/** Kesten se uzme kad mu je Pahuljko bliže od ovoga: uz stazu, bočno i po visini (m). */
export const KES_HIT_S = 1.1;
export const KES_HIT_X = 0.9;
export const KES_HIT_H = 1.0;
/** Zlatnih kestenova po nivou. */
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
