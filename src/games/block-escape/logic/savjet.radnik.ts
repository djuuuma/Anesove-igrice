/**
 * Web Worker za „Savjet“: pretraga na nekim tablama traje i pola sekunde (na telefonu duže), pa ne
 * smije ići na glavnoj niti jer bi ekran stajao. S njim se učitaju i provjerena rješenja (~80 kB),
 * tek na prvi pritisak dugmeta. Zove ga `TrazilacSavjeta` u `view/savjeti.ts`.
 */
import { RJESENJA } from '../levels/rjesenja';
import { nextHint, type Savjet } from './savjet';
import type { Level, Move, State } from './types';

export interface Pitanje {
  level: Level;
  /** Hash nivoa: rješenje drugačije verzije nivoa ne vrijedi. */
  hash: string;
  moves: Move[];
  state: State;
}

self.onmessage = ({ data }: MessageEvent<Pitanje>) => {
  const { level, hash, moves, state } = data;
  const sol = RJESENJA[level.id];
  const h: Savjet = sol?.hash === hash ? nextHint(level, sol.moves, moves, state) : { t: 'nema' };
  self.postMessage(h);
};
