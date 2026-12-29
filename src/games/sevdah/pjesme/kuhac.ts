/**
 * Narodne pjesme iz Bosne i Hercegovine koje je zapisao Franjo Š. Kuhač (1834–1911): „Južno-slovjenske narodne
 * popievke“, knjige II–IV, Zagreb 1879–1881. Zbirka je zbog starosti slobodna za korištenje.
 *
 * Note su prepisane sa slika stranica (archive.org, `junoslovjenskena00kuha`), ton po ton i doba po dobu. Od zapisa
 * odstupa samo ovo:
 * - dah na kraju stiha uzet je od zadnjeg tona, osim gdje zapis već ima pauzu, a kruna (duže držan ton) nije produžena;
 * - `ton` pomjera cijelu pjesmu u visinu glasa, a „Udaralo u tamburu đače“ je sporija od zapisanih 100;
 * - riječi su današnjim pravopisom (cvieta → cvijeta, djače → đače);
 * - akordi su svedeni iz Kuhačeve pratnje za klavir, a svira ih naš saz.
 */
import { strofe, type Pjesma } from '../logic/pjesma';

const GODINA = { II: 1879, III: 1880, IV: 1881 } as const;
const izvor = (knjiga: keyof typeof GODINA, broj: number) => `Zapisao Franjo Š. Kuhač: Južno-slovjenske narodne popievke, ${knjiga}. knjiga, Zagreb ${GODINA[knjiga]}, broj ${broj}.`;
const dvaput = (akordi: string, izmedju = '') => `${akordi} ${izmedju} ${akordi}`;

export const djevojcicaRuzu: Pjesma = {
  id: 'djevojcica-ruzu-brala',
  ime: 'Djevojčica ružu brala',
  vrsta: 'narodna iz Hercegovine',
  prica: 'Zaspala je berući ruže, a našao je momak iz Sarajeva.',
  bpm: 52,
  takt: 2,
  stihovi: strofe([
    '1 A4 | 1 C5 Bb4 | 1 Bb4 | 1 A4 | 1 A4 | 1 C5 Bb4 | 1 Bb4 | .6 A4 | .4 -',
    '1 A4 | 1 C5 A4 | 1 F4 | 1 G4 | 1.5 A4 G4 F4:4 | .5 -',
    '1 A4 | 1 C5 A4 | 1 F4 | 1 G4 | 1.6 G4 | .4 -',
  ], [
    'Dje-voj-či-ca ru-žu bra-la,',
    'te je za-spa-la,',
    'te je za-spa-la.',
  ], [
    'Tud\' na-la-zi mla-do mom-če',
    'iz Sa-ra-je-va,',
    'iz Sa-ra-je-va.',
  ]),
  akordi: dvaput('F:2 Bb:1 F:3 C7:1 F:4 C7:1 F:4 F:1 C7:1 C:2'),
  izvor: izvor('III', 844),
};

export const sarajevoRano: Pjesma = {
  id: 'sarajevo-rano-zatvoreno',
  ime: 'Sarajevo rano zatvoreno',
  vrsta: 'narodna iz Bosne',
  prica: 'Majka savjetuje sina: ne gledaj djevojkama rukave, nego hod i pogled.',
  bpm: 58,
  takt: 2,
  ton: 2,
  stihovi: strofe([
    '1.5 D4 | .5 D4 | 2 E4 F4 D4:2 | 1.6 A4 | .4 - | 3 G4:3 F4 E4 F4 | 1 D4 | 1 F4 G4 | 1 A4 F4 | 2 G4:3 F4 | 1.6 E4 | .4 -',
    '1.5 F4 | .5 F4 | 1 F4 | 1 D4 | .5 F4 | .5 G4 | .5 A4 | .5 F4 | 2 G4:3 F4 | 1.6 E4 | .4 -',
    '1 D4 | 1 D4 | 1 F4 | 1 A4 | 1.5 G4 | .5 F4 | 1 G4 F4 | 1 E4 D4 | 1 E4 | 1 E4',
  ], [
    'Sa-ra-je-vo ra-no za-tvo-re-no,',
    'Sa-ra-je-vo ra-no za-tvo-re-no,',
    'Sa-ra-je-vo ra-no za-tvo-re-no.',
  ]),
  akordi: 'Dm:2 A7:1 Dm:3 Gm:2 A7:1 Dm:3 A7:2 A:2 Dm:3 Bb:1 F:2 A7:2 A:2 Dm:4 C:2 Gm:1 A7:1 A:2',
  izvor: izvor('II', 764),
};

export const dvaCvijeta: Pjesma = {
  id: 'dva-cvijeta',
  ime: 'Dva su cvijeta',
  vrsta: 'narodna iz Travnika',
  prica: 'Zumbul i karanfil su momak i djevojka kojima ne daju da se uzmu.',
  bpm: 80,
  takt: 3,
  ton: 2,
  stihovi: strofe([
    '.75 A4 | .25 G4 | 1 F#4 | .5 F#4 | .5 - | 1 B4:3 A4 | 1 B4 | .5 G4 F#4 | .5 G4',
    '.5 B4 | .5 G4 | .5 E4 | .5 G4 | .5 A4 | .5 F#4 | .75 A4 | .25 G4 | 1 F#4 | .5 F#4 | .5 -',
    '1 B4:3 A4 | 1 B4 | .5 G4 F#4 | .5 G4 | .5 B4 | .5 G4 | .5 E4 F#4 | .5 G4 | 1 A4:3 G4 | 2 F#4 | 1 -',
  ], [
    'Dva su cvije-ta, dva su cvije-ta',
    'us-red Bo-sne ra-sla, dva su cvije-ta,',
    'zla-to mo-je, us-red Bo-sne ra-sla.',
  ], [
    'Zum-bul mom-če, zum-bul mom-če,',
    'ka-ran-fil dje-voj-če, zum-bul mom-če,',
    'zla-to mo-je, ka-ran-fil dje-voj-če.',
  ]),
  akordi: dvaput('D:3 B7:2 Em:2 A7:1 D:4 B7:2 Em:2 A7:2 D:3'),
  izvor: izvor('II', 729),
};

export const udaraloUTamburu: Pjesma = {
  id: 'udaralo-u-tamburu',
  ime: 'Udaralo u tamburu đače',
  vrsta: 'narodna iz Bosne',
  prica: 'Tambura je od suhog zlata, a žice su joj kose djevojačke.',
  bpm: 84,
  takt: 2,
  ton: 2,
  stihovi: strofe([
    '.5 E4 | .5 B4 | .5 B4 | .5 B4 | .5 B4 | .5 C5 | .5 B4 A4 | .5 G4 A4 | 1 B4:3 A4 | .5 G4 | .5 -',
    '.5 B4 | .5 A4 G4 | .5 A4 | .5 G4 F#4 | .5 G4 | .5 A4 | .5 G4 F#4 | .5 E4 F#4 | 1 G4 | .5 A4 | .5 -',
    '.5 B4 | .5 A4 G4 | .5 A4 | .5 G4 F#4 | .5 G4 | .5 A4 | .5 G4 F#4 | .5 E4 F#4 | 1 E4 | .5 E4 | .5 -',
  ], [
    'U-da-ra-lo u tam-bu-ru đa-če,',
    'u-da-ra-lo u tam-bu-ru đa-če,',
    'u-da-ra-lo u tam-bu-ru đa-če.',
  ], [
    'Tam-bu-ra mu od su-vo-ga zla-ta,',
    'tam-bu-ra mu od su-vo-ga zla-ta,',
    'tam-bu-ra mu od su-vo-ga zla-ta.',
  ]),
  akordi: dvaput('Em:7 B7:1 Em:3 Am:1 Em:1 B7:1 Em:4'),
  izvor: izvor('II', 619),
};

export const majkaMaru: Pjesma = {
  id: 'majka-maru-zvala',
  ime: 'Majka Maru preko gore zvala',
  vrsta: 'narodna iz Kreševa',
  prica: 'Majka je zove da bijeli platno, a njoj je Ivo zamutio vodu.',
  bpm: 48,
  takt: 2,
  predtakt: 1,
  stihovi: strofe([
    '.5 B4 | .5 A4 | 1 B4 | 1 D5 B4 | .75 A4 | .25 G4 | .5 A4 | .5 B4 | 1 A4 | .7 G4:4 E4:3 | .3 -',
    '.75 F#4 | .25 E4 | .5 F#4 | .5 A4 | 1 A4 | .7 G4:4 E4:3 | .3 -',
    '.5 B4 | .5 A4 G4 | .5 A4 | .5 E4 F#4 | .75 G4 | .25 A4 | .5 F#4 | .5 D4 | 1 E4:3 A4 | 1 E4 | 1 -',
  ], [
    'Maj-ka Ma-ru pre-ko go-re zva-la,',
    'pre-ko go-re zva-la,',
    'maj-ka Ma-ru pre-ko go-re zva-la.',
  ], [
    'Ma-ra joj se kroz de-vet od-zi-va,',
    'kroz de-vet od-zi-va,',
    'Ma-ra joj se kroz de-vet od-zi-va.',
  ]),
  akordi: dvaput('G:3 D:3 A7:1 D:2 A7:2 G:1 D:1 A7:1 D:1 A:3'),
  izvor: izvor('III', 830),
};

export const karaMustafa: Pjesma = {
  id: 'kara-mustafa',
  ime: 'Bolan mi leži Kara Mustafa',
  vrsta: 'narodna iz Bihaća',
  prica: 'Kraj bolesnog junaka sjedi vjerna ljuba i pita ko će jahati njegovog vranca.',
  bpm: 52,
  takt: 2,
  ton: -5,
  stihovi: strofe([
    '1 E5 | .5 E5 | .5 F5 | 1 E5 | 1 C5 | 1 D5 | .5 C5 | .5 B4 | 1 A4 | .6 G4 | .4 -',
    '1 C5 | .5 E5 | .5 C5 | 1.6 D5 | .4 - | 1 G5 | .5 E5 | .5 C5 | 1.6 D5 | .4 -',
    '1 E5 | .5 E5 | .5 F5 | 1 E5 | 1 C5 | 1 D5 | .5 C5 | .5 B4 | 1 A4 | .6 G4 | .4 -',
    '1 C5 | .5 E5 | .5 C5 | 1.6 D5 | .4 - | .5 G5 | .5 F5 | .5 E5 | .5 D5 | 1 C5 B4 | 1 D5 A4 | 2 A4',
  ], [
    'Bo-lan mi le-ži Ka-ra Mu-sta-fa,',
    'brej, đi-di, brej, brej, đi-di, brej,',
    'bo-lan mi le-ži Ka-ra Mu-sta-fa,',
    'brej, đi-di, brej, de-li Ka-ra Mu-sta-fa.',
  ]),
  akordi: 'Am:4 E7:2 Am:1 C:3 G:3 C:1 G:2 Am:4 E7:2 Am:1 C:3 G:3 E7:1 Am:.5 E7:1 Am:2.5',
  izvor: izvor('III', 864),
};

export const uOmera: Pjesma = {
  id: 'u-omera-vise-sarajeva',
  ime: 'U Omera više Sarajeva',
  vrsta: 'narodna iz Sarajeva',
  prica: 'Balada o Damjanovoj ljubi, najljepšoj u kolu. Još 1881. uz nju je pisalo: „Napjev je vrlo star.“',
  bpm: 60,
  takt: 4,
  stihovi: strofe([
    '1 E4 | 1 E4 | 4 B4:6 C#5:2 D5:6 C5 B4 | 1.6 A4 | .4 - | 1.5 D5 | .5 C5 | 1 B4 A4 | 1 G4 A4 | 2 B4:3 F#4 | 1.5 G4:2 E4 | .5 -',
    '1.5 D5 | .5 C5 | 1 B4 A4 | 1 G4 A4 | 2 B4:3 F#4 | 1.5 G4:2 E4 | .5 -',
    '1 D4 | 1 D4 | 1 F#4 | 1 A4 | 1 G4 | 1 F#4 | 1.5 E4 | .5 D#4 | 2 E4:3 A4 | 2 E4',
  ], [
    'U O-me-ra vi-še Sa-ra-je-va,',
    'vi-še Sa-ra-je-va,',
    'u O-me-ra vi-še Sa-ra-je-va.',
  ]),
  akordi: 'Em:4 D:6 G:2 B:2 Em:2 D:2 G:2 B:2 Em:2 D:3 B7:1 Em:1 B7:1 Em:1.5 B7:.5 Em:1.5 Am:.5 Em:2',
  izvor: izvor('IV', 1508),
};

export const jahorina: Pjesma = {
  id: 'kolika-je-jahorina',
  ime: 'Kolika je Jahorina planina',
  vrsta: 'sevdalinka iz Sarajeva',
  prica: 'Kroz planinu teče tiha voda, a uz nju sjede dva dilbera koji zanesu pamet. Napjev je onakav kako se pjevao prije 1880.',
  bpm: 40,
  takt: 2,
  ton: -2,
  stihovi: strofe([
    '.25 A4 | .25 A4 | .5 A4 | 1 C5 B4 | .5 D5 C5:3 | .5 B4 | .5 B4 | .25 A4 | .25 - | 1.5 C5 B4:2 | .5 C5 D5 | 1 D5 E5 C5 B4 | 1 C5 D5 B4 A4 | 1.7 B4 | .3 -',
    '.5 C5 D5 | .5 C5 B4 | .5 B4 | .25 A4 | .25 - | 1.5 C5 B4:2 | .5 C5 D5 | 1 D5 E5 C5 B4 | .5 D5 C5:3 | .5 C5 | 1.7 B4 | .3 -',
  ], [
    'Ko-li-ka je Ja-ho-ri-na pla-ni-na, zla-to!',
    'Zla-to l\'mo-je pla-ni-na, pla-ni-na!',
  ], [
    'Kroz nju te-če ti-ha vo-da ri-je-ka, zla-to!',
    'Zla-to l\'mo-je ri-je-ka, ri-je-ka!',
  ]),
  akordi: dvaput('Am:1.5 E:.5 Am:.5 E7:1 Am:1 E7:3 Am:.5 E:2 Am:1 E7:.5 Am:1 E7:2.5 Am:1 E:2'),
  izvor: izvor('III', 820),
};

export const kisaIde: Pjesma = {
  id: 'kisa-ide',
  ime: 'Kiša ide i pomalo snijega',
  vrsta: 'narodna iz Kozarca',
  prica: 'Dragi stoji pred vratima, po kiši i snijegu, i moli da mu otvori.',
  bpm: 42,
  takt: 3,
  predtakt: 1,
  taktovi: [3, 3, 2, 2, 2, 3, 3, 2, 2, 2],
  stihovi: strofe([
    '.5 A4 | .5 A4 | 1 D5 | 1 C5 B4 A4 B4 | .5 C5 | .5 B4 | 1 A4 B4 | 1 G4 | 1 -',
    '1.5 B4:2 D5 | .5 C5 | 1 A4 | 1 B4 | 2 D5:3 B4 | 1.75 C5:4 B4 A4 D5 | .25 - | .5 C5 B4 | .5 A4 | 1 A4 B4 | 1 G4 | 1 -',
    '1.5 B4:2 D5 | .5 C5 | 1 B4 | 1 C5 | 1.5 A4 | .5 A4',
  ], [
    'Ki-ša i-de, ne-no, ne-no,',
    'i po-ma-lo snije-ga, zla-to mo-je,',
    'i po-ma-lo snije-ga.',
  ]),
  akordi: 'D:3 D7:1 D:.5 G:4.5 D:1 G:3 Am:1 D7:2 D:.5 G:2.5 G7:1.5 C:.5 G:1 D7:1 D:2',
  izvor: izvor('III', 811),
};

export const nemaTakveLule: Pjesma = {
  id: 'nema-takve-lule',
  ime: 'Nema takve lule',
  vrsta: 'narodna iz Banje Luke',
  prica: 'Selim-beg ima lulu i bulu kakvih nema ni u cara, i to ga je koštalo glave.',
  bpm: 60,
  takt: 4,
  ton: -4,
  stihovi: strofe([
    '1.5 A4 | .5 G#4 | 1 A4 | 1 B4 | 2 C5 D5 C5 B4 | 1.6 B4 | .4 - | 1.5 A4 C5 B4 A4:6 | .5 G#4 | 1 A4 | 1 B4 | 2 C5 D5 C5 B4 | 1.6 B4 | .4 -',
    '1 E5 | 1 E5 D#5 E5 | 1 F#5 | 1 E5 | 1 D#5:3 C5 | .6 B4 | .4 -',
    '2/3 F#5 E5 | 1/3 D#5 | .5 D#5 | .5 B4 | 2 B4:4 C#5 D#5 | 2 E5:5 D#5 C5 B4 | 1 D5 | 1 C5 | 1.6 B4 | .4 -',
  ], [
    'Ne-ma ta-kve lu-le, ne-ma ta-kve bu-le,',
    'ne-ma ta-kve lu-le,',
    'ne-ma ta-kve bu-le u ca-ra.',
  ], [
    'Ko što i-ma lu-lu, ko što i-ma bu-lu,',
    'ko što i-ma lu-lu,',
    'ko što i-ma bu-lu Se-lim-beg.',
  ]),
  akordi: dvaput('Am:1.5 E:.5 Am:1 E:1 Am:2 E:2 Am:1.5 E:.5 Am:1 E:1 Am:2 E:2 Am:4 B7:4 B:2 Em:2 E7:1 Am:1 E:2'),
  izvor: izvor('III', 861),
};
