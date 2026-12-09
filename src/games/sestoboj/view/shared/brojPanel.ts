/**
 * Moj broj (`broj`): pločice s brojevima, slot mašina i ploča za slaganje izraza. Samo
 * prikaz — složeni izraz (tokeni) drži ekran koji ga koristi.
 */
import { iconSvg } from '../../../../lib/icons';
import { canAppend, evaluateTokens, formatTokens, OP_LABEL, type ExprToken, type Op } from '../../logic/broj';
import { esc } from './dom';

/** Vrsta broja na svakom od 6 mjesta (za nasumične vrijednosti u vrtnji). */
const SPIN_KINDS = ['small', 'small', 'small', 'small', 'mid', 'big'];

/** 6 praznih pločica (prije izvlačenja) ili pločica koje se vrte. */
export function renderIdleTiles(spin = false) {
  return SPIN_KINDS.map(
    (k, i) =>
      `<button class="sb-tile ${i >= 4 ? 'sb-tile-big' : ''} ${spin ? 'spin' : 'idle'}" disabled
         ${spin ? `data-spin="${k}"` : ''}>${spin ? '' : '?'}</button>`,
  ).join('');
}

/**
 * Ekran runde dok se brojevi izvlače: staju jedan po jedan, ciljni broj zadnji.
 * `stops` ima 7 trenutaka (6 brojeva pa ciljni broj).
 */
export function renderBrojSpin(numbers: number[], target: number, stops: number[], now: number) {
  const tiles = numbers
    .map((n, i) => {
      const stop = stops[i];
      const big = i >= 4 ? 'sb-tile-big' : '';
      return now >= stop
        ? `<button class="sb-tile ${big}" disabled>${n}</button>`
        : `<button class="sb-tile ${big} spin" disabled data-spin="${SPIN_KINDS[i]}" data-stop="${stop}" data-label="${n}"></button>`;
    })
    .join('');
  const tStop = stops[numbers.length];
  const targetEl =
    now >= tStop
      ? `<div class="sb-target">${target}</div>`
      : `<div class="sb-target sb-target-spin" data-spin="target" data-stop="${tStop}" data-label="${target}"></div>`;
  return `
    <div class="sb-broj">
      <div class="sb-target-label">Ciljni broj</div>
      ${targetEl}
      <div class="sb-expr"><div class="sb-expr-text sb-muted">Izvlačim brojeve…</div></div>
      <div class="sb-tiles">${tiles}</div>
    </div>`;
}

export interface BrojPanelState {
  numbers: number[];
  target: number;
  tokens: ExprToken[];
  submitted: boolean;
  submitting: boolean;
  /** Prvi prikaz poslije izvlačenja → brojevi „slete“. */
  land: boolean;
  /** Tekst dok se čekaju ostali igrači (npr. „Čekam protivnika“). */
  waitText: string;
}

/** Ploča za slaganje izraza: ciljni broj, izraz i vrijednost, brojevi, operacije, „Predaj“. */
export function renderBrojPanel(s: BrojPanelState) {
  const { numbers, tokens, submitted, land } = s;
  const value = evaluateTokens(numbers, tokens);
  const expr = tokens.length
    ? esc(formatTokens(numbers, tokens))
    : '<span class="sb-muted">Složi izraz od brojeva…</span>';
  const nums = numbers
    .map((n, i) => {
      const used = tokens.some((t) => t.k === 'num' && t.i === i);
      const ok = !submitted && canAppend(tokens, { k: 'num', i });
      return `<button class="sb-tile ${i >= 4 ? 'sb-tile-big' : ''} ${used ? 'used' : ''} ${land ? 'land' : ''}"
        style="--i:${i}" data-act="num" data-i="${i}" ${ok ? '' : 'disabled'}>${n}</button>`;
    })
    .join('');
  const opBtn = (op: Op) =>
    `<button class="sb-key" data-act="op" data-op="${op}" ${!submitted && canAppend(tokens, { k: 'op', op }) ? '' : 'disabled'}>${OP_LABEL[op]}</button>`;
  const can = (t: ExprToken) => !submitted && canAppend(tokens, t);
  const diff = value === null ? null : Math.abs(s.target - value);

  return `
    <div class="sb-broj">
      <div class="sb-target-label">Ciljni broj</div>
      <div class="sb-target ${land ? 'land' : ''}">${s.target}</div>
      <div class="sb-expr ${submitted ? 'done' : ''}">
        <div class="sb-expr-text">${expr}</div>
        <div class="sb-expr-value">${
          value === null ? '= ?' : `= ${value}${diff === 0 ? ' <b class="sb-exact">tačno!</b>' : ''}`
        }</div>
      </div>
      <div class="sb-tiles">${nums}</div>
      <div class="sb-keys">
        ${opBtn('+')}${opBtn('-')}${opBtn('*')}${opBtn('/')}
        <button class="sb-key" data-act="lp" ${can({ k: 'lp' }) ? '' : 'disabled'}>(</button>
        <button class="sb-key" data-act="rp" ${can({ k: 'rp' }) ? '' : 'disabled'}>)</button>
        <button class="sb-key sb-key-soft" data-act="back" ${!submitted && tokens.length ? '' : 'disabled'} aria-label="Obriši zadnje">${iconSvg('obrisi')}</button>
        <button class="sb-key sb-key-soft" data-act="clear" ${!submitted && tokens.length ? '' : 'disabled'}>C</button>
      </div>
      ${
        submitted
          ? `<p class="sb-center sb-waiting">${esc(s.waitText)}<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>`
          : `<button class="sb-btn sb-btn-main" data-act="submit" ${value === null || s.submitting ? 'disabled' : ''}>
               ${s.submitting ? 'Šaljem…' : 'Predaj'}</button>`
      }
    </div>`;
}
