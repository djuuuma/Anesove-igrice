/**
 * Podaci za reljef BiH, svedeni na malo tačaka:
 * - obris države, rijeke i obala s otocima: Natural Earth 1:10m (javno vlasništvo, naturalearthdata.com);
 * - visine: Mapzen Terrain Tiles (SRTM, ETOPO1; registry.opendata.aws/terrain-tiles), prosjek po polju
 *   s malo naglašenim vrhovima.
 * Namjerno nema nikakvih unutrašnjih granica.
 */
type Put = readonly (readonly [number, number])[];

/** Granica države [dužina, širina], ukrug. Zadnje tačke su obala kod Neuma. */
export const OBRIS: Put = [
  [17.653, 42.89], [17.556, 42.934], [17.617, 42.923], [17.581, 42.943], [17.664, 42.966], [17.628, 43.046], [17.44, 43.152], [17.401, 43.216], [17.289, 43.304], [17.271, 43.463], [17.062, 43.527], [16.713, 43.772], [16.677, 43.841], [16.501, 43.993], [16.44, 44.013], [16.414, 44.056], [16.328, 44.083], [16.216, 44.208], [16.188, 44.282], [16.206, 44.351], [16.137, 44.378], [16.159, 44.417], [16.116, 44.522], [16.008, 44.54], [16.044, 44.589], [16.029, 44.625], [15.968, 44.64], [15.889, 44.724], [15.806, 44.697], [15.727, 44.77], [15.716, 44.804], [15.774, 44.846], [15.73, 44.927], [15.766, 44.993], [15.781, 45.168], [15.824, 45.211], [16.008, 45.219], [16.213, 45.032], [16.317, 45.001], [16.342, 45.006], [16.389, 45.118], [16.436, 45.133], [16.483, 45.199], [16.53, 45.222], [16.81, 45.182], [16.926, 45.285], [17.008, 45.216], [17.055, 45.2], [17.188, 45.148], [17.246, 45.155], [17.268, 45.19], [17.383, 45.14], [17.498, 45.141], [17.484, 45.114], [17.574, 45.121], [17.685, 45.163], [17.836, 45.064], [17.912, 45.081], [18.002, 45.15], [18.153, 45.097], [18.24, 45.158], [18.322, 45.123], [18.394, 45.119], [18.542, 45.055], [18.535, 45.091], [18.61, 45.101], [18.639, 45.065], [18.679, 45.087], [18.726, 45.026], [18.79, 45.006], [18.805, 44.974], [18.772, 44.942], [18.783, 44.913], [18.859, 44.868], [19.006, 44.863], [19.186, 44.927], [19.201, 44.908], [19.309, 44.912], [19.374, 44.881], [19.32, 44.716], [19.179, 44.538], [19.129, 44.518], [19.143, 44.43], [19.107, 44.363], [19.158, 44.294], [19.309, 44.273], [19.381, 44.177], [19.442, 44.143], [19.467, 44.153], [19.521, 44.084], [19.611, 44.054], [19.611, 44.02], [19.528, 43.978], [19.366, 43.973], [19.287, 44.013], [19.237, 43.993], [19.23, 43.958], [19.482, 43.73], [19.507, 43.674], [19.474, 43.603], [19.492, 43.569], [19.431, 43.571], [19.41, 43.541], [19.345, 43.608], [19.251, 43.588], [19.219, 43.532], [19.122, 43.535], [19.057, 43.507], [18.978, 43.546], [18.913, 43.507], [18.906, 43.49], [19.01, 43.411], [19.071, 43.309], [19.021, 43.297], [18.992, 43.267], [18.924, 43.346], [18.823, 43.341], [18.834, 43.324], [18.664, 43.233], [18.69, 43.225], [18.621, 43.125], [18.639, 43.02], [18.538, 43.024], [18.452, 42.993], [18.434, 42.938], [18.474, 42.862], [18.445, 42.818], [18.549, 42.668], [18.492, 42.565], [18.384, 42.566], [18.34, 42.602], [18.258, 42.615], [17.995, 42.74], [17.858, 42.818], [17.811, 42.911], [17.786, 42.901], [17.703, 42.919],
];

/** Una, Vrbas, Bosna, Drina i Neretva, od izvora prema ušću. */
export const RIJEKE: Readonly<Record<'una' | 'vrbas' | 'bosna' | 'drina' | 'neretva', Put>> = {
  una: [[16.12, 44.4], [16.15, 44.51], [16.0, 44.69], [15.85, 44.82], [15.96, 44.91], [16.12, 44.89], [16.19, 44.98], [16.31, 45], [16.36, 45.03], [16.52, 45.21], [16.82, 45.18], [16.92, 45.27]],
  vrbas: [[17.82, 43.92], [17.65, 43.89], [17.52, 43.99], [17.26, 44.3], [17.28, 44.39], [17.18, 44.49], [17.13, 44.59], [17.18, 44.71], [17.16, 44.75], [17.25, 44.86], [17.43, 45], [17.49, 45.12]],
  bosna: [[18.29, 43.82], [18.31, 43.93], [18.12, 44.06], [18.1, 44.13], [17.97, 44.15], [17.88, 44.28], [17.92, 44.34], [18, 44.36], [18.01, 44.43], [18.12, 44.43], [18.17, 44.5], [18.1, 44.55], [18.07, 44.87], [18.13, 44.93], [18.34, 44.99], [18.47, 45.07]],
  drina: [[18.84, 43.35], [18.75, 43.48], [18.86, 43.62], [18.96, 43.63], [19, 43.68], [19.15, 43.69], [19.2, 43.75], [19.28, 43.77], [19.2, 43.93], [19.24, 44], [19.29, 44.01], [19.36, 43.97], [19.52, 43.985], [19.6, 44.035], [19.51, 44.08], [19.46, 44.145], [19.37, 44.17], [19.3, 44.265], [19.155, 44.285], [19.105, 44.36], [19.14, 44.43], [19.127, 44.515], [19.17, 44.53], [19.315, 44.715], [19.37, 44.87]],
  neretva: [[18.51, 43.3], [18.35, 43.4], [18.31, 43.49], [18.11, 43.51], [18.03, 43.61], [17.89, 43.7], [17.75, 43.7], [17.76, 43.66], [17.72, 43.56], [17.86, 43.43], [17.81, 43.36], [17.83, 43.25], [17.69, 43.1], [17.67, 43.06]],
};

/** Obala Jadrana od Trogira do Budve; more je južno i zapadno od nje. */
export const OBALA: Put = [
  [15.62, 43.826], [15.705, 43.763], [15.95, 43.689], [15.918, 43.628], [15.925, 43.559], [15.961, 43.503], [16.112, 43.48], [16.119, 43.525], [16.393, 43.525], [16.526, 43.51], [16.627, 43.449], [16.882, 43.405], [17.113, 43.213], [17.318, 43.127], [17.426, 43.064], [17.5, 43.028], [17.469, 43.005], [17.516, 42.96], [17.6, 42.952], [17.581, 42.943], [17.617, 42.923], [17.556, 42.934], [17.653, 42.89], [17.72, 42.84], [17.88, 42.77], [17.9, 42.75], [18.04, 42.7], [18.08, 42.65], [18.22, 42.62], [18.24, 42.56], [18.5, 42.42], [18.57, 42.39], [18.68, 42.39], [18.78, 42.27],
];

/** Pelješac i otoci: Mljet, Korčula, Vis, Hvar, Brač i Šolta. */
export const OTOCI: readonly Put[] = [
  [[17.72, 42.83], [17.44, 42.87], [17.44, 42.9], [17.21, 42.98], [17.04, 43], [17, 43.05], [17.07, 43.02], [17.24, 43.02], [17.39, 42.98], [17.47, 42.92], [17.53, 42.92], [17.74, 42.84]],
  [[17.66, 42.74], [17.75, 42.69], [17.38, 42.76], [17.33, 42.79], [17.39, 42.8]],
  [[17.13, 42.97], [17.19, 42.91], [17.02, 42.93], [16.85, 42.9], [16.66, 42.93], [16.71, 42.97], [16.63, 42.98]],
  [[16.24, 43.07], [16.21, 43.03], [16.09, 43.01], [16.06, 43.02], [16.05, 43.06], [16.13, 43.09]],
  [[16.69, 43.13], [16.37, 43.2], [16.5, 43.22], [16.66, 43.22], [16.73, 43.16], [17.19, 43.13]],
  [[16.5, 43.28], [16.41, 43.33], [16.45, 43.4], [16.69, 43.38], [16.89, 43.31], [16.81, 43.27]],
  [[16.39, 43.35], [16.35, 43.34], [16.2, 43.41], [16.28, 43.41]],
];

const LO0 = 15.65, LO1 = 19.7, LA0 = 42.5, LA1 = 45.32;
const ZNAKOVI = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
/** Od sjevera prema jugu; znak je korijen visine, 63 = 2400 m. */
const VISINE = `JKOOHGHHHJLNNJIGFDDDDDGLMMNSSOPSNMMLGKKKJJIHFEDEEEDDCDDDDDCCCCBBCCBB
JNQNHHJLJLMPPMIHGFDFDDDDEIIHJJLPSNMIIOOOOMIHGEDDDDCCCDDDDDDDCCCCCBBB
KJLMIILONNSTRPKJHHFEDDDDDDEEDEEHKJIHJMMIKLJFEDCCCCCCCCCDEEEEEEIEDCED
MJJJKIKQRSTSONLNLIHFFJJIFDDDDDDDDEHKIHHIHEDDCCCCCCCCCCCCDDFFIJKJIJLM
NNLJKMNQQQPNLJNNLJHHGJMMIECCCDCCDCCFGCCCCCCCCCCCCCCCCCCCCCCEHIJJMNPR
ONOOMNMQRQMJIKNPNKKNOLKIGDCCDCCFIRODCCCDCDEFCCCCCCCCCCCCCCCCFFEEHIKK
QQNQQOOQSSMKINNMNNQTTURLIGEDDDDEIPOIKFEDFHJIDCCCCCCCCCCCCCCCBCCCEEEF
SONNQRQPONLKLKJIILMTXYXUOIGDDDFGHLMLIIFGHMMKECCCCCCCCCCCCCCCCBBCBCCD
RQONPRRQNMMKLKKKJHGIQXaXTMJFDFIHHJIHGGHIJKLJFDDCCCCCCCCCCCCCCCCCBBCC
UPOPPPTUNOOMLMMNNJIGHMOTRQNIFIKKJJIHIJKKJHIKJDDEDCCCCCCBCCDCCCBBBBBC
ZUOPQUUTMOPOOPPRQMJHGHKONLKIIJJKKIHHJKKJIMPPNLHGEDDDCCCCCCCCCCCCCBBB
adXLOVYUSORSRTTROLNMKKKNOJJKIKMMLIJIJJJJHLRTROKHFDEEEEDDCDCCCCCCCCBC
ciiTQVefZTUUTUSQNNQTQMOOOMKOPOLLLQNLLKJJJOQUTQLHKKHHGGEEEEDCCCCCCCBC
gbjdVRdfdYZfaUXWPKQUTQPQQPPOPNNNNPMJKLKKKQQUTSOMSSPMJGGHGFECCCCCCCCC
ecblgXcefdckibVXUNPTSTVWSSVUPSQOQRQMNLLLJLJMOQPMVWUQOMKKIGFDDDCCCDDD
YafjjYaaecchihdbYUOYYXXXTWVSPUXTTSPNNNIKMPSNLORPRVUPPQQNLIHEDGIIHHGE
ZZilibXVeYYehhkhWUTWbcbcYVYWURYZWVRPNOMNRSWYSMPRPRWWUPNPQPIEDJQRQJHF
aYfkkcbUeaXaddjkcUUSaccgcUdaaYTZcbVROPUTPRUXXPKMNPQUVXSTUQLEFKNQSJHG
bbagkcaXbgleZdhgbbUTWafgdUhfcdbZcbaWTPTRQPSTRNNKLMOOSXYUTNJHHIJLLMJJ
badjjgfYYdllhggigdeZZccfdVficgfYhiaWVYXTNPRTVRNKKLOPQVYSQMTSMKKJNMKJ
ZdcfjfibXceiilojjfgfYgddYUZcedhebhgbYfaUPQPRVSRRNLJLMOTSOLNTUQPMLOMN
WaecbgjbUbfabjonikiabkfiaYbaggfihikgdhZSUQUWUVWTQPRPRONRQLMSXURMLNOP
WZebaeidVZefXhmlihjcYchjfaaYbkgjmnlkdcYUaVWdZSUaXcVXbYWSSPVWaURQNNNQ
dYaacehfchiggddhjkmfZbddfdbbfiikormjhZbadebafbYfefZYbZYWTTRWZZZWRRQQ
fdefadeejimfmkfdjmnlhcdZWfhcfiilnrkfiZddgfhegfYdhfaZcYaZaUURTTYbYXWS
UWaeZecdkdifkligghjlmkgaaekgeihgbheZbUaceeiifcZegdcdaWXVVRUUURTVaadX
LKKNNbbWfebfeekmokfhnmoigcgjddgjjdXXZXWaaciiihfdegfghfcXRTVVQNQWbfgc
PTRNJQaYWcZigdhnqnifllnplghmdZdjfbdYUYXWYYejjijgabeghjkdZUXZTVSSYdgh
NVTSPNTUVTbhlhnjgnkdgklqnljlhYZijflddVbeaVXhhggfdafhighhhdXaYbaTWege
MRSPPLMNROWdojqnYhmifknnmknnkbXgkimmkfZbZXXbfihgeccfijihkkicdcdbXSZb
KNMNLKKMONRVeeoqdfmplipmmimnldbdjmlpmhhZXTVWejgghddcgiiihhlffcdcZVVW
IIMMLKKLTPTbXYmqjYgoqkoolmilnhfcgptqhedbXXWVceikjhifehiljfjfhdZWVTYY
IJFJJJKLYZSbaQgnphZhojkpoojlllkgdotsqnfeZaZYZekllilheefijhedkiigcYYZ
HIFHJHKLTVTceVYgklfchihpqmjkjlqnijlprngfabZYXagjihnjdeeeghgbikhlhecd
CFFCEHJLOQPZhdSbfijgYafknklklmojihmnmjkjeaZaVWggfkmifffbdijcWfgmhcca
9DDBBGIOPUTRdjhWUahibaaeiiijmniadYgjfnpleddjdYiligfefecaciliXZeeegda
6BBAFMOPPQTVYcgbSTZmkbccklfjopmlkccdbkklglnnkbhmomfeegfbYfjfXcaafgfd
58A8DGMQQQRVWXaaTPUhoocgmjegnonpmhbdUafhmrutldhorpiiiifecbadddccbdgg
97KB7CHMNQRSUWVXXOQZhkeZcfeehntsopiUdaVelqsnmhfhkommgeaWZcdccbhbegkj
15008HNSRQORTTVVSSQXbfcccffekmpqtrjVgkcajmoppsljklghebYZcgldeXdcafii
00005HMOUUSRSUSTSSQWZZZbgfgfikmsvqejrrmfdlsrotojiigeXegfehjdgdaebfee
00000CILOPLC9IMYfaSVWZYYfebfigllgfcfptrlYjmnjpolheZbaefgjkjhkidddcde
000005DFFDBEAA9MYdZSUUWZVXYbfginnnjXbnqogZgediijkfdfbbghhkligdffjfeh
00000006B601000ALNVTMPVYWRUYZdefhihcVWkklhmkfkpqokkeilfccegjjifjihah
000000000AE8074406QQOXcXYUOSWabWXbeaVQjhikrlgmrtqoijkmghhfdegkkkjgag
0000000000CECAILJFC94ShjcXVSRRSROQZXScojfjpolirsspiggiejomgedfjlidZc
000000000009ADNTUSOLF5XkhZYXQPOQUSOORbmqncilnmlnpokpqjklsvoifdgklhbd
00000000000003IRVTOMF01XjfdfYONOQSQOFTdjldehlkmmmjtvpknkrqrohegiljge
000000000000004967550008WbWWXPGJLLNOJMZfhfdhkkjlnotxumplonmqmjhgklhZ
0000000000058FMHF9000000IWaTSKIIJLNKLRXdgfdfkokhinstrkpptpmllliikjig
00000000000368HNPNKJIKKEDCFUYPKJILNHMOVZfgfhjnpggkpljhpvytnmjjkmlkhk
00000000000000003D6AEFFDDC0CQRIOKMDKJKTcdadfimmhfkqrpjqwxvnpomknnkfh
0000000KMHC000000450001500006GIOMCBEKOLUZbbcghhggglqohptsrpqrrnqplef
0AD0000HMC0000000000003GQSKF4388EHNLNPQUYcecZddgmmjkrlinoppstroonmef
000000C0000000002BEDEIMKMRNQQLDLKQUVSRVXXdiheYbiknliqqjmklorturplfjf
00000000000000000GIKMLOOLB5IOPBDHKNQSRUbZXehgaaijjlmjlkqqloortvrnkrs
0000000000000000006BDB0060000BLMNJLRTVUZddahgZZgihknlffinoqtputrmptt
000000000000000000000000000000IMNNIMTYXWVheadZWdhfigkhcemotvrkqpiptt
0000000000000000000100000000AC804FFIJUZYVWbaZaUbgdefgfZdimrtspeliprr
00000000000000B0000BJD0000005HHKIA0EBJXXVTOWacXZcdcdgZYZdjquqhYjmmop
00000000000000000000340000000007FHH45CJPSRPSVWYXeffgfffYfhlotgXemsrp
00000000000000000000000000000000000000AKLPWRRZcedefikhgXdkpqpjhjnpxs
00000000000000000000000000000000000000000GLTUYflnkdehhgcRdjlmlghotsu
0000000000000000000000000000000000000000001QWdhnqmcdeefgZKXgggcktupo
0000000000000000000000000000000000000000000AIVbhnjcfbbehgPGTcUbnutqp
000000000000000000000000000000000000000000009NWcifSXedgfbPFKORZlqlnr`.split('\n').map((r) => Array.from(r, (z) => ((ZNAKOVI.indexOf(z) / 63) ** 2) * 2.4));

/** Visina (km) na mjestu [dužina, širina], glatko između polja. */
export function visina(lo: number, la: number): number {
  const ny = VISINE.length - 1, nx = VISINE[0]!.length - 1;
  const x = Math.min(nx - 0.001, Math.max(0, ((lo - LO0) / (LO1 - LO0)) * nx));
  const y = Math.min(ny - 0.001, Math.max(0, ((LA1 - la) / (LA1 - LA0)) * ny));
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const a = VISINE[j]!, b = VISINE[j + 1]!;
  return (a[i]! * (1 - fx) + a[i + 1]! * fx) * (1 - fy) + (b[i]! * (1 - fx) + b[i + 1]! * fx) * fy;
}
