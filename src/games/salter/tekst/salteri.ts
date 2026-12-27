import type { SalterId } from '../ugovor';

export interface TekstSaltera {
  ime: string;
  radnik: string;
  /** Za uski red u fascikli. */
  kratko: string;
  /** Papir koji se tu izdaje. */
  papir: string;
  opis: string;
  /** Dok još nije na redu za otvaranje. */
  zatvoren: string;
}

export const SALTERI_TEKST: Readonly<Record<SalterId, TekstSaltera>> = {
  pisarnica: {
    ime: 'Pisarnica', kratko: 'Pisarnica', radnik: 'Sabina', papir: 'ovjera kopije',
    opis: 'Jedina primljena preko konkursa. Konkurs se i danas prepričava.',
    zatvoren: 'Otvara se čim neko nađe ključ.',
  },
  maticni: {
    ime: 'Matični ured', kratko: 'Matični ured', radnik: 'tetka Ruža', papir: 'izvod iz matične knjige',
    opis: 'Zna kad ste rođeni bolje od Vas. I ko je na rođenje kasnio.',
    zatvoren: 'Knjige ima, stolice nema.',
  },
  prijemna: {
    ime: 'Prijemna kancelarija', kratko: 'Prijemna', radnik: 'amidžić Senad', papir: 'uvjerenje o svemu',
    opis: '„Samo da završim ovo.“ Šta je „ovo“, još se utvrđuje.',
    zatvoren: 'Trenutno ostava za metle.',
  },
  komunalni: {
    ime: 'Komunalni odsjek', kratko: 'Komunalni', radnik: 'kum Zoran', papir: 'dozvola za baštu',
    opis: 'Bašte mjeri lično, u podne, stolicu po stolicu.',
    zatvoren: 'Vrata traže ključ. Ključ traži domara.',
  },
  katastar: {
    ime: 'Katastar', kratko: 'Katastar', radnik: 'čika Pero', papir: 'kopija plana',
    opis: 'Parcele pamti po kruškama. Kruška je posječena, spor raste.',
    zatvoren: 'Arhiva je tu, samo bez šaltera.',
  },
  urbanizam: {
    ime: 'Urbanizam', kratko: 'Urbanizam', radnik: 'inženjer Adnan', papir: 'građevinska dozvola',
    opis: 'Na terenu. Na stolici je sako, i to redovno.',
    zatvoren: 'Čeka građevinsku dozvolu.',
  },
  nabavke: {
    ime: 'Javne nabavke', kratko: 'Nabavke', radnik: 'zet Dario', papir: 'tender',
    opis: 'Nabavio 400 heftalica. Klamerice su drugi tender.',
    zatvoren: 'Vrata su u nabavci.',
  },
  kabinet: {
    ime: 'Kabinet', kratko: 'Kabinet', radnik: 'sekretarica Mira', papir: 'prijem u Kabinetu',
    opis: 'Ovdje Vas primaju odmah. „Odmah“ je u četvrtak.',
    zatvoren: 'Fotelja čeka tender. Tender čeka fotelju.',
  },
};
