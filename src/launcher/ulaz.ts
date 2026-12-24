/**
 * Ulaz u igru (docs/plan-pocetna.md §3a): scena s pločice se raširi preko ekrana, a igra se učitava
 * ispod nje. Slika živi iznad ruta (u <body>), pa preživi promjenu ekrana, i skloni se čim je igra
 * spremna. Nazad je isto unazad, i kad se pritisne na pola puta. Odjednom postoji najviše jedna.
 */
import type { GameModule } from '../games/types';
import { mirno } from './pokret';
import { scenaIgre } from './scene';

const TRAJE = 440;
const TRAJE_NAZAD = 330;
/** Nazad na pola puta: isti pokret unazad, brži. */
const UNAZAD = -1.35;
const KRIVA = 'cubic-bezier(.32,.72,0,1)';
/** Dotle slika već pokrije ekran (završava 30 px preko ivice), pa se ispod nje mijenja ekran. */
const POKRIVEN = 250;
const PREKO = 30;
/** Slika se skloni kad je igra spremna, ali ne usred širenja. */
const NAJMANJE = 380;
const NESTAJE = 180;
/** Smanjene animacije: samo kratko pretapanje. */
const MIRNO_TRAJE = 160;

type Igra = Pick<GameModule, 'slug' | 'name' | 'accent' | 'logo'>;

interface Ulaz {
  slug: string;
  el: HTMLElement;
  animacije: Animation[];
  otvoren: number;
  stanje: 'otvara' | 'nestaje' | 'zatvara';
  tajmer?: ReturnType<typeof setTimeout>;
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

/** Skloni sliku odmah, bez animacije. */
export function ukloniUlaz(): void {
  const u = ulaz;
  if (!u) return;
  ulaz = null;
  clearTimeout(u.tajmer);
  u.animacije.forEach((a) => a.cancel());
  u.el.remove();
  plocica(u.slug)?.style.removeProperty('visibility');
  const c = cekaju;
  cekaju = [];
  c.forEach((f) => f());
}

/** Kad pokret stigne do `ms`: po samom pokretu, jer prvi kadar na sporijem telefonu zna zakasniti. */
function kadStigne(u: Ulaz, ms: number, f: () => void): void {
  if (ulaz !== u || u.stanje !== 'otvara') return;
  const sad = Number(u.animacije[0].currentTime ?? 0);
  if (sad >= ms || performance.now() - u.otvoren > ms + 400) f();
  else u.tajmer = setTimeout(() => kadStigne(u, ms, f), 16);
}

/** Slika iznad pločice i pokret do cijelog ekrana, ili (`nazad`) od cijelog ekrana do pločice. */
function napravi(igra: Igra, li: HTMLElement, nazad: boolean, onNazad: () => void): Ulaz | null {
  const junakLi = li.querySelector('.junak');
  const pozadinaLi = li.querySelector('.ploc-bg svg');
  if (!junakLi || !pozadinaLi || typeof li.animate !== 'function') return null;
  const s = scenaIgre(igra);
  const r = li.getBoundingClientRect();
  const j = junakLi.getBoundingClientRect();
  const p = pozadinaLi.getBoundingClientRect();
  const W = document.documentElement.clientWidth;
  const H = window.innerHeight;
  const tiho = mirno();

  const el = document.createElement('div');
  el.className = tiho || nazad ? 'ulaz' : 'ulaz zivi';
  el.style.cssText = `--a:${s.a};--b:${s.b};--rub:${s.rub}`;
  el.innerHTML = `
    <div class="ulaz-bg" aria-hidden="true"><svg viewBox="0 0 165 112">${s.pozadina}
      <linearGradient id="ulaz-tlo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.b}" stop-opacity="0"/><stop offset=".05" stop-color="${s.b}"/></linearGradient>
      <rect x="-400" y="98" width="1000" height="600" fill="url(#ulaz-tlo)"/></svg></div>
    <svg class="junak" viewBox="0 0 104 126" aria-hidden="true">${s.junak}</svg>
    <div class="ulaz-t"><b></b><span>Učitavam…</span></div>
    <button type="button" class="icon-btn ulaz-nazad" aria-label="Nazad">←</button>`;
  el.querySelector('.ulaz-t b')!.textContent = igra.name;
  el.querySelector('button')!.addEventListener('click', onNazad);

  const bg = el.querySelector<HTMLElement>('.ulaz-bg')!;
  const poz = el.querySelector<SVGElement>('.ulaz-bg svg')!;
  const junak = el.querySelector<SVGElement>('.junak')!;
  for (const [e, m] of [[junak, j], [poz, p]] as const) {
    Object.assign(e.style, { left: `${m.left}px`, top: `${m.top}px`, width: `${m.width}px`, height: `${m.height}px` });
  }
  document.body.append(el);

  // Junak dođe u sredinu, a scena iza njega ide istim putem.
  const v = Math.min(W * 0.62, H * 0.36) / j.width;
  const dx = W / 2 - (j.width * v) / 2;
  const dy = H * 0.54 - j.height * v;
  const put = (m: DOMRect) =>
    `translate(${dx + (m.left - j.left) * v - m.left}px,${dy + (m.top - j.top) * v - m.top}px) scale(${v})`;
  const kraj = `inset(${-PREKO}px ${-PREKO}px ${-PREKO}px ${-PREKO}px round 0px)`;
  const pocetak = `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px round 22px)`;
  const pozKraj = { transform: put(p), opacity: W > 700 ? 0 : 1 };
  const pokret = (e: Element, kadrovi: Keyframe[], easing = KRIVA) =>
    e.animate(nazad ? [...kadrovi].reverse() : kadrovi, {
      duration: nazad ? TRAJE_NAZAD : TRAJE,
      easing,
      fill: 'both',
    });
  const naslovDole = { opacity: 0, transform: 'translateY(14px)' };
  const animacije = tiho
    ? [
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MIRNO_TRAJE, fill: 'both' }),
        junak.animate([{ transform: put(j) }, { transform: put(j) }], { duration: 1, fill: 'both' }),
        poz.animate([pozKraj, pozKraj], { duration: 1, fill: 'both' }),
      ]
    : [
        pokret(bg, [{ clipPath: pocetak }, { clipPath: kraj }]),
        pokret(junak, [{ transform: 'none' }, { transform: put(j) }]),
        pokret(poz, [{ transform: 'none', opacity: 1 }, pozKraj]),
        // Naslov čeka da junak stigne; pri povratku ga nema, da ne ostane iznad početnog ekrana.
        pokret(
          el.querySelector('.ulaz-t')!,
          nazad ? [naslovDole, naslovDole] : [naslovDole, { ...naslovDole, offset: 0.3 }, { opacity: 1, transform: 'none' }],
          'linear',
        ),
      ];
  li.style.visibility = 'hidden';
  return { slug: igra.slug, el, animacije, otvoren: performance.now(), stanje: 'otvara' };
}

/**
 * Raširi pločicu igre preko ekrana; `kadPokrije` se zove kad ispod slike može doći igra. Vraća
 * false ako pločice nema (tada se samo pređe na igru).
 */
export function otvoriUlaz(igra: Igra, onNazad: () => void, kadPokrije: () => void): boolean {
  ukloniUlaz();
  const li = plocica(igra.slug);
  skrol = window.scrollY;
  ulaz = li && napravi(igra, li, false, onNazad);
  if (!ulaz) return false;
  kadStigne(ulaz, mirno() ? MIRNO_TRAJE : POKRIVEN, kadPokrije);
  return true;
}

/** Igra je spremna: slika se pretopi u nju. */
export function skloniUlaz(): void {
  const u = ulaz;
  if (u?.stanje !== 'otvara') return;
  clearTimeout(u.tajmer);
  kadStigne(u, mirno() ? MIRNO_TRAJE : NAJMANJE, () => {
    u.stanje = 'nestaje';
    u.el.classList.add('ulaz-prolazan');
    const a = u.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: NESTAJE, fill: 'both' });
    a.onfinish = () => ulaz === u && ukloniUlaz();
  });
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
  clearTimeout(u.tajmer);
  li.style.visibility = 'hidden';
  u.el.classList.add('ulaz-prolazan');
  if (isti) {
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

/** Javi kad igra u `el` ne pokazuje više „Učitavam…“ i kad je nacrtan prvi kadar. */
export function kadSeUcita(el: HTMLElement, javi: () => void): () => void {
  let r = 0;
  const nacrtano = () => {
    r = requestAnimationFrame(() => (r = requestAnimationFrame(javi)));
  };
  if (!UCITAVA.test(el.textContent ?? '')) {
    nacrtano();
    return () => cancelAnimationFrame(r);
  }
  const mo = new MutationObserver(() => {
    if (UCITAVA.test(el.textContent ?? '')) return;
    mo.disconnect();
    nacrtano();
  });
  mo.observe(el, { childList: true, subtree: true, characterData: true });
  return () => {
    mo.disconnect();
    cancelAnimationFrame(r);
  };
}
