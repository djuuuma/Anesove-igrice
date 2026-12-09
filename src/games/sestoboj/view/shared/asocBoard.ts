/**
 * Tabla Asocijacija: četiri kvadranta (A gore lijevo, B gore desno, C dolje lijevo, D dolje
 * desno), u svakom 4 polja i rješenje kolone okrenuto ka sredini; u sredini konačno rješenje.
 * Bez stanja runde → prazna tabla (prije generisanja). U pregledu se pokaže sve.
 *
 * Samo prikaz: ko je na potezu, šta se šalje i šta je ukucano daje ekran koji je koristi.
 * Boja igrača ide preko `ownerCls` (dvoboj: `sb-side-p1`, grupna igra: svoja klasa).
 */
import { canGuessTarget, COLUMN_LETTERS, FINAL, MAX_GUESS, mayOpen } from '../../logic/asocijacije';
import type { AsocStageData, AsocStageResult, Side } from '../../logic/duel';
import { esc } from './dom';

/** Zadnji potez za animaciju: nova polja (okreću se), pogođen / promašen cilj. */
export interface AsocFx {
  move: number;
  opened: number[];
  /** Rješenja kolona koja je otkrilo konačno rješenje (okreću se poslije svojih polja). */
  cols: number[];
  hit: number | null;
  miss: number | null;
}

export interface AsocBoardState {
  data: AsocStageData | null;
  res: AsocStageResult | null;
  /** Pregled runde: pokaži i neotvorena polja i rješenja iz `res`. */
  reveal: boolean;
  /** Polja upravo padaju na tablu (vrtnja prije početka runde). */
  spinning: boolean;
  /** Koliko ms traje vrtnja (kašnjenja ulazne animacije se računaju od njenog početka). */
  elapsed: number;
  /** Animacija zadnjeg poteza (samo ako je za trenutni potez). */
  fx: AsocFx | null;
  /** Moj potez u igri (unos rješenja se smije pokazati, i dok se šalje). */
  myMove: boolean;
  /** Moj potez i mogu odmah igrati (ništa se ne šalje, ima veze sa serverom). */
  myTurn: boolean;
  /** Šta igrač pogađa (0..3 kolona, 4 konačno); null = unos zatvoren. */
  target: number | null;
  /** Ukucan odgovor. */
  text: string;
  /** Potez se upravo šalje. */
  pending: boolean;
  /** CSS klasa boje igrača koji je riješio kolonu / konačno. */
  ownerCls: (by: Side) => string;
}

export function renderAsocBoard(s: AsocBoardState) {
  const { data, res, reveal, spinning, elapsed, fx, myTurn } = s;
  const canOpen = myTurn && !!data && mayOpen(data);
  const dropAt = (i: number) => Math.round(250 + (i % 4) * 90 + Math.floor(i / 4) * 360 - elapsed);
  const many = (fx?.opened.length ?? 0) > 1;
  // Čija je kolona: ko ju je pogodio, a kad je pogođeno konačno — sve ostale su tog igrača.
  const owner = (c: number) => data?.cols[c]?.by ?? data?.final?.by ?? null;

  const field = (i: number) => {
    const label = `${COLUMN_LETTERS[Math.floor(i / 4)]}${(i % 4) + 1}`;
    const text = data?.fields[i] ?? (reveal ? res!.fields[i] : null);
    const openedNow = !!fx?.opened.includes(i);
    const order = fx?.opened.indexOf(i) ?? 0;
    const pick = canOpen && text === null;
    const own = text !== null ? owner(Math.floor(i / 4)) : null;
    const cls = [
      'sb-asoc-f',
      text !== null ? 'open' : 'closed',
      own ? `owned ${s.ownerCls(own)}` : '',
      reveal && !own && data?.fields[i] === null ? 'ghost' : '',
      openedNow ? 'turn' : '',
      pick ? 'pickable' : '',
      spinning ? 'drop' : '',
    ].join(' ');
    const delay = spinning ? `--d:${dropAt(i)}ms` : openedNow && many ? `--d:${order * 70}ms` : '';
    const inner = text !== null ? `<span>${esc(text)}</span>` : `<span class="sb-asoc-lbl">${label}</span>`;
    return pick
      ? `<button class="${cls}" style="${delay}" data-act="asoc-open" data-f="${i}" aria-label="Otvori ${label}">${inner}</button>`
      : `<div class="${cls}" style="${delay}" data-f="${i}">${inner}</div>`;
  };
  const solution = (t: number) => {
    const solved = t === FINAL ? data?.final : data?.cols[t];
    const word = solved?.word ?? (reveal ? (t === FINAL ? res!.final : res!.cols[t]) : null);
    const can = myTurn && !!data && canGuessTarget(data, t);
    // Kolona koju je otkrilo konačno rješenje: boja onoga ko je pogodio konačno.
    const byFinal = !solved && t !== FINAL && word ? (data?.final?.by ?? null) : null;
    const flipNow = t !== FINAL && !!fx?.cols.includes(t);
    // Unos odgovora stoji u samom izabranom rješenju (kolona ili konačno).
    const editing = s.myMove && !!data && s.target === t && canGuessTarget(data, t);
    // Zadnji promašaj ostaje upisan u polju koje je pogađano, dok ne dođe sljedeći potez.
    const tried =
      !word && !editing && data?.last?.kind === 'guess' && data.last.target === t && !data.last.ok
        ? (data.last.text ?? '')
        : null;
    const cls = [
      t === FINAL ? 'sb-asoc-final' : 'sb-asoc-sol',
      solved ? `solved ${s.ownerCls(solved.by)}` : byFinal ? `solved ${s.ownerCls(byFinal)}` : word ? 'missed' : '',
      flipNow ? 'turn' : '',
      can ? 'pickable' : '',
      s.target === t ? 'active' : '',
      editing ? 'editing' : '',
      tried !== null ? 'tried' : '',
      fx?.hit === t ? 'hit' : '',
      fx?.miss === t ? 'miss' : '',
      spinning ? 'drop' : '',
    ].join(' ');
    const empty = t === FINAL ? 'Konačno rješenje' : `${COLUMN_LETTERS[t]} ?`;
    const pts = solved ? `<i class="sb-asoc-pts">+${solved.pts}</i>` : '';
    const inner = word
      ? `<span>${esc(word)}</span>${pts}`
      : tried !== null
        ? `<span class="sb-asoc-tried">„${esc(tried)}“ ✗</span>`
        : `<span class="sb-asoc-lbl">${empty}</span>`;
    const delay = spinning
      ? `style="--d:${Math.round((t === FINAL ? 1900 : 1650) - elapsed)}ms"`
      : flipNow
        ? `style="--d:${(fx?.opened.length ?? 0) * 70 + fx!.cols.indexOf(t) * 120}ms"`
        : '';
    if (editing) {
      const what = t === FINAL ? 'Konačno rješenje' : `Rješenje kolone ${COLUMN_LETTERS[t]}`;
      const off = s.pending ? 'disabled' : '';
      return `<div class="${cls}" ${delay} data-asoc-t="${t}">
        <input data-field="asoc" class="sb-asoc-text" type="text" maxlength="${MAX_GUESS}" aria-label="${what}"
          autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="send"
          placeholder="${t === FINAL ? 'Konačno?' : `${COLUMN_LETTERS[t]}?`}" ${off}>
        <button class="sb-asoc-mini" data-act="asoc-cancel" aria-label="Odustani" ${off}>✕</button>
        <button class="sb-asoc-mini go" data-act="asoc-guess" aria-label="Pogodi" ${off || (s.text.trim() ? '' : 'disabled')}>✓</button>
      </div>`;
    }
    return can
      ? `<button class="${cls}" ${delay} data-act="asoc-pick" data-t="${t}" data-asoc-t="${t}">${inner}</button>`
      : `<div class="${cls}" ${delay} data-asoc-t="${t}">${inner}</div>`;
  };
  const quad = (c: number) => {
    const fields = [0, 1, 2, 3].map((r) => field(c * 4 + r));
    // Gornji kvadranti: polja odozgo, rješenje dolje (ka sredini); donji obrnuto.
    const body = c < 2 ? fields.join('') + solution(c) : solution(c) + fields.reverse().join('');
    return `<div class="sb-asoc-q sb-asoc-q${c}">${body}</div>`;
  };
  return `
    <div class="sb-asoc-board ${data || reveal ? '' : 'idle'}">
      ${quad(0)}${quad(1)}
      ${solution(FINAL)}
      ${quad(2)}${quad(3)}
    </div>`;
}
