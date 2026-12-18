/**
 * Kraj partije, dizajn „Semafor“ (mockups/sestoboj-kraj.html): semafor s ukupnim rezultatom,
 * ishod i tabela bodova po igrama. Pobjednikova boja preplavi njegovu polovinu, padne medalja,
 * a pobjedniku polete konfete iz donjih uglova.
 *
 * Konačan izgled je uvijek u DOM-u; animacije samo vode do njega (fill: backwards). Zato
 * preskakanje, „manje animacija“ i prekid u bilo kom trenutku uvijek ostave tačan rezultat.
 *
 * Dno ekrana (dugmad, „Revanš“ i poziv protivnika, poruka) se osvježava samo za sebe
 * (refreshFoot), da poziv za revanš ne prekine animaciju pobjede.
 */
import { iconSvg } from '../../../lib/icons';
import { other, type Duel, type Side } from '../logic/duel';
import { gameScores, type GameScore } from '../logic/kraj';
import { revansOffer } from '../logic/revans';
import { miniGameIntro, miniGameName } from '../names';
import { esc } from './shared/dom';

/** Stanje dugmadi na dnu: akcija u toku i poruka (npr. greška revanša). */
export interface KrajFoot {
  busy: boolean;
  error: string;
}

interface KrajHost {
  root: HTMLElement;
  /** Sloj iznad igre (konfete se ne skrolaju sa sadržajem). */
  fx: HTMLElement;
  reducedMotion(): boolean;
}

const POP = 'cubic-bezier(.34,1.56,.64,1)';
/** Razmak između redova tabele i kad počinje prvi (ms). */
const STEP_MS = 430;
const START_MS = 350;

/** Pravi znak minus (−3), ne crtica. */
const fmt = (n: number) => (n < 0 ? `−${-n}` : String(n));
const neg = (n: number) => (n < 0 ? ' neg' : '');

/** Vlastita medalja; kruna u igri već označava domaćina runde. Boje su u kraj.css. */
const MEDAL = `
  <svg class="sb-kraj-medal-svg" viewBox="0 0 46 50" aria-hidden="true">
    <path class="ribbon" d="M10 28 4 48l9-3 6 5 4-16 4 16 6-5 9 3-6-20Z" />
    <circle class="edge" cx="23" cy="20" r="19" /><circle class="gold" cx="23" cy="18" r="18" />
    <circle class="shine" cx="23" cy="18" r="13" />
    <path class="star" transform="translate(23 18.5)" d="M0-10 2.9-3.6 9.8-2.9 4.6 1.8 6.1 8.6 0 5-6.1 8.6-4.6 1.8-9.8-2.9-2.9-3.6Z" />
  </svg>`;

export class KrajPart {
  private anims: Animation[] = [];
  /** Partija čija je animacija već puštena (ponovno crtanje je ne pušta opet). */
  private playedId = '';
  private view: { d: Duel; me: Side; games: GameScore[] | null } | null = null;
  /** Zadnje nacrtano dno (refreshFoot ga mijenja samo kad se promijeni). */
  private footShown = '';

  constructor(private readonly h: KrajHost) {}

  html(d: Duel, me: Side, foot: KrajFoot): string {
    const opp = other(me);
    const games = gameScores(d);
    this.view = { d, me, games };
    const total = { p1: d.p1Score, p2: d.p2Score };
    const oppName = esc((opp === 'p1' ? d.p1Name : d.p2Name) ?? 'Protivnik');
    const winner: Side | null = d.winner === null ? null : d.winner === d.p1 ? 'p1' : 'p2';
    const res = winner === null ? 'draw' : winner === me ? 'won' : 'lost';
    const title = { won: 'Pobjeda!', lost: 'Poraz', draw: 'Neriješeno!' }[res];
    const note = !d.forfeitBy
      ? ''
      : d.forfeitBy === (me === 'p1' ? d.p1 : d.p2)
        ? 'Partija je završena tvojom predajom'
        : `${oppName} predaje partiju`;

    const half = (side: Side, name: string) => {
      const win = winner === side;
      return `
        <div class="sb-kraj-half sb-side-${side} ${win ? 'win' : ''}">
          ${win ? `<div class="sb-kraj-flood"></div><div class="sb-kraj-medal"><div class="sb-kraj-float">${MEDAL}</div></div>` : ''}
          <span class="sb-kraj-name">${name}</span>
          <b class="sb-kraj-total${neg(total[side])}" data-total="${side}">${fmt(total[side])}</b>
        </div>`;
    };
    const cell = (g: GameScore, side: Side) => {
      const win = g.winner === side;
      const star = win ? '<small aria-hidden="true">★</small>' : '';
      const text = g.state === 'none' ? '–' : fmt(g[side]);
      const cls = win ? ' win' : (g.winner === 'tie' ? ' tie' : '') + (g.state === 'none' ? '' : neg(g[side]));
      return `<b class="sb-kraj-pts sb-side-${side}${cls}">${side === me ? text + star : star + text}</b>`;
    };
    const row = (g: GameScore) => {
      const sub =
        g.winner === 'tie' ? 'izjednačeno' : { done: '', cut: 'prekinuto', none: 'nije odigrano' }[g.state];
      const better = g.winner === me ? 'bolji rezultat: ti' : g.winner === opp ? `bolji rezultat: ${oppName}` : '';
      return `
        <div class="sb-kraj-row ${g.state}" role="listitem">
          ${cell(g, me)}
          <span class="sb-kraj-game">
            <i aria-hidden="true">${iconSvg(miniGameIntro(g.type).icon)}</i>
            <span>${esc(miniGameName(g.type))}${sub ? `<em>${sub}</em>` : ''}</span>
            ${better ? `<span class="sb-kraj-sr">${better}</span>` : ''}
          </span>
          ${cell(g, opp)}
        </div>`;
    };
    // Slova naslova su odvojena samo za animaciju; čitač ekrana čita cijelu riječ.
    const letters = [...title].map((c) => `<span aria-hidden="true">${c}</span>`).join('');
    return `
      <div class="sb-page sb-kraj ${res}" data-kraj>
        <div class="sb-kraj-board">${half(me, 'Ti')}${half(opp, oppName)}</div>
        <div class="sb-kraj-head">
          <h1 aria-label="${title}">${letters}</h1>
          ${note ? `<p>${note}</p>` : ''}
        </div>
        ${games ? `<div class="sb-kraj-rows" role="list" aria-label="Bodovi po igrama">${games.map(row).join('')}</div>` : ''}
        <div class="sb-kraj-foot" data-kraj-foot>${(this.footShown = this.footHtml(d, me, foot))}</div>
      </div>`;
  }

  /**
   * Dugmad na dnu. S revanšom (0044): „Revanš“ (ili „Prihvati revanš“ kad ga protivnik traži)
   * i „Novi dvoboj“; baza bez revanša → samo „Novi dvoboj“ kao i prije.
   */
  private footHtml(d: Duel, me: Side, f: KrajFoot): string {
    const msg = f.error ? `<p class="sb-msg">${esc(f.error)}</p>` : '';
    const back = '<button class="sb-link" data-act="exit">Nazad na igrice</button>';
    const offer = revansOffer(d.revans, me === 'p1' ? d.p1 : d.p2);
    if (offer === 'off') return `${msg}<button class="sb-btn sb-btn-main" data-act="lobby">Novi dvoboj</button>${back}`;
    const dis = f.busy ? ' disabled' : '';
    const oppName = esc((me === 'p1' ? d.p2Name : d.p1Name) ?? 'Protivnik');
    const invite = offer === 'invite';
    return `
      ${invite ? `<p class="sb-kraj-revans" role="status"><b>${oppName}</b> traži revanš!</p>` : ''}
      ${msg}
      <div class="sb-kraj-acts">
        <button class="sb-btn sb-btn-main${invite ? ' sb-kraj-pulse' : ''}" data-act="revans"${dis}>${invite ? 'Prihvati revanš' : 'Revanš'}</button>
        <button class="sb-btn" data-act="lobby"${dis}>Novi dvoboj</button>
      </div>
      ${back}`;
  }

  /** Kraj je već na ekranu: osvježi samo dno (poziv za revanš, dugmad, poruka). */
  refreshFoot(d: Duel, me: Side, foot: KrajFoot) {
    const el = this.h.root.querySelector<HTMLElement>('[data-kraj-foot]');
    const html = this.footHtml(d, me, foot);
    if (!el || html === this.footShown) return;
    this.footShown = html;
    el.innerHTML = html;
  }

  /**
   * Ovaj kraj je već na ekranu → ne crtaj ga opet. Npr. protivnik ode sa ekrana (prisustvo
   * traži novo crtanje), a to bi prekinulo animaciju pobjede. Revanš se ne gleda: njega
   * prikazuje refreshFoot.
   */
  shows(d: Duel): boolean {
    const same = (x: Duel) => JSON.stringify({ ...x, revans: null });
    return !!this.view && !!this.h.root.querySelector('[data-kraj]') && same(this.view.d) === same(d);
  }

  /** Nakon crtanja: pusti animaciju jednom po partiji. */
  afterRender() {
    const page = this.h.root.querySelector<HTMLElement>('[data-kraj]');
    this.stop();
    if (!page || !this.view || this.playedId === this.view.d.id) return;
    this.playedId = this.view.d.id;
    // Predaja usred zavjese ili leta bodova: ništa ne smije ostati preko rezultata.
    this.h.fx.replaceChildren();
    if (this.h.reducedMotion()) return;
    page.addEventListener('click', this.skip);
    this.play(page, this.view);
  }

  /** Prekini animaciju; na ekranu ostaje konačan izgled. */
  stop() {
    if (!this.anims.length) return;
    for (const a of this.anims) {
      a.onfinish = null;
      a.cancel();
    }
    this.anims = [];
    this.h.fx.querySelectorAll('.sb-kraj-bit').forEach((el) => el.remove());
  }

  private skip = () => {
    this.stop();
    if (this.view) this.totals(this.view.d.p1Score, this.view.d.p2Score);
  };

  private add(el: Element | null, frames: Keyframe[], delay: number, duration: number, easing = POP) {
    if (el) this.anims.push(el.animate(frames, { delay, duration, easing, fill: 'backwards' }));
  }

  /**
   * Prazna animacija umjesto setTimeout-a: bodovi i pokreti dijele isti sat, pa zbir ne može
   * „pobjeći“ ispred redova kad telefon uspori ili je kartica skrivena.
   */
  private at(ms: number, fn: () => void) {
    const a = this.h.root.animate([], { duration: ms });
    a.onfinish = fn;
    this.anims.push(a);
  }

  private totals(p1: number, p2: number, pop = false) {
    for (const [side, v] of [['p1', p1], ['p2', p2]] as const) {
      const el = this.h.root.querySelector(`[data-total="${side}"]`);
      if (!el || el.textContent === fmt(v)) continue;
      el.textContent = fmt(v);
      el.classList.toggle('neg', v < 0);
      if (pop) this.add(el, [{ transform: 'scale(1.35)' }, { transform: 'none' }], 0, 300, 'ease-out');
    }
  }

  private play(page: HTMLElement, { d, me, games }: NonNullable<KrajPart['view']>) {
    const $ = (q: string) => page.querySelector<HTMLElement>(q);
    page.querySelectorAll('.sb-kraj-row').forEach((row, i) => {
      const t = START_MS + i * STEP_MS - 200;
      this.add(row, [{ opacity: 0, transform: `translateX(${i % 2 ? 60 : -60}px)` }, { opacity: 1, transform: 'none' }], t, 380);
      row.querySelectorAll('.sb-kraj-pts').forEach((el) =>
        this.add(el, [{ transform: 'scale(0)' }, { transform: 'none' }], t + 170, 320),
      );
    });
    // Zbir raste red po red (bez tabele odmah stoji konačan rezultat).
    if (games) {
      this.totals(0, 0);
      let p1 = 0;
      let p2 = 0;
      games.forEach((g, i) => {
        const [a, b] = [(p1 += g.p1), (p2 += g.p2)];
        this.at(START_MS + 60 + i * STEP_MS, () => this.totals(a, b, true));
      });
    }

    const end = START_MS + (games?.length ?? 0) * STEP_MS + 250;
    page.querySelectorAll('.sb-kraj-head h1 span').forEach((el, i) =>
      this.add(
        el,
        [{ transform: 'translateY(-26px) scale(.2) rotate(-20deg)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        end + 350 + i * 45,
        480,
      ),
    );
    this.add($('.sb-kraj-head p'), [{ opacity: 0 }, { opacity: 1 }], end + 750, 300, 'ease');

    const win = $('.sb-kraj-half.win');
    if (!win) {
      // Neriješeno: polovine se razmaknu i sudare.
      page.querySelectorAll('.sb-kraj-half').forEach((el, i) => {
        const x = i ? 1 : -1;
        this.add(
          el,
          [
            { transform: 'none' },
            { transform: `translateX(${x * 14}px)`, offset: 0.35 },
            { transform: `translateX(${x * -4}px)`, offset: 0.7 },
            { transform: 'none' },
          ],
          end,
          650,
          'ease-in-out',
        );
      });
      this.at(end + 430, () => {
        const [x, y] = this.pos($('.sb-kraj-board'));
        this.burst(x, y, { n: 22, dir: -90, spread: 360, speed: [40, 110], fall: 50, ms: [900, 1500] });
      });
      return;
    }
    const total = win.querySelector<HTMLElement>('.sb-kraj-total')!;
    const flood = $('.sb-kraj-flood')!;
    const size = getComputedStyle(page.querySelector('.sb-kraj-half:not(.win) .sb-kraj-total')!).fontSize;
    this.add(
      win,
      [
        { flexGrow: '1', color: getComputedStyle(flood).backgroundColor },
        { flexGrow: getComputedStyle(win).flexGrow, color: getComputedStyle(win).color },
      ],
      end,
      600,
    );
    this.add(total, [{ fontSize: size }, { fontSize: getComputedStyle(total).fontSize }], end, 600);
    this.add(flood, [{ clipPath: 'circle(0% at 50% 100%)' }, { clipPath: 'circle(150% at 50% 100%)' }], end, 650, 'ease-out');
    this.add(
      $('.sb-kraj-medal'),
      [{ transform: 'translateY(-130px) rotate(-200deg)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      end + 500,
      650,
      'cubic-bezier(.3,1.35,.5,1)',
    );
    if (d.winner !== (me === 'p1' ? d.p1 : d.p2)) return; // gubitnik: mirnije, bez konfeta
    this.at(end + 950, () => this.ring(...this.pos($('.sb-kraj-medal'))));
    const shot = (left: boolean, n: number) => {
      const { clientWidth: w, clientHeight: h } = this.h.fx;
      // Domet prati visinu ekrana, da konfete i na malom telefonu dođu do semafora.
      this.burst(left ? 4 : w - 4, h - 20, {
        n, dir: left ? -72 : -108, spread: 34, speed: [h * 0.5, h * 1.1], fall: h * 0.46, ms: [1900, 2900],
      });
    };
    this.at(end + 700, () => {
      shot(true, 30);
      shot(false, 30);
    });
    this.at(end + 1250, () => shot(true, 26));
    this.at(end + 1600, () => shot(false, 26));
  }

  /** Sredina elementa u koordinatama sloja fx. */
  private pos(el: Element | null): [number, number] {
    const f = this.h.fx.getBoundingClientRect();
    const r = el?.getBoundingClientRect() ?? f;
    return [r.left - f.left + r.width / 2, r.top - f.top + r.height / 2];
  }

  private bit(cls: string, frames: Keyframe[], duration: number, easing: string, style: (s: CSSStyleDeclaration) => void = () => {}) {
    const el = document.createElement('i');
    el.className = `sb-kraj-bit ${cls}`;
    style(el.style);
    this.h.fx.append(el);
    const a = el.animate(frames, { duration, easing, fill: 'both' });
    a.onfinish = () => el.remove();
    this.anims.push(a);
  }

  /** Komadići lete u luku. `dir` i `spread` su u stepenima (−90 = gore). */
  private burst(
    x: number,
    y: number,
    o: { n: number; dir: number; spread: number; speed: [number, number]; fall: number; ms: [number, number] },
  ) {
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    for (let k = 0; k < o.n; k++) {
      const ang = ((o.dir + rnd(-o.spread / 2, o.spread / 2)) * Math.PI) / 180;
      const v = rnd(...o.speed);
      const rot = rnd(-600, 600);
      const s = rnd(0.6, 1.25);
      const frames = Array.from({ length: 13 }, (_, j) => {
        const t = j / 12;
        const way = v * (1 - (1 - t) ** 2);
        const px = x + Math.cos(ang) * way;
        const py = y + Math.sin(ang) * way + o.fall * t * t;
        return {
          transform: `translate(${px}px, ${py}px) rotate(${rot * t}deg) scale(${s})`,
          opacity: t < 0.7 ? 1 : (1 - t) / 0.3,
        };
      });
      this.bit('dot', frames, rnd(...o.ms), 'linear', (st) => {
        st.background = `var(--sb-confetti-${(k % 6) + 1})`;
      });
    }
  }

  private ring(x: number, y: number) {
    const at = `translate(${x - 20}px, ${y - 20}px)`;
    this.bit('ring', [{ transform: `${at} scale(.2)`, opacity: 1 }, { transform: `${at} scale(5.5)`, opacity: 0 }], 750, 'ease-out');
  }
}
