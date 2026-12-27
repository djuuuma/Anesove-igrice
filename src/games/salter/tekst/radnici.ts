import type { RadnikId } from '../ugovor';

/** Šta radnik kaže kad se kamera zaustavi na njegovom šalteru. Svi su izmišljeni. */
export const RADNICI_REPLIKE: Readonly<Record<RadnikId, readonly string[]>> = {
  sabina: [
    'Dobro jutro. Treći ste danas koji traži drugi šalter.',
    'Kopija je tačna. Original je sumnjiv.',
    'Ja sam ovdje preko konkursa. Da, pravog.',
    'Pročitala sam propis. Sama. Do kraja.',
    'Ako neko pita, na pauzi sam. Ako ne pita, isto.',
    'Heftalica je na lancu iz sentimentalnih razloga.',
  ],
  ruza: [
    'Rođeni ste u četvrtak. Padala je kiša.',
    'Ne treba mi lična. Znam ja čiji ste Vi.',
    'Izvod ne stariji od šest mjeseci. Da se datum rođenja ne bi predomislio.',
    'Sjedite, dijete. Pa Vama je tek pedeset i osam.',
    'Prezime ste pisali napamet, vidi se.',
    'Sve je u knjizi. Knjiga je u podrumu. Podrum je ovdje. Eto, stigli ste.',
  ],
  senad: [
    'Samo da završim ovo.',
    'Evo me, evo me. Još samo ovo.',
    'Vaš predmet je na vrhu hrpe. Hrpa je na dnu ormara.',
    'Primio sam Vaš zahtjev. Toplo sam ga primio.',
    'Uvjerenje o svemu? Treba mi samo malo širi obrazac.',
    'Ne znam, ali znam ko zna ko ne zna.',
  ],
  zoran: [
    'Bašta je tri sa četiri. Mjereno korakom, a korak je službeni.',
    'Teren je obavezan. U podne je najbolje osvijetljen.',
    'Suncobran je objekat čim se otvori.',
    'Metar je bio kratak, pa sam procijenio.',
    'Kum sam samo privatno. Službeno sam slučajnost.',
    'Dozvola važi do jeseni. Jesen određujemo mi.',
  ],
  pero: [
    'Do kruške je Vaše. Od kruške je sudski.',
    'Upisani ste na šesnaestinu oraha i cijelu sjenku.',
    'Taj potok je 1978. tekao s druge strane.',
    'Međa je tačna. Komšija je pomjeren.',
    'Plan je u razmjeri jedan prema otprilike.',
    'Kopija plana je gotova. Plan nije.',
  ],
  adnan: [
    '(Sako inženjera Adnana visi na stolici. Djeluje zauzeto.)',
    '„Vraćam se za 5 min. – A.“ Papirić je požutio.',
    '„Na terenu sam. Teren ima baštu. – A.“',
    'Vaša dozvola čeka moj potpis. Moj potpis čeka mene.',
    'Objekat je privremen. Kao i moj boravak ovdje.',
    '(Telefon zvoni. Sako se ne javlja.)',
  ],
  dario: [
    'Četiri stotine heftalica. Po komadu ispadne skoro džabe.',
    'Klamerice su drugi tender. Raspisat ćemo ga čim ih nađemo.',
    'Stigla je jedna ponuda. Bila je i najbolja i najgora.',
    'Rok isporuke je istekao, ali je isporučeno obavještenje.',
    'Tražili smo crvene registratore. Dobili smo mapu svijeta.',
    'Punac kaže da je sve po propisu. On ga je i kucao.',
  ],
  mira: [
    'U Kabinetu Vas primaju odmah. Odmah je u četvrtak.',
    'Upisala sam Vas. Olovkom.',
    'Sastanak je o tome kad će sastanak.',
    'Imate zakazano? Onda sačekajte one koji nemaju.',
    'Kafa je za goste. Vi ste stranka.',
    'Fotograf ide prvi, pa vrpca, pa govor. Redoslijed je propisan.',
  ],
};
