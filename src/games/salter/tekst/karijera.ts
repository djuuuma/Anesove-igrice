import type { MjestoId } from '../ugovor';
import { kadJe } from './nalog';

/** Karta, putni nalog i poznanici (docs/plan-salter.md §5 i §8). Poznanici su izmišljeni. */

export interface TekstPoznanika {
  ime: string;
  /** Šta trajno donosi, jedna rečenica. */
  daje: string;
  /** Šta kaže kad krene s igračem. */
  rijec: string;
}

export const POZNANICI: Readonly<Record<MjestoId, TekstPoznanika>> = {
  vares: { ime: 'Sabina', daje: 'Svako mjesto počinje s troje u Pisarnici.', rijec: 'Spakovala sam heftalicu. Lanac ide s njom.' },
  visoko: { ime: 'Vodič', daje: 'U svakom mjestu jednom birate nalaz.', rijec: 'S lijeve strane vidite ured. Star je dvanaest hiljada papira.' },
  neum: { ime: 'Gazdarica apartmana', daje: 'Zaposleni su uvijek 10 % jeftiniji.', rijec: 'Popust je za porodicu. Svi ste mi sad porodica.' },
  trebinje: { ime: 'Podrumar', daje: 'U svakom mjestu jedna ladica odležava.', rijec: 'Dobar predmet se ne otvara mlad.' },
  'banja-luka': { ime: 'Dajakaš', daje: 'Zamah pečata raste do +80 %.', rijec: 'Sve je u ramenu. Rijeka se samo pravi važna.' },
  sarajevo: { ime: 'Neko odozgo', daje: 'Jednom u mjestu završi jednu nabavku.', rijec: 'Ja nisam bio ovdje. Ali sam završio.' },
};

export const KARTA = {
  naslov: 'KUDA DALJE',
  dodir: 'Dodirnite tablu na karti.',
  zatvoreno: (prije: string) => `Prvo ${prije}. Red je red.`,
  ovdje: 'Tu ste. Niste ni primijetili da ste stigli.',
  nazad: 'Moj sto',
  album: 'Album',
  otvori: 'Karta',
} as const;

export const NALOG = {
  naslov: 'PUTNI NALOG',
  broj: (n: number) => `br. ${n}/26 · dnevnica: jedna kafa`,
  zaradite: (iznos: string) => `Zaradite ${iznos} KM`,
  rok: (min: string) => `za najviše ${min}`,
  ostaje: 'KM i šalteri ostaju ovdje. Štele nosite sa sobom.',
  prekid: 'Ovdje još niste gotovi. Sve ovo počinje ispočetka.',
  put: 'Na put',
  ipak: 'Ipak na put',
  ponovo: 'Počni ponovo',
  odobreno: 'ODOBRENO',
  ide: 'S Vama ide',
} as const;

/** Album: ko je sve prošao kroz kancelariju. Ko još nije, od njega su ostali samo uglovi za sliku. */
export const ALBUM = {
  stranke: 'Stranke',
  celnici: 'Čelnici',
  lideri: 'Lideri',
  vrh: 'Vrh',
  prazno: 'čeka sliku',
  nastavak: 'Nastavak kad opet dođe.',
  kraj: 'Kraj priče. Predmet se zatvara, vrata ostaju otvorena.',
  nazad: 'Sve slike',
  sastanak: 'Sastanak lidera. Dogovoreno je da će se dogovoriti. Na sliku nisu stali.',
  sastanakPrazno: 'Sastanak lidera se dogovara. Zasad se dogovara i gdje će sjesti.',
  koalicija: 'Koalicija',
  /** Isto ispod sva tri člana Predsjedništva; slijeva nadesno po prezimenu. */
  clan: 'Predsjedništvo BiH',
  vrhIma: 'Sjednica je održana. Zapeta je na svom mjestu.',
  vrhPrazno: 'Sjednica Predsjedništva još nije zakazana.',
  prosli: 'Prošli mandat',
  sadasnji: 'Ovaj mandat',
  zavedeno: (kad: number) => `Zavedeno na nalog ${kadJe(kad)}`,
  ceka: 'Nije zavedeno, čeka internet',
  osvjezi: 'Nije zavedeno, osvježite aplikaciju',
} as const;

/** Kad se napredak na nalogu i igra raziđu usred rada. */
export const OBAVIJEST = {
  stigao: 'Spis je stigao s drugog uređaja.',
  osvjezi: 'Spis na nalogu je iz novije igre. Osvježite aplikaciju.',
} as const;
