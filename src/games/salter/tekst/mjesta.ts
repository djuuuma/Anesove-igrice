import type { MjestoId } from '../ugovor';

export interface TekstMjesta {
  ime: string;
  uprava: string;
  /** Funkcija čelnika: „načelnik“ u općini, „gradonačelnik“ u gradu. */
  celnik: string;
  /** Jedna rečenica za dosje mjesta. */
  opis: string;
  /** Ime naredne stanice na otpremnici. */
  dalje: string;
}

export const MJESTA_TEKST: Readonly<Record<MjestoId, TekstMjesta>> = {
  vares: {
    ime: 'Vareš', uprava: 'Općina Vareš', celnik: 'načelnik', dalje: 'Visoko',
    opis: 'Podrum, jedna sijalica i jedan pečat. Sijalica je na revers.',
  },
  visoko: { ime: 'Visoko', uprava: 'Grad Visoko', celnik: 'gradonačelnik', dalje: 'Neum', opis: 'Iskopano je više nego što je zavedeno.' },
  neum: { ime: 'Neum', uprava: 'Općina Neum', celnik: 'načelnik', dalje: 'Trebinje', opis: 'Ljeti gužva, zimi jedna mačka. Mačka ima bolji ugovor.' },
  trebinje: { ime: 'Trebinje', uprava: 'Grad Trebinje', celnik: 'gradonačelnik', dalje: 'Banja Luka', opis: 'Ovdje i predmet mora odležati.' },
  'banja-luka': { ime: 'Banja Luka', uprava: 'Grad Banja Luka', celnik: 'gradonačelnik', dalje: 'Sarajevo', opis: 'Rijeka teče, a predmeti je prate u taktu.' },
  sarajevo: { ime: 'Sarajevo', uprava: 'Grad Sarajevo', celnik: 'gradonačelnik', dalje: 'Predsjedništvo', opis: 'Nadležni su svi, pa zato niko.' },
};
