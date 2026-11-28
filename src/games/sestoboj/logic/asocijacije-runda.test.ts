import setsRaw from '../../../../scripts/data/asocijacije.json?raw';
import { describe, expect, it } from 'vitest';
import {
  allOpen,
  applyGuess,
  applyOpen,
  applyPass,
  applyTimeout,
  ATTEMPTS,
  canGuessTarget,
  columnPoints,
  FIELD_COUNT,
  FINAL,
  finalPoints,
  initialState,
  isFinished,
  mayGuess,
  mayOpen,
  roundPoints,
  type AsocSecret,
  type AsocState,
  type StepResult,
} from './asocijacije';
import { parseDuel } from './duel';

// Logika runde (mora odgovarati SQL-u u 0013_asocijacije.sql).

interface RawSet {
  id: string;
  konacno: string;
  prihvata: string[];
  kolone: { polja: string[]; rjesenje: string; prihvata: string[] }[];
}
const kuca = (JSON.parse(setsRaw) as RawSet[]).find((s) => s.id === 'kuca')!;
const SECRET: AsocSecret = {
  fields: kuca.kolone.flatMap((k) => k.polja),
  cols: kuca.kolone.map((k) => [k.rjesenje, ...k.prihvata]),
  final: [kuca.konacno, ...kuca.prihvata],
};

/** Primijeni niz poteza; svaki mora biti dozvoljen. */
function play(s: AsocState, ...steps: ((s: AsocState) => StepResult | null)[]): AsocState {
  for (const step of steps) {
    const r = step(s);
    expect(r, 'potez nije dozvoljen').not.toBeNull();
    s = r!.state;
  }
  return s;
}
const open = (f: number) => (s: AsocState) => applyOpen(s, SECRET, f);
const guess = (t: number, text: string) => (s: AsocState) => applyGuess(s, SECRET, t, text);
const pass = (s: AsocState) => applyPass(s);
/** Otvori sva polja redom (svako otvaranje pa „Dalje“). */
function openAll(host: 'p1' | 'p2' = 'p1'): AsocState {
  let s = initialState(host);
  for (let f = 0; f < FIELD_COUNT; f++) s = play(s, open(f), pass);
  return s;
}

describe('runda asocijacija', () => {
  it('počinje domaćin, mora prvo otvoriti polje', () => {
    const s = initialState('p2');
    expect(s.turn).toBe('p2');
    expect(mayOpen(s)).toBe(true);
    expect(mayGuess(s)).toBe(false);
    expect(applyGuess(s, SECRET, FINAL, 'kuća')).toBeNull();
    expect(applyPass(s)).toBeNull();
    expect(applyOpen(s, SECRET, 16)).toBeNull();
    expect(applyOpen(s, SECRET, -1)).toBeNull();
  });

  it('otvaranje pokaže pojam i dozvoli pogađanje, ali ne drugo otvaranje', () => {
    const s = play(initialState('p1'), open(5));
    expect(s.fields[5]).toBe(SECRET.fields[5]);
    expect(s.opened).toBe(true);
    expect(s.move).toBe(1);
    expect(s.last).toEqual({ by: 'p1', kind: 'open', target: 5 });
    expect(applyOpen(s, SECRET, 6)).toBeNull();
    expect(applyOpen(s, SECRET, 5)).toBeNull();
    // Pogađati se smije samo kolona s otvorenim poljem (B) i konačno.
    expect(canGuessTarget(s, 1)).toBe(true);
    expect(canGuessTarget(s, 0)).toBe(false);
    expect(canGuessTarget(s, FINAL)).toBe(true);
    expect(canGuessTarget(s, 7)).toBe(false);
    expect(applyGuess(s, SECRET, 0, 'krov')).toBeNull();
  });

  it('pogrešan odgovor ili „Dalje“ predaje potez', () => {
    let s = play(initialState('p1'), open(0), guess(0, 'zgrada'));
    expect(s.turn).toBe('p2');
    expect(s.opened).toBe(false);
    expect(s.last).toEqual({ by: 'p1', kind: 'guess', target: 0, text: 'zgrada', ok: false });
    expect(s.cols[0]).toBeNull();
    s = play(s, open(1), pass);
    expect(s.turn).toBe('p1');
    expect(s.left).toEqual({ p1: ATTEMPTS, p2: ATTEMPTS });
    // Prazan odgovor nije potez.
    expect(applyGuess(play(s, open(2)), SECRET, 0, '  !! ')).toBeNull();
  });

  it('tačna kolona: 2 + neotvorena polja, kolona se otvori, isti igrač nastavlja', () => {
    const s0 = play(initialState('p1'), open(0));
    expect(columnPoints(s0, 0)).toBe(5);
    const r = applyGuess(s0, SECRET, 0, 'KROVOVI')!;
    expect(r.points).toBe(5);
    expect(r.hit).toBe(true);
    const s = r.state;
    expect(s.cols[0]).toEqual({ word: 'Krov', by: 'p1', pts: 5 });
    expect(s.fields.slice(0, 4)).toEqual(SECRET.fields.slice(0, 4));
    expect(s.turn).toBe('p1');
    expect(canGuessTarget(s, 0)).toBe(false); // već riješena
    expect(mayOpen(s)).toBe(false);
  });

  it('konačno: 5 + sve neriješene kolone, runda gotova', () => {
    // p1: A1, tačno A (2+3), Dalje. p2: B1, promaši. p1: C1, konačno.
    let s = play(initialState('p1'), open(0), guess(0, 'krov'), pass, open(4), guess(1, 'prozor'), open(8));
    expect(s.turn).toBe('p1');
    // neriješene: B (otvoreno B1 → 2+3), C (otvoreno C1 → 2+3), D (2+4)
    expect(finalPoints(s)).toBe(5 + 5 + 5 + 6);
    const r = applyGuess(s, SECRET, FINAL, 'kucica')!;
    expect(r.points).toBe(21);
    s = r.state;
    expect(s.final).toEqual({ word: 'Kuća', by: 'p1', pts: 21 });
    expect(isFinished(s)).toBe(true);
    expect(roundPoints(s, 'p1')).toBe(5 + 21);
    expect(roundPoints(s, 'p2')).toBe(0);
    expect(applyPass(s)).toBeNull();
    expect(applyTimeout(s, SECRET, 1)).toBeNull();
  });

  it('najviše 28 bodova u rundi', () => {
    const r = applyGuess(play(initialState('p1'), open(0)), SECRET, FINAL, 'Kuća')!;
    expect(r.points).toBe(28);
  });

  it('sva polja otvorena: svako još 2 pokušaja, tačan odgovor ih ne troši', () => {
    let s = openAll();
    expect(allOpen(s)).toBe(true);
    // 16 poteza naizmjenično → opet je na potezu p1, ne mora otvarati.
    expect(s.turn).toBe('p1');
    expect(mayOpen(s)).toBe(false);
    expect(mayGuess(s)).toBe(true);
    expect(s.left).toEqual({ p1: 2, p2: 2 });

    s = play(s, guess(0, 'krov')); // tačno, 2 boda, ne troši pokušaj
    expect(s.cols[0]?.pts).toBe(2);
    expect(s.turn).toBe('p1');
    s = play(s, guess(1, 'zid')); // netačno → troši
    expect(s.left).toEqual({ p1: 1, p2: 2 });
    expect(s.turn).toBe('p2');
    s = play(s, pass, pass, pass); // p2 (1), p1 (0), p2 (0)
    expect(s.left).toEqual({ p1: 0, p2: 0 });
    expect(isFinished(s)).toBe(true);
    expect(roundPoints(s, 'p1')).toBe(2);
  });

  it('zadnje polje otvoreno usred poteza ne troši pokušaj tog poteza', () => {
    let s = initialState('p1');
    for (let f = 0; f < FIELD_COUNT - 1; f++) s = play(s, open(f), pass);
    expect(s.turn).toBe('p2');
    s = play(s, open(FIELD_COUNT - 1), guess(2, 'nešto'));
    expect(s.left).toEqual({ p1: 2, p2: 2 });
    expect(s.turn).toBe('p1');
  });

  it('kad jedan potroši pokušaje, drugi igra dalje sam', () => {
    let s = play(openAll(), pass, pass, pass); // p1 → 1, p2 → 1, p1 → 0
    expect(s.left).toEqual({ p1: 0, p2: 1 });
    expect(s.turn).toBe('p2');
    s = play(s, guess(3, 'kuca')); // netačno (to je konačno, ne kolona D) → p2: 0
    expect(isFinished(s)).toBe(true);
    expect(s.final).toBeNull();
  });

  it('istek roka: otvori zadano polje ako nije otvoreno, pa predaje potez', () => {
    let r = applyTimeout(initialState('p1'), SECRET, 7)!;
    expect(r.state.fields[7]).toBe(SECRET.fields[7]);
    expect(r.state.turn).toBe('p2');
    expect(r.state.last).toEqual({ by: 'p1', kind: 'timeout', target: 7 });
    expect(r.state.left).toEqual({ p1: 2, p2: 2 });
    expect(applyTimeout(initialState('p1'), SECRET, null)).toBeNull();
    // Već otvorio: ne otvara ništa novo.
    const s = play(initialState('p1'), open(0));
    r = applyTimeout(s, SECRET, 3)!;
    expect(r.state.fields.filter(Boolean)).toHaveLength(1);
    expect(r.state.last?.target).toBe(-1);
    expect(r.state.turn).toBe('p2');
  });

  it('istek kad su sva polja otvorena troši pokušaj', () => {
    const r = applyTimeout(openAll(), SECRET, null)!;
    expect(r.state.left.p1).toBe(1);
    expect(r.state.turn).toBe('p2');
  });

  it('runda sigurno završi samim istecima (najviše 16 + 4)', () => {
    let s = initialState('p1');
    let n = 0;
    while (!isFinished(s)) {
      const free = s.fields.findIndex((f) => f === null);
      s = applyTimeout(s, SECRET, free < 0 ? null : free)!.state;
      n++;
    }
    expect(n).toBe(FIELD_COUNT + 2 * ATTEMPTS);
  });

  it('riješena kolona otvara svoja polja pa se ne mogu otvoriti', () => {
    const s = play(initialState('p1'), open(0), guess(0, 'krov'), pass);
    for (let f = 0; f < 4; f++) expect(applyOpen(s, SECRET, f)).toBeNull();
    expect(applyOpen(s, SECRET, 4)).not.toBeNull();
  });
});

describe('parsiranje stanja asocijacija (duel.ts)', () => {
  const row = (stageData: unknown, stageResult: unknown = null) => ({
    id: 'x', p1: 'a', status: 'playing', stage_data: stageData, stage_result: stageResult,
  });

  it('prihvata stanje kakvo pravi logika', () => {
    const s = play(initialState('p2'), open(3), guess(0, 'krov'), guess(FINAL, 'zid'));
    const d = parseDuel(row({ type: 'asocijacije', ...JSON.parse(JSON.stringify(s)) }));
    expect(d?.stageData).toEqual({ type: 'asocijacije', ...s });
  });

  it('odbija pokvareno stanje', () => {
    const s = JSON.parse(JSON.stringify(initialState('p1')));
    expect(parseDuel(row({ ...s, type: 'asocijacije', fields: [] }))?.stageData).toBeNull();
    expect(parseDuel(row({ ...s, type: 'asocijacije', turn: 'p3' }))?.stageData).toBeNull();
    expect(parseDuel(row({ ...s, type: 'asocijacije', cols: [1, null, null, null] }))?.stageData).toBeNull();
  });

  it('rezultat runde nosi cijelu tablu', () => {
    const res = {
      type: 'asocijacije', host: 'p2', fields: SECRET.fields, cols: SECRET.cols.map((c) => c[0]),
      final: SECRET.final[0], p1: { points: 4 }, p2: { points: 21 },
    };
    const d = parseDuel(row(null, res));
    expect(d?.stageResult).toEqual(res);
    expect(parseDuel(row(null, { ...res, fields: ['a'] }))?.stageResult).toBeNull();
  });
});
