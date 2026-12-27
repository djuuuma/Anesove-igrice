/**
 * Dogovor između dijelova igre „Šalter“ (docs/plan-salter.md §14). Samo tipovi, ID-jevi i mjere.
 * Mijenja ga samo glavna sesija: na njega se oslanjaju jezgro, 3D prikaz, okvir i zvuk.
 *
 * Tok: igrač → `Akcija` → jezgro → `Stanje` + `Izracun` (svaki korak) i `Signal` (šta se upravo
 * desilo) → scena, okvir i zvuk. Prikaz nikad ne mijenja stanje.
 */
import type * as THREE from 'three';

/* ───────────── ID-jevi (upisuju se u zapis: poslije objave se ne mijenjaju) ───────────── */

export const SALTERI = ['pisarnica', 'maticni', 'prijemna', 'komunalni', 'katastar', 'urbanizam', 'nabavke', 'kabinet'] as const;
export type SalterId = (typeof SALTERI)[number];

export const MJESTA = ['vares', 'visoko', 'neum', 'trebinje', 'banja-luka', 'sarajevo'] as const;
export type MjestoId = (typeof MJESTA)[number];

/** Redom kao u planu §4 (po cijeni). */
export const NABAVKA = [
  'gumeni-pecat', 'jastucic', 'drugi-printer', 'samomastilni', 'stolice', 'pecat-datum', 'uzmi-broj', 'pecat-obje-ruke',
  'klima', 'mesingani-pecat', 'skeniranje', 'hidraulicni-pecat', 'nova-zgrada', 'fondovi', 'e-uprava',
] as const;
export type NabavkaId = (typeof NABAVKA)[number];

export const NARODI = ['bosnjaci', 'srbi', 'hrvati', 'ostali'] as const;
export type NarodId = (typeof NARODI)[number];

export const GRANE = ['rodbina', 'ruka', 'kafa', 'papirologija'] as const;
export type GranaId = (typeof GRANE)[number];

export const STRANKE = ['sefika', 'milan', 'zvonko', 'dino', 'vesna', 'camil'] as const;
export type StrankaId = (typeof STRANKE)[number];

export const RADNICI = ['sabina', 'ruza', 'senad', 'zoran', 'pero', 'adnan', 'dario', 'mira'] as const;
export type RadnikId = (typeof RADNICI)[number];
/** Ko radi za kojim šalterom (isti redoslijed kao `SALTERI`). */
export const RADNIK_SALTERA: Readonly<Record<SalterId, RadnikId>> = {
  pisarnica: 'sabina', maticni: 'ruza', prijemna: 'senad', komunalni: 'zoran',
  katastar: 'pero', urbanizam: 'adnan', nabavke: 'dario', kabinet: 'mira',
};

/** Čelnik mjesta: ID je vezan uz mjesto, a ne uz osobu, jer se funkcije mijenjaju. */
export type CelnikId = `celnik-${MjestoId}`;

/** Članovi Predsjedništva, slijeva nadesno. ID je mjesto u Predsjedništvu, a ne osoba (ko je to sada: `tekst/politicari.ts`). */
export const CLANOVI = ['bosnjacki', 'srpski', 'hrvatski'] as const;
export type ClanId = (typeof CLANOVI)[number];
/** Stranke čiji lideri pregovaraju o koaliciji, slijeva nadesno (po prezimenu lidera). Ko je lider: `tekst/politicari.ts`. */
export const LIDERSKE = ['hdz', 'snsd', 'sda', 'nip', 'sdp', 'pss'] as const;
export type LiderId = (typeof LIDERSKE)[number];

export type LikId = StrankaId | RadnikId | CelnikId | `clan-${ClanId}` | `lider-${LiderId}`;

export const DOGADJAJI = [
  'kafa', 'pao-sistem', 'nestalo-papira', 'inspekcija', 'fali-papir', 'rodjendan', 'strucnjak',
  'sastanak-lidera', 'kolona', 'vrpca',
] as const;
export type DogadjajId = (typeof DOGADJAJI)[number];

/** Nalazi iz Visokog (šta koji donosi: `data/nalazi.ts`, ime i šala: `tekst/`). Isti se smije ponoviti. */
export const NALAZI = ['kugla', 'energija', 'turisti', 'ploca', 'tunel', 'kristal', 'majice', 'lopata'] as const;
export type NalazId = (typeof NALAZI)[number];
/** Put velikog predmeta u Sarajevu. */
export const NIVOI = ['opcina', 'grad', 'kanton', 'federacija'] as const;
export type NivoId = (typeof NIVOI)[number];
export const OPCINE_SARAJEVA = ['stari-grad', 'centar', 'novo-sarajevo', 'novi-grad'] as const;
export type OpcinaSarajevaId = (typeof OPCINE_SARAJEVA)[number];

export type PecatUspjeha = 'zeleni' | 'plavi' | 'crveni';
export type Jezik = 'bs' | 'hr' | 'sr';

/**
 * Crveni pečat. Sve se provjerava u trenutku kad je cilj ispunjen; ono što se može i naknadno
 * uraditi (`zaposlenih`, `kljuc`) važi i kasnije, dok igrač ne ode iz mjesta.
 */
export type UslovCrvenog =
  | { tip: 'bezNabavke'; id: NabavkaId }
  | { tip: 'zaposlenih'; salter: SalterId; broj: number }
  | { tip: 'kljuc' };

/* ───────────── Stanje (A · Jezgro) ───────────── */

export interface StanjeSaltera {
  /** 0 = šalter je zatvoren. */
  zaposleni: number;
  sef: NarodId | null;
}

/** Papir na stolu. Jezgro zna samo broj i sjeme; riječi daje `tekst/` (`tekstPapira`). */
export interface StanjePapira {
  /** Raste za 1 sa svakim pečatom: po njemu prikaz zna da je papir nov. */
  broj: number;
  sjeme: number;
  /** Postavljeno samo dok traju „tri verzije“ (isti `sjeme`, drugi jezik). */
  jezik: Jezik | null;
  /** List velikog predmeta (Sarajevo) i nivo na kojem je; inače ga nema. */
  predmet?: { nivo: NivoId; opcina: OpcinaSarajevaId };
  /** Samo na vrhu mandata: saglasnost Predsjedništva (jezik je u `jezik`) ili glasački listić izborne noći. */
  vrsta?: 'saglasnost' | 'listic';
}

export interface StanjeStranke {
  id: StrankaId;
  /** Raste sa svakom novom strankom. */
  broj: number;
  sjeme: number;
  /** Koji put ova stranka dolazi kroz cijelu karijeru (od 1). Raste brzo (oko 60 po mjestu), pa priča ide po pragovima. */
  put: number;
  /** 1 = mirna, 0 = izgubila živce. Samo za prikaz, bez kazne. */
  strpljenje: number;
}

export interface StanjeDogadjaja {
  id: DogadjajId;
  /** `ponuda` = čeka dodir (15 s), `traje` = igrač ga je prihvatio. */
  faza: 'ponuda' | 'traje';
  preostaloMs: number;
  ukupnoMs: number;
  /** Raste sa svakim događajem. */
  broj: number;
  sjeme: number;
  /** `fali-papir`: koliko ima ponuđenih papira i koji je tačan. */
  izbora?: number;
  tacan?: number;
  /** `inspekcija`, `kolona`: dosadašnji dodiri i koliko ih treba. */
  dodira?: number;
  trebaDodira?: number;
}

/** Privremeni množilac (kafa ×2, pečat ×6…). */
export interface Pojacanje {
  izvor: DogadjajId | 'celnik' | 'pravilo';
  na: 'sve' | 'pecat' | 'salteri' | 'cijena';
  mnozilac: number;
  preostaloMs: number;
  ukupnoMs: number;
}

/** Visoko: svakih `treba` pečata iskopa se nalaz, pa se od tri kartice bira jedna. */
export interface PraviloVisoko {
  pecata: number;
  /** 0 = ovdje se ne kopa: jedan nalaz je donio poznanik „Vodič“. */
  treba: number;
  /** Kartice koje čekaju izbor (`Akcija` `pravilo`, `izbor` = redni broj). Stoje dok igrač ne izabere; Vodičeve su tu od početka, bez signala. */
  ponuda: readonly NalazId[] | null;
  uzeti: readonly NalazId[];
  /** Koliko je sljedećih zaposlenih besplatno (nalaz „Turisti“). */
  besplatnih: number;
}

/** Neum: ljeto i zima se smjenjuju. */
export interface PraviloNeum {
  sezona: 'ljeto' | 'zima';
  preostaloMs: number;
  ukupnoMs: number;
}

/** Trebinje: ladica „U proceduri“. Prazna je kad je `km` 0 i `puni` false. */
export interface Ladica {
  km: number;
  /** U nju trenutno ide četvrtina prihoda; dok se puni, ne odležava. */
  puni: boolean;
  /** Koliko odležava otkako je zatvorena. */
  staroMs: number;
  /** Koliko sada vrijedi: 1, 2, 4, a poslije zastare opet 1. */
  mnozilac: number;
  zastarjela: boolean;
}
/** Tri ladice u Trebinju, jedna u ostalim mjestima (poznanik „Podrumar“). `izbor` = redni broj ladice. */
export interface PraviloTrebinje {
  ladice: readonly Readonly<Ladica>[];
}

/** Banja Luka: pečat u taktu motke. */
export interface PraviloBanjaLuka {
  periodMs: number;
  /** Do sljedećeg otkucaja; prikaz između dva stanja sam računa dalje. */
  doOtkucajaMs: number;
  /** Raste sa svakim otkucajem. */
  otkucaj: number;
  /** 0–4: koliko je zaveslaja uhvaćeno zaredom. */
  stepen: number;
  /** Koliko sada množi šaltere (do 3; stalnih 1,5 dok se drži prst). Pečat u taktu se računa posebno. */
  mnozilac: number;
}

/** Sarajevo: veliki predmet i nadležnost. */
export interface VelikiPredmet {
  /** Raste sa svakim predmetom. */
  broj: number;
  nivo: NivoId;
  /** Koja ga je općina primila (i kojoj se vraća). */
  opcina: OpcinaSarajevaId;
  /** Kad je `pecata` = `treba`, čeka odluku: `izbor` 0 = „Riješi“, 1 = „Nismo nadležni“. */
  pecata: number;
  treba: number;
}
export interface PraviloSarajevo {
  predmet: Readonly<VelikiPredmet> | null;
  doPredmetaMs: number;
}

/**
 * Pravila koja sada važe. Vareš nema nijedno; ostala mjesta imaju svoje polje. Polje drugog mjesta postoji
 * i kad ga donese poznanik (Vodič, Podrumar), a u trećem valu i koalicija: zato prikaz uvijek pita „ima li
 * polja“, a ne „koje je mjesto“.
 */
export interface StanjePravila {
  visoko?: Readonly<PraviloVisoko>;
  neum?: Readonly<PraviloNeum>;
  trebinje?: Readonly<PraviloTrebinje>;
  'banja-luka'?: Readonly<PraviloBanjaLuka>;
  sarajevo?: Readonly<PraviloSarajevo>;
}
export type MjestoPravila = keyof StanjePravila;

/* ───── vrh mandata (plan §6 i §8) ───── */

/**
 * `sjednica` = Predsjedništvo, `izbori` = izborna noć uz TV, `koalicija` = pregovori za dugim stolom,
 * `kraj` = rješenje o penziji poslije drugog mandata.
 */
export type FazaVrha = 'sjednica' | 'izbori' | 'koalicija' | 'kraj';

export interface StanjeClana {
  /** Gdje je igla, 0–1. Mijenja se svaki korak (100 ms); prikaz pomak sam ublaži. */
  igla: number;
  /** Zeleno polje na skali (0–1). Predsjedavajućem je šire. */
  od: number;
  do: number;
  /** Kod ovog člana bi pečat sada važio (jezgro prašta i malo kašnjenje prsta). */
  uZelenom: boolean;
  /** Punjenje kafe 0–1. Na 1 član prima kafu (`Akcija` `clan`): igla mu se vrati u zeleno i smiri. */
  kafa: number;
  smirenMs: number;
}
/** Papir stoji zbog jednog člana: traži pauzu ili ispravku zapete. */
export interface Zastoj {
  zbog: 'pauza' | 'zapeta';
  clan: ClanId;
  preostaloMs: number;
  ukupnoMs: number;
}
/**
 * Sjednica Predsjedništva: pečat važi samo kad su sve tri igle u zelenom. Isti papir prođe tri kruga
 * (tri jezika). Pečat u pogrešnom času i kraj svakog kruga donesu ispravku iste zapete, bez druge kazne.
 */
export interface StanjeSjednice {
  faza: 'sjednica';
  clanovi: Readonly<Record<ClanId, Readonly<StanjeClana>>>;
  predsjedava: ClanId;
  doRotacijeMs: number;
  /** 0–2. */
  krug: number;
  /** Važećih pečata u ovom krugu i koliko ih treba. */
  pecata: number;
  treba: number;
  zastoj: Readonly<Zastoj> | null;
  /** Sva tri kruga su gotova: čeka se `Akcija` `dalje`. */
  saglasni: boolean;
}
/** Izborna noć ide sama, a svaki pečat na listić je ubrza. Kad `protekloMs` dođe do kraja, čeka `dalje`. */
export interface StanjeIzbora {
  faza: 'izbori';
  protekloMs: number;
  ukupnoMs: number;
  /** Obrađeni listići. */
  listica: number;
}
/** Partner u koaliciji i resor (šalter) koji traži. Resor se izvlači slučajno; bonus je svima isti. */
export interface Partner {
  lider: LiderId;
  resor: SalterId;
}
export interface StanjePregovora {
  faza: 'koalicija';
  /** Svih šest, redom kao `LIDERSKE`; svaki traži drugi resor. */
  ponuda: readonly Partner[];
}
export interface StanjeKraja {
  faza: 'kraj';
}
/** Dok ovo traje, mjesto ispod stoji netaknuto: nema zarade, događaja, stranaka ni sata mjesta. */
export type StanjeVrha = StanjeSjednice | StanjeIzbora | StanjePregovora | StanjeKraja;

export type PecatiMandata = Partial<Record<MjestoId, PecatUspjeha[]>>;

export interface Karijera {
  /** Osvojeni pečati za uspjeh po mjestu, u ovom mandatu. */
  pecati: PecatiMandata;
  /** Isto, za završene mandate. */
  prosli: readonly PecatiMandata[];
  /** Predsjedništvo se u ovom mandatu već saglasilo. */
  saglasnost: boolean;
  /** Dva partnera iz zadnjih pregovora; u prvom mandatu prazno. */
  koalicija: readonly Partner[];
  /** Viđeno je rješenje o penziji poslije drugog mandata. */
  kraj: boolean;
  /** Ukupno zarađene štele (potrošene se računaju iz `koraci`). */
  stele: number;
  /** Kupljeni koraci 0–4 u svakoj grani. */
  koraci: Record<GranaId, number>;
  /** Mjesta čiji je poznanik otključan. */
  poznanici: MjestoId[];
  /** Album: koliko je puta koja stranka došla, koji su čelnici upoznati i je li viđen sastanak lidera. */
  stranke: Partial<Record<StrankaId, number>>;
  celnici: MjestoId[];
  lideri: boolean;
  /** Svi pečati u karijeri. */
  pecata: number;
}

export interface Stanje {
  readonly mandat: number;
  readonly mjesto: MjestoId;
  readonly km: number;
  /** Ukupno zarađeno u ovom mjestu; po njemu se mjeri cilj, pa trošenje ne vraća traku. */
  readonly zaradjeno: number;
  /** Aktivno vrijeme u ovom mjestu. */
  readonly igranoMs: number;
  readonly salteri: Readonly<Record<SalterId, Readonly<StanjeSaltera>>>;
  /** Stolica za Ostale (nacionalni ključ, §3) je otvorena. */
  readonly stolicaZaOstale: boolean;
  readonly nabavka: readonly NabavkaId[];
  readonly pecata: number;
  /** Punjenje jastučića 0–1; na 1 ga igrač može dodirnuti. */
  readonly tinta: number;
  /** Koliko sljedećih pečata je s tintom (×3). */
  readonly tintaPecata: number;
  /** 0–1 (1 = puni zamah, +50 %). */
  readonly zamah: number;
  /** 0 = nema; 3, 2, 1 = koliko verzija još čeka pečat. */
  readonly triVerzije: number;
  readonly papir: Readonly<StanjePapira>;
  readonly stranka: Readonly<StanjeStranke>;
  /** Hrpa predmeta iz odsutnosti. */
  readonly hrpa: number;
  readonly dogadjaj: Readonly<StanjeDogadjaja> | null;
  readonly pojacanja: readonly Readonly<Pojacanje>[];
  /** Punjenje dugmeta čelnika 0–1 (važi kad je Kabinet otvoren). */
  readonly celnik: number;
  readonly pravilo: Readonly<StanjePravila>;
  /** Vrh mandata preko svega ostalog, ili null dok se radi u mjestu. */
  readonly vrh: Readonly<StanjeVrha> | null;
  readonly karijera: Readonly<Karijera>;
  /** Poznanik „Neko odozgo“ još može završiti jednu nabavku u ovom mjestu (`Akcija` `odozgo`). */
  readonly odozgo: boolean;
  /** Pečati za uspjeh osvojeni u ovom prolazu. */
  readonly uspjeh: readonly PecatUspjeha[];
  /** Sabinina uputa u Varešu: 0–4 = poruka koja je na redu, 5 = gotovo. */
  readonly uputa: number;
}

export interface Ponuda {
  broj: number;
  cijena: number;
  moze: boolean;
}

export interface IzracunSaltera {
  /** Otvoren ili sljedeći na redu; ostali se prikazuju kao zatvoreni. */
  dostupan: boolean;
  /** KM u sekundi, sa svim množiocima. */
  prihod: number;
  /** Prihod koji donosi jedan novi zaposleni. */
  poZaposlenom: number;
  /** Koliko ga trenutno množi pravilo mjesta (1 = ništa, 4 = ljeto, 0,5 = zima): za strelicu uz ime. */
  uticaj: number;
  /** Koalicioni partner kojem je ovo resor (zato su zaposleni skuplji); inače null. */
  resor: LiderId | null;
  /** Sljedeći prag (10, 25…) ili null kad su svi pređeni. */
  sljedeciPrag: number | null;
  x1: Ponuda;
  /** Do sljedećeg praga. */
  prag: Ponuda;
  /** Koliko se trenutno može platiti (najmanje 1). */
  najvise: Ponuda;
}

/** Šta se u mjestu traži u ovom mandatu. */
export interface UsloviMjesta {
  cilj: number;
  rokPlavogMs: number;
  crveni: UslovCrvenog;
}

/** Sve što se računa iz stanja, da prikaz nikad ne računa sam. Osvježava se svaki korak. */
export interface Izracun {
  /** Ukupno KM u sekundi. */
  prihod: number;
  /** Koliko bi sada vrijedio jedan pečat. */
  pecat: number;
  cilj: number;
  /** Do cilja, 0–1. */
  napredak: number;
  /** Rok za Plavi pečat; null kad je prošao. */
  plaviPreostaloMs: number | null;
  /** Zadatak za Crveni pečat; `propao` = u ovom prolazu više nije moguć. */
  crveni: { uslov: UslovCrvenog; stanje: 'moguce' | 'ispunjen' | 'propao' };
  salteri: Readonly<Record<SalterId, IzracunSaltera>>;
  nabavka: readonly { id: NabavkaId; cijena: number; kupljeno: boolean; moze: boolean }[];
  otvorenih: number;
  /** Nacionalni ključ je ispunjen (+20 %). */
  kljuc: boolean;
  stolicaCijena: number;
  slobodnihStela: number;
  /** Sljedeći korak u svakoj grani; `cijena` null = grana je puna. */
  stele: Readonly<Record<GranaId, { cijena: number | null; moze: boolean }>>;
  /** Štele se smiju vratiti i drugačije rasporediti (između dva mjesta). */
  vracanjeStela: boolean;
  /** Brojke uz kontrolu pravila; polje postoji samo uz istoimeno polje u `Stanje.pravilo`. */
  pravila: {
    /** KM koje bi ladica dala da se sada otvori. */
    trebinje?: readonly number[];
    /** KM za „Riješi“ na ovom nivou i na sljedećem (s Federacije: nazad u općinu). */
    sarajevo?: { rijesi: number; dalje: number };
  };
  /** Mjesta u koja se smije preći (završena i prvo sljedeće). */
  dostupnaMjesta: readonly MjestoId[];
  /** Za svako mjesto, pa i ono u koje se tek ide (putni nalog). */
  uslovi: Readonly<Record<MjestoId, UsloviMjesta>>;
  /** Šta sada otvara `Akcija` `vrh` (sva mjesta ovog mandata su završena); null = još ništa. */
  vrh: FazaVrha | null;
}

export type Akcija =
  | { tip: 'pecat' }
  /** Držanje prsta na papiru: jezgro samo udara 5 (8) puta u sekundi. */
  | { tip: 'drzi'; ukljuceno: boolean }
  | { tip: 'tinta' }
  | { tip: 'zaposli'; salter: SalterId; koliko: 'x1' | 'prag' | 'najvise' }
  | { tip: 'kupi'; id: NabavkaId }
  | { tip: 'sef'; salter: SalterId; narod: NarodId }
  | { tip: 'stolica' }
  /** Dodir na događaj: prihvati, tapkaj ili izaberi (`izbor`, npr. koji papir fali). */
  | { tip: 'dogadjaj'; izbor?: number }
  | { tip: 'celnik' }
  | { tip: 'uputa' }
  | { tip: 'stela'; grana: GranaId }
  | { tip: 'vratiStele' }
  | { tip: 'premjestaj'; mjesto: MjestoId }
  /** Kontrola pravila: Visoko = kartica, Trebinje = ladica, Sarajevo = 0 „Riješi“ / 1 „Nismo nadležni“. */
  | { tip: 'pravilo'; mjesto: MjestoPravila; izbor: number }
  /** Poznanik „Neko odozgo“ završi nabavku bez plaćanja. */
  | { tip: 'odozgo'; id: NabavkaId }
  /** Otvori ono što nudi `Izracun.vrh`. */
  | { tip: 'vrh' }
  /** Nazad u mjesto. Započeta sjednica kreće ispočetka, a saglasnost ostaje. */
  | { tip: 'napusti' }
  /** Poslije saglasnosti → izbori (ili kraj), poslije izborne noći (i prije njenog kraja) → pregovori, s kraja → mjesto. */
  | { tip: 'dalje' }
  /** Kafa članu Predsjedništva. */
  | { tip: 'clan'; clan: ClanId }
  /** Potpis koalicije: počinje novi mandat u Varešu. Ne može se vratiti. */
  | { tip: 'koalicija'; lideri: readonly [LiderId, LiderId] };

/** Šta se upravo desilo u pravilu mjesta. */
export type SignalPravila = { tip: 'pravilo' } & (
  | { mjesto: 'visoko'; sta: 'ponuda' }
  | { mjesto: 'visoko'; sta: 'uzeto'; nalaz: NalazId }
  | { mjesto: 'neum'; sta: 'sezona'; sezona: 'ljeto' | 'zima' }
  /** `dozrela` = množilac je porastao; `otvorena` = igrač ju je ispraznio. */
  | { mjesto: 'trebinje'; sta: 'zatvorena' | 'dozrela' | 'zastarjela' | 'otvorena'; ladica: number; mnozilac: number; nagradaKm?: number }
  | { mjesto: 'banja-luka'; sta: 'otkucaj' | 'pogodak' | 'promasaj'; stepen: number }
  /** `spreman` = čeka odluku; `vracen` = s Federacije nazad u općinu, ×20. */
  | { mjesto: 'sarajevo'; sta: 'stigao' | 'spreman' | 'proslijedjen' | 'zagubljen' | 'rijesen' | 'vracen'; nivo: NivoId; opcina: OpcinaSarajevaId; nagradaKm?: number }
);

/** Šta se desilo na sjednici. `clan` = zbog koga (ko predsjedava, ko traži pauzu ili zapetu, ko je dobio kafu). */
export interface SignalSjednice {
  tip: 'sjednica';
  sta: 'pocetak' | 'valjan' | 'zapeta' | 'pauza' | 'nastavak' | 'rotacija' | 'kafa' | 'krug' | 'saglasni';
  clan?: ClanId;
  krug: number;
  pecata: number;
}

export type Signal =
  | SignalPravila
  | SignalSjednice
  /** Počela je nova faza vrha, ili je igrač izašao iz njega (`faza` null). */
  | { tip: 'vrh'; faza: FazaVrha | null }
  /** Obrađen je glasački listić. */
  | { tip: 'listic'; listica: number }
  /** Izborna noć je došla do kraja. */
  | { tip: 'izbori'; sta: 'gotovo' }
  /** Novi mandat je počeo; odmah poslije stiže `premjestaj` u Vareš. */
  | { tip: 'mandat'; mandat: number; koalicija: readonly Partner[] }
  | { tip: 'pecat'; vrijednost: number; tinta: boolean; izHrpe: boolean; triVerzije: boolean; papir: StanjePapira }
  | { tip: 'triVerzije'; faza: 'pocetak' | 'uspjeh' | 'propalo' }
  | { tip: 'tintaPuna' }
  | { tip: 'tintaUzeta'; pecata: number }
  | { tip: 'stranka'; stranka: StanjeStranke }
  | { tip: 'zaposlen'; salter: SalterId; broj: number; ukupno: number }
  | { tip: 'otvoren'; salter: SalterId; redni: number }
  | { tip: 'prag'; salter: SalterId; prag: number }
  | { tip: 'kupljeno'; id: NabavkaId }
  | { tip: 'kljuc'; ispunjen: boolean }
  /** Kupljena je stolica za Ostale. */
  | { tip: 'stolica' }
  | { tip: 'dogadjaj'; id: DogadjajId; faza: 'ponuda' | 'pocetak' | 'uspjeh' | 'propusten' | 'kraj'; nagradaKm?: number }
  | { tip: 'celnik'; faza: 'dolazak' | 'spreman' | 'dugme'; nagradaKm?: number }
  | { tip: 'uspjeh'; pecat: PecatUspjeha }
  | { tip: 'povratak'; sati: number; zarada: number; hrpa: number }
  | { tip: 'premjestaj'; mjesto: MjestoId }
  | { tip: 'stela'; grana: GranaId; korak: number }
  /** Akcija nije prošla (nema KM, tinta nije puna…): kratak zvuk i trzaj, bez poruke. */
  | { tip: 'odbijeno'; akcija: Akcija['tip'] };

export interface UlazJezgra {
  /** null = gost. */
  igrac: string | null;
  /** `Date.now`; u testovima lažan sat. */
  sada(): number;
}

/** `logic/jezgro.ts` izvozi `napraviJezgro(ulaz: UlazJezgra): Jezgro`. Bez DOM-a i three.js. */
export interface Jezgro {
  /** Isti objekat dok se ne promijeni; prikaz ga smije samo čitati. */
  readonly stanje: Stanje;
  readonly izracun: Izracun;
  /** Vrijeme je prošlo; jezgro ga samo dijeli na korake od 100 ms. */
  korak(dtMs: number): void;
  /** Vraća false ako akcija nije moguća. Izračun i stanje su odmah novi. */
  izvrsi(a: Akcija): boolean;
  /** Signali nastali prije prvog slušaoca (npr. `povratak`) stignu s prvim `korak`. */
  slusaj(f: (s: Signal) => void): () => void;
  /** Aplikacija je skrivena: sačuvaj i zapamti vrijeme. */
  pauza(): void;
  /** Aplikacija je opet vidljiva: obračunaj odsutnost. */
  nastavi(): void;
  /** Vraća false dok Karijera nije počela, pa nema šta sačuvati. */
  sacuvaj(): boolean;
  unisti(): void;
}

/* ───────────── Tekst (D · `tekst/index.ts`) ───────────── */

export interface TekstPapira {
  naslov: string;
  /** Jedan ili dva kratka reda ispod naslova. */
  podnaslov: string[];
  /** Npr. „Općina Vareš · Šalter 1“ (na jeziku papira). */
  zaglavlje: string;
  broj: string;
  /** Do 4 polja; vrijednost je pisana rukom. */
  polja: { ime: string; vrijednost: string }[];
  /** Rukom dopisana napomena ili ništa. */
  napomena?: string;
}

/* ───────────── 3D: raspored (mjere u decimetrima, malo uvećane) ───────────── */

/**
 * Koordinate kancelarije: x desno, y gore, −z od igrača prema hodniku. Ploča stola je y = 0.
 * Sto igrača je na x = 0; šalter broj n (1–8) je na x = n × `KORAK_SALTERA`.
 */
export const RASPORED = {
  KORAK_SALTERA: 14,
  /** Pregrada sa staklom. */
  PULT_Z: -4,
  /** Gdje stoji stranka ispred stakla (za sto igrača; za šalter n dodaj x). */
  STRANKA: [0, 0.45, -6.9] as const,
  POD_Y: -8,
  /** Zadnji zid hodnika i otvor prozora u njemu. */
  PROZOR: { z: -17, x0: -2.4, x1: 7.6, y0: 1.4, y1: 8.6 },
  /** Sve što je napolju stoji iza ove ravni. */
  NAPOLJU_Z: -18,
} as const;

/** Kvalitet prikaza: 2 = sve, 1 = manje sjena, 0 = bez pravih sjena i manja oštrina. */
export type Kvalitet = 0 | 1 | 2;

/**
 * Lik (C · `view/likovi/index.ts` izvozi `napraviLika(id: LikId, alat: Alat): Lik`).
 * Ishodište grupe: sredina tijela u visini pulta (y = 0), gleda prema +z. Glava je oko y = 4,3,
 * vrh glave do y = 6,2; tijelo ide do y = −5. Ruke ispred tijela leže na y ≈ 0, z ≈ 1,7.
 */
export interface Lik {
  readonly id: LikId;
  readonly grupa: THREE.Group;
  /** Disanje, treptanje, pogled, posao. */
  zivi(dt: number): void;
  signal(s: Signal): void;
  /** Tačka u koordinatama svijeta; null = gleda okolo. */
  gledaj(tacka: THREE.Vector3 | null): void;
  /** 0–1 (stranka: strpljenje; radnik: raspoloženje). */
  raspolozenje(v: number): void;
  /** Hod u mjestu; pomjera ga scena. */
  hoda(da: boolean): void;
  /** Radnik: 0 = spava, 1 = radi punom brzinom. */
  radi(tempo: number): void;
  /** `false` = lagani model za likove u redu i u daljini; na početku je `true`. Smije se zvati svaki kadar. */
  detalj(blizu: boolean): void;
  unisti(): void;
}

/** Pogled kroz prozor i svjetlo mjesta (C · `view/mjesta/index.ts`: `napraviMjesto(id, alat)`). */
export interface MjestoScena {
  readonly id: MjestoId;
  /** Već postavljena iza `NAPOLJU_Z`; scena je smije pomjerati po x zajedno s kamerom. */
  readonly grupa: THREE.Group;
  /** Mijenja se s dobom dana; scena ga čita svaki kadar. */
  readonly svjetlo: {
    sunce: THREE.Color;
    jacina: number;
    /** Odakle dolazi sunce (jedinični vektor od prostorije prema suncu). */
    smjer: THREE.Vector3;
    nebo: THREE.Color;
    tlo: THREE.Color;
    jacinaNeba: number;
    magla: THREE.Color;
  };
  /** Vrijeme napolju, 0–1: soba po njemu crta kapi na staklu, snijeg na dasci i zavjesu na vjetru. */
  readonly vrijeme: { kisa: number; snijeg: number; magla: number; vjetar: number };
  /** Sat 0–24 (vrijeme telefona). */
  doba(sat: number): void;
  /** Novo stanje (npr. sezona u Neumu poslije ponovnog otvaranja). Zove se često: mora biti jeftino. */
  primijeni(s: Stanje): void;
  /** Događaji koji se vide na ulici (npr. `kolona`). Scena prosljeđuje svaki signal. */
  signal(s: Signal): void;
  zivi(dt: number): void;
  unisti(): void;
}

/** Dolazak pred zgradu uprave (C · `view/mjesta/index.ts`: `napraviDolazak(id, alat)`). Crta ga scena. */
export interface Dolazak {
  readonly scena: THREE.Scene;
  readonly kamera: THREE.PerspectiveCamera;
  /** Oko 4 s. */
  readonly trajanje: number;
  /** Od 0 do `trajanje`, uvijek naprijed. */
  postavi(t: number): void;
  unisti(): void;
}

/** Reljef BiH s mjestima (C · `view/mjesta/index.ts`: `napraviMapu(alat)`). Crta ga scena umjesto kancelarije. */
export interface Mapa {
  readonly scena: THREE.Scene;
  readonly kamera: THREE.PerspectiveCamera;
  /** Završena mjesta svijetle, dostupna mame, ostala spavaju; `izabrano` se izdigne. */
  primijeni(k: Karijera, dostupna: readonly MjestoId[], ovdje: MjestoId, izabrano: MjestoId | null): void;
  /** CSS pikseli; mapa stane u dio koji okvir ne pokriva. */
  velicina(sirina: number, visina: number, rub: Rub): void;
  /** Tačka iznad makete, u CSS pikselima: tu okvir vješa natpis. */
  tacka(m: MjestoId): { x: number; y: number };
  pogodak(x: number, y: number): MjestoId | null;
  zivi(dt: number): void;
  unisti(): void;
}

/** Dio visine (px) koji gore i dolje pokriva okvir; scena centrira kadar u ostatku. */
export interface Rub {
  gore: number;
  dolje: number;
  /** Koliko px od dna je upravo sada potpuno neprozirno (mirna otvorena fascikla): tu scena ne mora crtati ništa. */
  pokriveno: number;
}

export type Pogodak =
  | { sta: 'papir' | 'tinta' | 'stranka' | 'celnik' }
  /** Samo na sjednici, odnosno na pregovorima. */
  | { sta: 'clan'; clan: ClanId }
  | { sta: 'lider'; lider: LiderId }
  | { sta: 'salter'; salter: SalterId }
  /** Predmet pravila na stolu (npr. ladica): `SalterApp` od toga napravi istoimenu akciju. */
  | { sta: 'pravilo'; mjesto: MjestoPravila; izbor: number }
  /** Samo dok je otvorena mapa. */
  | { sta: 'mjesto'; mjesto: MjestoId };
/** Za šta se tekst na ekranu može zakačiti. `pravilo-n` = n-ti dio predmeta pravila (ladica, sanduk, fascikla). */
export type TackaScene = 'otisak' | 'stranka' | SalterId | `pravilo-${number}`
  /** Iznad glave člana ili lidera, i sredina TV-a. Samo dok ta faza traje. */
  | `clan-${ClanId}` | `lider-${LiderId}` | 'tv';
export type Pogled = 'sto' | SalterId;

/** B · `view/scena.ts` izvozi `napraviScenu(platno: HTMLCanvasElement): Scena`. */
export interface Scena {
  /** Poslije svakog koraka i svake akcije (oko 10–20 puta u sekundi); mora biti jeftino. */
  primijeni(s: Stanje, i: Izracun): void;
  signal(s: Signal): void;
  /** Jedan kadar; `dt` u sekundama, najviše 0,05. */
  crtaj(dt: number): void;
  /**
   * Koliko kadrova u sekundi scena sada treba (plan §12, „Telefon se ne smije grijati“): 60 dok se nešto brzo
   * miče, 30 kad ljudi samo dišu. `SalterApp` toliko puta zove `crtaj`, a kad okvir pokrije scenu i rjeđe.
   */
  readonly tempo: number;
  /** Ima li šta da se vidi: kancelarija ili dolazak su spremni. Dotle je platno tamno. */
  readonly gotova: boolean;
  /** CSS pikseli platna. */
  velicina(sirina: number, visina: number, dpr: number, rub: Rub): void;
  /** Prevlačenje duž šaltera, u CSS pikselima od početka poteza. */
  prevuci(dx: number, faza: 'pocetak' | 'pomak' | 'kraj'): void;
  idiNa(p: Pogled): void;
  readonly pogled: Pogled;
  /** Šta je pod prstom (CSS pikseli platna). */
  pogodak(x: number, y: number): Pogodak | null;
  /** Gdje je nešto na ekranu, za tekst koji lebdi; null ako nije u kadru. */
  tacka(sta: TackaScene): { x: number; y: number } | null;
  /** Mapa umjesto kancelarije. Dok je otvorena, `pogodak` vraća samo `mjesto`. */
  mapa(otvorena: boolean, izabrano: MjestoId | null): void;
  /** Gdje je mjesto na mapi (CSS pikseli); null dok mapa nije otvorena. */
  tackaMjesta(m: MjestoId): { x: number; y: number } | null;
  /**
   * Napravi prostor te faze unaprijed, u komadima. Kad obećanje stigne, `primijeni` sa stanjem te faze mijenja
   * prostor u istom kadru. Smije se zvati rano i više puta. Ako stanje stigne bez pripreme (otvaranje igre
   * usred faze), scena ga napravi sama ispod mraka.
   */
  pripremi(faza: FazaVrha): Promise<void>;
  /** Lider kojeg igrač na pregovorima trenutno gleda i oni koje je izabrao. */
  izabrani(gleda: LiderId | null, lideri: readonly LiderId[]): void;
  /** Prikaži dolazak u mjesto; gotovo kad završi ili kad se pozove `preskoci`. */
  dolazak(mjesto: MjestoId): Promise<void>;
  preskoci(): void;
  statistika(): { pozivi: number; trouglovi: number; fps: number; kvalitet: Kvalitet };
  unisti(): void;
}

/* ───────────── Okvir i zvuk (D) ───────────── */

/** Šta u Albumu piše o nalogu: kad je zavedeno (ms), čeka internet ili traži noviju igru; null = ništa (gost). */
export type Zavedeno = number | 'ceka' | 'osvjezi' | null;

export interface UlazOkvira {
  izvrsi(a: Akcija): boolean;
  idiNa(p: Pogled): void;
  tacka: Scena['tacka'];
  mapa: Scena['mapa'];
  tackaMjesta: Scena['tackaMjesta'];
  pripremi: Scena['pripremi'];
  izabrani: Scena['izabrani'];
  /** Nazad na početnu launchera. */
  izlaz(): void;
}

/** `ui/okvir.ts` izvozi `napraviOkvir(korijen: HTMLElement, ulaz: UlazOkvira): Okvir`. Sav tekst i dugmad su DOM. */
export interface Okvir {
  primijeni(s: Stanje, i: Izracun): void;
  signal(s: Signal): void;
  /** Koliko trenutno pokriva gore i dolje. */
  rub(): Rub;
  /** Scena je promijenila pogled (npr. prevlačenjem). */
  pogled(p: Pogled): void;
  /** Kratka poruka koja nije iz igre, npr. da je spis stigao s drugog uređaja. */
  obavijesti(tekst: string): void;
  zavedeno(z: Zavedeno): void;
  velicina(): void;
  /** Dodirnuto je mjesto na mapi (null = prazno). */
  mjesto(m: MjestoId | null): void;
  /** Dodirnut je lider na pregovorima (null = prazno). */
  lider(l: LiderId | null): void;
  /** true dok je otvoren ekran preko cijele scene: tada dodir ne ide u scenu. */
  readonly pokriva: boolean;
  /** true dok je otvorena mapa: dodir tada bira mjesto. */
  readonly naMapi: boolean;
  unisti(): void;
}

/** `zvuk.ts` izvozi `napraviZvuk(o: { zvuk: boolean; vibracija: boolean }): Zvuk`. */
export interface Zvuk {
  /** Prvi dodir: preglednik tek tada pušta zvuk. */
  otkljucaj(): void;
  primijeni(s: Stanje, i: Izracun): void;
  signal(s: Signal): void;
  pauza(da: boolean): void;
  unisti(): void;
}
