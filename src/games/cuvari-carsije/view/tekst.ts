import type { Tezina, VrstaProtivnika, VrstaTornja } from '../logic/types';
import type { PraviloMape } from '../maps/types';

/** Ikonice okvira (smjer A „Sumrak na čaršiji“). */
export const IKONE = {
  km: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.2" fill="currentColor"/><circle cx="10" cy="10" r="5.6" fill="none" stroke="#2b1d14" stroke-width="1.4"/></svg>',
  fildzan: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12l-1.6 8.2a3 3 0 0 1-3 2.4H8.6a3 3 0 0 1-3-2.4z" fill="currentColor"/><path d="M5 18h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M8 3.4c0 1 1 1 1 2M11.4 3c0 1 1 1 1 2" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>',
  pauza: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.4" height="12" rx="1" fill="currentColor"/><rect x="11.6" y="4" width="3.4" height="12" rx="1" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  nazad: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  brava: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="9" width="12" height="9" rx="2" fill="currentColor"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};

export const NAZIV_TEZINE: Record<Tezina, string> = { lako: 'Lako', srednje: 'Srednje', tesko: 'Teško' };

export const OPIS_PRAVILA: Record<PraviloMape, string> = {
  nema: 'jedan put kroz staru čaršiju',
  'dva-ulaza': 'dva ulaza, jedan izlaz',
  rijeka: 'put preko Miljacke, dva mosta',
};

/** Uloga tornja u jednom redu (priručnik, plan §6). */
export const ULOGA_TORNJA: Record<VrstaTornja, string> = {
  cevabdzija: 'Osnovni bacač ćevapa. Udarac; gađa zemlju i zrak.',
  nana: 'Izbliza i jako, oklagijom. Udarac; samo zemlja.',
  golubar: 'Golubovi s Baščaršije, više meta odjednom. Udarac; zrak i zemlja.',
  sebilj: 'Voda i kontrola: usporava, ledi i vraća. Voda; zemlja (zrak od „Mlaza“).',
  suvenirnica: 'Zarada od turista na kraju svakog talasa. Ne napada.',
};

/** Kratak opis protivnika (plan §5). */
export const OPIS_PROTIVNIKA: Record<VrstaProtivnika, string> = {
  parking: 'S blokom kazni. Dolazi u gomilama.',
  patrola: 'Dvojica policajaca: KS, FUP, RS, Brčko ili Granična. Uniforme su različite, a snaga ista.',
  saobracajac: 'S pištaljkom i palicom.',
  sipa: 'Sunčane naočale i jakna. Ne vidi se lako.',
  dezurni: 'Pije kafu iz termosice u hodu.',
  dron: 'Policijski dron, dolazi u roju.',
  specijalci: 'Sa štitovima i kacigama.',
  sef: 'S dokumentima pod rukom.',
  pauk: 'Šlep-služba: spor i oklopljen.',
  marica: 'Policijski kombi.',
  helikopter: 'Policijski helikopter.',
  komandir: '„Svi stoj!“ Boss s megafonom.',
  kolona: 'Crna limuzina s rotacijom. Glavni boss.',
  dzip: 'Pratnja Ministrove kolone.',
};

/** Savjet kako ga srušiti. */
export const SAVJET_PROTIVNIKA: Record<VrstaProtivnika, string> = {
  parking: 'Lepeza ćevapa ili Nanin široki zamah ih brzo počiste.',
  patrola: 'Običan protivnik: svaki toranj ga može srušiti.',
  saobracajac: 'Udari ga jako odmah, jer poslije prvog pogotka trči brže.',
  sipa: 'Vidi ga samo Golubar s „Golubijim okom“, a on ga otkrije i ostalim tornjevima u svom dometu.',
  dezurni: 'Vatra (Ćevabdžija „Vrelo s roštilja“) i papuča prekidaju obnavljanje na 3 s.',
  dron: 'Gađaju ga Ćevabdžija, Golubar i Sebilj s „Mlazom“. Sebilj s „Prizemljeno“ ga odmah obori.',
  specijalci: 'Koristi vodu (Sebilj, duplo jače) ili vatru (Ćevabdžija „Žar“).',
  sef: 'Liječi sve oko sebe, pa ga sruši prvog (meta „Najjači“).',
  pauk: 'Oklop odbija slabe pogotke. Udaraj jako (Nana, tepsija, Golubarovo pismo i paket) ili mu „Mangal“ istopi oklop.',
  marica: 'Usput izbacuje Patrole, pa je sruši što prije.',
  helikopter: 'Gađaju ga samo tornjevi koji gađaju zrak, dok ga Sebilj s „Prizemljeno“ ne spusti.',
  komandir: 'Rasporedi tornjeve duž puta, da ih ne omami sve odjednom. Sposobnosti (dugmad) mnogo pomažu.',
  kolona: 'Ako prođe, partija je gotova. Sačuvaj sposobnosti za nju.',
  dzip: 'Iz svakog izađu 2 Specijalca, pa pripremi vodu ili vatru.',
};
