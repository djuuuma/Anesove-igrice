import type { KodSposobnosti } from '../data/nadogradnje';
import { PROTIVNICI, lanac } from '../data/protivnici';
import { trebaZaToranj } from '../logic/napredak';
import { DODACI, type Dodaci, type Dodatak, type Tezina, type VrstaProtivnika, type VrstaTornja } from '../logic/types';
import { POPIS } from '../maps/popis';
import type { PraviloMape } from '../maps/types';

/** Gdje se toranj otključava (null = ima ga od početka). Mapa možda još nije u igri. */
export function gdjeSeOtkljucava(v: VrstaTornja, popis: readonly { id: string; naziv: string }[] = POPIS): string | null {
  const id = trebaZaToranj(v);
  if (!id) return null;
  const m = popis.find((x) => x.id === id);
  return m ? `Otključava se pobjedom na mapi ${m.naziv}` : 'Otključava se na novoj mapi koja uskoro stiže';
}

/** Ikonice okvira (smjer A „Sumrak na čaršiji“). */
/** Obrub pečata: krug sa zupcima. */
const ZUPCI = Array.from({ length: 48 }, (_, i) => { const a = (i * Math.PI) / 24, r = i % 2 ? 19.2 : 21.8; return `${(24 + Math.sin(a) * r).toFixed(1)} ${(24 - Math.cos(a) * r).toFixed(1)}`; }).join(' ');

export const IKONE = {
  km: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.2" fill="currentColor"/><circle cx="10" cy="10" r="5.6" fill="none" stroke="#2b1d14" stroke-width="1.4"/></svg>',
  fildzan: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12l-1.6 8.2a3 3 0 0 1-3 2.4H8.6a3 3 0 0 1-3-2.4z" fill="currentColor"/><path d="M5 18h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M8 3.4c0 1 1 1 1 2M11.4 3c0 1 1 1 1 2" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>',
  pauza: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.4" height="12" rx="1" fill="currentColor"/><rect x="11.6" y="4" width="3.4" height="12" rx="1" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  nazad: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  minus: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  razbijen: '<svg viewBox="0 0 80 64" aria-hidden="true"><path d="M12 14h24l-5 12 9 6-6 20h-4c-9 0-13-5-14.5-12z" fill="#f4e8d2"/><path d="m44 16 24 5-6.5 26c-2 7-8 10-15 8l-4-1 7-20-9-7z" fill="#e6d3b3"/><path d="M14.5 24h18M46 27l18 4" stroke="#b8743f" stroke-width="3" fill="none"/><path d="M8 58h30M46 60h26" stroke="#e0a160" stroke-width="3" stroke-linecap="round"/><path d="m38 10 2 5M43 7l-1 6" stroke="#e0a160" stroke-width="2" stroke-linecap="round"/></svg>',
  sam: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12.4a8 8 0 1 1-2.5-6.2M20 2.8v4.4h-4.4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 8.6v6.8l5.6-3.4z" fill="currentColor"/></svg>',
  /** Pečat za uspješan zadatak: fildžan u krugu sa zupcima. */
  pecat: `<svg viewBox="0 0 48 48" aria-hidden="true"><polygon points="${ZUPCI}" fill="currentColor"/><circle cx="24" cy="24" r="15.6" fill="none" stroke="#fff3d8" stroke-width="1.5"/><path d="M16 18.5h16l-1.7 9a5 5 0 0 1-5 4h-2.6a5 5 0 0 1-5-4z" fill="#fff3d8"/><path d="M18 34.5h12" stroke="#fff3d8" stroke-width="2" stroke-linecap="round"/></svg>`,
  brava: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="9" width="12" height="9" rx="2" fill="currentColor"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};

const ik = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
/** Dodaci protivnika: znak u najavi talasa i kratko objašnjenje kad se prvi put pojave. */
export const DODATAK: Record<Dodatak, { naziv: string; ikona: string; opis: string }> = {
  oprema: { naziv: 'u punoj opremi', ikona: '', opis: 'Čelični oklop je još jedan sloj: kad spadne, ispod je isti protivnik. Nagrada je dvostruka.' },
  civil: {
    naziv: 'u civilu', opis: 'Nevidljiv je kao SIPA: vide ga samo Golubar s „Golubijim okom“ i Harmonikaš s „Rasplakanima“.',
    ikona: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h20" stroke="currentColor" stroke-width="2"/><g fill="currentColor"><rect x="2" y="8" width="9" height="8" rx="3.6"/><rect x="13" y="8" width="9" height="8" rx="3.6"/></g></svg>',
  },
  termosica: {
    naziv: 's termosicom', opis: 'Zdravlje mu se stalno obnavlja. Vatra i papuča to prekidaju na 3 s.',
    ikona: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="8.5" y="2" width="7" height="4.4" rx="1.2"/><path d="M9 7.6h6l2 2.6V20a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9.8z"/></svg>',
  },
};
/** „Patrola u civilu i s termosicom“ */
export const saDodacima = (naziv: string, d: Dodaci) => [naziv, nabroj(DODACI.filter((k) => d[k]).map((k) => DODATAK[k].naziv))].filter(Boolean).join(' ');

/** Znak dodataka preko sličice protivnika, u najavi i u Priručniku; bez dodataka prazno. */
export function znakDodataka(d: Dodaci): string {
  const z = DODACI.filter((k) => d[k]).map((k) => DODATAK[k].ikona).join('');
  return z && `<i class="cc-n-znak">${z}</i>`;
}

/** „1 sloj“, „3 sloja“, „5 slojeva“ */
export const slojeva = (n: number) => `${n} ${n === 1 ? 'sloj' : n < 5 ? 'sloja' : 'slojeva'}`;

/** Sličice svih koji izađu iz protivnika, redom, sa strelicama; prazno kad ispod nema nikoga. */
export function nizSlojeva(vrsta: VrstaProtivnika, d: Dodaci, slika: (v: VrstaProtivnika, opis: string) => string): string {
  return lanac(vrsta, d).map((x) => `<span><i aria-hidden="true">→</i>${slika(x.vrsta, `${x.broj > 1 ? `${x.broj} × ` : ''}${PROTIVNICI[x.vrsta].naziv}`)}${x.broj > 1 ? `<b>${x.broj}</b>` : ''}</span>`).join('');
}

/** Šta tematski talas donosi, uz ime iz `data/talasi.ts`. */
export const OPIS_TEME: Record<string, string> = {
  Smjena: 'samo patrole, ali ih je mnogo',
  Roj: 'sve dolazi zrakom',
  'Tajna služba': 'svi su nevidljivi',
  Parada: 'redom po jedan od svake vrste',
};

/** Ikonice sposobnosti 4. koraka. */
export const IKONA_SPOSOBNOSTI: Record<KodSposobnosti, string> = {
  'kisa-cevapa': ik('<g fill="currentColor"><rect x="3.5" y="9" width="4.4" height="9" rx="2.2" transform="rotate(20 5.7 13.5)"/><rect x="10" y="3" width="4.4" height="9" rx="2.2" transform="rotate(20 12.2 7.5)"/><rect x="15.5" y="11" width="4.4" height="9" rx="2.2" transform="rotate(20 17.7 15.5)"/></g>'),
  'nana-ljuta': ik('<path d="M7.5 16.5 16.5 7.5" stroke-width="5"/><path d="m4 20 2.2-2.2M17.8 6.2 20 4"/><path d="M4 9a8 8 0 0 1 5-5M20 15a8 8 0 0 1-5 5"/>'),
  sofra: ik('<path d="M3 12h18M6 12l-1.5 7M18 12l1.5 7"/><path d="M7 9a5 3.4 0 0 1 10 0z" fill="currentColor"/>'),
  zima: ik('<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.5 4 12 6.5 14.5 4M9.5 20 12 17.5 14.5 20"/>'),
  poplava: ik('<path d="M2.5 9c2.4-2.6 4.7-2.6 7 0s4.7 2.6 7 0 4-2.2 5-1.2M2.5 15c2.4-2.6 4.7-2.6 7 0s4.7 2.6 7 0 4-2.2 5-1.2M4 20.5c2-1.6 4-1.6 6 0s4 1.6 6 0"/>'),
  jato: ik('<path d="M2.5 9.5c2.6-2 5-1.6 6 1.4 1-3 3.4-3.4 6-1.4M10.5 17c2.3-1.8 4.5-1.4 5.4 1.2.9-2.6 3-3 5.3-1.2M14.5 5c1.5-1.2 3-1 3.7.8.6-1.8 2-2 3.5-.8"/>'),
  pazar: ik('<circle cx="12" cy="12" r="9"/><path d="M8.5 8v8M8.5 12.5 12 8M10 11l2.5 5M14.5 16V8l1.7 4L18 8v8" stroke-width="1.7"/>'),
  kazan: ik('<path d="M4.5 10h15l-1.6 6.5a4 4 0 0 1-3.9 3H10a4 4 0 0 1-3.9-3z" fill="currentColor"/><path d="M3 10h18M6.5 10a5.5 5 0 0 1 11 0M12 2v2.5"/>'),
  sevdalinka: ik('<path d="M9 17V5l10-2v12"/><ellipse cx="6.4" cy="17.2" rx="2.7" ry="2.2" fill="currentColor"/><ellipse cx="16.4" cy="15.2" rx="2.7" ry="2.2" fill="currentColor"/><path d="M9 8.6l10-2"/>'),
  'sah-mat': ik('<path d="M12 2v5.4M9.6 4.3h4.8"/><path d="M7 20.5h10l-.9-4.6c2.6-1.5 3.7-4 2.6-5.8-1.2-2-4.7-1.9-6.7 1.1-2-3-5.5-3.1-6.7-1.1-1.1 1.8 0 4.3 2.6 5.8z" fill="currentColor"/>'),
  koncert: ik('<rect x="3" y="4" width="8" height="16" rx="1.6"/><circle cx="7" cy="8.2" r="1.5" fill="currentColor"/><circle cx="7" cy="14.6" r="2.7"/><path d="M14.5 9.5a4 4 0 0 1 0 5M17.6 7a8 8 0 0 1 0 10"/>'),
};

export const NAZIV_TEZINE: Record<Tezina, string> = { lako: 'Lako', srednje: 'Srednje', tesko: 'Teško' };

/** Pravila mapa: `kratko` na kartici mape, `opis` u Priručniku. */
export const PRAVILA_MAPA: Record<PraviloMape, { naziv: string; kratko: string; opis: string }> = {
  'dva-ulaza': { naziv: 'Dva ulaza', kratko: 'dva ulaza, jedan izlaz', opis: 'Policija dolazi s dvije strane, naizmjenično, a putevi se spoje prije izlaza. Boss uvijek ide dužim putem.' },
  rijeka: { naziv: 'Rijeka', kratko: 'put preko Miljacke, dva mosta', opis: 'Put prelazi rijeku mostovima. Na vodu toranj ne može, pa biraj obalu s koje domet pokriva i most.' },
  natkriveno: { naziv: 'Natkriveno', kratko: 'put prolazi ispod krova', opis: 'Ispod krova policiju na zemlji gađaju samo majstori bliži od 18 m, pa im nađi mjesto uz sam zid. Letjelice idu iznad krova i gađaju se kao i inače, a dugmad sposobnosti rade i unutra.' },
  racvanje: { naziv: 'Račvanje', kratko: 'put se račva i opet spoji', opis: 'Put se podijeli na dva kraka pa opet spoji, a policija ide naizmjenično jednim i drugim. Boss uvijek ide dužim krakom. Najvrednija su mjesta s kojih domet pokriva oba kraka.' },
  tijesno: { naziv: 'Malo mjesta', kratko: 'malo mjesta za majstore', opis: 'Vode i velikih zgrada ima mnogo, a slobodnog tla malo. Bolje je nekoliko jakih majstora nego mnogo slabih.' },
};

/** Pravila mape u jednom redu, za karticu. */
export const opisPravila = (pravila: readonly PraviloMape[]) => pravila.map((p) => PRAVILA_MAPA[p].kratko).join(' · ') || 'jedan put kroz staru čaršiju';

/** „a, b i c“ */
export const nabroj = (x: readonly string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} i ${x[x.length - 1]}` : x.join(''));

/** 4808 → „4.808“ (ne oslanja se na jezik preglednika). */
export const fmt = (n: number): string => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** „1 fildžan“, „25 fildžana“, „21 fildžan“ */
export const fildzanRijec = (n: number): string => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'fildžan' : 'fildžana'}`;

/** Uloga tornja u jednom redu (priručnik, plan §6). */
export const ULOGA_TORNJA: Record<VrstaTornja, string> = {
  cevabdzija: 'Osnovni bacač ćevapa. Udarac; gađa zemlju i zrak.',
  nana: 'Izbliza i jako, oklagijom. Udarac; samo zemlja.',
  golubar: 'Golubovi s Baščaršije, više meta odjednom. Udarac; zrak i zemlja.',
  sebilj: 'Voda i kontrola: usporava, ledi i vraća. Voda; zemlja (zrak od „Mlaza“).',
  suvenirnica: 'Zarada od turista na kraju svakog talasa. Ne napada.',
  kazandzija: 'Baca bakrene tacne koje prolaze kroz protivnike. Udarac; gađa zemlju i zrak.',
  harmonikas: 'Muzika koju čuju svi u krugu, i oni iza štita. Zvuk; zemlja i zrak.',
  sahisti: 'Iznose figure na put: ko naleti, i nevidljiv, primi udarac, a figura padne. Udarac; samo zemlja.',
};

/** Kratak opis protivnika (plan §5). */
export const OPIS_PROTIVNIKA: Record<VrstaProtivnika, string> = {
  parking: 'Mali, sav u žutom, s kockom „P“ na štapu. Dolazi u gomilama.',
  patrola: 'Uvijek dvojica u plavom: KS, FUP, RS, Brčko ili Granična. Oznake su različite, a snaga ista.',
  saobracajac: 'Sav u bijelom, s podignutom tablicom „STOP“.',
  sipa: 'Ljubičasti mantil i šešir, viri preko novina. Proziran je dok ga ne otkriješ.',
  dezurni: 'U narandžastom džemperu, s ogromnom termosicom na leđima. Pije kafu u hodu.',
  dron: 'Četiri plava obruča u zraku. Dolazi u roju.',
  specijalci: 'Dvojica u crnom ispod štitova, jednog sprijeda i jednog nad glavom.',
  sef: 'Krupan, u zelenom šinjelu sa zlatom i s hrpom papira.',
  pauk: 'Žuti šlep s kranom i odnesenim autom: spor i oklopljen.',
  marica: 'Bijeli policijski kombi.',
  helikopter: 'Plavi policijski helikopter.',
  komandir: '„Svi stoj!“ Boss u crvenom ogrtaču, s ogromnim megafonom.',
  kolona: 'Duga crna limuzina sa zlatnim ivicama i zastavama. Glavni boss.',
  dzip: 'Siva, četvrtasta pratnja Ministrove kolone.',
  'veliki-pauk': 'Boss Starog grada: narandžasti teški šlep s pravim paukom iznad platforme.',
};

/** Savjet kako ga srušiti. */
export const SAVJET_PROTIVNIKA: Record<VrstaProtivnika, string> = {
  parking: 'Lepeza ćevapa ili Nanin široki zamah ih brzo počiste.',
  patrola: 'Običan protivnik: svaki toranj ga može srušiti.',
  saobracajac: 'Udari ga jako odmah, jer poslije prvog pogotka trči brže.',
  sipa: 'Vide ga samo Golubar s „Golubijim okom“ i Harmonikaš s „Rasplakanima“, a oni ga otkriju i ostalim tornjevima u svom dometu. Na figure Šahista nalete i nevidljivi.',
  dezurni: 'Vatra (Ćevabdžija „Vrelo s roštilja“) i papuča prekidaju obnavljanje na 3 s.',
  dron: 'Gađaju ga Ćevabdžija, Golubar i Sebilj s „Mlazom“. Sebilj s „Prizemljeno“ ga odmah obori.',
  specijalci: 'Koristi vodu (Sebilj, duplo jače) ili vatru (Ćevabdžija „Žar“).',
  sef: 'Liječi sve oko sebe, pa ga sruši prvog (meta „Najjači“).',
  pauk: 'Oklop odbija slabe pogotke. Udaraj jako (Nana, tepsija, Golubarovo pismo i paket) ili mu skini oklop: „Mangalom“ ili Kazandžijinim čekićem.',
  marica: 'Usput izbacuje Patrole, pa je sruši što prije.',
  helikopter: 'Gađaju ga samo tornjevi koji gađaju zrak, dok ga Sebilj s „Prizemljeno“ ne spusti.',
  komandir: 'Rasporedi tornjeve duž puta, da ih ne omami sve odjednom. Sposobnosti (dugmad) mnogo pomažu.',
  kolona: 'Ako prođe, partija je gotova. Sačuvaj sposobnosti za nju.',
  dzip: 'Iz svakog izađu 2 Specijalca, pa pripremi vodu ili vatru.',
  'veliki-pauk': 'Svakih 15 s odnese najbliži toranj na parking. Dodirni znak „P“ i plati 150 KM, ili sačekaj kraj talasa. Ne drži sve jake majstore zajedno.',
};
