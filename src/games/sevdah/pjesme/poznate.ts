/**
 * Poznate pjesme sa svih strana. Sve su narodne ili im je autorsko pravo davno isteklo, pa smiju u javnu igru; pjesme
 * današnjih autora ne smiju bez njihove dozvole.
 *
 * Note i riječi su prepisane iz notnih zapisa u člancima engleske Wikipedije (LilyPond u izvornom tekstu članka,
 * decembar 2026). Visina i početak svakog tona upoređeni su sa zapisom skriptom. Od zapisa odstupa samo ovo:
 * - dah je uzet od zadnjeg tona, osim gdje zapis već ima pauzu;
 * - `ton` pomjera cijelu pjesmu, a tempo je izabran da se stigne pjevati;
 * - akordi su iz zapisa kod „My Bonnie“ i „Frère Jacques“, a ostale smo dodali mi;
 * - „Korobuška“ i „Oda radosti“ u zapisu nemaju riječi, pa smo ih mi podijelili po notama (u „Korobuški“ je zato jedna
 *   četvrtina podijeljena na dva sloga);
 * - naša strofa u „Sretan rođendan“ je napisana ovdje, a pred drugi refren „La Cucaracha“ dodan je takt odmora.
 * U jednom slogu smije biti razmak koji se ne lomi („de a“).
 */
import { strofe, type Pjesma } from '../logic/pjesma';

const izvor = (porijeklo: string, clanak: string) => `${porijeklo} Note i riječi: engleska Wikipedija, „${clanak}“.`;
const puta = (n: number, akordi: string) => Array.from({ length: n }, () => akordi).join(' ');

export const rodjendan: Pjesma = {
  id: 'sretan-rodjendan',
  ime: 'Sretan rođendan',
  zanr: 'slavlje',
  vrsta: 'rođendanska',
  prica: 'Pjevaju je svi, a rijetko ko je pogodi. Prvo po naški, pa na engleskom.',
  bpm: 88,
  takt: 3,
  predtakt: 1,
  ton: 1,
  stihovi: strofe([
    '.75 D4 | .25 D4 | 1 E4 | 1 D4 | 1 G4 | 1.4 F#4 | .6 - | .75 D4 | .25 D4 | 1 E4 | 1 D4 | 1 A4 | 1.4 G4 | .6 -',
    '.75 D4 | .25 D4 | 1 D5 | 1 B4 | 1 G4 | 1 F#4 | .5 E4 | .5 - | .75 C5 | .25 C5 | 1 B4 | 1 G4 | 1 A4 | 1.4 G4 | .6 -',
  ],
  ['Sre-tan ro-đen-dan ti, sre-tan ro-đen-dan ti,', 'sre-tan ro-đen-dan, ra-jo, sre-tan ro-đen-dan ti!'],
  ['Hap-py birth-day to you, hap-py birth-day to you,', 'hap-py birth-day, my dear friend, hap-py birth-day to you!']),
  akordi: puta(2, 'G:4 D7:6 G:6 C:3 G:2 D7:1 G:2'),
  izvor: izvor('Napjev iz SAD-a, 1893.', 'Happy Birthday to You'),
};

export const auldLangSyne: Pjesma = {
  id: 'auld-lang-syne',
  ime: 'Auld Lang Syne',
  zanr: 'slavlje',
  vrsta: 'novogodišnja iz Škotske',
  prica: 'Pjeva se u ponoć, kad stara godina ode. Naslov znači „za davne dane“.',
  bpm: 84,
  takt: 4,
  predtakt: 1,
  ton: 2,
  stihovi: strofe([
    '1 C4 | 1.5 F4 | .5 F4 | 1 F4 | 1 A4 | 1.5 G4 | .5 F4 | .6 G4 | .4 - | 1 A4 | 1.5 F4 | .5 F4 | 1 A4 | 1 C5 | 2.3 D5 | .7 -',
    '1 D5 | 1.5 C5 | .5 A4 | 1 A4 | 1 F4 | 1.5 G4 | .5 F4 | .6 G4 | .4 - | 1 A4 | 2 F4:3 D4 | 2 D4 C4 | 2.3 F4 | .7 -',
    '1 D5 | 2 C5:3 A4 | 2 A4 F4 | 1.5 G4 | .5 F4 | .6 G4 | .4 - | 1 D5 | 2 C5:3 A4 | 2 A4 C5 | 2.3 D5 | .7 -',
    '1 D5 | 1.5 C5 | .5 A4 | 1 A4 | 1 F4 | 1.5 G4 | .5 F4 | .6 G4 | .4 - | 1 A4 | 2 F4:3 D4 | 2 D4 C4 | 3 F4',
  ], [
    'Should auld ac-quain-tance be for-got, and ne-ver brought to mind?',
    'Should auld ac-quain-tance be for-got, and auld lang syne?',
    'For auld lang syne, my jo, for auld lang syne,',
    'we\'ll tak\' a cup o\' kind-ness yet, for auld lang syne.',
  ]),
  akordi: 'F:5 C7:4 F:4 Bb:4 F:4 C7:4 Bb:2 C7:2 F:8 C7:4 F:4 Bb:4 F:4 C7:4 Bb:2 C7:2 F:3',
  izvor: izvor('Riječi: Robert Burns, 1788. Napjev je narodni.', 'Auld Lang Syne'),
};

export const odaRadosti: Pjesma = {
  id: 'oda-radosti',
  ime: 'Oda radosti',
  zanr: 'slavlje',
  vrsta: 'Beethoven, Deveta simfonija',
  prica: 'Danas je himna Evrope, a pjeva se na njemačkom.',
  bpm: 108,
  takt: 4,
  stihovi: strofe([
    '1 B4 | 1 B4 | 1 C5 | 1 D5 | 1 D5 | 1 C5 | 1 B4 | 1 A4 | 1 G4 | 1 G4 | 1 A4 | 1 B4 | 1.5 B4 | .5 A4 | 1.3 A4 | .7 -',
    '1 B4 | 1 B4 | 1 C5 | 1 D5 | 1 D5 | 1 C5 | 1 B4 | 1 A4 | 1 G4 | 1 G4 | 1 A4 | 1 B4 | 1.5 A4 | .5 G4 | 1.3 G4 | .7 -',
    '1 A4 | 1 A4 | 1 B4 | 1 G4 | 1 A4 | 1 B4 C5 | 1 B4 | 1 G4 | 1 A4 | 1 B4 C5 | 1 B4 | 1 A4 | 1 G4 | 1 A4 | .4 D4 | .6 -',
    '2 B4 | 1 B4 | 1 C5 | 1 D5 | 1 D5 | 1 C5 | 1 B4 | 1 A4 | 1 G4 | 1 G4 | 1 A4 | 1 B4 | 1.5 A4 | .5 G4 | 2 G4',
  ], [
    'Freu-de, schö-ner Göt-ter-fun-ken, Toch-ter aus E-ly-si-um,',
    'wir be-tre-ten feu-er-trun-ken, Himm-li-sche, dein Hei-lig-tum.',
    'Dei-ne Zau-ber bin-den wie-der, was die Mo-de streng ge-teilt,',
    'al-le Men-schen wer-den Brü-der, wo dein sanf-ter Flü-gel weilt.',
  ]),
  akordi: 'G:6 D7:2 G:4 D7:4 G:6 D7:2 G:4 D7:2 G:2 D7:2 G:2 D7:2 G:2 D7:2 G:1 D7:1 G:1 A7:1 D7:1 G:7 D7:2 G:4 D7:2 G:2',
  izvor: izvor('Ludwig van Beethoven, 1824, na riječi Friedricha Schillera.', 'Ode to Joy'),
};

const MATTINA = '.5 A3 | .5 D4 | .5 E4 | .5 F4 | 1.3 D4 | .7 - | .5 A3 | .5 D4 | .5 E4 | .5 F4 | 1.3 D4 | .7 -';
const CIAO = '.5 A3 | .5 D4 | .5 E4 | 1 F4 | .5 E4 | .5 D4 | 1 F4 | .5 E4 | .5 D4 | 1 A4 | 1 A4 | .5 A4';
const ALTO = '.5 A4 | .5 G4 | .5 A4 | .5 Bb4 | 1.3 Bb4 | .7 - | .5 Bb4 | .5 A4 | .5 G4 | .5 Bb4 | 1.3 A4 | .7 -';
const KRAJ = '1 E4 | 1 A4 | 1 F4 | 1 E4 | 1.7 D4 | .8 -';
export const bellaCiao: Pjesma = {
  id: 'bella-ciao',
  ime: 'Bella ciao',
  zanr: 'svijet',
  vrsta: 'narodna iz Italije',
  prica: 'Pjesma talijanskih partizana. Mlađi je znaju iz serije „La casa de papel“.',
  bpm: 116,
  takt: 4,
  predtakt: 1.5,
  ton: 5,
  stihovi: [
    ...strofe([MATTINA, CIAO, `${ALTO} | .5 A4 | .5 G4 | .5 F4 | ${KRAJ}`],
      ['U-na mat-ti-na mi son sve-glia-to,', 'o bel-la ciao, bel-la ciao, bel-la ciao, ciao, ciao!', 'U-na mat-ti-na mi son sve-glia-to e ho tro-va-to l\'in-va-sor.']),
    ...strofe([MATTINA, CIAO, `${ALTO} | 1 A4 G4 | .5 F4 | ${KRAJ}`],
      ['O par-ti-gia-no, por-ta-mi vi-a,', 'o bel-la ciao, bel-la ciao, bel-la ciao, ciao, ciao!', 'O par-ti-gia-no, por-ta-mi vi-a, che mi sen-to di mo-rir.']),
  ],
  akordi: puta(2, 'Dm:17.5 Gm:4 Dm:4 A7:4 Dm:2.5'),
  izvor: izvor('Narodna iz Italije.', 'Bella ciao'),
};

const REFREN = [
  '.5 C4 | .5 C4 | .5 C4 | 1 F4 | .5 A4 | .5 C4 | .5 C4 | .5 C4 | 1 F4 | 1.3 A4 | .7 - | .5 F4 | .5 F4 | .5 E4 | .5 E4 | .5 D4 | .5 D4 | .8 C4 | .7 -',
  '.5 C4 | .5 C4 | .5 C4 | 1 E4 | .5 G4 | .5 C4 | .5 C4 | .5 C4 | 1 E4 | 1.3 G4 | .7 - | .5 C5 | .5 D5 | .5 C5 | .5 Bb4 | .5 A4 | .5 G4 | 2.3 F4 | .7 -',
];
const refren = strofe(REFREN, ['La cu-ca-ra-cha, la cu-ca-ra-cha, ya no pue-de ca-mi-nar,', 'por-que no tie-ne, por-que le fal-ta las dos pa-ti-tas de\u00a0a-trás.']);
export const cucaracha: Pjesma = {
  id: 'la-cucaracha',
  ime: 'La Cucaracha',
  zanr: 'svijet',
  vrsta: 'narodna iz Meksika',
  prica: 'Bubašvaba više ne može hodati, jer joj fale dvije zadnje noge.',
  bpm: 126,
  takt: 3,
  predtakt: 1.5,
  ton: 2,
  stihovi: [
    ...refren,
    ...strofe([
      '.5 C4 | .5 C4 | .5 F4 | .5 F4 | .5 A4 | .5 A4 | 1 C5 | 1.3 A4 | .7 - | .5 C5 | .5 D5 | .5 C5 | .5 Bb4 | .5 A4 | .5 C5 | 1 Bb4 | 1.3 G4 | .7 -',
      '.5 C4 | .5 C4 | .5 E4 | .5 E4 | .5 G4 | .5 G4 | 1 Bb4 | 1.3 G4 | .7 - | .5 C5 | .5 D5 | .5 C5 | .5 Bb4 | .5 A4 | .5 G4 | 1 A4 | 2 F4 | 1.5 -',
    ], ['Di-cen que la cu-ca-ra-cha es un a-ni-mal pe-que-ño,', 'y cuan-do\u00a0en-tr\'en u-na ca-sa, se tie-ne que que-dar due-ño.']),
    ...refren,
  ],
  akordi: 'F:10.5 C7:12 F:12 C7:12 F:15 C7:12 F:3',
  izvor: izvor('Narodna iz Meksika.', 'La Cucaracha'),
};

export const myBonnie: Pjesma = {
  id: 'my-bonnie',
  ime: 'My Bonnie',
  zanr: 'svijet',
  vrsta: 'narodna iz Škotske',
  prica: 'Draga je preko okeana, a more nikako da je vrati.',
  bpm: 160,
  takt: 3,
  predtakt: 1,
  ton: 4,
  stihovi: strofe([
    '1 D4 | 1 B4 | 1 A4 | 1 G4 | 1 A4 | 1 G4 | 1 E4 | 1 D4 | 3.1 B3 | .9 - | 1 D4 | 1 B4 | 1 A4 | 1 G4 | 1 G4 | 1 F#4 | 1 G4 | 4.1 A4 | .9 -',
    '1 D4 | 1 B4 | 1 A4 | 1 G4 | 1 A4 | 1 G4 | 1 E4 | 1 D4 | 3.1 B3 | .9 - | 1 D4 | 1 E4 | 1 A4 | 1 G4 | 1 F#4 | 1 E4 | 1 F#4 | 5 G4 | 1 -',
    '3 D4 | 3 G4 | 3 E4 | 2.1 A4 | .9 - | 1 F#4 | 1 F#4 | 1 F#4 | 1 F#4 | 1 E4 | 1 F#4 | 2 G4 | 1 A4 | 2.1 B4 | .9 -',
    '3 D4 | 3 G4 | 3 E4 | 2.1 A4 | .9 - | 1 F#4 | 1 F#4 | 1 F#4 | 1 F#4 | 1 E4 | 1 F#4 | 6 G4',
  ], [
    'My Bon-nie lies o-ver the o-cean, my Bon-nie lies o-ver the sea,',
    'my Bon-nie lies o-ver the o-cean, oh, bring back my Bon-nie to me.',
    'Bring back, bring back, bring back my Bon-nie to me, to me.',
    'Bring back, bring back, bring back my Bon-nie to me.',
  ]),
  akordi: `G:4 C:3 G:9 A7:3 D7:6 G:3 C:3 G:6 C:3 D7:3 G:6 ${puta(2, 'G:3 G7:3 C:3 A7:3 D7:6 G:6')}`,
  izvor: izvor('Narodna iz Škotske.', 'My Bonnie Lies over the Ocean'),
};

const ROBA = '1.5 B4 | .5 C5 | 1 D5 | 1 E5 | 1 C5 | 1 A4 | 1.3 A4 | .7 -';
const DUSA = `1.5 F5 | .5 G5 | 1 A5 | .5 G5 | .5 F5 | 1.5 E5 | .5 F5 | 1 E5 | 1 D5 C5 | ${ROBA}`;
export const korobuska: Pjesma = {
  id: 'korobuska',
  ime: 'Korobuška',
  zanr: 'svijet',
  vrsta: 'narodna iz Rusije',
  prica: 'Melodija iz Tetrisa. Prodavac nudi svilu i kadifu, ali bi radije poljubac.',
  bpm: 100,
  takt: 4,
  ton: -4,
  stihovi: [
    ...strofe([`1.5 E4 | .5 G#4 | 1 B4 | .5 G#4 | .5 E4 | 1.5 A4 | .5 C5 | .5 E5 | .5 E5 | .5 D5 | .5 C5 | ${ROBA}`, DUSA, DUSA], [
      'Oj, pol-nym pol-na mo-ja ko-ro-buš-ka, jest\' i si-tec i par-ča.',
      'Po-ža-lej, du-ša zaz-no-buš-ka, mo-lo-dec-ko-go ple-ča.', 'Po-ža-lej, du-ša zaz-no-buš-ka, mo-lo-dec-ko-go ple-ča.',
    ]),
    ...strofe([`1.5 E4 | .5 G#4 | 1 B4 | 1 G#4 E4 | 1.5 A4 | .5 C5 | 1 E5 | .5 D5 | .5 C5 | ${ROBA}`, DUSA, DUSA], [
      'Vyj-du, vyj-du v\u00a0rož\' vy-so-ku-ju, tam do noč-ki po-go-žu.',
      'Kak za-vi-žu čer-no-o-ku-ju, vse to-va-ry raz-lo-žu.', 'Kak za-vi-žu čer-no-o-ku-ju, vse to-va-ry raz-lo-žu.',
    ]),
  ],
  akordi: puta(2, `E7:4 Am:4 E7:4 Am:4 ${puta(2, 'Dm:4 Am:4 E7:4 Am:4')}`),
  izvor: izvor('Narodna, na riječi Nikolaja Njekrasova iz 1861.', 'Korobeiniki'),
};

export const twinkle: Pjesma = {
  id: 'twinkle-twinkle',
  ime: 'Twinkle, Twinkle, Little Star',
  zanr: 'djeca',
  vrsta: 'uspavanka iz Engleske',
  prica: 'Kod nas je to „Blistaj, blistaj, zvijezdo mala“. Najlakša za početak.',
  bpm: 92,
  takt: 4,
  ton: 4,
  stihovi: strofe([
    '1 C4 | 1 C4 | 1 G4 | 1 G4 | 1 A4 | 1 A4 | 1.4 G4 | .6 -', '1 F4 | 1 F4 | 1 E4 | 1 E4 | 1 D4 | 1 D4 | 1.4 C4 | .6 -',
    '1 G4 | 1 G4 | 1 F4 | 1 F4 | 1 E4 | 1 E4 | 1.4 D4 | .6 -', '1 G4 | 1 G4 | 1 F4 | 1 F4 | 1 E4 | 1 E4 | 1.4 D4 | .6 -',
    '1 C4 | 1 C4 | 1 G4 | 1 G4 | 1 A4 | 1 A4 | 1.4 G4 | .6 -', '1 F4 | 1 F4 | 1 E4 | 1 E4 | 1 D4 | 1 D4 | 2 C4',
  ], [
    'Twin-kle, twin-kle, lit-tle star,', 'how I won-der what you are!', 'Up a-bove the world so high,',
    'like a dia-mond in the sky.', 'Twin-kle, twin-kle, lit-tle star,', 'how I won-der what you are!',
  ]),
  akordi: 'C:4 F:2 C:2 F:2 C:2 G7:2 C:4 F:2 C:2 G7:2 C:2 F:2 C:2 G7:2 C:4 F:2 C:2 F:2 C:2 G7:2 C:2',
  izvor: izvor('Riječi: Jane Taylor, 1806. Napjev je iz Francuske.', 'Twinkle, Twinkle, Little Star'),
};

export const frereJacques: Pjesma = {
  id: 'frere-jacques',
  ime: 'Frère Jacques',
  zanr: 'djeca',
  vrsta: 'dječija iz Francuske',
  prica: 'Kod nas je znaju kao „Bratec Martin“. Prvo na francuskom, pa na engleskom.',
  bpm: 96,
  takt: 4,
  ton: 2,
  stihovi: strofe([
    '1 F4 | 1 G4 | 1 A4 | 1 F4 | 1 F4 | 1 G4 | 1 A4 | .6 F4 | .4 - | 1 A4 | 1 Bb4 | 1.4 C5 | .6 - | 1 A4 | 1 Bb4 | 1.4 C5 | .6 -',
    '.5 C5 | .5 D5 | .5 C5 | .5 Bb4 | 1 A4 | 1 F4 | .5 C5 | .5 D5 | .5 C5 | .5 Bb4 | 1 A4 | .6 F4 | .4 - | 1 F4 | 1 C4 | 1.4 F4 | .6 - | 1 F4 | 1 C4 | 1.4 F4 | .6 -',
  ],
  ['Frè-re Jac-ques, Frè-re Jac-ques, dor-mez-vous? Dor-mez-vous?', 'Son-nez les ma-ti-nes! Son-nez les ma-ti-nes! Din, din, don. Din, din, don.'],
  ['Are you sleep-ing? Are you sleep-ing? Bro-ther John, Bro-ther John,', 'morn-ing bells are ring-ing! Morn-ing bells are ring-ing! Ding, dang, dong. Ding, dang, dong.']),
  akordi: puta(16, 'F:1 C7:1 F:2'),
  izvor: izvor('Narodna iz Francuske.', 'Frère Jacques'),
};

export const rowYourBoat: Pjesma = {
  id: 'row-your-boat',
  ime: 'Row, Row, Row Your Boat',
  zanr: 'djeca',
  vrsta: 'dječija iz Amerike',
  prica: 'Veslaj polako niz potok, jer život je samo san.',
  bpm: 220,
  takt: 6,
  ton: 3,
  stihovi: strofe([
    '3 C4 | 3 C4 | 2 C4 | 1 D4 | 3 E4 | 2 E4 | 1 D4 | 2 E4 | 1 F4 | 4.4 G4 | 1.6 -',
    '1 C5 | 1 C5 | 1 C5 | 1 G4 | 1 G4 | 1 G4 | 1 E4 | 1 E4 | 1 E4 | 1 C4 | 1 C4 | 1 C4 | 2 G4 | 1 F4 | 2 E4 | 1 D4 | 4.4 C4 | 1.6 -',
  ], ...Array.from({ length: 2 }, () => ['Row, row, row your boat gent-ly down the stream,', 'mer-ri-ly, mer-ri-ly, mer-ri-ly, mer-ri-ly, life is but a dream!'])),
  akordi: puta(2, 'C:36 G7:6 C:6'),
  izvor: izvor('Dječija pjesma iz Amerike, 1852.', 'Row, Row, Row Your Boat'),
};
