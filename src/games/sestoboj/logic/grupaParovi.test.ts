import { describe, expect, it } from 'vitest';
import { parseGrupa } from './grupa';
import {
  applyGrupaPick,
  GRUPA_PAROVI_PLAY_MS,
  linkedRights,
  paroviDone,
  paroviProgressText,
  parseGrupaParoviData,
  parseGrupaParoviResult,
  parseParoviMoje,
  parseParoviPicks,
  rankParoviBoards,
  scoreParoviGrupa,
  type GrupaParoviBoard,
  type GrupaParoviPick,
} from './grupaParovi';

// key[l] = tačan desni za lijevi l
const key = [3, 0, 7, 1, 6, 2, 5, 4];
const words = (p: string) => Array.from({ length: 8 }, (_, i) => `${p}${i}`);

/** Odigraj niz izbora od prazne table. */
const play = (rs: number[]) => rs.reduce<GrupaParoviPick[]>((ps, r) => applyGrupaPick(ps, key, r)!, []);

describe('grupni Parovi — pravila', () => {
  it('jedan pokušaj po pojmu, redom odozgo', () => {
    const a = applyGrupaPick([], key, 3)!;
    expect(a).toEqual([{ l: 0, r: 3, ok: true }]);
    const b = applyGrupaPick(a, key, 5)!;
    expect(b[1]).toEqual({ l: 1, r: 5, ok: false });
    // promašen pojam ostaje nespojen; sljedeći je pojam 2
    expect(applyGrupaPick(b, key, 7)![2]).toEqual({ l: 2, r: 7, ok: true });
  });

  it('spojen desni pojam se ne može ponovo izabrati; promašeni može', () => {
    const ps = play([3, 5]); // 0 → 3 tačno, 1 → 5 promašaj
    expect(linkedRights(ps)).toEqual(new Set([3]));
    expect(applyGrupaPick(ps, key, 3)).toBeNull();
    expect(applyGrupaPick(ps, key, 5)).not.toBeNull();
  });

  it('nedozvoljen potez: van opsega ili tabla gotova', () => {
    expect(applyGrupaPick([], key, -1)).toBeNull();
    expect(applyGrupaPick([], key, 8)).toBeNull();
    expect(applyGrupaPick([], key, 1.5)).toBeNull();
    const all = play(key);
    expect(all).toHaveLength(8);
    expect(applyGrupaPick(all, key, 0)).toBeNull();
  });

  it('bodovi: 2 po tačnom paru, najviše 16', () => {
    expect(scoreParoviGrupa([])).toBe(0);
    expect(scoreParoviGrupa(play(key))).toBe(16);
    expect(scoreParoviGrupa(play([3, 5, 7]))).toBe(4);
  });

  it('kraj table i vrijeme', () => {
    expect(paroviDone(7)).toBe(false);
    expect(paroviDone(8)).toBe(true);
    expect(GRUPA_PAROVI_PLAY_MS).toBe(60_000);
  });

  it('tekst napretka na semaforu', () => {
    expect(paroviProgressText(0, 0)).toBe('spaja…');
    expect(paroviProgressText(5, 3)).toBe('5/8 · +6');
    expect(paroviProgressText(8, 8)).toBe('8/8 · +16');
  });

  it('redoslijed tabli: izašli na kraju, bodovi, više poteza, mjesto; isti bodovi = isto mjesto', () => {
    const b = (points: number, n: number): GrupaParoviBoard => ({ points, picks: play(key).slice(0, n) });
    const boards = [b(6, 3), b(10, 8), b(6, 8), b(16, 8), b(0, 0)];
    expect(rankParoviBoards(boards, [false, false, false, true, false])).toEqual([
      { i: 1, place: 1 },
      { i: 2, place: 2 },
      { i: 0, place: 2 },
      { i: 4, place: 4 },
      { i: 3, place: 5 },
    ]);
  });
});

describe('grupni Parovi — parsiranje', () => {
  it('potezi: redom po lijevim pojmovima, indeksi 0..7', () => {
    expect(parseParoviPicks([{ l: 0, r: 3, ok: true }, { l: 1, r: 5 }])).toEqual([
      { l: 0, r: 3, ok: true },
      { l: 1, r: 5, ok: false },
    ]);
    expect(parseParoviPicks([{ l: 1, r: 3, ok: true }])).toBeNull();
    expect(parseParoviPicks([{ l: 0, r: 8, ok: true }])).toBeNull();
    expect(parseParoviPicks('x')).toBeNull();
    expect(parseParoviMoje({ picks: [{ l: 0, r: 2, ok: false }] })).toEqual([{ l: 0, r: 2, ok: false }]);
    expect(parseParoviMoje(null)).toBeNull();
  });

  it('javno stanje: pojmovi i napredak (pogoci ne mogu biti veći od prođenih)', () => {
    const d = parseGrupaParoviData({ type: 'parovi', pitanje: 'Spoji', left: words('L'), right: words('R'), done: [3, 9, 0], hits: [2, 9, 4] });
    expect(d).toEqual({ type: 'parovi', pitanje: 'Spoji', left: words('L'), right: words('R'), done: [3, 8, 0], hits: [2, 8, 0] });
    expect(parseGrupaParoviData({ type: 'parovi', left: words('L'), right: ['a'], done: [] })).toBeNull();
    expect(parseGrupaParoviData({ type: 'sifra' })).toBeNull();
  });

  it('rezultat: ključ mora biti 8 indeksa', () => {
    const r = parseGrupaParoviResult({ type: 'parovi', key, igraci: [{ picks: [{ l: 0, r: 3, ok: true }], points: 2 }, { picks: 'x' }] });
    expect(r).toEqual({ type: 'parovi', key, igraci: [{ picks: [{ l: 0, r: 3, ok: true }], points: 2 }, { picks: [], points: 0 }] });
    expect(parseGrupaParoviResult({ type: 'parovi', key: [1, 2], igraci: [] })).toBeNull();
  });

  it('parseGrupa: Parovi idu u `parovi`, rezultat u stageResult', () => {
    const base = {
      id: 'g1',
      code: 'ABCD',
      status: 'playing',
      owner: 'u1',
      igraci: [
        { id: 'u1', name: 'Ana', score: 0 },
        { id: 'u2', name: 'Bobo', score: 0 },
      ],
      stages: ['parovi'],
      stage: 0,
      updated_at: '2026-12-09T10:00:01Z',
    };
    const sd = { type: 'parovi', pitanje: 'Spoji', left: words('L'), right: words('R'), done: [2, 0], hits: [1, 0] };
    const g = parseGrupa({ ...base, phase: 'play', stage_data: sd })!;
    expect(g.stageData).toBeNull();
    expect(g.skocko).toBeNull();
    expect(g.parovi?.done).toEqual([2, 0]);
    const r = parseGrupa({
      ...base,
      phase: 'reveal',
      stage_data: sd,
      stage_result: { type: 'parovi', key, igraci: [{ picks: [], points: 0 }, { picks: [], points: 0 }] },
    })!;
    expect(r.stageResult?.type).toBe('parovi');
  });
});
