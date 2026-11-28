/**
 * Mini-igra „Tačan broj“: od 6 ponuđenih brojeva izračunaj ciljni broj.
 *
 * Pravila (ista su i u bazi, funkcija public._broj_eval — drži ih usklađenim!):
 * - svaki ponuđeni broj najviše jednom,
 * - operacije + − × ÷, svi međurezultati su cijeli brojevi (dijeljenje mora biti bez ostatka),
 * - dijeljenje nulom nije dozvoljeno.
 *
 * Igrač slaže izraz od tokena (broj se pamti po indeksu, da znamo koji je iskorišten),
 * a serveru šalje izraz u postfiksnom (RPN) obliku: indeksi brojeva i znakovi operacija.
 */

export type Op = '+' | '-' | '*' | '/';
export type ExprToken = { k: 'num'; i: number } | { k: 'op'; op: Op } | { k: 'lp' } | { k: 'rp' };
/** RPN element: broj = indeks ponuđenog broja (0..5), string = operacija. */
export type RpnItem = number | Op;

export const NUMBER_COUNT = 6;
export const MAX_RPN_LENGTH = 2 * NUMBER_COUNT - 1;
const LIMIT = 1e12;

const PREC: Record<Op, number> = { '+': 1, '-': 1, '*': 2, '/': 2 };
export const OP_LABEL: Record<Op, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };

export function isOp(x: unknown): x is Op {
  return x === '+' || x === '-' || x === '*' || x === '/';
}

/** Jedna operacija po pravilima igre; null = nije dozvoljeno. */
export function applyOp(a: number, b: number, op: Op): number | null {
  let r: number;
  switch (op) {
    case '+':
      r = a + b;
      break;
    case '-':
      r = a - b;
      break;
    case '*':
      r = a * b;
      break;
    case '/':
      if (b === 0 || a % b !== 0) return null;
      r = a / b;
      break;
  }
  return Math.abs(r) < LIMIT ? r : null;
}

/** Izračunaj RPN izraz; null ako je neispravan ili krši pravila. */
export function evalRpn(numbers: readonly number[], rpn: readonly RpnItem[]): number | null {
  if (rpn.length === 0 || rpn.length > MAX_RPN_LENGTH) return null;
  const used = new Set<number>();
  const stack: number[] = [];
  for (const item of rpn) {
    if (typeof item === 'number') {
      if (!Number.isInteger(item) || item < 0 || item >= numbers.length || used.has(item)) {
        return null;
      }
      used.add(item);
      stack.push(numbers[item]);
    } else if (isOp(item)) {
      if (stack.length < 2) return null;
      const b = stack.pop()!;
      const a = stack.pop()!;
      const r = applyOp(a, b, item);
      if (r === null) return null;
      stack.push(r);
    } else {
      return null;
    }
  }
  return stack.length === 1 ? stack[0] : null;
}

/** Infiks tokeni → RPN (shunting-yard). null ako izraz nije potpun/ispravan. */
export function toRpn(tokens: readonly ExprToken[]): RpnItem[] | null {
  const out: RpnItem[] = [];
  const ops: (Op | '(')[] = [];
  let expectOperand = true;
  for (const t of tokens) {
    if (t.k === 'num') {
      if (!expectOperand) return null;
      out.push(t.i);
      expectOperand = false;
    } else if (t.k === 'lp') {
      if (!expectOperand) return null;
      ops.push('(');
    } else if (t.k === 'rp') {
      if (expectOperand) return null;
      while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop() as Op);
      if (!ops.length) return null;
      ops.pop();
    } else {
      if (expectOperand) return null;
      while (ops.length) {
        const top = ops[ops.length - 1];
        if (top === '(' || PREC[top] < PREC[t.op]) break;
        out.push(ops.pop() as Op);
      }
      ops.push(t.op);
      expectOperand = true;
    }
  }
  if (expectOperand) return null;
  while (ops.length) {
    const top = ops.pop()!;
    if (top === '(') return null;
    out.push(top);
  }
  return out;
}

export function evaluateTokens(numbers: readonly number[], tokens: readonly ExprToken[]): number | null {
  const rpn = toRpn(tokens);
  return rpn ? evalRpn(numbers, rpn) : null;
}

/** Koliko je zagrada trenutno otvoreno. */
export function openParens(tokens: readonly ExprToken[]): number {
  let depth = 0;
  for (const t of tokens) {
    if (t.k === 'lp') depth++;
    else if (t.k === 'rp') depth--;
  }
  return depth;
}

/** Da li se token smije dodati na kraj izraza (za dugmad u UI-ju). */
export function canAppend(tokens: readonly ExprToken[], tok: ExprToken): boolean {
  const last = tokens[tokens.length - 1];
  const afterOperand = last !== undefined && (last.k === 'num' || last.k === 'rp');
  switch (tok.k) {
    case 'num':
      return !afterOperand && !tokens.some((t) => t.k === 'num' && t.i === tok.i);
    case 'lp':
      return !afterOperand;
    case 'rp':
      return afterOperand && openParens(tokens) > 0;
    case 'op':
      return afterOperand;
  }
}

/** Izraz kako ga igrač slaže (s njegovim zagradama). */
export function formatTokens(numbers: readonly number[], tokens: readonly ExprToken[]): string {
  return tokens
    .map((t) => {
      if (t.k === 'num') return String(numbers[t.i]);
      if (t.k === 'lp') return '(';
      if (t.k === 'rp') return ')';
      return ` ${OP_LABEL[t.op]} `;
    })
    .join('')
    .replace(/\( /g, '(')
    .replace(/ \)/g, ')');
}

/** RPN → čitljiv izraz s najmanje potrebnih zagrada. null ako je RPN neispravan. */
export function rpnToText(numbers: readonly number[], rpn: readonly RpnItem[]): string | null {
  const stack: { s: string; p: number }[] = [];
  for (const item of rpn) {
    if (typeof item === 'number') {
      if (item < 0 || item >= numbers.length) return null;
      stack.push({ s: String(numbers[item]), p: 3 });
    } else if (isOp(item)) {
      if (stack.length < 2) return null;
      const b = stack.pop()!;
      const a = stack.pop()!;
      const p = PREC[item];
      const left = a.p < p ? `(${a.s})` : a.s;
      const right = b.p < p || (b.p === p && (item === '-' || item === '/')) ? `(${b.s})` : b.s;
      stack.push({ s: `${left} ${OP_LABEL[item]} ${right}`, p });
    } else {
      return null;
    }
  }
  return stack.length === 1 ? stack[0].s : null;
}

// ---------------------------------------------------------------------------
// Rješavač (prikazuje se na kraju runde: „Računar je našao…“)
// ---------------------------------------------------------------------------

interface Node {
  v: number;
  rpn: RpnItem[];
}

export interface Solution {
  value: number;
  rpn: RpnItem[];
}

/**
 * Najbliže rješenje (tačno ako postoji). Traži samo kroz pozitivne međurezultate,
 * što je podskup dozvoljenih izraza, pa je rješenje uvijek ispravno po pravilima.
 */
export function solve(numbers: readonly number[], target: number): Solution {
  let best: Node = { v: numbers[0], rpn: [0] };
  let bestDiff = Math.abs(target - numbers[0]);
  const consider = (n: Node) => {
    const d = Math.abs(target - n.v);
    if (d < bestDiff || (d === bestDiff && n.rpn.length < best.rpn.length)) {
      best = n;
      bestDiff = d;
    }
  };
  const start: Node[] = numbers.map((v, i) => ({ v, rpn: [i] }));
  start.forEach(consider);

  const rec = (items: Node[]): boolean => {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        let a = items[i];
        let b = items[j];
        if (a.v < b.v) [a, b] = [b, a];
        const rest = items.filter((_, k) => k !== i && k !== j);
        const cands: Node[] = [{ v: a.v + b.v, rpn: [...a.rpn, ...b.rpn, '+'] }];
        if (b.v > 1) cands.push({ v: a.v * b.v, rpn: [...a.rpn, ...b.rpn, '*'] });
        if (a.v > b.v) cands.push({ v: a.v - b.v, rpn: [...a.rpn, ...b.rpn, '-'] });
        if (b.v > 1 && a.v % b.v === 0) cands.push({ v: a.v / b.v, rpn: [...a.rpn, ...b.rpn, '/'] });
        for (const c of cands) {
          consider(c);
          if (bestDiff === 0) return true;
          if (rest.length && rec([...rest, c])) return true;
        }
      }
    }
    return false;
  };
  rec(start);
  return { value: best.v, rpn: best.rpn };
}
