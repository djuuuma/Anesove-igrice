/**
 * Slagalica (`rijec`): pločice, slot mašina i ploča za slaganje riječi. Samo prikaz — stanje
 * (izabrana slova, redoslijed pločica, provjera riječi) drži ekran koji ga koristi.
 */
import { iconSvg } from '../../../../lib/icons';
import { MIN_WORD, tileLabel, VOWELS } from '../../logic/slagalica';
import { esc } from './dom';

/** Pločica slova: samoglasnici u drugoj boji (lakše se snalazi). */
export function letterTile(t: string, attrs: string, cls = '') {
  const vowel = VOWELS.has(t) ? 'sb-tile-big' : '';
  return `<button class="sb-tile ${vowel} ${cls}" ${attrs}>${esc(tileLabel(t))}</button>`;
}

/** 12 praznih pločica (prije izvlačenja) ili pločica koje se vrte. */
export function renderIdleLetters(spin = false) {
  return Array.from(
    { length: 12 },
    () =>
      `<button class="sb-tile ${spin ? 'spin' : 'idle'}" disabled ${spin ? 'data-spin="letter"' : ''}>${spin ? '' : '?'}</button>`,
  ).join('');
}

/**
 * Slot mašina: sva slova se vrte, pa staju jedno po jedno slijeva nadesno (`stops`, serversko
 * vrijeme). Već stala slova se pri ponovnom prikazu ne vrte.
 */
export function renderSlotLetters(letters: string[], stops: number[], now: number) {
  return letters
    .map((t, i) => {
      const stop = stops[i];
      if (now >= stop) return letterTile(t, 'disabled');
      return `<button class="sb-tile spin" disabled data-spin="letter" data-stop="${stop}"
        data-label="${esc(tileLabel(t))}" ${VOWELS.has(t) ? 'data-vowel="1"' : ''}></button>`;
    })
    .join('');
}

/** Ekran runde dok se slova izvlače. */
export function renderRijecSpin(letters: string[], stops: number[], now: number) {
  return `
    <div class="sb-broj">
      <div class="sb-word sb-word-idle"><span class="sb-muted">Izvlačim slova…</span></div>
      <div class="sb-tiles sb-letters">${renderSlotLetters(letters, stops, now)}</div>
    </div>`;
}

export interface RijecPanelState {
  letters: string[];
  /** Redoslijed prikaza pločica (indeksi u `letters`). */
  tileOrder: number[];
  /** Izabrane pločice, redom. */
  picked: number[];
  /** Upravo dodano slovo u riječi (samo ono „iskoči“), -1 = nijedno. */
  chipPop: number;
  submitted: boolean;
  submitting: boolean;
  /** Provjera složene riječi: true/false, 'pending' ili undefined (nije provjereno). */
  check: boolean | 'pending' | undefined;
  /** Provjera riječi je moguća (ima veze sa serverom). */
  canCheck: boolean;
  /** Prvi prikaz poslije izvlačenja → pločice „slete“. */
  land: boolean;
  /** Tekst dok se čekaju ostali igrači (npr. „Čekam protivnika“). */
  waitText: string;
}

/** Ploča za slaganje riječi: složena riječ, 12 pločica, tipke i „Predaj“. */
export function renderRijecPanel(s: RijecPanelState) {
  const { letters, picked, submitted, check } = s;
  const chips = picked
    .map(
      (i, pos) =>
        `<button class="sb-chip ${pos === s.chipPop ? 'pop' : ''}" data-act="unpick" data-pos="${pos}" ${submitted ? 'disabled' : ''}
           aria-label="Vrati slovo ${esc(tileLabel(letters[i]))}">${esc(tileLabel(letters[i]))}</button>`,
    )
    .join('');
  const status =
    picked.length === 0
      ? ''
      : picked.length < MIN_WORD
        ? `<span class="sb-muted">najmanje ${MIN_WORD} slova</span>`
        : check === true
          ? '<b class="sb-ok">✓ riječ postoji</b>'
          : check === false
            ? '<b class="sb-bad">✗ nema u rječniku</b>'
            : s.canCheck
              ? '<span class="sb-muted">provjeravam…</span>'
              : '';
  const tiles = s.tileOrder
    .map((i, slot) => {
      const used = picked.includes(i);
      return letterTile(
        letters[i],
        `style="--i:${slot}" data-act="letter" data-i="${i}" ${submitted || used ? 'disabled' : ''}`,
        `${used ? 'used' : ''} ${s.land ? 'land' : ''}`,
      );
    })
    .join('');
  const can = !submitted && picked.length > 0;

  return `
    <div class="sb-broj">
      <div class="sb-word ${submitted ? 'done' : ''} ${check === false ? 'bad' : check === true ? 'ok' : ''}">
        <div class="sb-chips">${chips || '<span class="sb-muted">Tapni slova…</span>'}</div>
        <div class="sb-word-meta">
          <span>${picked.length === 0 ? '&nbsp;' : `<b>${picked.length}</b> ${picked.length === 1 ? 'slovo' : 'slova'}`}</span>
          ${status}
        </div>
      </div>
      <div class="sb-tiles sb-letters">${tiles}</div>
      <div class="sb-keys sb-keys-3">
        <button class="sb-key sb-key-soft" data-act="shuffle" ${submitted ? 'disabled' : ''} aria-label="Izmiješaj slova">${iconSvg('izmijesaj')}</button>
        <button class="sb-key sb-key-soft" data-act="back" ${can ? '' : 'disabled'} aria-label="Obriši zadnje">${iconSvg('obrisi')}</button>
        <button class="sb-key sb-key-soft" data-act="clear" ${can ? '' : 'disabled'}>C</button>
      </div>
      ${
        submitted
          ? `<p class="sb-center sb-waiting">${esc(s.waitText)}<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span></p>`
          : `<button class="sb-btn sb-btn-main" data-act="submit" ${picked.length < MIN_WORD || s.submitting ? 'disabled' : ''}>
               ${s.submitting ? 'Šaljem…' : 'Predaj'}</button>`
      }
    </div>`;
}

/**
 * Kucanje na tastaturi: slovo → prva slobodna pločica s tim slovom, a ako je nema, prvi
 * slobodni dvoznak koji tim slovom počinje (dž, lj, nj). -1 = nema takve pločice.
 */
export function pickByKeyIndex(letters: readonly string[], picked: readonly number[], key: string): number {
  const c = key.toLocaleLowerCase('bs');
  const free = (pred: (t: string) => boolean) => letters.findIndex((t, i) => !picked.includes(i) && pred(t));
  const i = free((t) => t === c);
  return i >= 0 ? i : free((t) => t.length === 2 && t[0] === c);
}

/** Izmiješan redoslijed pločica (Fisher–Yates). */
export function shuffleOrder(order: readonly number[], rnd: () => number = Math.random): number[] {
  const o = [...order];
  for (let i = o.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}
