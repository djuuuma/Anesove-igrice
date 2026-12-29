/**
 * Izlazi iz uvoda: slika se na svoj način skloni i otkrije igru koja je već ispod nje. Svaki vraća
 * koliko traje (ms). Miču se samo `transform` i `opacity` (krug i `clip-path`).
 */
import { rombNiti } from '../romb';
import { C } from '../scene/dijelovi';
import { TABLA, uTabli } from '../scene/sudoku';
import { OBLAK } from './block-escape';
import type { Izlaz } from './tip';

export interface Slika {
  el: HTMLElement;
  /** Sve osim iskri: pozadina, nebo, bliska slika, junak i naslov. */
  zastor: HTMLElement;
  bg: HTMLElement;
  prvi: HTMLElement;
  junak: SVGElement;
  slova: HTMLElement[];
  W: number;
  H: number;
  /** Sredina junaka i njegova širina na ekranu. */
  x: number;
  y: number;
  s: number;
  /** Koliko je junak uvećan u odnosu na pločicu. */
  v: number;
  a: string;
  b: string;
  /** Pokreni animaciju koja se gasi s uvodom. */
  idi(e: Element, k: Keyframe[], o: KeyframeAnimationOptions): Animation;
}

const VAN = 'cubic-bezier(.5,0,.75,0)';
const BRZO = 'cubic-bezier(.7,0,.84,0)';

const dodaj = (gdje: HTMLElement, klasa: string, html = '') => {
  const e = document.createElement('div');
  e.className = klasa;
  e.innerHTML = html;
  gdje.append(e);
  return e;
};

/** Pokret junaka oko njegove sredine (početak mu je u uglu zbog širenja s pločice). */
const oko = (t: string) => `translate(50%,55%) ${t} translate(-50%,-55%)`;
/** Junak kreće odakle je sad, pa se `transform` dodaje na postojeći. */
const junakIde = (s: Slika, k: Keyframe[], o: KeyframeAnimationOptions) => s.idi(s.junak, k, { composite: 'add', fill: 'forwards', ...o });

/** Bljesak, pa zid blokova preko cijelog ekrana puca od junaka prema ivicama. */
function blokovi(s: Slika): number {
  const v = Math.max(s.W / 6, Math.sqrt((s.W * s.H) / 96));
  const kol = Math.ceil(s.W / v);
  const red = Math.ceil(s.H / v);
  const dx = (s.W - kol * v) / 2;
  const boje = [C.cr, C.zu, C.ze, C.pl, C.na, C.lj];
  const zid = dodaj(s.zastor, 'uvod-zid');
  s.zastor.insertBefore(zid, s.junak); // junak i slova ostaju iznad zida
  const najdalje = Math.hypot(Math.max(s.x, s.W - s.x), Math.max(s.y, s.H - s.y));
  for (let i = 0; i < kol * red; i++) {
    const x = dx + (i % kol) * v;
    const y = Math.floor(i / kol) * v;
    const d = Math.hypot(x + v / 2 - s.x, y + v / 2 - s.y) / najdalje;
    const c = document.createElement('i');
    const boja = (i * 7 + Math.floor(i / kol) * 3) % 11 < 4 ? boje[(i * 5) % 6] : `color-mix(in srgb, ${s.a}, ${s.b} ${Math.round((y / s.H) * 85)}%)`;
    c.style.cssText = `left:${x}px;top:${y}px;width:${v + 0.5}px;height:${v + 0.5}px;background-color:${boja}`;
    zid.append(c);
    const u = Math.atan2(y + v / 2 - s.y, x + v / 2 - s.x);
    s.idi(
      c,
      [
        { transform: 'none', opacity: 1 },
        { transform: 'scale(1.1)', opacity: 1, offset: 0.22, easing: 'cubic-bezier(.4,0,.9,.6)' },
        { transform: `translate(${Math.cos(u) * v * 0.9}px,${Math.sin(u) * v * 0.9}px) rotate(${(i % 2 ? 1 : -1) * 95}deg) scale(0)`, opacity: 1 },
      ],
      { duration: 330, delay: 40 + 300 * d ** 0.85, fill: 'both' },
    );
  }
  s.bg.style.visibility = s.prvi.style.visibility = 'hidden';
  // Junak i slova prsnu prema gledaocu.
  junakIde(s, [{ transform: 'none' }, { transform: oko('scale(1.35)') }], { duration: 200, easing: 'ease-out' });
  s.idi(s.junak, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
  s.slova.forEach((e, i) => {
    const m = i - (s.slova.length - 1) / 2;
    s.idi(
      e,
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${m * 52}px,${-150 + Math.abs(m) * 26}px) rotate(${m * 50}deg) scale(1.25)`, opacity: 1, offset: 0.5, easing: 'cubic-bezier(.4,0,1,.6)' },
        { transform: `translate(${m * 84}px,${s.H * 0.45}px) rotate(${m * 120}deg) scale(.8)`, opacity: 0 },
      ],
      { duration: 620, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'forwards' },
    );
  });
  s.idi(dodaj(s.el, 'uvod-bljesak'), [{ opacity: 0.6 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' });
  return 700;
}

/** Krug se zatvori oko junaka, zastane da on namigne, pa nestane. */
function krug(s: Slika): number {
  const veliki = Math.hypot(Math.max(s.x, s.W - s.x), Math.max(s.y, s.H - s.y)) + 10;
  const mali = s.s * 0.5;
  const c = (r: number) => `circle(${r}px at ${s.x}px ${s.y}px)`;
  s.idi(
    s.zastor,
    [
      { clipPath: c(veliki), easing: 'cubic-bezier(.6,0,.2,1)' },
      { clipPath: c(mali), offset: 0.52, easing: 'ease-in-out' },
      { clipPath: c(mali * 1.12), offset: 0.76, easing: BRZO },
      { clipPath: c(0) },
    ],
    { duration: 700, fill: 'forwards' },
  );
  junakIde(s, [{ transform: 'none' }, { transform: 'none', offset: 0.5 }, { transform: oko('scale(1.06) rotate(-3deg)'), offset: 0.72 }, { transform: 'none' }], { duration: 700 });
  return 700;
}

/** Cijela slika postane karta, okrene se na poleđinu s ćilimom i odleti. */
function karta(s: Slika): number {
  const p = 'perspective(1500px)';
  const v = Math.min(0.8, (s.H * 0.62) / s.H);
  s.zastor.classList.add('uvod-karta-lice');
  s.idi(dodaj(s.zastor, 'uvod-okvir'), [{ opacity: 0 }, { opacity: 1 }], { duration: 150, fill: 'both' });
  s.idi(
    s.zastor,
    [
      { transform: `${p} scale(1) rotateY(0)`, easing: 'cubic-bezier(.3,0,.3,1)' },
      { transform: `${p} scale(${v}) rotateY(-6deg)`, offset: 0.52, easing: 'cubic-bezier(.6,0,1,.7)' },
      { transform: `${p} scale(${v}) rotateY(90deg)` },
    ],
    { duration: 400, fill: 'forwards' },
  );
  const romb = `<g transform="translate(4 4) scale(1.6)">${rombNiti()}</g>`;
  const ledja = dodaj(
    s.el,
    'uvod-ledja',
    `<svg width="100%" height="100%" aria-hidden="true"><defs><pattern id="uv-ledja" width="22.4" height="22.4" patternUnits="userSpaceOnUse" patternTransform="scale(3)">${romb}</pattern></defs><rect width="100%" height="100%" fill="url(#uv-ledja)"/></svg>`,
  );
  s.idi(
    ledja,
    [
      { transform: `${p} scale(${v}) rotateY(-90deg)`, opacity: 1, easing: 'cubic-bezier(0,.3,.4,1)' },
      { transform: `${p} translate(0,0) scale(${v * 0.96}) rotateY(8deg) rotate(3deg)`, opacity: 1, offset: 0.42, easing: 'cubic-bezier(.6,0,.9,.5)' },
      { transform: `${p} translate(${s.W * 0.5}px,${-s.H * 1.05}px) scale(${v * 0.7}) rotateY(20deg) rotate(38deg)`, opacity: 1 },
    ],
    { duration: 460, delay: 400, fill: 'both' },
  );
  return 860;
}

/** Balon ponese cijelo nebo gore; donja ivica su oblaci, a brda potonu. */
function uzlet(s: Slika): number {
  // Isti red oblaka je i naopako, da traka nema ravnu ivicu ni kad prođe.
  const red = Array.from({ length: 28 }, (_, i) => `<path d="${OBLAK}" transform="translate(${i * 62 - 60} ${((i * 5) % 7) * 3}) scale(${1.2 + ((i * 3) % 5) * 0.12})"/>`).join('');
  const oblaci = `${red}<g transform="translate(1600 170) rotate(180)">${red}</g><rect y="52" width="1600" height="64"/>`;
  dodaj(s.zastor, 'uvod-oblaci', `<svg viewBox="0 0 1600 170" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g fill="#cfe3ee" transform="translate(-30 9)">${red}</g><g fill="#fff">${oblaci}</g></svg>`);
  s.el.append(s.prvi);
  s.idi(s.prvi, [{ transform: 'none' }, { transform: 'translateY(110%)' }], { duration: 460, easing: VAN, fill: 'forwards' });
  // Oblak se prvo podvuče ispod donje ivice, pa sve krene gore.
  s.idi(s.zastor, [{ transform: 'none' }, { transform: `translateY(${-s.H - 190}px)` }], { duration: 760, easing: 'cubic-bezier(.6,0,.5,1)', fill: 'forwards' });
  junakIde(s, [{ transform: 'none' }, { transform: 'translateY(-26%)' }], { duration: 760, easing: 'cubic-bezier(.4,0,.6,1)' });
  s.slova.forEach((e, i) =>
    s.idi(e, [{ transform: 'none' }, { transform: `translateY(${36 + (i % 3) * 16}px) rotate(${i % 2 ? 9 : -9}deg)` }], { duration: 560, delay: i * 14, easing: 'ease-in', fill: 'forwards' }),
  );
  return 740;
}

/** Slika se prepolovi i otvori kao kapija, a gledalac prođe kroz nju. */
function vrata(s: Slika): number {
  // Kopija nema animacije, pa joj se upiše dokle su stigle.
  for (const a of [...s.bg.getAnimations({ subtree: true }), ...s.prvi.getAnimations({ subtree: true })]) a.commitStyles();
  const pola = [0, 1].map((k) => {
    const krilo = dodaj(s.zastor, `uvod-krilo uvod-krilo-${k ? 'd' : 'l'}`);
    s.zastor.insertBefore(krilo, s.junak);
    const unutra = dodaj(krilo, 'uvod-krilo-slika');
    unutra.style.width = `${s.W}px`;
    for (const e of [s.bg, s.prvi]) unutra.append(e.cloneNode(true));
    return krilo;
  });
  s.bg.style.visibility = s.prvi.style.visibility = 'hidden';
  pola.forEach((e, k) => {
    const d = k ? 1 : -1;
    s.idi(
      e,
      [
        { transform: 'none', easing: 'cubic-bezier(.3,0,.4,1)' },
        { transform: `translateX(${d * 9}px)`, offset: 0.24, easing: 'cubic-bezier(.6,0,.4,1)' },
        { transform: `translateX(${d * 104}%)` },
      ],
      { duration: 700, fill: 'forwards' },
    );
  });
  junakIde(s, [{ transform: 'none' }, { transform: oko('scale(1.6)') }], { duration: 460, delay: 120, easing: 'cubic-bezier(.4,0,.9,.6)' });
  s.idi(s.junak, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 270, easing: 'ease-in', fill: 'forwards' });
  s.slova.forEach((e, i) => {
    const m = i - (s.slova.length - 1) / 2;
    s.idi(e, [{ transform: 'none', opacity: 1 }, { transform: `translate(${m * 16}px,60px) scale(1.7)`, opacity: 0 }], { duration: 380, delay: 130 + (i % 4) * 16, easing: 'ease-in', fill: 'forwards' });
  });
  return 690;
}

/** Pahuljko izleti udesno, a za njim val snijega odnese cijelu sliku. */
function snijeg(s: Slika): number {
  const grudve = Array.from({ length: 22 }, (_, i) => `<circle cx="${70 + 30 * Math.sin(i * 2.3)}" cy="${i * 42 - 20}" r="${44 + 16 * Math.sin(i * 1.7)}"/>`).join('');
  const celo = Array.from({ length: 22 }, (_, i) => `<circle cx="${212 + 14 * Math.sin(i * 1.9)}" cy="${i * 42 - 20}" r="${30 + 12 * Math.sin(i * 2.6)}"/>`).join('');
  dodaj(s.zastor, 'uvod-val', `<svg viewBox="0 0 240 860" preserveAspectRatio="none" aria-hidden="true"><g fill="#b9d8e8" transform="translate(-22 14)">${grudve}</g><g fill="#b9d8e8" transform="translate(16 12)">${celo}</g><g fill="#fff">${grudve}${celo}<rect x="70" y="-60" width="142" height="980"/></g></svg>`);
  junakIde(
    s,
    [
      { transform: 'none', easing: 'cubic-bezier(.3,0,.6,1)' },
      { transform: `translate(-9%,3%) ${oko('rotate(-8deg)')}`, offset: 0.26, easing: 'cubic-bezier(.5,0,1,.7)' },
      { transform: `translate(${(s.W / 2 + s.s) / s.v}px,-24%) ${oko('rotate(13deg)')}` },
    ],
    { duration: 520 },
  );
  s.slova.forEach((e, i) =>
    s.idi(e, [{ transform: 'none' }, { transform: `translateX(${s.W}px) skewX(-24deg)` }], { duration: 420, delay: 130 + (s.slova.length - 1 - i) * 14, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' }),
  );
  s.idi(s.zastor, [{ transform: 'none' }, { transform: `translateX(${s.W + 260}px)` }], { duration: 640, delay: 130, easing: 'cubic-bezier(.6,0,.5,1)', fill: 'forwards' });
  return 760;
}

/** Preko slike se spusti drvena roletna i sve se podigne: šalter je otvoren. */
function roletna(s: Slika): number {
  const r = dodaj(s.zastor, 'uvod-roletna');
  s.zastor.insertBefore(r, s.junak); // junak i slova ostaju ispred letvica
  s.idi(r, [{ opacity: 0 }, { opacity: 1 }], { duration: 130, fill: 'both' });
  s.idi(
    s.zastor,
    [
      { transform: 'none', easing: 'cubic-bezier(.3,0,.4,1)' },
      { transform: 'translateY(12px)', offset: 0.24, easing: 'cubic-bezier(.6,0,.5,1)' },
      { transform: `translateY(${-s.H - 60}px)` },
    ],
    { duration: 720, fill: 'forwards' },
  );
  return 730;
}

const KUTIJA_ODLAZI = 180;
/** Kad krene kutija `k` (0–8), red po red (po tome se slaže i zvuk). */
export const kutijaOde = (k: number) => 290 + 270 * (k / 8) ** 0.85;

/** Devet kutija s table se raširi preko cijelog ekrana, pa redom odu; ispod svake je igra. */
function kutije(s: Slika): number {
  const zid = dodaj(s.zastor, 'uvod-kutije', '<i></i>'.repeat(9));
  const m = s.s / 104; // jedinica junaka na ekranu
  const raz = Math.max(8, Math.min(s.W, s.H) * 0.022);
  const [w, h] = [s.W / 3 - raz, s.H / 3 - raz];
  const u = (TABLA.ugao * Math.PI) / 180;
  [...zid.children].forEach((e, k) => {
    const [kol, red] = [k % 3, Math.floor(k / 3)];
    const [x, y] = [(kol + 0.5) * (s.W / 3), (red + 0.5) * (s.H / 3)];
    (e as HTMLElement).style.cssText = `left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px`;
    // Kreće tačno sa svog mjesta na nakrivljenoj tabli.
    const [tx, ty] = uTabli(k).map((v) => v * TABLA.v);
    const ox = s.x + (TABLA.x - 52 + tx * Math.cos(u) - ty * Math.sin(u)) * m - x;
    const oy = s.y + (TABLA.y - 63 + tx * Math.sin(u) + ty * Math.cos(u)) * m - y;
    const vel = TABLA.kut * TABLA.v * m;
    s.idi(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 70, fill: 'both' });
    s.idi(
      e,
      [{ transform: `translate(${ox}px,${oy}px) rotate(${TABLA.ugao}deg) scale(${vel / w},${vel / h})` }, { transform: 'translate(0,0) rotate(0) scale(1,1)' }],
      { duration: 300, easing: 'cubic-bezier(.5,0,.15,1)', fill: 'both' },
    );
    s.idi(e, [{ transform: 'scale(1)' }, { transform: 'scale(0)' }], { duration: KUTIJA_ODLAZI, delay: kutijaOde(k), easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' });
  });
  // Dok kutije stižu do ivica, stara slika ispod njih nestane.
  for (const e of [s.bg, s.prvi, s.junak, s.slova[0]?.closest('.ulaz-t')]) if (e) s.idi(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 80, delay: 200, fill: 'forwards' });
  return kutijaOde(8) + KUTIJA_ODLAZI;
}

const IZLAZI: Record<Izlaz, (s: Slika) => number> = { blokovi, krug, karta, uzlet, vrata, snijeg, roletna, kutije };
export const izadji = (kako: Izlaz, s: Slika): number => IZLAZI[kako](s);
