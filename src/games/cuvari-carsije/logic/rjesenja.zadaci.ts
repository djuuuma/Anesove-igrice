import { N, type Potez, T } from './bot';

/**
 * Po jedan redoslijed gradnje kojim bot prođe svaki zadatak (`balans.zadaci.test.ts`): dokaz da nijedan nije nerješiv.
 * Kad promjena brojki neki pokvari, nađi nov. Nađeni su nasumičnim razumnim gradnjama, kojih prođe 10–40 %.
 */
export const RJESENJA_ZADATAKA: Record<string, Potez[]> = {
  'bascarsija/nane': [T('nana'), N(0, 0, 1), N(0, 0, 2), T('nana'), T('nana'), N(0, 1, 2), N(2, 1), N(1, 1), N(2, 2), N(2, 2, 1), N(0, 1, 3)],
  'bascarsija/roj': [T('golubar'), N(0, 0, 1), T('sebilj'), T('cevabdzija'), T('sebilj'), T('cevabdzija'), N(1, 0, 1), T('cevabdzija'), T('golubar')],
  'bascarsija/fildzan': [
    T('sebilj'), N(0, 0, 1), T('cevabdzija'), N(0, 0, 2), T('cevabdzija'), N(2, 0, 1), N(1, 0, 1), N(1, 0, 2), T('golubar'),
    N(3, 0, 1), N(1, 0, 3)
  ],
  'ferhadija/suprotno': [T('cevabdzija'), N(0, 0, 1), N(0, 0, 2), N(0, 1, 2), N(0, 2, 2), T('sebilj'), T('cevabdzija'), N(1, 1), N(1, 1, 1), N(0, 2, 3)],
  'ferhadija/racija': [
    T('golubar'), T('sebilj'), N(0, 1), N(1, 1), N(1, 2), T('nana'), T('nana'), T('cevabdzija'), T('sebilj'), N(3, 1), N(0, 2),
    N(1, 3)
  ],
  'ferhadija/sezona': [T('cevabdzija'), T('suvenirnica'), N(1, 2), T('sebilj'), N(1, 3), T('nana'), N(1, 3, 1), N(3, 1)],
  'obala/cetiri': [
    T('kazandzija'), T('sebilj'), N(1, 1), N(1, 2), T('sebilj'), T('golubar'), N(1, 2, 1), N(3, 1), N(0, 1), N(3, 1, 1), N(0, 2),
    N(1, 3, 1), N(2, 0, 1), N(0, 3)
  ],
  'obala/komandiri': [
    T('sebilj'), T('sebilj'), T('golubar'), N(1, 0, 1), T('kazandzija'), N(3, 0, 1), N(0, 0, 1), N(2, 0, 1), N(2, 0, 2), N(0, 0, 2),
    N(1, 1, 1)
  ],
  'obala/nocna': [
    T('kazandzija'), T('sebilj'), N(1, 1), T('harmonikas'), T('nana'), N(1, 1, 1), T('cevabdzija'), N(0, 1), N(4, 0, 1), N(3, 0, 1),
    T('cevabdzija'), N(2, 0, 1), N(1, 2, 1), N(3, 1, 1), N(1, 3, 1), N(4, 1, 1), T('sebilj'), N(2, 0, 2), N(4, 1, 2), T('sebilj'),
    N(6, 1), T('sebilj'), N(1, 3, 2), N(4, 1, 3)
  ],
  'bezistan/golubari': [
    T('golubar'), N(0, 1), T('golubar'), T('golubar'), N(2, 1), N(2, 2), T('golubar'), N(2, 2, 1), T('golubar'), T('golubar'),
    N(3, 0, 1), T('golubar')
  ],
  'bezistan/skupo': [T('harmonikas'), N(0, 0, 1), T('nana'), N(0, 1, 1), N(1, 0, 1)],
  'bezistan/suprotno': [T('harmonikas'), T('harmonikas'), T('sebilj'), T('suvenirnica'), N(2, 0, 1), N(1, 1), N(2, 0, 2), N(1, 2), T('kazandzija')],
  'vijecnica/osnovno': [T('sebilj'), T('harmonikas'), T('nana'), T('harmonikas'), T('kazandzija'), T('nana')],
  'vijecnica/ministar': [
    T('golubar'), N(0, 0, 1), N(0, 0, 2), N(0, 0, 3), N(0, 1, 3), T('cevabdzija'), N(1, 1), N(1, 1, 1), N(1, 1, 2), N(1, 2, 2),
    N(0, 1, 4), N(1, 2, 3), N(1, 2, 4), N(0, 2, 4), T('golubar'), T('cevabdzija'), N(3, 1), N(2, 0, 1), N(2, 0, 2), N(2, 0, 3)
  ],
  'vijecnica/povratak': [T('sebilj'), T('harmonikas'), T('golubar'), N(2, 1), N(0, 1), N(0, 2), N(1, 0, 1), N(1, 0, 2), N(0, 2, 1), N(2, 2), N(2, 3)],
  'drvenija/svirka': [T('harmonikas'), N(0, 0, 1), N(0, 0, 2), N(0, 1, 2), T('golubar'), N(0, 1, 3), N(1, 0, 1), N(1, 0, 2)],
  'drvenija/tajna': [
    T('golubar'), N(0, 2), N(0, 3), T('sebilj'), T('sebilj'), T('golubar'), N(2, 0, 1), N(2, 0, 2), T('cevabdzija'), N(4, 1),
    N(4, 2), T('golubar'), N(3, 1), T('harmonikas'), N(3, 2), T('cevabdzija')
  ],
  'drvenija/zurba': [
    T('sebilj'), T('harmonikas'), N(1, 0, 1), T('nana'), T('golubar'), N(1, 1, 1), N(0, 0, 1), N(3, 0, 1), N(3, 0, 2),
    T('kazandzija'), T('kazandzija'), N(1, 1, 2)
  ],
};
