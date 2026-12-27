import { countWord, type WordForms } from '../../../lib/rijeci';
import { STELE_PO_PECATU } from '../data/opcine';
import { BEZ_STELA, STELE as KORACI_STELA, type Ucinci } from '../data/stele';
import type { GranaId, NabavkaId, NarodId, PecatUspjeha, UslovCrvenog } from '../ugovor';
import { NABAVKA_TEKST } from './nabavka';
import { SALTERI_TEKST } from './salteri';

/** Tekst ekrana koji nije vezan za jedan šalter, stranku ili događaj. */

export const SATIRA = {
  obrazac: 'Obrazac 0 · predaje se prije svih ostalih',
  naslov: 'IZJAVA',
  glavno: 'Ovo je satira. Ljudi i mjesta su stvarni, a događaji i izjave izmišljeni.',
  mjesto: 'ovdje udarite pečat',
} as const;

/** Sabina, prvi radni dan u Varešu (`Stanje.uputa` 0–4). Do dva kratka reda; prvu izjavu je igrač već ovjerio. */
export const UPUTA: readonly string[] = [
  'Lijep pečat! Sad isto to na papiru na stolu, par hiljada puta.',
  'Od taksi zaposlite još nekoga. Fascikla „Šalteri“, tu dolje.',
  'Jastučić je mokar! Dodirnite ga: dvanaest pečata vrijedi trostruko.',
  'U Nabavci ima bolji pečat. Ovaj je star kao ja, a mene su naslijedili.',
  'Kad olovka dođe do kraja lenjira, stiže premještaj. Mene niko nije pitao.',
];

export const NARODI_TEKST: Readonly<Record<NarodId, string>> = { bosnjaci: 'Bošnjaci', srbi: 'Srbi', hrvati: 'Hrvati', ostali: 'Ostali' };

export const KLJUC = {
  naslov: 'NACIONALNI KLJUČ',
  uvod: 'Kad vise sva četiri ključa, svi šalteri rade 20 % brže.',
  stolica: 'Za Ostale stolica nije predviđena. Može se predvidjeti.',
  stolicaDugme: 'Predvidi stolicu',
  nemaKljuca: 'Nema više ključeva. Otvorite još jedan šalter.',
  ispunjen: 'Sva četiri vise. Svi rade 20 % brže i svi su jednako nezadovoljni.',
  zatvori: 'Zatvori ormarić',
} as const;

export const STELE = {
  opis: 'Štela je kad se zna ko koga zna.',
  imate: (koliko: string) => `Imate ${koliko}`,
  kupi: 'okači za',
  visi: 'Već visi.',
  prvo: (ime: string) => `Prvo: ${ime}.`,
  vrati: 'Skini sve',
} as const;

/** Porodično stablo: imena slika. Šta koja donosi piše `stelaDaje`, iz istih podataka po kojima igra računa. */
export const GRANE_TEKST: Readonly<Record<GranaId, { ime: string; koraci: readonly string[] }>> = {
  rodbina: { ime: 'Rodbina', koraci: ['Rođak u pisarnici', 'Isti rođak, s brkovima', 'Kum u kantonu', 'Tetka u komisiji'] },
  ruka: { ime: 'Ruka', koraci: ['Čvršća ruka', 'Puna bočica', 'Obje ruke', 'Majstor pečata'] },
  kafa: { ime: 'Kafa', koraci: ['Termos', 'Strpljive stranke', 'Pita za komisiju', 'Produžena pauza'] },
  papirologija: { ime: 'Papiri', koraci: ['Zaboravljena olovka', 'Naslijeđen printer', 'Noćni čuvar', 'Prenosivi arhiv'] },
};

const PECATA: WordForms = ['pečat', 'pečata', 'pečata'];
const decimalno = (v: number): string => String(Math.round(v * 100) / 100).replace('.', ',');
const posto = (v: number): string => `${Math.round(v * 100)} %`;
/** Množilac kako ga igrač čita: „+25 %“, a od duplog naviše „×2“. */
export const mnozi = (v: number): string => (v >= 1.5 ? `×${decimalno(v)}` : `+${posto(v - 1)}`);

const UCINAK: Readonly<{ [K in keyof Ucinci]: (u: Ucinci) => string }> = {
  salteri: (u) => `Svi šalteri ${mnozi(u.salteri)}`,
  tintaPecata: (u) => `Tinta za ${u.tintaPecata} ${countWord(u.tintaPecata, PECATA)} umjesto ${BEZ_STELA.tintaPecata}`,
  drzanje: (u) => `Držanje daje ${decimalno(u.drzanje)} ${countWord(Math.floor(u.drzanje), PECATA)} u sekundi`,
  pecat: (u) => `Pečat vrijedi ${mnozi(u.pecat)}`,
  cesce: (u) => `Događaji su ${posto(u.cesce - 1)} češći`,
  nagrade: (u) => `Nagrade događaja ${mnozi(u.nagrade)}`,
  drugaPonuda: () => 'Propustite ponudu? Stiže druga',
  kafa: (u) => `Kafa daje ×${decimalno(u.kafa)} umjesto ×${decimalno(BEZ_STELA.kafa)}`,
  uPisarnici: (u) => `Počinjete s +${u.uPisarnici} u Pisarnici`,
  uPrvaTri: (u) => `Počinjete s +${u.uPrvaTri} u prva tri šaltera`,
  besplatanPrinter: () => 'Prvi printer je besplatan',
  pozadina: (u) => `Dok Vas nema, radi se ${posto(u.pozadina)} umjesto ${posto(BEZ_STELA.pozadina)}`,
};

/** Šta donosi baš taj korak, u jednom redu. */
export function stelaDaje(g: GranaId, korak: number): string {
  const u: Ucinci = { ...BEZ_STELA };
  KORACI_STELA[g][korak]?.(u);
  const daje = (Object.keys(UCINAK) as (keyof Ucinci)[]).filter((k) => u[k] !== BEZ_STELA[k]).map((k) => UCINAK[k](u));
  return daje.map((t, n) => (n ? t[0]!.toLowerCase() + t.slice(1) : t)).join(', a ');
}

export const PECATI_USPJEHA: Readonly<Record<PecatUspjeha, { ime: string; nema: string; stele: number }>> = {
  zeleni: { ime: 'Zeleni', nema: 'cilj čeka', stele: STELE_PO_PECATU.zeleni },
  plavi: { ime: 'Plavi', nema: 'rok je prošao', stele: STELE_PO_PECATU.plavi },
  crveni: { ime: 'Crveni', nema: 'nije ovaj put', stele: STELE_PO_PECATU.crveni },
};

const BEZ: Partial<Readonly<Record<NabavkaId, string>>> = { 'drugi-printer': 'drugog printera', klima: 'klime', fondovi: 'projekta iz fondova' };

const ZAPOSLENIH: WordForms = ['zaposleni', 'zaposlena', 'zaposlenih'];

/** Zadatak Crvenog pečata, onako kako piše u dosjeu i na otpremnici. */
export function zadatakCrvenog(u: UslovCrvenog): string {
  if (u.tip === 'kljuc') return 'nacionalni ključ ispunjen';
  if (u.tip === 'zaposlenih') return `${SALTERI_TEKST[u.salter].ime}: ${u.broj} ${countWord(u.broj, ZAPOSLENIH)}`;
  return `cilj bez ${BEZ[u.id] ?? `„${NABAVKA_TEKST[u.id].ime}“`}`;
}

export const CRVENI_UPOZORENJE = {
  dugme: 'svejedno?',
  traka: 'S ovim nema Crvenog pečata. Ako Vam je svejedno, još jednom.',
} as const;

/** Natpis na lancu ispod table. */
export const NATPIS = {
  radi: 'RADIMO',
  kraj: 'Kraj radnog vremena',
  zatvoreno: 'NE RADIMO',
  sutra: 'Dođite sutra. Ne prerano.',
} as const;

export const KRAJ = {
  naslov: 'RJEŠENJE',
  tekst: (dalje: string) => `Imenovani se premješta: ${dalje}. Uprava ga se odriče u tri primjerka.`,
  stele: 'Štele',
  obrazlozenje: (pecata: string, ljudi: string, vrijeme: string) => `Obrazloženje: ${pecata} pečata, ${ljudi}, ${vrijeme} za stolom.`,
  /** Sarajevo je zadnje: dalje se ide tek na izbore. */
  zadnje: 'Imenovani je prošao sve nadležnosti. Dalje se više ne premješta, nego bira.',
  dugme: 'Na kartu',
} as const;

const SATI = ['', 'jedan sat', 'dva sata', 'tri sata', 'četiri sata', 'pet sati', 'šest sati', 'sedam sati', 'osam sati'] as const;
const PAUZA = ['', 'pola sata', 'sat i po', 'dva i po', 'tri i po', 'četiri i po', 'pet i po', 'šest i po', 'sedam i po'] as const;

/** Tetka Ruža podnosi izvještaj o tome šta se radilo dok igrača nije bilo. */
export function izvjestajRuze(sati: number): string {
  if (sati < 1) return 'Niste ni otišli, a već ste se vratili. Pauza nam je propala.';
  const n = Math.min(8, Math.floor(sati));
  const radili = `Radili smo ${SATI[n]!}. Od toga je ${PAUZA[n]!} bila pauza.`;
  return sati > 9 ? `${radili} Poslije osmog sata smo samo sjedili, a to se ne plaća.` : radili;
}

export const POVRATAK = {
  hrpa: 'Na stolu Vas čeka hrpa. Nisam je gledala.',
  potpis: 'Ruža',
  dugme: 'Na posao',
} as const;

export const KABINET = {
  dolazak: (ime: string) => `Stigao je ${ime}. Fotograf je stigao prvi.`,
  spreman: (celnik: string) => `${celnik[0]!.toUpperCase()}${celnik.slice(1)} je slobodan. To traje.`,
} as const;

/** Kratke trake ispod table. */
export const TRAKA = {
  triPocetak: 'Isti obrazac na tri jezika. Udarite sva tri!',
  triUspjeh: 'Sva tri su ista. Ovjereno ×5!',
  triPropalo: 'Jedan primjerak se izgubio. Bio je isti.',
  pecat: (ime: string, stele: number) => `${ime} pečat! Štele +${stele}`,
} as const;

/** Praznine u prikazu. */
export const PRAZNO = {
  nabavkaSve: 'Sve je nabavljeno. Komisija ne zna šta će sa sobom.',
} as const;
