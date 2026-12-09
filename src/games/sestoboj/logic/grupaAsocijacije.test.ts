import { describe, expect, it } from 'vitest';
import type { AsocSecret } from './asocijacije';
import { parseGrupa } from './grupa';
import {
  applyGuessGrupa,
  applyLeaveGrupa,
  applyOpenGrupa,
  applyPassGrupa,
  applyTimeoutGrupa,
  asocHostOf,
  asocRoundLabel,
  canGuessTargetGrupa,
  GRUPA_ASOC_ATTEMPTS,
  grupaAsocInitial,
  isFinishedGrupa,
  mayGuessGrupa,
  mayOpenGrupa,
  nextTurn,
  parseGrupaAsocData,
  parseGrupaAsocResult,
  rankAsocRound,
  roundPointsGrupa,
  solvedText,
  turnOrder,
  type GrupaAsocData,
} from './grupaAsocijacije';

const secret: AsocSecret = {
  fields: Array.from({ length: 16 }, (_, i) => `${'ABCD'[Math.floor(i / 4)]}${(i % 4) + 1}`),
  cols: [['alfa'], ['beta'], ['gama'], ['delta']],
  final: ['konacno'],
};
const none = [false, false, false];
const allOpenState = (s: GrupaAsocData, turn = s.turn): GrupaAsocData => ({ ...s, fields: secret.fields.slice(), turn });

describe('grupne Asocijacije — runde', () => {
  const stages = ['rijec', 'rijec', 'broj', 'broj', 'sifra', 'parovi', 'kviz', 'asocijacije', 'asocijacije', 'asocijacije'];
  it('domaćin runde i = mjesto i', () => {
    expect(asocHostOf(stages, 7)).toBe(0);
    expect(asocHostOf(stages, 9)).toBe(2);
    expect(asocHostOf(stages, 6)).toBeNull();
    expect(asocRoundLabel(stages, 8)).toBe('2/3');
  });

  it('početno stanje: domaćin na potezu, po 1 potez kad je sve otvoreno', () => {
    const s = grupaAsocInitial(3, 1);
    expect(s.turn).toBe(1);
    expect(s.host).toBe(1);
    expect(s.left).toEqual([1, 1, 1]);
    expect(GRUPA_ASOC_ATTEMPTS).toBe(1);
    expect(mayOpenGrupa(s, none)).toBe(true);
    expect(mayGuessGrupa(s, none)).toBe(false);
  });
});

describe('grupne Asocijacije — red poteza', () => {
  it('promašaj i „Dalje“ idu po mjestima, kružno', () => {
    let s = grupaAsocInitial(3, 2);
    s = applyOpenGrupa(s, none, secret, 0)!.state;
    const miss = applyGuessGrupa(s, none, secret, 0, 'nije')!;
    expect(miss.hit).toBe(false);
    expect(miss.state.turn).toBe(0);
    s = applyOpenGrupa(miss.state, none, secret, 1)!.state;
    s = applyPassGrupa(s, none)!.state;
    expect(s.turn).toBe(1);
    expect(s.left).toEqual([1, 1, 1]); // potez s otvaranjem ne troši pokušaj
  });

  it('igrači koji su izašli se preskaču', () => {
    const gone = [false, true, false];
    let s = grupaAsocInitial(3, 0);
    s = applyOpenGrupa(s, gone, secret, 0)!.state;
    s = applyPassGrupa(s, gone)!.state;
    expect(s.turn).toBe(2);
    expect(nextTurn(s, gone, 2)).toBe(0);
    expect(turnOrder(s, gone)).toEqual([2, 0]);
  });

  it('izlazak igrača na potezu: potez odmah ide dalje', () => {
    const s = { ...grupaAsocInitial(3, 1), opened: true };
    const out = applyLeaveGrupa(s, [false, true, false]);
    expect(out.turn).toBe(2);
    expect(out.opened).toBe(false);
    expect(out.move).toBe(1);
    expect(out.last).toEqual({ by: 1, kind: 'leave', target: -1 });
  });

  it('pogodak: isti igrač nastavlja, bodovi 2 + zatvorena polja', () => {
    let s = grupaAsocInitial(3, 0);
    s = applyOpenGrupa(s, none, secret, 4)!.state;
    const hit = applyGuessGrupa(s, none, secret, 1, ' Beta ')!;
    expect(hit.hit).toBe(true);
    expect(hit.points).toBe(5);
    expect(hit.state.turn).toBe(0);
    expect(hit.state.cols[1]).toEqual({ word: 'beta', by: 0, pts: 5 });
    expect(hit.state.fields.slice(4, 8)).toEqual(['B1', 'B2', 'B3', 'B4']);
    expect(roundPointsGrupa(hit.state, 0)).toBe(5);
    expect(canGuessTargetGrupa(hit.state, none, 1)).toBe(false);
  });

  it('konačno: 5 + neriješene kolone, kraj runde', () => {
    let s = grupaAsocInitial(2, 0);
    s = applyOpenGrupa(s, [false, false], secret, 0)!.state;
    const fin = applyGuessGrupa(s, [false, false], secret, 4, 'konacno')!;
    // 5 + (2+3) + (2+4) × 3 = 28
    expect(fin.points).toBe(28);
    expect(isFinishedGrupa(fin.state, [false, false])).toBe(true);
    expect(roundPointsGrupa(fin.state, 0)).toBe(28);
    expect(roundPointsGrupa(fin.state, 1)).toBe(0);
  });
});

describe('grupne Asocijacije — kad je sve otvoreno', () => {
  it('svako ima još tačno jedan potez; tačan odgovor ga ne troši', () => {
    let s = allOpenState(grupaAsocInitial(3, 0));
    expect(mayOpenGrupa(s, none)).toBe(false);
    expect(mayGuessGrupa(s, none)).toBe(true);
    s = applyPassGrupa(s, none)!.state;
    expect(s.left).toEqual([0, 1, 1]);
    expect(s.turn).toBe(1);
    s = applyGuessGrupa(s, none, secret, 0, 'nije')!.state;
    expect(s.left).toEqual([0, 0, 1]);
    expect(s.turn).toBe(2);
    expect(turnOrder(s, none)).toEqual([2]);
    const hit = applyGuessGrupa(s, none, secret, 2, 'gama')!;
    expect(hit.points).toBe(2);
    expect(hit.state.turn).toBe(2);
    expect(hit.state.left[2]).toBe(1);
    const end = applyPassGrupa(hit.state, none)!.state;
    expect(isFinishedGrupa(end, none)).toBe(true);
    expect(applyPassGrupa(end, none)).toBeNull();
  });

  it('igrač koji je izašao ne drži rundu otvorenom', () => {
    const s = { ...allOpenState(grupaAsocInitial(3, 0)), left: [0, 0, 1] };
    expect(isFinishedGrupa(s, none)).toBe(false);
    expect(isFinishedGrupa(s, [false, false, true])).toBe(true);
  });
});

describe('grupne Asocijacije — lista rezultata', () => {
  it('poredak: isti bodovi isto mjesto, izašli na kraju', () => {
    expect(rankAsocRound([4, 25, 4, 30], [false, false, false, true])).toEqual([
      { i: 1, place: 1 },
      { i: 0, place: 2 },
      { i: 2, place: 2 },
      { i: 3, place: 4 },
    ]);
  });

  it('šta je riješio', () => {
    const s = { ...grupaAsocInitial(2, 0), cols: [{ word: 'a', by: 1, pts: 3 }, null, { word: 'c', by: 1, pts: 2 }, null], final: { word: 'k', by: 1, pts: 9 } };
    expect(solvedText(s, 1)).toBe('A, C, konačno');
    expect(solvedText(s, 0)).toBe('');
  });
});

describe('grupne Asocijacije — istek roka', () => {
  it('bez otvaranja: otvori se izabrano polje, potez ide dalje', () => {
    const s = grupaAsocInitial(3, 0);
    const t = applyTimeoutGrupa(s, none, secret, 7)!;
    expect(t.state.fields[7]).toBe('B4');
    expect(t.state.turn).toBe(1);
    expect(t.state.last).toEqual({ by: 0, kind: 'timeout', target: 7 });
    expect(applyTimeoutGrupa(s, none, secret, null)).toBeNull();
  });

  it('kad je sve otvoreno: troši potez', () => {
    const s = allOpenState(grupaAsocInitial(2, 1));
    const t = applyTimeoutGrupa(s, [false, false], secret, null)!;
    expect(t.state.left).toEqual([1, 0]);
    expect(t.state.turn).toBe(0);
  });
});

describe('grupne Asocijacije — parsiranje', () => {
  const raw = {
    type: 'asocijacije',
    host: 1,
    turn: 2,
    fields: [...Array(15).fill(null), 'D4'],
    cols: [null, { word: 'beta', by: 0, pts: 4 }, null, null],
    final: null,
    opened: true,
    move: 7,
    left: [1, 1, 1],
    last: { by: 2, kind: 'open', target: 15 },
  };

  it('stage_data', () => {
    const s = parseGrupaAsocData(raw)!;
    expect(s.turn).toBe(2);
    expect(s.host).toBe(1);
    expect(s.cols[1]).toEqual({ word: 'beta', by: 0, pts: 4 });
    expect(s.fields[15]).toBe('D4');
    expect(s.last?.kind).toBe('open');
    expect(parseGrupaAsocData({ ...raw, last: { by: 1, kind: 'leave', target: -1 } })!.last?.kind).toBe('leave');
    expect(parseGrupaAsocData({ ...raw, turn: 'p1' })).toBeNull();
    expect(parseGrupaAsocData({ ...raw, fields: [] })).toBeNull();
    expect(parseGrupaAsocData({ ...raw, cols: [null, { word: 'x', by: 'p1' }, null, null] })).toBeNull();
  });

  it('stage_result', () => {
    const r = parseGrupaAsocResult({
      type: 'asocijacije',
      host: 0,
      fields: secret.fields,
      cols: ['alfa', 'beta', 'gama', 'delta'],
      final: 'konacno',
      igraci: [{ points: 4 }, 'x'],
    });
    expect(r?.igraci).toEqual([{ points: 4 }, { points: 0 }]);
    expect(parseGrupaAsocResult({ type: 'asocijacije', host: 0, fields: [], cols: [], final: 'x', igraci: [] })).toBeNull();
  });

  it('parseGrupa: Asocijacije idu u `asoc`, rezultat u stageResult', () => {
    const base = {
      id: 'g1',
      code: 'ABCD',
      status: 'playing',
      owner: 'u1',
      igraci: [
        { id: 'u1', name: 'Ana', score: 0 },
        { id: 'u2', name: 'Bobo', score: 4 },
        { id: 'u3', name: 'Cica', score: 0 },
      ],
      stages: ['asocijacije'],
      stage: 0,
      updated_at: '2026-12-09T10:00:01Z',
    };
    const g = parseGrupa({ ...base, phase: 'play', stage_data: raw })!;
    expect(g.stageData).toBeNull();
    expect(g.asoc?.turn).toBe(2);
    const r = parseGrupa({
      ...base,
      phase: 'reveal',
      stage_data: raw,
      stage_result: { type: 'asocijacije', host: 1, fields: secret.fields, cols: ['a', 'b', 'c', 'd'], final: 'k', igraci: [] },
    })!;
    expect(r.stageResult?.type).toBe('asocijacije');
  });
});
