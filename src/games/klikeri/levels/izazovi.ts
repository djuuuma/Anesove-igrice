import type { Nivo } from '../logic/izazov';

/**
 * 40 izazova, po deset u dvorištu. Napravila ih je skripta scripts/build_klikeri.mjs.
 * Objavljeni nivoi se ne mijenjaju: za njih važe upisane zvjezdice.
 */
export const IZAZOVI: readonly Nivo[] = [
  // skola
  { dvoriste: 'skola', krug: [195, 156, 104], moj: [167, 474], klikeri: [[228, 195]], par: 1 },
  { dvoriste: 'skola', krug: [195, 167, 125], moj: [129, 474], klikeri: [[148, 168]], par: 1 },
  { dvoriste: 'skola', krug: [195, 183, 100], moj: [262, 474], klikeri: [[209, 158], [181, 208]], par: 2 },
  { dvoriste: 'skola', krug: [195, 178, 113], moj: [195, 474], klikeri: [[165, 141], [225, 215]], par: 2 },
  { dvoriste: 'skola', krug: [195, 181, 96], moj: [217, 474], klikeri: [[195, 136], [234, 204], [156, 204]], par: 3 },
  { dvoriste: 'skola', krug: [195, 158, 108], moj: [223, 474], klikeri: [[160, 170], [195, 170], [230, 170]], par: 3 },
  { dvoriste: 'skola', krug: [195, 150, 99], moj: [195, 474], klikeri: [[245, 150], [195, 200], [145, 150], [195, 100]], par: 4 },
  { dvoriste: 'skola', krug: [195, 159, 107], moj: [195, 474], klikeri: [[195, 169], [168, 143], [222, 143], [141, 117], [249, 117]], par: 4 },
  { dvoriste: 'skola', krug: [195, 166, 110], moj: [195, 474], klikeri: [[195, 101], [251, 199], [139, 199]], par: 2, crni: [[151, 166], [239, 166]] },
  { dvoriste: 'skola', krug: [195, 161, 133], moj: [243, 474], klikeri: [[195, 121], [233, 149], [219, 193], [171, 193], [157, 149]], par: 5 },
  // garaze
  { dvoriste: 'garaze', krug: [195, 155, 107], moj: [246, 474], klikeri: [[220, 143]], par: 1, zidovi: [[332, 144, 254, 14, 7]] },
  { dvoriste: 'garaze', krug: [195, 157, 99], moj: [234, 474], klikeri: [[238, 134], [152, 180]], par: 2, zidovi: [[70, 78, 70, 286, 7]] },
  { dvoriste: 'garaze', krug: [195, 163, 96], moj: [195, 474], klikeri: [[179, 135]], par: 1, zidovi: [[124, 45, 244, 45, 7], [73, 86, 73, 289, 7]] },
  { dvoriste: 'garaze', krug: [195, 160, 108], moj: [195, 474], klikeri: [[195, 126], [225, 177], [165, 177]], par: 3, zidovi: [[61, 74, 61, 298, 7], [329, 74, 329, 298, 7]] },
  { dvoriste: 'garaze', krug: [195, 175, 100], moj: [195, 474], klikeri: [[138, 184], [170, 167], [202, 150], [234, 132]], par: 3, zidovi: [[325, 185, 250, 309, 7]] },
  { dvoriste: 'garaze', krug: [195, 156, 119], moj: [123, 474], klikeri: [[249, 123], [141, 189]], par: 3, zidovi: [[131, 15, 268, 15, 7]] },
  { dvoriste: 'garaze', krug: [195, 172, 94], moj: [298, 474], klikeri: [[233, 210], [157, 210], [157, 134], [233, 134]], par: 4, zidovi: [[75, 97, 75, 296, 7], [315, 97, 315, 296, 7]] },
  { dvoriste: 'garaze', krug: [195, 168, 96], moj: [147, 474], klikeri: [[195, 178], [168, 152], [222, 152], [141, 126], [249, 126]], par: 5, zidovi: [[69, 158, 142, 38, 7]] },
  { dvoriste: 'garaze', krug: [195, 174, 121], moj: [195, 474], klikeri: [[254, 174], [195, 233], [136, 174], [195, 115]], par: 4, zidovi: [[222, 185, 221, 113, 6]] },
  { dvoriste: 'garaze', krug: [195, 172, 93], moj: [110, 474], klikeri: [[195, 182], [168, 156], [222, 156], [141, 130], [249, 130]], par: 5, zidovi: [[127, 57, 258, 57, 7], [76, 98, 76, 295, 7]] },
  // park
  { dvoriste: 'park', krug: [195, 178, 96], moj: [195, 474], klikeri: [[199, 180]], par: 1, trava: [[157, 82, 56], [211, 88, 40]] },
  { dvoriste: 'park', krug: [195, 172, 100], moj: [195, 474], klikeri: [[235, 149], [155, 195]], par: 2, trava: [[195, 172, 45]] },
  { dvoriste: 'park', krug: [195, 165, 111], moj: [195, 474], klikeri: [[162, 179], [193, 162], [225, 145]], par: 3, trava: [[95, 165, 49], [295, 165, 36]] },
  { dvoriste: 'park', krug: [195, 172, 101], moj: [160, 474], klikeri: [[195, 142], [221, 187], [169, 187]], par: 3, trava: [[271, 172, 41], [276, 222, 37]] },
  { dvoriste: 'park', krug: [195, 184, 105], moj: [103, 474], klikeri: [[141, 180], [249, 188]], par: 2, trava: [[195, 347, 38], [239, 353, 37]] },
  { dvoriste: 'park', krug: [195, 182, 97], moj: [269, 474], klikeri: [[195, 192], [168, 166], [222, 166], [141, 140], [249, 140]], par: 4, trava: [[108, 182, 42], [282, 182, 48]] },
  { dvoriste: 'park', krug: [195, 174, 107], moj: [195, 474], klikeri: [[234, 213], [156, 213], [156, 135], [234, 135]], par: 5, trava: [[212, 67, 60], [156, 73, 45]] },
  { dvoriste: 'park', krug: [195, 161, 140], moj: [195, 474], klikeri: [[195, 108], [241, 188], [149, 188]], par: 4, trava: [[90, 161, 43], [83, 211, 40]] },
  { dvoriste: 'park', krug: [195, 184, 96], moj: [195, 474], klikeri: [[195, 194], [168, 168], [222, 168], [141, 142], [249, 142]], par: 5, trava: [[195, 184, 36]] },
  { dvoriste: 'park', krug: [195, 151, 103], moj: [182, 474], klikeri: [[195, 109], [235, 138], [220, 185], [170, 185], [155, 138]], par: 5, crni: [[195, 151]], trava: [[195, 151, 35]] },
  // carsija
  { dvoriste: 'carsija', krug: [195, 153, 106], moj: [195, 474], klikeri: [[197, 195]], par: 1, nagib: [168, -105] },
  { dvoriste: 'carsija', krug: [195, 150, 101], moj: [132, 474], klikeri: [[196, 132], [194, 168]], par: 2, nagib: [229, 0] },
  { dvoriste: 'carsija', krug: [195, 175, 107], moj: [195, 474], klikeri: [[182, 197]], par: 1, nagib: [129, 116] },
  { dvoriste: 'carsija', krug: [195, 160, 123], moj: [195, 474], klikeri: [[195, 117], [232, 181], [158, 181]], par: 3, nagib: [-124, -116] },
  { dvoriste: 'carsija', krug: [195, 183, 112], moj: [195, 474], klikeri: [[150, 180], [195, 180], [240, 180]], par: 3, nagib: [-134, 0], zidovi: [[333, 105, 333, 261, 7]] },
  { dvoriste: 'carsija', krug: [195, 178, 111], moj: [264, 474], klikeri: [[195, 119], [246, 207], [144, 207]], par: 3, nagib: [-151, 66] },
  { dvoriste: 'carsija', krug: [195, 155, 93], moj: [195, 474], klikeri: [[189, 120], [201, 190]], par: 3, nagib: [0, 135] },
  { dvoriste: 'carsija', krug: [195, 169, 92], moj: [195, 474], klikeri: [[145, 174], [186, 152], [227, 130]], par: 4, nagib: [0, 132] },
  { dvoriste: 'carsija', krug: [195, 152, 103], moj: [217, 474], klikeri: [[195, 162], [168, 136], [222, 136], [141, 110], [249, 110]], par: 4, nagib: [-214, 0], zidovi: [[324, 80, 324, 224, 7]] },
  { dvoriste: 'carsija', krug: [195, 170, 139], moj: [231, 474], klikeri: [[239, 214], [151, 214], [151, 126], [239, 126]], par: 4, crni: [[195, 170]], nagib: [-184, -72], zidovi: [[360, 73, 360, 267, 7]] },
];
