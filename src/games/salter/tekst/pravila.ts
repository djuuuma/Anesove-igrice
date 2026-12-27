import type { MjestoPravila, NalazId, NivoId, OpcinaSarajevaId } from '../ugovor';
import { NALAZ } from '../data/nalazi';
import { countWord, type WordForms } from '../../../lib/rijeci';
import { mnozi } from './okvir';
import { SALTERI_TEKST } from './salteri';

/** Pravila mjesta (docs/plan-salter.md §5): jedna poruka prvi put, a dalje govori predmet. */

/** Objasni poznanik tog mjesta, kad igrač prvi put dođe. Najviše dva kratka reda. */
export const PRAVILO_UVOD: Readonly<Record<MjestoPravila, string>> = {
  visoko: 'Vi pečatirajte, mi kopamo. Kad nešto nađemo, birate jedno od troje.',
  neum: 'Ljeti Komunalni i Prijemna lete, zimi drijemaju. Zimi se jeftino zapošljava.',
  trebinje: 'Dio novca ide u ladicu. Što duže odleži, više vrijedi. Ali ne zauvijek.',
  'banja-luka': 'Pečat na udar motke vrijedi više i vuče šaltere. Ko drži prst, vozi se mirno.',
  sarajevo: 'Velik predmet! Riješite ga ili ga pošaljite dalje. Gore vrijedi više.',
};

export const ISKOP = {
  ponuda: 'Iskopano je nešto. Pogledajte.',
  vodic: 'Vodič: ponijeli smo i za Vas.',
  naslov: 'Uzmite jedno',
  ostalo: 'Ostalo ide u depo.',
} as const;

const ZAPOSLENIH: WordForms = ['zaposleni', 'zaposlena', 'zaposlenih'];

const NALAZ_IME: Readonly<Record<NalazId, { ime: string; rijec: string }>> = {
  kugla: { ime: 'Kamena kugla', rijec: 'Katastar tvrdi da je okrugla. Mjerenje je u toku.' },
  energija: { ime: 'Energija', rijec: 'Izmjerena je. Nije se znalo čime, ali jeste.' },
  turisti: { ime: 'Turisti', rijec: 'Došli su na sat vremena. Sad imaju radno vrijeme.' },
  ploca: { ime: 'Kamena ploča', rijec: 'Na njoj piše da fali prilog.' },
  tunel: { ime: 'Tunel', rijec: 'Vodi pravo u kadrovsku.' },
  kristal: { ime: 'Kristal', rijec: 'Stavljen je na računar. Računar i dalje pada, ali vedrije.' },
  majice: { ime: 'Majice', rijec: 'Prodate su prije nego što su iskopane.' },
  lopata: { ime: 'Bolja lopata', rijec: 'Kupljena preko tendera. Ipak kopa.' },
};

/** Inventarski broj na kartici. */
export const NALAZ_BROJ = (id: NalazId): string => `inv. br. ${100 + Object.keys(NALAZ_IME).indexOf(id) * 7}`;
export const nalazIme = (id: NalazId): string => NALAZ_IME[id].ime;
/** Kratka poruka kad se nalaz uzme. */
export const nalazRijec = (id: NalazId): string => NALAZ_IME[id].rijec;

/** Šta nalaz donosi, u jednom redu i iz istih podataka po kojima igra računa. */
export function nalazDaje(id: NalazId): string {
  const u = NALAZ[id];
  if (u.salter && u.prihod) return `${SALTERI_TEKST[u.salter].kratko} ${mnozi(u.prihod)}`;
  if (u.prihod) return `Svi šalteri ${mnozi(u.prihod)}`;
  if (u.pecat) return `Pečat ${mnozi(u.pecat)}`;
  if (u.tinta) return u.tinta === 2 ? 'Tinta se puni duplo brže' : `Tinta se puni ${mnozi(u.tinta)} brže`;
  if (u.cijena) return `Zaposleni ${Math.round((1 - u.cijena) * 100)}\u00a0% jeftiniji`;
  if (u.besplatnih) return `${u.besplatnih} ${countWord(u.besplatnih, ZAPOSLENIH)} besplatno u otvorenim šalterima`;
  if (u.sekundi) return `Odmah ${u.sekundi} s prihoda`;
  return `Do nalaza ${Math.round((1 - (u.kopanje ?? 1)) * 100)}\u00a0% manje pečata`;
}

export const SEZONA = {
  ljeto: { ime: 'Ljeto', stigla: 'Ljeto! Peškiri su na plaži od šest, vlasnici stižu do podne.', opis: 'Ljeto: Komunalni i Prijemna rade punom parom.' },
  zima: { ime: 'Zima', stigla: 'Zima. Plaža je prazna, a mačka ima sve ležaljke.', opis: 'Zima: Komunalni i Prijemna drijemaju, a novi ljudi su jeftiniji.' },
} as const;

/** Ispod broja na veslu: množilac se odnosi na šaltere, a koliko vrijedi pečat vidi se na pečatu. */
export const VESLO = 'šalteri';

export const LADICA = {
  otvori: 'Otvori ladicu',
  puni: 'puni se',
  zastarjela: 'zastarjelo',
} as const;

export const NIVO_IME: Readonly<Record<NivoId, string>> = { opcina: 'Općina', grad: 'Grad', kanton: 'Kanton', federacija: 'Federacija' };
/** „… ide u Kanton“, a s Federacije nazad odakle je i došao. */
export const NIVO_U: Readonly<Record<NivoId, string>> = { opcina: 'u Grad', grad: 'u Kanton', kanton: 'u Federaciju', federacija: 'nazad u općinu' };
export const OPCINA_IME: Readonly<Record<OpcinaSarajevaId, string>> = {
  'stari-grad': 'Stari Grad', centar: 'Centar', 'novo-sarajevo': 'Novo Sarajevo', 'novi-grad': 'Novi Grad',
};

export const NADLEZNOST = {
  rijesi: 'RIJEŠI',
  dalje: 'NISMO NADLEŽNI',
  zagubljen: 'Predmet se zagubio na stepenicama. Svi su ga vidjeli, niko ga nije primio.',
  vracen: 'Vratio se tamo odakle je krenuo. Općina ga je riješila za pet minuta.',
  put: 'Put predmeta',
} as const;

export const ODOZGO = {
  telefon: 'Neko odozgo',
  opis: 'završi jednu nabavku',
  slusa: 'Šta da završim?',
  marka: 'riješeno',
  odgovor: 'Ja Vas nisam zvao. A kombi je već pred vratima.',
} as const;
