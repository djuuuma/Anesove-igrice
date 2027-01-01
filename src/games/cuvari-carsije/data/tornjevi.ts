import type { Tezina, VrstaStete, VrstaTornja } from '../logic/types';

/**
 * Tornjevi bez nadogradnji (plan §6). Cijene su iz plana; domet, brzina i šteta su štimani botom za
 * balans (`logic/bot.ts`). Domet je u metrima, kao na mapi.
 */
export interface PodaciTornja {
  naziv: string;
  cijena: number;
  domet: number;
  /** Sekunde između dva napada. */
  interval: number;
  steta: number;
  tip: VrstaStete;
  /** Gađa i leteće protivnike. */
  zrak: boolean;
  /** Vidi nevidljive (SIPA u civilu); prve verzije tornjeva to dobijaju tek nadogradnjom. */
  vidi: boolean;
  /** Koliko meta napadne odjednom (golubovi). */
  meta: number;
  /** Brzina projektila (m/s); 0 znači bez projektila: udarac izbliza ili muzika u krugu. */
  projektil: number;
  /** Kroz koliko protivnika prolazi (bez toga pogodi samo metu). */
  probija?: number;
  /** Muzika: svaki napad udari sve u dometu odjednom. */
  takt?: boolean;
  /** Zamke: umjesto napada iznosi figure na put u dometu, najviše toliko odjednom. */
  figura?: number;
  /** KM na kraju svakog talasa (Suvenirnica). */
  zarada?: number;
}

export const TORNJEVI: Record<VrstaTornja, PodaciTornja> = {
  cevabdzija: { naziv: 'Ćevabdžija', cijena: 200, domet: 27, interval: 0.95, steta: 1, tip: 'udarac', zrak: true, vidi: false, meta: 1, projektil: 45 },
  nana: { naziv: 'Nana s oklagijom', cijena: 350, domet: 16, interval: 1.2, steta: 3, tip: 'udarac', zrak: false, vidi: false, meta: 1, projektil: 0 },
  golubar: { naziv: 'Golubar', cijena: 250, domet: 33, interval: 1.0, steta: 1, tip: 'udarac', zrak: true, vidi: false, meta: 2, projektil: 30 },
  sebilj: { naziv: 'Sebilj', cijena: 400, domet: 31, interval: 0.8, steta: 2, tip: 'voda', zrak: false, vidi: false, meta: 1, projektil: 60 },
  suvenirnica: { naziv: 'Suvenirnica', cijena: 600, domet: 0, interval: 0, steta: 0, tip: 'udarac', zrak: false, vidi: false, meta: 0, projektil: 0, zarada: 80 },
  kazandzija: { naziv: 'Kazandžija', cijena: 300, domet: 26, interval: 1.5, steta: 2, tip: 'udarac', zrak: true, vidi: false, meta: 1, projektil: 38, probija: 2 },
  harmonikas: { naziv: 'Harmonikaš', cijena: 450, domet: 19, interval: 1.1, steta: 1, tip: 'zvuk', zrak: true, vidi: false, meta: 1, projektil: 0, takt: true },
  sahisti: { naziv: 'Šahisti s Trga', cijena: 350, domet: 24, interval: 2.2, steta: 5, tip: 'udarac', zrak: false, vidi: true, meta: 0, projektil: 0, figura: 6 },
};

/** Težine (plan §8). Početni novac je prvi prijedlog (kao u BTD5), isti za sve težine. */
export const TEZINE_PODACI: Record<Tezina, { talasa: number; zivoti: number; cijene: number; novac: number }> = {
  lako: { talasa: 30, zivoti: 150, cijene: 0.85, novac: 650 },
  srednje: { talasa: 40, zivoti: 100, cijene: 1, novac: 650 },
  tesko: { talasa: 50, zivoti: 50, cijene: 1.1, novac: 650 },
};

/** Cijena na težini, zaokružena na 5 KM. */
export function cijena(osnovna: number, tezina: Tezina): number {
  return Math.round((osnovna * TEZINE_PODACI[tezina].cijene) / 5) * 5;
}

/** Prodaja vraća 70 % uloženog (plan §4). */
export const PRODAJA = 0.7;
