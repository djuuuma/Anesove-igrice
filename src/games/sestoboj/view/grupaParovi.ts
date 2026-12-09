/**
 * Parovi (`parovi`) u grupnoj igri: svi imaju iste parove, svako spaja na svojoj tabli (60 s,
 * jedan pokušaj po pojmu, redom odozgo). GrupaApp ga zove kroz tanke kuke (onGrupa / html /
 * tick / onAct / afterRender), isto kao GrupaSkockoPart (grupaSkocko.ts).
 *
 * Tabla i animacije su iste kao u dvoboju (SestobojApp: pitanje se otkuca, lijeva kolona padne
 * kao domine, desna se okrene; pogodak = linija u mojoj boji, promašaj = crvena linija pukne).
 * Moji potezi dolaze samo iz RPC-a (`moje`) — u javnom redu je samo napredak („5/8 · +8“).
 * Na kraju runde se desna kolona posloži u tačne parove (linije u mojoj boji za moje pogotke),
 * a ispod je lista svih igrača s 8 kvadratića (pogodak / promašaj / nije stigao) i bodovima.
 */
import { initial, type Grupa } from '../logic/grupa';
import {
  GRUPA_PAROVI_PLAY_MS,
  linkedRights,
  paroviDone,
  paroviProgressText,
  parseParoviMoje,
  rankParoviBoards,
  scoreParoviGrupa,
  type GrupaParoviPick,
  type GrupaParoviResult,
} from '../logic/grupaParovi';
import { PAIR_COUNT } from '../logic/parovi';
import { duelErrorMessage } from '../net/api';
import type { GrupaBackend, GrupaSnapshot } from '../net/grupaApi';
import type { SkockoChip } from './grupaSkocko';
import { drawParoviLines } from './shared/paroviLines';
import { esc, reducedMotion } from './shared/dom';
import { SPIN_FALLBACK_MS } from './shared/spin';
import { buzz } from './skockoView';

/** Šta GrupaParoviPart treba od GrupaApp-a. */
export interface GrupaParoviHost {
  readonly root: HTMLElement;
  vibrationOn(): boolean;
  backend(): GrupaBackend | null;
  grupa(): Grupa | null;
  me(): number | null;
  serverNow(): number;
  isSpinning(g: Grupa): boolean;
  render(): void;
  applySnapshot(s: GrupaSnapshot): void;
  sync(force: boolean): void;
  setError(msg: string): void;
}

/** Brzina kucanja pitanja (ms po slovu, najviše), kao u dvoboju. */
const TYPE_MS = 28;

export class GrupaParoviPart {
  /** Desni pojam poslan, čeka se odgovor (izbor zaključan). */
  private pending: number | null = null;
  /** Zadnji potez (animacija pogotka/promašaja), samo dok je tabla dugačka `n`. */
  private fx: { n: number; hit: boolean; l: number; r: number } | null = null;
  private fxTimer: ReturnType<typeof setTimeout> | undefined;
  /** Moja tabla u rundi `key` (iz `moje`; tuđe table stižu tek u rezultatu). */
  private board: { key: string; picks: GrupaParoviPick[] } = { key: '', picks: [] };
  /** Za koju rundu + broj poteza je tabla već tražena od servera (bez ponavljanja). */
  private asked = '';
  /** Runda čiji se pregled upravo slaže (desna kolona klizne u tačne parove). */
  private sortKey = '';
  private sortRun = '';
  private lockKey = '';

  constructor(private readonly h: GrupaParoviHost) {
    window.addEventListener('resize', this.onResize);
  }

  /** Nova runda (ili izlaz s ekrana): ništa iz prethodne runde ne smije ostati. */
  reset() {
    this.pending = null;
    this.fx = null;
    clearTimeout(this.fxTimer);
    this.board = { key: '', picks: [] };
    this.asked = '';
    this.sortKey = '';
    this.sortRun = '';
  }

  destroy() {
    this.reset();
    window.removeEventListener('resize', this.onResize);
  }

  private onResize = () => this.drawLines();

  private key(g: Grupa) {
    return `${g.id}:${g.stage}`;
  }

  private mine(g: Grupa): GrupaParoviPick[] {
    return this.board.key === this.key(g) ? this.board.picks : [];
  }

  /** Nova moja tabla (duža ili ista kao ona koju imam). */
  private setBoard(g: Grupa, list: GrupaParoviPick[]) {
    const k = this.key(g);
    if (this.board.key === k && list.length < this.board.picks.length) return;
    this.board = { key: k, picks: list };
  }

  private myDone(g: Grupa): boolean {
    const me = this.h.me();
    if (me === null) return true;
    const p = g.igraci[me];
    return p.left || p.submitted || paroviDone(this.mine(g).length);
  }

  private canInput(g: Grupa): boolean {
    const me = this.h.me();
    return (
      g.phase === 'play' &&
      !!g.parovi &&
      me !== null &&
      !this.myDone(g) &&
      this.pending === null &&
      !!this.h.backend() &&
      !this.h.isSpinning(g) &&
      g.deadline !== null &&
      this.h.serverNow() < g.deadline &&
      // tabla mora odgovarati javnom napretku (inače se još učitava)
      this.mine(g).length === (g.parovi.done[me] ?? 0)
    );
  }

  // -------------------------------------------------------------------------
  // Unos
  // -------------------------------------------------------------------------

  private async pick(r: number) {
    const g = this.h.grupa();
    const api = this.h.backend();
    if (!g || !api || !this.canInput(g)) return;
    const list = this.mine(g);
    if (linkedRights(list).has(r)) return;
    const l = list.length;
    this.pending = r;
    this.h.setError('');
    this.h.render();
    try {
      const s = await api.paroviPick(g.id, g.stage, l, r);
      this.pending = null;
      const next = parseParoviMoje(s.moje);
      if (next && s.grupa.id === g.id && s.grupa.stage === g.stage) {
        const last = next[l];
        if (last && next.length > l) {
          this.fx = { n: next.length, hit: last.ok, l: last.l, r: last.r };
          clearTimeout(this.fxTimer);
          // Animacija se pusti jednom; kasniji prikazi je ne ponavljaju.
          this.fxTimer = setTimeout(() => (this.fx = null), 900);
          if (this.h.vibrationOn()) buzz(last.ok ? 30 : [50, 40, 50]);
        }
        this.setBoard(g, next);
      }
      this.h.applySnapshot(s);
      this.h.render();
    } catch (e) {
      this.pending = null;
      this.h.setError(duelErrorMessage(e));
      this.h.render();
      this.h.sync(true);
    }
  }

  /** Tabla sa servera (poslije ponovnog ulaska ili ako mi fali potez). */
  private async load(g: Grupa, done: number) {
    const api = this.h.backend();
    const ask = `${this.key(g)}:${done}`;
    if (!api || this.asked === ask) return;
    this.asked = ask;
    try {
      const s = await api.moje(g.id);
      const list = parseParoviMoje(s.moje);
      if (list && s.grupa.id === g.id && s.grupa.stage === g.stage) this.setBoard(g, list);
      this.h.applySnapshot(s);
    } catch (e) {
      console.warn('Moja tabla Parova nije stigla:', e);
      this.asked = '';
    }
    this.h.render();
  }

  /** Klik na `[data-act]`; true ako su ga Parovi obradili. */
  onAct(act: string, el: HTMLElement): boolean {
    if (act !== 'gpar-pick') return false;
    void this.pick(Number(el.dataset.r));
    return true;
  }

  // -------------------------------------------------------------------------
  // Prelazi (zove applyGrupa PRIJE render())
  // -------------------------------------------------------------------------

  onGrupa(cur: Grupa | null, g: Grupa, live: boolean) {
    const res = g.stageResult?.type === 'parovi' ? g.stageResult : null;
    if (!g.parovi && !res) return;
    const k = this.key(g);
    if (this.board.key !== k) {
      this.board = { key: k, picks: [] };
      this.pending = null;
    }
    const me = this.h.me();
    // Pregled uživo (upravo završila runda): desna kolona se posloži u tačne parove.
    const same = live && cur !== null && cur.id === g.id && cur.stage === g.stage;
    if (res && same && cur!.phase === 'play' && this.sortRun !== k) this.sortKey = k;
    if (me === null) return;
    if (res) {
      // Moja tabla iz rezultata (npr. kad je runda završila dok sam čekao odgovor).
      const list = res.igraci[me]?.picks ?? [];
      if (list.length > this.mine(g).length) this.setBoard(g, list);
      return;
    }
    const done = g.parovi!.done[me] ?? 0;
    if (g.phase === 'play' && this.pending === null && done > this.mine(g).length) void this.load(g, done);
  }

  /** Poslije svakog render(): linije između parova i (jednom) slaganje pregleda. */
  afterRender() {
    const g = this.h.grupa();
    if (!g || (!g.parovi && g.stageResult?.type !== 'parovi')) return;
    const k = this.key(g);
    if (g.phase === 'reveal' && this.sortKey === k && this.sortRun !== k) {
      this.sortRun = k;
      void this.playSort(k);
      return;
    }
    this.drawLines();
  }

  private drawLines() {
    const me = this.h.me();
    const fx = this.fx;
    drawParoviLines(this.h.root, fx && !fx.hit ? fx : null, () => `sb-seat-${me ?? 0}`);
  }

  /** Pregled uživo: desni pojmovi kliznu sa svojih mjesta iz igre u red svog para, pa linije. */
  private async playSort(k: string) {
    const board = this.h.root.querySelector<HTMLElement>('.sb-gpar-sum');
    const stale = () => !board?.isConnected || this.h.grupa()?.phase !== 'reveal' || this.key(this.h.grupa()!) !== k;
    try {
      if (board && !reducedMotion()) {
        const rowsY = [...board.querySelectorAll<HTMLElement>('.sb-par-l')].map((e) => e.getBoundingClientRect().top);
        const moves = [...board.querySelectorAll<HTMLElement>('.sb-par-r')].map((e, n) => {
          const dy = (rowsY[Number(e.dataset.from)] ?? 0) - (rowsY[Number(e.dataset.row)] ?? 0);
          return e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
            duration: 650,
            delay: 400 + n * 80,
            easing: 'cubic-bezier(.6,0,.3,1.2)',
            fill: 'backwards',
          }).finished;
        });
        await Promise.all(moves);
      }
    } catch {
      // prekinuto (novi prikaz)
    } finally {
      this.sortKey = '';
      if (!stale() && board) {
        // Bez ponovnog crtanja (lista ispod bi ponovo „uletjela“): samo skini klasu i nacrtaj linije.
        board.classList.remove('sorting');
        board.dataset.fresh = '1';
        this.drawLines();
        delete board.dataset.fresh;
      } else this.drawLines();
    }
  }

  // -------------------------------------------------------------------------
  // Vrijeme (zove tick() svakih 250 ms)
  // -------------------------------------------------------------------------

  tick(g: Grupa) {
    if (!g.parovi || g.phase !== 'play' || g.deadline === null) return;
    const now = this.h.serverNow();
    // Rok je istekao, a pojmovi se još mogu birati → zaključaj ih.
    const k = `${this.key(g)}:${this.mine(g).length}`;
    if (now >= g.deadline && this.lockKey !== k && this.h.root.querySelector('.sb-par-r.pickable')) {
      this.lockKey = k;
      this.h.render();
    }
  }

  /** Puni krug prstena u ms. */
  clockTotal(): number {
    return GRUPA_PAROVI_PLAY_MS;
  }

  // -------------------------------------------------------------------------
  // Prikaz
  // -------------------------------------------------------------------------

  /** Kartica igrača na semaforu dok runda traje (null = obična kartica GrupaApp-a). */
  chip(g: Grupa, i: number): SkockoChip | null {
    const d = g.parovi;
    const p = g.igraci[i];
    if (!d || !p || g.phase !== 'play') return null;
    if (p.left) return { state: 'izašao', cls: 'left', done: false };
    if (this.h.isSpinning(g)) return { state: '&nbsp;', cls: '', done: false };
    const done = d.done[i] ?? 0;
    const text = paroviProgressText(done, d.hits[i] ?? 0);
    return paroviDone(done) ? { state: text, cls: 'done', done: true } : { state: text, cls: 'work', done: false };
  }

  /** Faza „generate“: prazne kolone 8 × 2. */
  idleHtml(): string {
    let cells = '';
    for (let i = 0; i < PAIR_COUNT; i++) {
      cells += `<div class="sb-par-item sb-par-l idle"><i class="sb-par-n">${i + 1}</i><span>?</span></div>
        <div class="sb-par-item sb-par-r idle"><span>?</span></div>`;
    }
    return `<div class="sb-par-board sb-par-board-idle">${cells}</div>`;
  }

  html(g: Grupa): string {
    if (g.phase === 'reveal') return this.revealHtml(g);
    const d = g.parovi;
    const me = this.h.me();
    if (!d || me === null) return `<p class="sb-center sb-muted">Učitavam rundu…</p>`;
    const list = this.mine(g);
    const spinning = this.h.isSpinning(g);
    const done = this.myDone(g);
    const loading = !done && list.length < (d.done[me] ?? 0);
    const over = g.deadline !== null && this.h.serverNow() >= g.deadline;
    const can = this.canInput(g);
    const cur = spinning || done || loading ? -1 : list.length;
    const fx = this.fx && this.fx.n === list.length ? this.fx : null;
    const byL = new Map(list.map((x) => [x.l, x]));
    const linked = new Map(list.filter((x) => x.ok).map((x) => [x.r, x.l]));
    const pts = scoreParoviGrupa(list);

    // Ulaz (za vrijeme vrtnje): pitanje se otkuca, lijeva kolona padne, desna se okrene.
    // Kašnjenja se računaju od početka vrtnje (serversko vrijeme), pa ponovno crtanje ne
    // pokreće animaciju ispočetka.
    const spinFrom = (g.playFrom ?? 0) - SPIN_FALLBACK_MS;
    const elapsed = spinning ? Math.max(0, this.h.serverNow() - spinFrom) : 0;
    const typeMs = Math.min(TYPE_MS, 1200 / Math.max(1, d.pitanje.length));
    const typed = d.pitanje.length * typeMs + 250;
    const dropAt = (i: number) => Math.round(typed + i * 110 - elapsed);
    const flipAt = (i: number) => Math.round(typed + PAIR_COUNT * 110 + 150 + i * 90 - elapsed);
    const shownQ = spinning ? Math.min(d.pitanje.length, Math.floor(elapsed / typeMs)) : d.pitanje.length;
    const question = spinning
      ? `<div class="sb-par-q" data-type="${esc(d.pitanje)}" data-type-from="${spinFrom}" data-type-ms="${typeMs}"><span>${esc(d.pitanje.slice(0, shownQ))}</span><span class="sb-par-ghost">${esc(d.pitanje.slice(shownQ))}</span></div>`
      : `<div class="sb-par-q">${esc(d.pitanje)}</div>`;

    let banner: string;
    let mine = false;
    if (spinning) banner = `<span class="sb-muted">Spremi se…</span>`;
    else if (done && pts === PAIR_COUNT * 2) banner = `<b>Sve si spojio!</b> <span class="sb-gpar-pts">+${pts}</span>`;
    else if (done) banner = `<b>Prošao si sve pojmove</b> <span class="sb-gpar-pts">+${pts}</span>`;
    else if (over) banner = `<b>Vrijeme je isteklo</b> <span class="sb-gpar-pts">+${pts}</span>`;
    else if (loading) banner = `<span class="sb-muted">Učitavam tvoju tablu…</span>`;
    else {
      mine = true;
      banner = `Spoji: <b class="sb-par-cur">${esc(d.left[cur] ?? '')}</b> <small class="sb-gpar-step">${cur + 1}/${PAIR_COUNT}</small>`;
    }

    let cells = '';
    for (let i = 0; i < PAIR_COUNT; i++) {
      const pk = byL.get(i);
      const lCls = [
        pk?.ok ? 'linked' : '',
        i === cur ? 'cur' : '',
        pk && !pk.ok ? 'missed' : '',
        fx?.hit && fx.l === i ? 'hit' : '',
        spinning ? 'drop' : '',
      ].join(' ');
      const lAttrs = pk?.ok ? `data-to="${pk.r}" data-by="me"` : '';
      cells += `<div class="sb-par-item sb-par-l ${lCls}" style="--i:${i}${spinning ? `;--d:${dropAt(i)}ms` : ''}" data-l="${i}" ${lAttrs}>
          <i class="sb-par-n">${i + 1}</i><span>${esc(d.left[i])}</span></div>`;

      const rl = linked.get(i);
      const pickable = can && rl === undefined;
      const rCls = [
        rl !== undefined ? 'linked' : '',
        fx && !fx.hit && fx.r === i ? 'miss' : '',
        fx?.hit && fx.r === i ? 'hit' : '',
        this.pending === i ? 'pending' : '',
        pickable ? 'pickable' : '',
        spinning ? 'flip' : '',
      ].join(' ');
      cells += `<button class="sb-par-item sb-par-r ${rCls}" style="--i:${i}${spinning ? `;--d:${flipAt(i)}ms` : ''}" data-act="gpar-pick" data-r="${i}" ${pickable ? '' : 'disabled'}>
          <span>${esc(d.right[i])}</span>${rl !== undefined ? `<i class="sb-par-n">${rl + 1}</i>` : ''}</button>`;
    }

    const waiting = g.igraci.filter((p, i) => i !== me && !p.left && !p.submitted).length;
    const bottom = done
      ? `<p class="sb-center sb-muted sb-gpar-wait">${
          waiting ? `Čekam ostale (još ${waiting} ${waiting === 1 ? 'igra' : 'igraju'})<span class="sb-dots"><i>.</i><i>.</i><i>.</i></span>` : 'Svi su završili.'
        }</p>`
      : '';
    return `
      <div class="sb-broj sb-parovi sb-gpar sb-seat-${me}">
        ${question}
        <div class="sb-par-banner ${mine ? 'mine' : ''}">${banner}</div>
        <div class="sb-par-board">
          <svg class="sb-par-lines" aria-hidden="true"></svg>
          ${cells}
        </div>
        ${bottom}
      </div>`;
  }

  /** 8 kvadratića jedne table: pogodak / promašaj / nije stigao. */
  private dotsHtml(picks: readonly GrupaParoviPick[]) {
    return Array.from({ length: PAIR_COUNT }, (_, l) => {
      const p = picks[l];
      return `<i class="${p ? (p.ok ? 'ok' : 'bad') : ''}"></i>`;
    }).join('');
  }

  private revealHtml(g: Grupa): string {
    const d = g.parovi;
    const res: GrupaParoviResult | null = g.stageResult?.type === 'parovi' ? g.stageResult : null;
    if (!d || !res) return `<p class="sb-center sb-muted">Računam bodove…</p>`;
    const me = this.h.me();
    const mine = me !== null ? (res.igraci[me]?.picks ?? this.mine(g)) : [];
    const myHit = new Set(mine.filter((x) => x.ok).map((x) => x.l));
    const sorting = this.sortKey === this.key(g);
    let cells = '';
    for (let i = 0; i < PAIR_COUNT; i++) {
      const r = res.key[i] ?? i;
      const cls = myHit.has(i) ? 'linked' : 'missed';
      cells += `<div class="sb-par-item sb-par-l ${cls}" data-l="${i}" data-to="${r}" data-by="${myHit.has(i) ? 'me' : 'none'}">
          <i class="sb-par-n">${i + 1}</i><span>${esc(d.left[i])}</span></div>
        <div class="sb-par-item sb-par-r ${cls}" data-r="${r}" data-from="${r}" data-row="${i}">
          <span>${esc(d.right[r] ?? '')}</span><i class="sb-par-n">${i + 1}</i></div>`;
    }
    const rows = rankParoviBoards(
      res.igraci,
      g.igraci.map((p) => p.left),
    )
      .map(({ i, place }, k) => {
        const p = g.igraci[i];
        const b = res.igraci[i] ?? { picks: [], points: 0 };
        const name = esc(i === me ? 'Ti' : p.name);
        const hits = b.picks.filter((x) => x.ok).length;
        const note = p.left ? 'izašao' : b.picks.length ? `${hits}/${PAIR_COUNT} tačno` : 'bez poteza';
        return `
          <li class="sb-gres sb-gpar-row sb-seat-${i} ${i === me ? 'me' : ''} ${p.left ? 'left' : ''}" data-seat="${i}" style="--d:${k * 90}ms">
            <span class="sb-grk">${place}.</span>
            <i class="sb-av" aria-hidden="true">${esc(initial(p.name))}</i>
            <div class="sb-gmid"><span class="sb-gpar-dots" aria-label="${note}">${this.dotsHtml(p.left ? [] : b.picks)}</span><small>${name} · ${note}</small></div>
            <span class="sb-gpts">+${b.points}</span>
          </li>`;
      })
      .join('');
    const last = g.stage + 1 >= g.stages.length;
    return `
      <div class="sb-broj sb-parovi sb-gpar ${me !== null ? `sb-seat-${me}` : ''}">
        <div class="sb-par-q sb-gpar-q">${esc(d.pitanje)}</div>
        <div class="sb-par-board sb-par-board-sum sb-gpar-sum ${sorting ? 'sorting' : ''}">
          <svg class="sb-par-lines" aria-hidden="true"></svg>
          ${cells}
        </div>
        <ol class="sb-gres-list sb-gpar-list">${rows}</ol>
        <p class="sb-center sb-muted">${last ? 'Kraj partije' : 'Sljedeća runda'} za <b data-timer-plain>–</b></p>
      </div>`;
  }
}
