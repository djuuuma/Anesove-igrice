import { Color } from 'three';
import type { MjestoId } from '../../ugovor';
import type { Vrsta } from '../materijali';
import { M } from '../predmeti';
import type { Stil } from './crtezi';

/**
 * Od čega je kancelarija u kojem mjestu: drvo, kamen, boje i metal. Sve su to iste vrste površina iz
 * `Materijali`, pa promjena mjesta ne traži nijedan novi program.
 */

/** Jedna površina: vrsta i boja preko nje. */
export type Povrsina = readonly [Vrsta, string | Color];

export interface Izgled {
  /** Pregrada, pult i police iza njega. */
  drvo: Povrsina;
  /** Od čega su stubovi uz otvor pregrade. */
  stub: 'drvo' | 'kamen' | 'pruge' | 'stuk';
  /** Uske letve, okvir podloge i tablice. */
  letva: Povrsina;
  /** Okvir prozora. */
  okvir: string;
  /** Ručice, šine i ivice pulta. */
  metal: string;
  sto: Povrsina;
  /** Štof na podlozi za pisanje. */
  podloga: string;
  /** Abažuri. */
  lampa: string;
  /** Zavjese od sedmog šaltera naviše. */
  zavjesa: string;
}

/** Prosječna boja slike svakog drveta: `farba` njome dijeli, pa komad ispadne tačno tražene boje. */
const PROSJEK: Partial<Record<Vrsta, string>> = { lamperija: '#90602f', sto: '#77492a', staro: '#79674f' };

/** Drvo obojeno u `boja`: godovi ostanu vidljivi i ispod svijetle farbe. */
const farba = (v: 'lamperija' | 'sto' | 'staro', boja: string): Povrsina => {
  const c = new Color(boja);
  const p = new Color(PROSJEK[v]!);
  return [v, new Color().setRGB(c.r / p.r, c.g / p.g, c.b / p.b)];
};

const ORAH: Povrsina = ['orah', '#ffffff'];
const ZLATO = '#e0b85e';

const VARES: Readonly<Record<Stil, Izgled>> = {
  podrum: { drvo: ['staro', '#b39a7c'], stub: 'drvo', letva: ORAH, okvir: '#7f8f78', metal: '#8a8378', sto: ['sto', '#c9b8a4'], podloga: '#2c5244', lampa: '#6b6f66', zavjesa: '#4c6b58' },
  ured: { drvo: ['lamperija', '#ffffff'], stub: 'drvo', letva: ORAH, okvir: '#f1eadb', metal: M.celik, sto: ['sto', '#ffffff'], podloga: '#2c5244', lampa: M.zelena, zavjesa: '#4c6b58' },
  arhiva: { drvo: ['lamperija', '#f0d8bc'], stub: 'drvo', letva: ORAH, okvir: '#f1eadb', metal: M.celik, sto: ['sto', '#ffffff'], podloga: '#2c5244', lampa: M.zelena, zavjesa: '#4c6b58' },
  uprava: { drvo: ORAH, stub: 'drvo', letva: ORAH, okvir: '#f6f0e2', metal: M.mesing, sto: ['sto', '#ffffff'], podloga: '#2c5244', lampa: M.zelena, zavjesa: '#4c6b58' },
  palata: { drvo: ['orah', '#f0d0c0'], stub: 'drvo', letva: ORAH, okvir: '#f6efe0', metal: ZLATO, sto: ['sto', '#ffffff'], podloga: '#2c5244', lampa: M.zelena, zavjesa: '#7a1f1c' },
};

interface Mjesto {
  osnovni: Izgled;
  /** Zatečeno stanje, dok radi samo prvi šalter. */
  oronulo: Partial<Izgled>;
  /** Od šestog šaltera. */
  raskosno: Partial<Izgled>;
}

const OSTALA: Readonly<Record<Exclude<MjestoId, 'vares'>, Mjesto>> = {
  // Borovina boje meda, glina i ćilim.
  visoko: {
    osnovni: {
      drvo: farba('lamperija', '#b9793f'), stub: 'drvo', letva: ['orah', '#d8a890'], okvir: '#7a4526', metal: M.bakar, sto: farba('sto', '#8f5a30'),
      podloga: '#8a4420', lampa: '#b4502c', zavjesa: '#8f2a1f',
    },
    oronulo: { drvo: farba('staro', '#94765a'), okvir: '#8a6a4c', metal: '#8d7a62' },
    raskosno: { drvo: ['orah', '#ffd0a0'], metal: M.mesing },
  },
  // Krečeno i plavo obojeno drvo, naplavljene daske, hrom.
  neum: {
    osnovni: {
      drvo: farba('staro', '#dcdccf'), stub: 'drvo', letva: farba('staro', '#2f6f97'), okvir: '#2f7199', metal: '#d3dcdf', sto: farba('staro', '#b79a74'),
      podloga: '#1f4666', lampa: '#2b7298', zavjesa: '#e4dfcf',
    },
    oronulo: { drvo: farba('staro', '#b9beb3'), letva: farba('staro', '#6f97a6'), okvir: '#6f97a6', metal: '#a3988a', lampa: '#8fa5a8' },
    raskosno: { drvo: farba('lamperija', '#ece6d6'), letva: farba('sto', '#23567c'), metal: M.mesing },
  },
  // Kamen, taman hrast i zelene škure.
  trebinje: {
    osnovni: {
      drvo: farba('sto', '#64432a'), stub: 'kamen', letva: farba('sto', '#5a3a22'), okvir: '#e2d5b9', metal: '#8f7a55', sto: farba('sto', '#6b452a'),
      podloga: '#5c1f2c', lampa: '#4d6236', zavjesa: '#6b2433',
    },
    oronulo: { drvo: farba('staro', '#7d6a52'), okvir: '#c2b496', lampa: '#7d7a5a' },
    raskosno: { drvo: ['orah', '#d8b090'], letva: ORAH, metal: M.mesing },
  },
  // Kesten, bijela štukatura i zlatne zavjese.
  'banja-luka': {
    osnovni: {
      drvo: farba('lamperija', '#8f5029'), stub: 'stuk', letva: ['orah', '#ffb890'], okvir: '#f8f4e8', metal: M.mesing, sto: farba('sto', '#84472a'),
      podloga: '#1c4a54', lampa: '#c07a1e', zavjesa: '#b07a22',
    },
    oronulo: { drvo: farba('staro', '#8b6c50'), okvir: '#d8d0ba', metal: '#94866a' },
    raskosno: { drvo: ['orah', '#ffb088'], metal: ZLATO, zavjesa: '#c08a2a' },
  },
  // Opeka u prugama kao na Vijećnici, mermer i tamni orah.
  sarajevo: {
    osnovni: {
      drvo: ['orah', '#d8a890'], stub: 'pruge', letva: ORAH, okvir: '#5d3420', metal: M.mesing, sto: farba('sto', '#6a3a24'),
      podloga: '#6a1f24', lampa: '#1f6a70', zavjesa: '#6a1f24',
    },
    oronulo: { drvo: farba('staro', '#77604a'), okvir: '#7a5a44', metal: '#94866a', lampa: '#7a7466' },
    raskosno: { drvo: ['orah', '#e8b8a0'], metal: ZLATO },
  },
};

const gotovi = new Map<string, Izgled>();

export function izgled(mjesto: MjestoId, stil: Stil): Izgled {
  if (mjesto === 'vares') return VARES[stil];
  const k = `${mjesto}|${stil}`;
  let i = gotovi.get(k);
  if (!i) {
    const m = OSTALA[mjesto];
    i = { ...m.osnovni, ...(stil === 'podrum' ? m.oronulo : stil === 'uprava' || stil === 'palata' ? m.raskosno : null) };
    gotovi.set(k, i);
  }
  return i;
}

/** Vareš počinje u podrumu; ostala mjesta odmah imaju prozor, samo je sve oronulo. */
export const jePodrum = (mjesto: MjestoId, stil: Stil): boolean => mjesto === 'vares' && stil === 'podrum';
