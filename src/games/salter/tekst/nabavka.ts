import type { NabavkaId } from '../ugovor';

export interface TekstNabavke {
  ime: string;
  opis: string;
  /** Kako u katalogu piše efekat (brojke su iz docs/plan-salter.md §4). */
  efekat: string;
}

export const NABAVKA_TEKST: Readonly<Record<NabavkaId, TekstNabavke>> = {
  'gumeni-pecat': { ime: 'Novi gumeni pečat', opis: 'Stari je ostavljao samo uspomenu.', efekat: 'Pečat ×2' },
  jastucic: { ime: 'Jastučić koji nije suh', opis: 'Prethodni je zadnji put bio vlažan 2003.', efekat: 'Pečat ×2' },
  'drugi-printer': { ime: 'Drugi printer (radi)', opis: 'Prvi ostaje, da drugi ima s kim šutjeti.', efekat: 'Svi +25 %' },
  samomastilni: { ime: 'Samomastilni pečat', opis: 'Prvi u kancelariji koji nešto radi sam od sebe.', efekat: 'Pečat ×2' },
  stolice: { ime: 'Stolice s točkićima', opis: 'Do kolege za tri sekunde. Nazad niko ne žuri.', efekat: 'Svi +25 %' },
  'pecat-datum': { ime: 'Pečat s tačnim datumom', opis: 'Dosad je uvijek bio utorak.', efekat: 'Pečat ×2' },
  'uzmi-broj': { ime: 'Aparat „uzmi broj“', opis: 'Vi ste broj 847. Na redu je 12.', efekat: 'Svi +50 %' },
  'pecat-obje-ruke': { ime: 'Pečat u svakoj ruci', opis: 'Kafu Vam sada drži kolega.', efekat: 'Pečat ×2' },
  klima: { ime: 'Klima (uključena)', opis: 'Dosad je bila samo ugrađena. Promaja je u cijeni.', efekat: 'Svi +50 %' },
  'mesingani-pecat': { ime: 'Mesingani pečat', opis: 'Toliko težak da i odluka djeluje ozbiljno.', efekat: 'Pečat ×2' },
  skeniranje: { ime: 'Skeniranje isprintanog', opis: 'Skenira se ono što je isprintano iz skeniranog.', efekat: 'Svi +50 %' },
  'hidraulicni-pecat': { ime: 'Hidraulični pečat', opis: 'Dvije tone po centimetru uvjerenja.', efekat: 'Pečat ×2' },
  'nova-zgrada': { ime: 'Nova zgrada, stara fasada', opis: 'Iznutra staklo i mermer, spolja zaštićeni malter.', efekat: 'Svi ×2' },
  fondovi: { ime: 'Projekat iz fondova', opis: 'Tabla je veća od projekta. Tako je i planirano.', efekat: 'Svi ×2' },
  'e-uprava': { ime: 'E-uprava (kad proradi)', opis: 'Sve je na internetu. Internet predati u tri primjerka.', efekat: 'Svi ×2' },
};
