/**
 * Narodne i stare pjesme po zapisima iz javne zbirke Johna Chambersa (trillian.mit.edu/~jc/music/abc, ABC zapis,
 * decembar 2026). Riječi naših pjesama stoje pod notama u zbirci, a riječi ostalih su iz engleske Wikipedije.
 * Visina i početak svakog tona upoređeni su sa zapisom skriptom. Od zapisa odstupa samo ovo:
 * - dah je uzet od zadnjeg tona, osim gdje zapis već ima pauzu;
 * - `ton` pomjera cijelu pjesmu, a tempo je naš;
 * - „Šano dušo“: pjeva se gornji od dva zapisana glasa, a u dijelu „le le le“ jedan slog je kraći, jer zapis u tom taktu
 *   ima osminu viška;
 * - „Ajde Jano“: drugo „Ajde Jano“ počinje novim tonom, a zapis tu veže ton, iako ispod njega stoje nove riječi;
 * - „Kalinka“ i „Jingle Bells“ su samo refreni, a riječi „Kalinke“ i „Oči čornije“ podijelili smo po notama mi;
 * - akordi su iz zapisa, osim ponegdje u „Jingle Bells“ i „Šano dušo“.
 */
import { strofe, type Pjesma } from '../logic/pjesma';

const izvor = (porijeklo: string, rijeci = '') => `${porijeklo} Note: zbirka Johna Chambersa (trillian.mit.edu)${rijeci && `, riječi: engleska Wikipedija, „${rijeci}“`}.`;
const puta = (n: number, akordi: string) => Array.from({ length: n }, () => akordi).join(' ');

export const bembasa: Pjesma = {
  id: 'kad-ja-podjoh-na-bembasu',
  ime: 'Kad ja pođoh na Bembašu',
  zanr: 'nase',
  vrsta: 'sevdalinka iz Sarajeva',
  prica: 'Poveo bijelo janje, a sve su djevojke na kapiji. Samo njegove nema.',
  // doba je polovinka
  bpm: 66,
  takt: 3,
  taktovi: [3, 4, ...Array.from({ length: 10 }, () => 3)],
  ton: -5,
  stihovi: (() => {
    const prvi = '.5 C5 | .5 B4 | 1 A4 | 1 B4 | .5 C5 | .5 B4 | 1 A4 | 1 G4 | 1 - | .75 D5 | .25 E5 | 1 F5 | 1 A5 | .5 G5 | .5 F5 | 1 E5 | 1 -';
    const drugi = '.75 D5 | .25 E5 | 1 F5 G5 F5 E5 | 1 D5 | .75 C5 | .25 D5 | 1 E5 F5 E5 D5 | .75 C5 B4 A4 | .25 - | .75 B4 | .25 C5 | 1 D5 | 1 E5 | .5 C5 | .5 B4 | 1 A4 | 1 -';
    return strofe([prvi, drugi, drugi],
      ['Kad ja po-đoh na Bem-ba-šu, na Bem-ba-šu, na vo-du,', 'ja po-ve-doh bje-lo ja-nje, bje-lo ja-nje sa so-bom.', 'Ja po-ve-doh bje-lo ja-nje, bje-lo ja-nje sa so-bom.'],
      ['Sve dje-voj-ke Bem-ba-šan-ke na ka-pi-ji sta-ja-hu,', 'sa-mo mo-ja mi-la dra-ga na de-mir-li pen-dže-ru.', 'Sa-mo mo-ja mi-la dra-ga na de-mir-li pen-dže-ru.']);
  })(),
  akordi: puta(2, `Am:2 E7:1 Am:1 D7:1 G:2 Dm:3 G7:1 C:2 ${puta(2, 'Dm:2 G7:1 C:2 Am:1 E7:1 Dm:1 E7:2 Am:2')}`),
  izvor: izvor('Narodna iz Bosne.'),
};

const SANO = '.5 C5 | .5 C5 | 1 C5 | 1 C5 | .5 B4 | .5 Ab4 | 1 G4 Ab4 | 1 B4 C5 | .5 B4 | .5 Ab4 | 1 B4 | 1 Ab4 | 1 G4 | 1.4 G4 | .6 -';
export const sanoDuso: Pjesma = {
  id: 'sano-duso',
  ime: 'Šano dušo',
  zanr: 'nase',
  vrsta: 'narodna iz Srbije',
  prica: 'Moli je da otvori vrata, a nudi joj dukate.',
  bpm: 88,
  takt: 3,
  ton: 2,
  stihovi: strofe([
    SANO, SANO,
    '.5 A4 | .5 A4 | 1 A4 | 1 A4 | .5 A4 | .5 G4 | 1 A4 B4 | 1 C5 | .5 G4 | .5 A4 | 1 G4 | 1 F4 | 1 E4 | 1.4 E4 | .6 -',
    '.5 E4 | .5 F4 | 1 G4 | .5 F4 | .5 E4 | .5 D4 | .5 D4 | 2 A4 | .5 G4 | .5 A4 | 1 G4 | 1 F4 | 1 E4 | 1.4 E4 | .6 -',
    '.5 E4 | .5 F4 | 1 G4 | 1 F4 E4 | 1 D4 | 2 A4 | 1 G4 A4 | 1 G4 | 1 F4 | 1 E4 | 2 E4',
  ], [
    'Ša-no du-šo, Ša-no mo-ri, ot-vo-ri mi vra-ta,', 'Ša-no du-šo, Ša-no mo-ri, ot-vo-ri mi vra-ta.',
    'Ot-vo-ri mi, Ša-no, vra-ta, da ti dam du-ka-ta.', 'Oj, le le le le le le le, iz-go-re za te-be,', 'iz-go-re mi, Ša-no, sr-ce za te-be!',
  ]),
  akordi: 'Fm:3 G:3 Fm:3 C:3 Fm:3 G:3 Fm:3 C:3 F:6 G7:3 C:3 C:3 Dm:3 G7:3 C:3 C:3 Dm:3 G7:3 C:3',
  izvor: izvor('Narodna iz Srbije.'),
};

export const ajdeJano: Pjesma = {
  id: 'ajde-jano',
  ime: 'Ajde Jano',
  zanr: 'nase',
  vrsta: 'narodna iz Srbije',
  prica: 'Prodali bi i konja i kuću, samo da se igra.',
  // doba je osmina
  bpm: 216,
  takt: 7,
  ton: 7,
  stihovi: (() => {
    const prvi = '2 F4 | 1 E4 | 2 D4 E4 | 2 F4 | 2 F4 | 1 E4 | 2 E4 | 2 D4 | 3 D4 E4 D4 | 2.6 C4 | 1.4 - | 2 C4 | 1 G3 | 2 C4 | .7 C4 | 1.3 -';
    const drugi = '2 F4 | 1 G4 | 2 A4 | 2 A4 | 2 G4 | 1 F4 | 2 F4 E4 | 1 D4 | 1 - | 2 G4 | 1 F4 | 2 E4 | 2 D4 E4 | 7 F4:4 G4 F4 E4 | 11 D4 | 3 -';
    return strofe([prvi, drugi, drugi],
      ['Aj-de Ja-no, ko-lo da i-gra-mo, aj-de Ja-no,', 'aj-de Ja-no, aj-de du-šo, ko-lo da i-gra-mo.', 'Aj-de Ja-no, aj-de du-šo, ko-lo da i-gra-mo.'],
      ['Aj-de Ja-no, ko-nja da pro-da-mo, aj-de Ja-no,', 'aj-de Ja-no, aj-de du-šo, ko-nja da pro-da-mo.', 'Aj-de Ja-no, aj-de du-šo, ko-nja da pro-da-mo.']);
  })(),
  akordi: puta(2, `Dm:14 C:14 ${puta(2, 'F:7 Gm:3 Dm:4 Gm:7 Dm:21')}`),
  izvor: izvor('Narodna iz Srbije.'),
};

const ZVONCICI = '1 B4 | 1 B4 | 1.5 B4 | .5 - | 1 B4 | 1 B4 | 1.5 B4 | .5 - | 1 B4 | 1 D5 | 1.5 G4 | .5 A4 | 3.1 B4 | .9 -';
const SANKE = '1 C5 | 1 C5 | 1.5 C5 | .5 C5 | 1 C5 | 1 B4 | 1 B4 | .5 B4 | .5 B4';
export const jingleBells: Pjesma = {
  id: 'jingle-bells',
  ime: 'Jingle Bells',
  zanr: 'slavlje',
  vrsta: 'zimska iz Amerike',
  prica: 'Zvončići na saonicama. Pjeva se refren, jer dalje ionako niko ne zna.',
  bpm: 150,
  takt: 4,
  ton: -1,
  stihovi: strofe([ZVONCICI, `${SANKE} | 1 B4 | 1 A4 | 1 A4 | 1 B4 | 2 A4 | 1.1 D5 | .9 -`, ZVONCICI, `${SANKE} | 1 D5 | 1 D5 | 1 C5 | 1 A4 | 3 G4 | 1 -`], [
    'Jin-gle bells, jin-gle bells, jin-gle all the way!', 'Oh, what fun it is to ride in a one-horse o-pen sleigh, hey!',
    'Jin-gle bells, jin-gle bells, jin-gle all the way!', 'Oh, what fun it is to ride in a one-horse o-pen sleigh!',
  ]),
  akordi: 'G:16 C:4 G:4 A7:4 D7:4 G:16 C:4 G:4 D7:4 G:4',
  izvor: izvor('James Pierpont, 1857.', 'Jingle Bells'),
};

export const kalinka: Pjesma = {
  id: 'kalinka',
  ime: 'Kalinka',
  zanr: 'svijet',
  vrsta: 'ruska, 1860.',
  prica: 'Refren koji svi znaju, triput zaredom. Kalinka je crvena bobica.',
  bpm: 104,
  takt: 2,
  predtakt: 1,
  ton: 3,
  stihovi: strofe([
    '1 A4 | 1 G4 | .5 E4 | .5 F4 | 1 G4 | .5 E4 | .5 F4 | 1 G4 | .5 F4 | .5 E4 | .4 D4 | .6 -',
    '.5 A4 | .5 A4 | .75 G4 | .25 F4 | .5 E4 | .5 F4 | 1 G4 | .5 E4 | .5 F4 | 1 G4 | .5 F4 | .5 E4 | .4 D4 | .6 -',
  ], ...Array.from({ length: 3 }, () => ['Ka-lin-ka, ka-lin-ka, ka-lin-ka mo-ja!', 'V\u00a0sa-du ja-go-da ma-lin-ka, ma-lin-ka mo-ja!'])),
  akordi: puta(3, 'Dm:1 A7:6 Dm:2 A7:6 Dm:1'),
  izvor: izvor('Ivan Larionov, 1860.', 'Kalinka'),
};

export const ociCornije: Pjesma = {
  id: 'oci-cornije',
  ime: 'Oči čornije',
  zanr: 'svijet',
  vrsta: 'ruska romansa',
  prica: 'O crnim očima u koje se nije smjelo pogledati.',
  bpm: 120,
  takt: 3,
  predtakt: 2,
  ton: -1,
  stihovi: strofe([
    '1 G#4 | 1 A4 | 1.5 Bb4 | .5 A4 | 1 A4 | 1 - | 1 G#4 | 1 A4 | 1.5 Bb4 | .5 A4 | 1 A4 | 1 - | 1 A4 | 1 D5 | 1.5 D5 | .5 C#5 | 1 C#5 | 1 - | 1 E5 | 1 F5 | 1.5 E5 | .5 D5 | 1 D5 | 1 -',
    '1 D5 | 1 F5 | 1.5 F5 | .5 E5 | 1 Bb4 | 1 - | 1 F5 | 1 E5 | 1.5 E5 | .5 D5 | 1 A4 | 1 - | 1 G#4 | 1 A4 | 1.5 Bb4 | .5 A4 | 1 A4 | 1 - | 1 E4 | 1 F4 | 1.5 E4 | .5 D4 | 1 D4 | 1 -',
  ], ...Array.from({ length: 2 }, () => ['O-či čor-ny-je, o-či žgu-či-je, o-či strast-ny-je i pre-kras-ny-je,', 'kak lju-blju ja vas, kak bo-jus\' ja vas, znat\', u-vi-djel vas ja nje\u00a0v dob-ryj čas.'])),
  akordi: puta(2, 'Dm:2 A7:6 Dm:6 A7:6 Dm:6 Gm:6 Dm:6 A7:6 Dm:4'),
  izvor: izvor('Riječi: Jevgenij Grebjonka, 1843.', 'Dark Eyes'),
};
