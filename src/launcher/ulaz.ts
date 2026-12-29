/**
 * Ulaz u igru (docs/plan-pocetna.md §3a), jedina animacija pri ulasku: scena s pločice se raširi
 * preko ekrana, naslov se složi, junak odigra radnju, pa se slika skloni i otkrije igru koja se za
 * to vrijeme učitala ispod nje. Kako to izgleda za koju igru piše u `uvod/`. Slika živi iznad ruta
 * (u <body>), pa preživi promjenu ekrana. Dodir je preskače. Nazad je isto unazad, i kad se pritisne
 * na pola puta. Odjednom postoji najviše jedna.
 */
import type { GameModule } from '../games/types';
import { getVibrationOn } from '../lib/vibration';
import { mirno } from './pokret';
import { scenaIgre } from './scene';
import { uvodIgre, type Uvod } from './uvod';
import { pustiIskre } from './uvod/iskre';
import { izadji, type Slika } from './uvod/izlazi';
import { zvukUvoda, type ZvukUvoda } from './uvod/zvuk';

const TRAJE = 440;
const TRAJE_NAZAD = 330;
/** Nazad na pola puta: isti pokret unazad, brži. */
const UNAZAD = -1.35;
const KRIVA = 'cubic-bezier(.32,.72,0,1)';
/** Dotle slika već pokrije ekran (završava 30 px preko ivice), pa se ispod nje mijenja ekran. */
const POKRIVEN = 250;
const PREKO = 30;
/** Slova naslova: prvo kreće ovdje, zadnje za `SLOVA` kasnije, svako putuje `SLOVO`. */
const SLOVA_OD = 270;
const SLOVA = 330;
const SLOVO = 420;
/** Radnja junaka kreće najranije ovdje, i tek kad je igra spremna. */
const VRHUNAC = 960;
/** Dodir preskače uvod, ali ne drugi dodir istog dvoklika. */
const PRESKOCI_OD = 320;
/** Preskočeno: slika se samo pretopi u igru. */
const NESTAJE = 180;
/** Smanjene animacije: samo kratko pretapanje. */
const MIRNO_TRAJE = 160;

type Igra = Pick<GameModule, 'slug' | 'name' | 'accent' | 'logo'>;

interface Ulaz {
  slug: string;
  el: HTMLElement;
  /** Širenje s pločice; Nazad ga pusti unazad. */
  animacije: Animation[];
  /** Sve ostalo što se gasi s uvodom. */
  ostalo: Animation[];
  tajmeri: ReturnType<typeof setTimeout>[];
  /** Vrijeme uvoda; teče kao i animacije, pa kasni kad i one. */
  sat: Animation | null;
  otvoren: number;
  stanje: 'otvara' | 'nestaje' | 'zatvara';
  spremna: boolean;
  preskoci: boolean;
  uvod: Uvod;
  slika: Slika;
  zvuk: ZvukUvoda | null;
  ugasiIskre: () => void;
}

let ulaz: Ulaz | null = null;
/** Skrol početnog ekrana pri otvaranju, da se poslije igre vrati na isto mjesto. */
let skrol = 0;
let cekaju: (() => void)[] = [];

const plocica = (slug: string) => document.querySelector<HTMLElement>(`.ploc[data-igra="${CSS.escape(slug)}"]`);

/** Riješi se kad nijedna slika ulaza nije na ekranu (odmah ako je nema). */
export function krajUlaza(): Promise<void> {
  return ulaz ? new Promise((r) => cekaju.push(r)) : Promise.resolve();
}

/** Otvara li se upravo neka igra (drugi dodir se tada ne računa). */
export const ulazSeOtvara = (): boolean => ulaz?.stanje === 'otvara';

function pocisti(u: Ulaz): void {
  u.tajmeri.forEach(clearTimeout);
  u.tajmeri = [];
  u.ugasiIskre();
}

/** Skloni sliku odmah, bez animacije. */
export function ukloniUlaz(): void {
  const u = ulaz;
  if (!u) return;
  ulaz = null;
  pocisti(u);
  u.zvuk?.zavrsi();
  [...u.animacije, ...u.ostalo].forEach((a) => a.cancel());
  u.sat?.cancel();
  u.el.remove();
  plocica(u.slug)?.style.removeProperty('visibility');
  const c = cekaju;
  cekaju = [];
  c.forEach((f) => f());
}

/** Kad uvod stigne do `ms`: po samom pokretu, jer prvi kadar na sporijem telefonu zna zakasniti. */
function kadStigne(u: Ulaz, ms: number, f: () => void): void {
  if (ulaz !== u || u.stanje !== 'otvara') return;
  if (Number(u.sat?.currentTime ?? ms) >= ms || performance.now() - u.otvoren > ms + 400) f();
  else u.tajmeri.push(setTimeout(() => kadStigne(u, ms, f), 16));
}

/** Slova naslova u redovima; čitaču ekrana ime igre već kaže zaglavlje igre. */
function naslov(uvod: Uvod, redovi: readonly string[]): string {
  let i = 0;
  const red = (r: string) =>
    `<div>${[...r.toLocaleUpperCase('bs')].map((c) => (c === ' ' ? '<s></s>' : `<i style="--c:${uvod.boje?.[i % uvod.boje.length] ?? ''}"><b>${c}</b>${uvod.uzSlovo?.(i++) ?? (i++, '')}</i>`)).join('')}</div>`;
  return `<div class="uvod-naslov uvod-${uvod.stil}" style="--n:${Math.max(...redovi.map((r) => [...r].length))}" aria-hidden="true">${redovi.map(red).join('')}</div>`;
}

/**
 * Slika iznad pločice i pokret do cijelog ekrana, ili (`nazad`) od cijelog ekrana do pločice. Bez
 * pločice (igra otvorena linkom ili osvježena) slika odmah stoji preko ekrana.
 */
function napravi(igra: Igra, li: HTMLElement | null, nazad: boolean, onNazad: () => void): Ulaz | null {
  const junakLi = li?.querySelector('.junak');
  const pozadinaLi = li?.querySelector('.ploc-bg svg');
  if (typeof document.body.animate !== 'function' || (li && (!junakLi || !pozadinaLi))) return null;
  const s = scenaIgre(igra);
  const uvod = uvodIgre(igra.slug);
  const W = document.documentElement.clientWidth;
  const H = window.innerHeight;
  const tiho = mirno();
  const predstava = !tiho && !nazad;
  const cilj = Math.min(W * 0.62, H * 0.36);
  const r = li?.getBoundingClientRect() ?? new DOMRect(0, 0, W, H);
  const j = junakLi?.getBoundingClientRect() ?? new DOMRect(W / 2 - cilj / 4, H * 0.4 - (cilj * 126) / 208, cilj / 2, (cilj * 126) / 208);
  const k = j.width / 104;
  const p = pozadinaLi?.getBoundingClientRect() ?? new DOMRect(j.right - 165 * k, j.bottom - 112 * k, 165 * k, 112 * k);

  const el = document.createElement('div');
  el.className = 'ulaz';
  el.style.cssText = `--a:${s.a};--b:${s.b};--rub:${s.rub}`;
  el.innerHTML = `
    <div class="ulaz-zastor">
      <div class="ulaz-bg" aria-hidden="true">
        ${predstava ? `<svg class="uvod-nebo" viewBox="0 0 1600 800" preserveAspectRatio="xMidYMid slice">${uvod.nebo}</svg>` : ''}
        <svg class="ulaz-scena" viewBox="0 0 165 112">${s.pozadina}
        <linearGradient id="ulaz-tlo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.b}" stop-opacity="0"/><stop offset=".05" stop-color="${s.b}"/></linearGradient>
        <rect x="-400" y="98" width="1000" height="600" fill="url(#ulaz-tlo)"/></svg>
        ${predstava && uvod.zrake !== false ? '<div class="uvod-zrake"></div>' : ''}</div>
      <div class="uvod-prvi" aria-hidden="true">${predstava ? `<svg viewBox="0 0 1600 200" preserveAspectRatio="xMidYMax slice">${uvod.prvi}</svg>` : ''}</div>
      <svg class="junak" viewBox="0 0 104 126" aria-hidden="true">${s.junak}</svg>
      <div class="ulaz-t">${nazad ? '' : naslov(uvod, s.redovi ?? [igra.name])}<span>Učitavam…</span></div>
    </div>
    ${predstava ? '<div class="uvod-prsten"></div><canvas class="uvod-iskre" aria-hidden="true"></canvas>' : ''}
    <button type="button" class="icon-btn ulaz-nazad" aria-label="Nazad">←</button>`;
  el.querySelector('button')!.addEventListener('click', onNazad);

  const bg = el.querySelector<HTMLElement>('.ulaz-bg')!;
  const poz = el.querySelector<SVGElement>('.ulaz-scena')!;
  const junak = el.querySelector<SVGElement>('.junak')!;
  for (const [e, m] of [[junak, j], [poz, p]] as const) {
    Object.assign(e.style, { left: `${m.left}px`, top: `${m.top}px`, width: `${m.width}px`, height: `${m.height}px` });
  }
  document.body.append(el);

  // Junak dođe u sredinu, a scena iza njega ide istim putem.
  const v = cilj / j.width;
  const dx = W / 2 - (j.width * v) / 2;
  const dy = H * 0.54 - j.height * v;
  const put = (m: DOMRect) =>
    `translate(${dx + (m.left - j.left) * v - m.left}px,${dy + (m.top - j.top) * v - m.top}px) scale(${v})`;
  const kraj = `inset(${-PREKO}px ${-PREKO}px ${-PREKO}px ${-PREKO}px round 0px)`;
  const pocetak = li ? `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px round 22px)` : kraj;
  const pozKraj = { transform: put(p), opacity: W > 700 ? 0 : 1 };
  const pokret = (e: Element, kadrovi: Keyframe[]) =>
    e.animate(nazad ? [...kadrovi].reverse() : kadrovi, { duration: nazad ? TRAJE_NAZAD : TRAJE, easing: KRIVA, fill: 'both' });
  const animacije = tiho
    ? [
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MIRNO_TRAJE, fill: 'both' }),
        junak.animate([{ transform: put(j) }, { transform: put(j) }], { duration: 1, fill: 'both' }),
        poz.animate([pozKraj, pozKraj], { duration: 1, fill: 'both' }),
      ]
    : [
        pokret(bg, [{ clipPath: pocetak }, { clipPath: kraj }]),
        pokret(junak, [{ transform: 'none', opacity: li ? 1 : 0 }, { transform: put(j), opacity: 1 }]),
        pokret(poz, [{ transform: 'none', opacity: li ? 1 : 0 }, pozKraj]),
      ];
  if (li) li.style.visibility = 'hidden';

  const ostalo: Animation[] = [];
  const u: Ulaz = {
    slug: igra.slug,
    el,
    animacije,
    ostalo,
    tajmeri: [],
    sat: null,
    otvoren: performance.now(),
    stanje: 'otvara',
    spremna: false,
    preskoci: false,
    uvod,
    slika: {
      el,
      zastor: el.querySelector<HTMLElement>('.ulaz-zastor')!,
      bg,
      prvi: el.querySelector<HTMLElement>('.uvod-prvi')!,
      junak,
      slova: [...el.querySelectorAll<HTMLElement>('.uvod-naslov i')],
      W,
      H,
      x: W / 2,
      y: dy + (j.height * v) / 2,
      s: j.width * v,
      v,
      a: s.a,
      b: s.b,
      idi(e, kadrovi, o) {
        const a = e.animate(kadrovi, o);
        ostalo.push(a);
        return a;
      },
    },
    zvuk: null,
    ugasiIskre: () => {},
  };
  if (nazad) return u;
  // Prazna animacija kao sat (i uz smanjene animacije).
  u.sat = el.animate([], { duration: 60_000 });
  if (predstava) pocniUvod(u);
  return u;
}

/** Prvi dio, dok se igra učitava: nebo i zrake se pojave, bliska slika se digne, slova stignu. */
function pocniUvod(u: Ulaz): void {
  const { el, prvi, slova, idi, x, y } = u.slika;
  u.zvuk = zvukUvoda();
  idi(el.querySelector('.uvod-nebo')!, [{ opacity: 0, transform: 'translateY(5%) scale(1.08)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 60, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' });
  const zrake = el.querySelector<HTMLElement>('.uvod-zrake');
  if (zrake) {
    zrake.style.left = `${x}px`;
    zrake.style.top = `${y}px`;
    idi(zrake, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 240, fill: 'both' });
    idi(zrake, [{ transform: 'translate(-50%,-50%) rotate(0)' }, { transform: 'translate(-50%,-50%) rotate(360deg)' }], { duration: 26_000, iterations: Infinity });
  }
  idi(prvi, [{ transform: 'translateY(104%)' }, { transform: 'none' }], { duration: 560, delay: 190, easing: 'cubic-bezier(.2,.9,.25,1)', fill: 'both' });
  // Razmaci između slova se smanjuju, da se naslov slije u jedan pokret.
  const n = slova.length;
  slova.forEach((e, i) => {
    const delay = SLOVA_OD + SLOVA * (n > 1 ? i / (n - 1) : 0) ** 0.8;
    const red = [...e.parentElement!.parentElement!.children].indexOf(e.parentElement!);
    idi(e, u.uvod.slovo(i, n, red), { duration: SLOVO, delay, fill: 'both' });
    u.zvuk!.sviraj([u.uvod.zvukSlova(i)], delay + SLOVO * 0.6);
  });
  el.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button')) return;
    e.preventDefault();
    if (Number(u.sat?.currentTime ?? 0) < PRESKOCI_OD) return;
    u.preskoci = true;
    if (u.spremna) pretopi(u);
  });
}

/** Drugi dio, kad je igra spremna: junak odigra radnju, padne udar, pa se slika skloni. */
function vrhunac(u: Ulaz): void {
  const { el, slova, idi, x, y, s, H } = u.slika;
  el.classList.add('zivi');
  slova.forEach((e, i) =>
    idi(e, [{ transform: 'none' }, { transform: 'translateY(-11px) scale(1.09)' }, { transform: 'none' }], { duration: 300, delay: u.uvod.udar + i * 20, easing: 'ease-in-out', composite: 'add' }),
  );
  u.tajmeri.push(
    setTimeout(() => {
      u.zvuk?.sviraj(u.uvod.zvukUdara);
      if (getVibrationOn()) navigator.vibrate?.(22);
      const prsten = el.querySelector<HTMLElement>('.uvod-prsten')!;
      Object.assign(prsten.style, { left: `${x}px`, top: `${y}px` });
      idi(prsten, [{ transform: `translate(-50%,-50%) scale(${(s * 0.35) / 200})`, opacity: 0.9 }, { transform: `translate(-50%,-50%) scale(${(H * 0.62) / 200})`, opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.1,.6,.3,1)' });
      u.ugasiIskre = pustiIskre(el.querySelector('canvas')!, x, y, u.uvod.iskre);
    }, u.uvod.udar),
    setTimeout(() => {
      u.stanje = 'nestaje';
      el.classList.add('ulaz-prolazan'); // igra se već može dirati
      u.tajmeri.push(setTimeout(() => ulaz === u && ukloniUlaz(), izadji(u.uvod.izlaz, u.slika)));
    }, u.uvod.kraj),
  );
}

/** Bez predstave (preskočeno ili smanjene animacije): slika se samo pretopi u igru. */
function pretopi(u: Ulaz): void {
  if (ulaz !== u || u.stanje !== 'otvara') return;
  u.stanje = 'nestaje';
  pocisti(u);
  u.zvuk?.utisaj();
  u.el.classList.add('ulaz-prolazan');
  u.slika.idi(u.el, [{ opacity: 1 }, { opacity: 0 }], { duration: NESTAJE, fill: 'both' }).onfinish = () => ulaz === u && ukloniUlaz();
}

/**
 * Raširi pločicu igre preko ekrana; `kadPokrije` se zove kad ispod slike može doći igra. Vraća
 * false ako pločice nema (tada se samo pređe na igru), osim uz `bezPlocice`.
 */
export function otvoriUlaz(igra: Igra, onNazad: () => void, kadPokrije: () => void, bezPlocice = false): boolean {
  ukloniUlaz();
  const li = plocica(igra.slug);
  skrol = window.scrollY;
  ulaz = li || bezPlocice ? napravi(igra, li, false, onNazad) : null;
  if (!ulaz) return false;
  kadStigne(ulaz, mirno() ? MIRNO_TRAJE : POKRIVEN, kadPokrije);
  return true;
}

/** Igra je spremna: uvod se odigra do kraja i otkrije je (ili odmah, ako je preskočen). */
export function skloniUlaz(): void {
  const u = ulaz;
  if (u?.stanje !== 'otvara' || u.spremna) return;
  u.spremna = true;
  u.el.classList.add('ulaz-spremna');
  if (mirno()) kadStigne(u, MIRNO_TRAJE, () => pretopi(u));
  else if (u.preskoci) pretopi(u);
  else kadStigne(u, VRHUNAC, () => vrhunac(u));
}

/** Povratak iz igre: slika se skupi u pločicu. Zove se kad je početni ekran već nacrtan. */
export function zatvoriUlaz(igra: Igra): void {
  const isti = ulaz?.slug === igra.slug && ulaz.stanje === 'otvara' ? ulaz : null;
  if (!isti) ukloniUlaz();
  window.scrollTo(0, skrol);
  const li = plocica(igra.slug);
  if (!li || mirno()) return ukloniUlaz();
  const u = isti ?? napravi(igra, li, true, () => {});
  if (!u) return ukloniUlaz();
  ulaz = u;
  u.stanje = 'zatvara';
  li.style.visibility = 'hidden';
  u.el.classList.add('ulaz-prolazan');
  if (isti) {
    pocisti(u);
    u.zvuk?.utisaj();
    // Ostane samo ono što se vraća u pločicu.
    u.el.querySelectorAll('.uvod-nebo, .uvod-zrake, .uvod-prvi, .ulaz-t, .uvod-iskre, .uvod-prsten').forEach((e) =>
      u.slika.idi(e, [{ opacity: getComputedStyle(e).opacity }, { opacity: 0 }], { duration: 130, fill: 'forwards' }),
    );
    u.animacije.forEach((a) => {
      a.updatePlaybackRate(UNAZAD);
      a.play();
    });
  }
  const kraj = () => ulaz === u && ukloniUlaz();
  Promise.all(u.animacije.map((a) => a.finished)).then(kraj, kraj);
}

/** Tekst koji igra pokazuje dok joj se učitava kod (vidi `GameModule.mount`). */
const UCITAVA = /^\s*Učitavam…\s*$/;

/** Još se učitava: piše samo „Učitavam…“, ili igra sama kaže da joj prizor nije nacrtan (`data-ucitava`). */
const ucitavaSe = (el: HTMLElement) => UCITAVA.test(el.textContent ?? '') || el.querySelector('[data-ucitava]') !== null;

/** Javi kad se igra u `el` učitala i kad je nacrtan prvi kadar. */
export function kadSeUcita(el: HTMLElement, javi: () => void): () => void {
  let r = 0;
  const nacrtano = () => {
    r = requestAnimationFrame(() => (r = requestAnimationFrame(javi)));
  };
  if (!ucitavaSe(el)) {
    nacrtano();
    return () => cancelAnimationFrame(r);
  }
  const mo = new MutationObserver(() => {
    if (ucitavaSe(el)) return;
    mo.disconnect();
    nacrtano();
  });
  mo.observe(el, { childList: true, subtree: true, characterData: true, attributeFilter: ['data-ucitava'] });
  return () => {
    mo.disconnect();
    cancelAnimationFrame(r);
  };
}
