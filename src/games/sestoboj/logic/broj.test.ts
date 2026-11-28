import { describe, expect, it } from 'vitest';
import {
  canAppend,
  evalRpn,
  evaluateTokens,
  formatTokens,
  rpnToText,
  solve,
  toRpn,
  type ExprToken,
} from './broj';

const N = [3, 7, 2, 9, 15, 75];
const n = (i: number): ExprToken => ({ k: 'num', i });
const op = (o: '+' | '-' | '*' | '/'): ExprToken => ({ k: 'op', op: o });
const lp: ExprToken = { k: 'lp' };
const rp: ExprToken = { k: 'rp' };

describe('evalRpn', () => {
  it('računa jednostavne izraze', () => {
    expect(evalRpn(N, [5, 0, '*'])).toBe(225);
    expect(evalRpn(N, [5, 4, '+', 2, '*'])).toBe(180);
  });
  it('dijeljenje mora biti bez ostatka', () => {
    expect(evalRpn(N, [5, 4, '/'])).toBe(5);
    expect(evalRpn(N, [1, 2, '/'])).toBeNull();
  });
  it('ne dozvoljava dijeljenje nulom', () => {
    expect(evalRpn(N, [5, 0, 0, '-', '/'])).toBeNull(); // 0 se koristi dva puta → ionako null
    expect(evalRpn([3, 3, 4, 1, 10, 25], [3, 0, 1, '-', '/'])).toBeNull();
  });
  it('isti broj se ne smije koristiti dvaput', () => {
    expect(evalRpn(N, [0, 0, '+'])).toBeNull();
  });
  it('odbija neispravan RPN', () => {
    expect(evalRpn(N, [])).toBeNull();
    expect(evalRpn(N, [0, '+'])).toBeNull();
    expect(evalRpn(N, [0, 1])).toBeNull();
    expect(evalRpn(N, [9])).toBeNull();
    expect(evalRpn(N, [1.5 as number])).toBeNull();
  });
});

describe('toRpn / evaluateTokens', () => {
  it('poštuje prednost operacija', () => {
    expect(toRpn([n(0), op('+'), n(1), op('*'), n(2)])).toEqual([0, 1, 2, '*', '+']);
    expect(evaluateTokens(N, [n(0), op('+'), n(1), op('*'), n(2)])).toBe(17);
  });
  it('poštuje zagrade i lijevu asocijativnost', () => {
    expect(evaluateTokens(N, [lp, n(0), op('+'), n(1), rp, op('*'), n(2)])).toBe(20);
    expect(evaluateTokens(N, [n(5), op('-'), n(4), op('-'), n(0)])).toBe(57);
  });
  it('nepotpun izraz je null', () => {
    expect(toRpn([n(0), op('+')])).toBeNull();
    expect(toRpn([lp, n(0)])).toBeNull();
    expect(toRpn([])).toBeNull();
  });
});

describe('canAppend', () => {
  it('slijedi gramatiku izraza', () => {
    expect(canAppend([], n(0))).toBe(true);
    expect(canAppend([], op('+'))).toBe(false);
    expect(canAppend([n(0)], n(1))).toBe(false);
    expect(canAppend([n(0), op('+')], n(0))).toBe(false); // već iskorišten
    expect(canAppend([lp, n(0)], rp)).toBe(true);
    expect(canAppend([n(0)], rp)).toBe(false);
  });
});

describe('formatiranje', () => {
  it('formatTokens', () => {
    expect(formatTokens(N, [lp, n(0), op('+'), n(1), rp, op('*'), n(2)])).toBe('(3 + 7) × 2');
  });
  it('rpnToText stavlja samo potrebne zagrade', () => {
    expect(rpnToText(N, [0, 1, '+', 2, '*'])).toBe('(3 + 7) × 2');
    expect(rpnToText(N, [0, 1, 2, '*', '+'])).toBe('3 + 7 × 2');
    expect(rpnToText(N, [5, 4, 0, '-', '-'])).toBe('75 − (15 − 3)');
  });
});

describe('solve', () => {
  it('nalazi tačno rješenje kad postoji', () => {
    const s = solve([1, 2, 3, 4, 10, 100], 1000);
    expect(s.value).toBe(1000);
    expect(evalRpn([1, 2, 3, 4, 10, 100], s.rpn)).toBe(1000);
  });
  it('rješenje je uvijek ispravno po pravilima', () => {
    for (let t = 0; t < 15; t++) {
      const nums = [
        1 + ((t * 7) % 9),
        1 + ((t * 5 + 3) % 9),
        1 + ((t * 3 + 1) % 9),
        1 + ((t * 2 + 4) % 9),
        [10, 15, 20][t % 3],
        [25, 50, 75, 100][t % 4],
      ];
      const target = 100 + ((t * 137) % 900);
      const s = solve(nums, target);
      expect(evalRpn(nums, s.rpn)).toBe(s.value);
    }
  });
});
