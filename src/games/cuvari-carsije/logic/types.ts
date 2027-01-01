/**
 * Tipovi jezgra simulacije Čuvara čaršije. Logika je ravna: x i z u metrima (kao mapa),
 * vrijeme u sekundama, simulacija ide u fiksnim koracima od 1/60 s (plan §12).
 */
import type { KodSposobnosti, Oblik, Udar } from '../data/nadogradnje';
import type { Mapa } from '../maps/types';
import type { Zadatak } from './zadaci';

export const VRSTE_STETE = ['udarac', 'vatra', 'voda', 'zvuk'] as const;
/** Vrsta štete (plan §5): bačene stvari, vatra, voda, zvuk. */
export type VrstaStete = (typeof VRSTE_STETE)[number];

export const VRSTE_PROTIVNIKA = [
  'parking', 'patrola', 'saobracajac', 'sipa', 'dezurni', 'dron', 'specijalci', 'sef',
  'pauk', 'marica', 'helikopter', 'komandir', 'kolona', 'dzip', 'veliki-pauk',
] as const;
export type VrstaProtivnika = (typeof VRSTE_PROTIVNIKA)[number];

/** Služba patrole: ista snaga, druga uniforma (plan §2). */
export const SLUZBE = ['KS', 'FUP', 'RS', 'BD', 'GR'] as const;
export type Sluzba = (typeof SLUZBE)[number];

/** Tornjevi redom kao u traci: novi idu na kraj, da igrač poznate nađe na istom mjestu (plan §6). */
export const VRSTE_TORNJEVA = ['cevabdzija', 'nana', 'golubar', 'sebilj', 'suvenirnica', 'kazandzija', 'harmonikas', 'sahisti'] as const;
export type VrstaTornja = (typeof VRSTE_TORNJEVA)[number];

export const METE = ['prvi', 'zadnji', 'najjaci', 'najblizi'] as const;
/** Koga toranj gađa: najdalje odmaklog, najmanje odmaklog, s najviše zdravlja ili najbližeg. */
export type Meta = (typeof METE)[number];

export const TEZINE = ['lako', 'srednje', 'tesko'] as const;
export type Tezina = (typeof TEZINE)[number];

/**
 * Šta protivnik nosi preko svoje vrste (plan §5, prošireni plan §5). Može se spajati, a prelazi i na one
 * koji iz njega izađu.
 */
export interface Dodaci {
  /** Puna oprema: još jedan sloj (oklop), a ispod je isti protivnik bez nje. Nagrada je dvostruka. */
  oprema?: boolean;
  /** U civilu: nevidljiv, sa sunčanim naočalama. */
  civil?: boolean;
  /** S termosicom: obnavlja `OBNOVA_TERMOSICE` svog zdravlja u sekundi. */
  termosica?: boolean;
}

export const DODACI = ['oprema', 'civil', 'termosica'] as const;
export type Dodatak = (typeof DODACI)[number];

export interface Protivnik extends Dodaci {
  id: number;
  vrsta: VrstaProtivnika;
  /** Indeks puta na mapi i pređeni put duž njega (m). */
  put: number;
  s: number;
  x: number;
  z: number;
  /** Smjer kretanja u ravni (radijani, atan2(dx, dz)), za prikaz. */
  ugao: number;
  hp: number;
  maxHp: number;
  /** Brzina (m/s); Saobraćajac je poveća kad ga prvi put pogode. */
  brzina: number;
  /** U punoj opremi: ovaj sloj je oklop, a ispod je isti protivnik bez nje. */
  oprema: boolean;
  /** Izašao je iz drugog kad je ovaj pao; toranj i Mjenjačnica broje samo one koji su sami došli. */
  izSloja?: true;
  /** Saobraćajac je već zazviždao i ubrzao. */
  ubrzan: boolean;
  /** Služba (samo Patrola). */
  sluzba?: Sluzba;
  /** Odbrojavanje do sljedeće sposobnosti (Marica, Komandir), u sekundama. */
  tajmer: number;
  /** Ne obnavlja se još toliko sekundi (vatra, plan §5). */
  bezObnove: number;
  /** Stanja od nadogradnji (sekunde koje su ostale). */
  usporen: number;
  /** Koliko je usporen (0,4 = 40 % sporiji) dok traje `usporen`. */
  uspori: number;
  omamljen: number;
  zaledjen: number;
  /** Poslije odmrzavanja se toliko s ne može ponovo zalediti (da ne stoji zauvijek). */
  ledImun: number;
  gori: number;
  goriDps: number;
  /** Označen (Golubar): prima `oznakaMn` puta više štete. */
  oznacen: number;
  oznakaMn: number;
  /** Helikopter spušten nisko (gađaju ga i zemaljski tornjevi). */
  prizemljen: number;
  /** Jede za sofrom. */
  jede: number;
  /** Id posljednje sofre za kojom je jeo (za svaku sofru samo jednom). */
  jeo: number;
  /** Sebilj ga je već vratio (svakog samo jednom). */
  vracen: boolean;
  /** Nana ga je već odgurnula. */
  odgurnut: boolean;
  /** Mangal mu je istopio oklop. */
  bezOklopa: boolean;
  /** Nevidljiv, ali u dometu Golubijeg oka (računa se svaki korak). */
  otkriven: boolean;
  /** Do ovog koraka talasa (`st.tik`) ga ništa ne može ponovo zadržati (zakivanje), da ne stoji zauvijek. */
  slobodanDo?: number;
  /** Do ovog koraka talasa ga ne štiti štit ni odbijanje udaraca (Harmonikašev „Rif“). */
  bezStitaDo?: number;
}

export interface Toranj {
  id: number;
  vrsta: VrstaTornja;
  x: number;
  z: number;
  meta: Meta;
  /** Sekunde do sljedećeg napada. */
  punjenje: number;
  /** Omamljen još toliko sekundi (Komandir s megafonom). */
  omamljen: number;
  /** Veliki pauk ga je odnio na parking: do povratka ne radi, ali mu mjesto ostaje. Samo za vrijeme talasa. */
  odnesen?: boolean;
  /** Igrač je platio parking: do kraja talasa ga Veliki pauk više ne dira. */
  placen?: boolean;
  /** Smjer prema posljednjoj meti, za prikaz. */
  ugao: number;
  /** Ukupno plaćeno za toranj i nadogradnje; prodaja vraća 70 %. */
  ulozeno: number;
  /** Broj protivnika koje je oborio (cijeli protivnik je jedan, bez obzira na slojeve). */
  pobijedio: number;
  /** Nivoi nadogradnji na granama A i B (0–4, najviše 4/2 ili 2/4). */
  grane: [number, number];
  /** Punjenje dodatnih napada (papuča, pite, prskalica, pismo, paket, mangal, tacne), u sekundama. */
  dodatni: Partial<Record<DodatniNapad, number>>;
  /** Koja je pita sljedeća (Tri pite), koji je takt po redu (Harmonikaš), ili koliko koraka je Dama prošetala (Šahisti). */
  ciklus: number;
  /** Do sposobnosti 4. koraka: sekunde (ili talasi za Pazarni dan); 0 = spremna. */
  sposobnost: number;
  /** KM u kasi (Suvenirnica, grana B). */
  kasa: number;
}

export type DodatniNapad = 'papuca' | 'pite' | 'prska' | 'pismo' | 'paket' | 'mangal' | 'tacne' | 'dama';

export interface Projektil {
  id: number;
  toranj: number;
  vrstaTornja: VrstaTornja;
  oblik: Oblik;
  x: number;
  z: number;
  /**
   * Meta (id protivnika); ako padne prije pogotka, projektil doleti do posljednjeg mjesta i
   * nestane. Projektil koji leti pravo (`ravno`) nema metu (0).
   */
  cilj: number;
  cx: number;
  cz: number;
  brzina: number;
  udar: Udar;
  /** Pogađa i leteće. */
  zrak: boolean;
  /** Leti pravo u smjeru (dx, dz) još `preostalo` metara i pogađa svakog na putu. */
  ravno: boolean;
  dx: number;
  dz: number;
  preostalo: number;
  /** Kroz koliko još protivnika prolazi (pravi projektili). */
  probija: number;
  pogodjeni: number[];
  /** Koliko se još puta odbije od pogođenog ka sljedećem (tacna). */
  skokova?: number;
}

/** Šahovska figura na putu: ko naleti na nju, primi udarac njenog tornja, a ona padne. Ostaje i za sljedeći talas. */
export interface Figura {
  id: number;
  toranj: number;
  /** Put i mjesto na njemu. */
  put: number;
  s: number;
  x: number;
  z: number;
  /** Koliko protivnika još može udariti prije nego što padne. */
  ostalo: number;
  /** Koga je već udarila, i ko je iz njega izašao. */
  pogodjeni: number[];
}

/** Sposobnost koja traje (kiša ćevapa, ljuta nana, sofra). */
export interface Zona {
  id: number;
  kod: KodSposobnosti;
  toranj: number;
  x: number;
  z: number;
  r: number;
  /** Sekunde do kraja. */
  ostalo: number;
  /** Sekunde do sljedećeg udara. */
  tajmer: number;
  /** Sofra: put i mjesto na njemu. */
  put: number;
  s: number;
}

/** Grupa protivnika u talasu: `broj` njih, jedan svakih `razmak` s, počevši `od` s od početka talasa. */
export interface Grupa extends Dodaci {
  vrsta: VrstaProtivnika;
  broj: number;
  razmak: number;
  od: number;
  /** Put (na mapi s dva ulaza); bez toga protivnici idu naizmjenično. */
  put?: number;
}

export interface Talas {
  grupe: Grupa[];
  /** Množilac zdravlja (Slobodna igra poslije posljednjeg talasa). */
  hpMnozilac: number;
  /** Ime tematskog talasa („Roj“), za najavu. */
  naziv?: string;
}

export type Faza = 'priprema' | 'talas' | 'pobjeda' | 'poraz';

export interface Stanje {
  mapa: Mapa;
  tezina: Tezina;
  /** Tornjevi koje igrač smije postaviti (otključavanje po mapama, plan §8). */
  dostupni: VrstaTornja[];
  faza: Faza;
  /** Broj talasa koji je pokrenut (0 prije prvog). */
  talas: number;
  /** Talasi za pobjedu na ovoj težini (30, 40, 50). */
  brojTalasa: number;
  /** Poslije pobjede igrač može nastaviti beskonačno. */
  slobodna: boolean;
  novac: number;
  zivoti: number;
  /** Koraci simulacije od početka trenutnog talasa. */
  tik: number;
  protivnici: Protivnik[];
  tornjevi: Toranj[];
  projektili: Projektil[];
  figure: Figura[];
  /** Koliko je iz svake grupe trenutnog talasa već izašlo. */
  izaslo: number[];
  /** Redni broj izlaska u talasu (za naizmjenične puteve). */
  izlazak: number;
  zone: Zona[];
  sljedeciId: number;
  rng: number;
  /** Partija je zadatak: kratka, sa svojim pravilima i ciljem. */
  zadatak?: Zadatak;
  /** Sav KM zarađen u partiji (za protivnike, talase i iz Suvenirnica; bez prodaje tornjeva). */
  zaradjeno: number;
  /** Koliko je zdravlja do sada skinuto kojom vrstom štete. */
  steta: Record<VrstaStete, number>;
}

export type Dogadjaj =
  /** `iz` = protivnik iz kojeg je izašao (sljedeći sloj, ili Patrola iz Marice). */
  | { t: 'pojavio'; id: number; iz?: number }
  | { t: 'napad'; toranj: number; cilj: number }
  | { t: 'pogodak'; cilj: number; steta: number; tip: VrstaStete }
  | { t: 'odbijeno'; cilj: number }
  /** `sloj` = ispod njega je bio neko, pa put na tom mjestu nije prazan. */
  | { t: 'pao'; id: number; vrsta: VrstaProtivnika; km: number; x: number; z: number; sloj: boolean; oprema: boolean }
  | { t: 'prosao'; id: number; zivoti: number }
  | { t: 'omama'; od: number; tornjevi: number[] }
  | { t: 'odnio'; od: number; toranj: number }
  | { t: 'vracen'; toranj: number }
  | { t: 'kraj-talasa'; talas: number; bonus: number; zarada: number }
  | { t: 'krug'; x: number; z: number; r: number; oblik: Oblik }
  /** Šahisti su iznijeli figuru na put; figura je udarila posljednjeg i pala. */
  | { t: 'figura'; toranj: number; id: number }
  | { t: 'figura-pala'; toranj: number; id: number; x: number; z: number }
  | { t: 'plamen'; toranj: number; x: number; z: number }
  | { t: 'sposobnost'; toranj: number; kod: KodSposobnosti; x: number; z: number }
  | { t: 'pobjeda' }
  | { t: 'poraz' };
