/**
 * Uvod „Sumrak na čaršiji“ pri ulasku u igru (~2,4 s): iz dna izroni silueta čaršije (kuće s
 * krovovima na četiri vode, Sebilj, kubeta i munara), pale se prozori, a ime igre padne na
 * bakarnim pločicama. Na kraju pištaljka, silueta se spusti i otkrije meni. Harmonika svira.
 * Dodir bilo gdje ga preskače. Bez animacije ako korisnik traži manje pokreta.
 */
import type { CcZvuk } from './zvuk';

const RIJECI = ['ČUVARI', 'ČARŠIJE'];
const ODLAZAK_MS = 1750;
const KRAJ_MS = 2450;

/** Silueta čaršije (viewBox 400 × 160): kuće, Sebilj, kubeta s munarom. */
const SILUETA = `<svg class="cc-ulaz-grad" viewBox="0 0 400 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <g class="cc-ulaz-sjena">
    <polygon points="-6,104 26,80 62,104"/><rect x="0" y="104" width="58" height="56"/><rect x="40" y="76" width="6" height="16"/>
    <polygon points="54,112 92,88 132,112"/><rect x="58" y="112" width="70" height="48"/>
    <polygon points="146,102 194,102 186,90 154,90"/><path d="M157 90 Q170 62 183 90 Z"/><rect x="169" y="56" width="2" height="10"/>
    <rect x="154" y="102" width="32" height="58"/>
    <polygon points="196,116 220,96 246,116"/><rect x="198" y="116" width="46" height="44"/>
    <path d="M244 112 Q274 66 304 112 Z"/><rect x="240" y="112" width="68" height="48"/>
    <rect x="312" y="44" width="9" height="116"/><polygon points="310,44 316.5,16 323,44"/><rect x="308" y="72" width="17" height="4"/>
    <polygon points="326,110 360,86 396,110"/><rect x="330" y="110" width="62" height="50"/><rect x="372" y="82" width="6" height="16"/>
    <polygon points="384,118 404,100 424,118"/><rect x="386" y="118" width="20" height="42"/>
  </g>
  <g class="cc-ulaz-prozori">
    <rect x="10" y="116" width="8" height="10"/><rect x="34" y="116" width="8" height="10"/>
    <rect x="70" y="122" width="8" height="10"/><rect x="92" y="122" width="8" height="10"/><rect x="112" y="122" width="8" height="10"/>
    <rect x="162" y="112" width="16" height="14" rx="2"/>
    <rect x="208" y="126" width="8" height="10"/><rect x="226" y="126" width="8" height="10"/>
    <rect x="258" y="126" width="7" height="12" rx="3"/><rect x="283" y="126" width="7" height="12" rx="3"/>
    <rect x="340" y="120" width="8" height="10"/><rect x="364" y="120" width="8" height="10"/>
  </g>
</svg>`;

/** Pokreće uvod nad `root`; vraća funkciju koja ga odmah gasi. */
export function pustiUvod(root: HTMLElement, zvuk: CcZvuk): () => void {
  const el = document.createElement('div');
  el.className = 'cc-ulaz';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="cc-ulaz-nebo"></div>
    <div class="cc-ulaz-naslov">${RIJECI.map((r) => `<div>${[...r].map((s) => `<i>${s}</i>`).join('')}</div>`).join('')}</div>
    ${SILUETA}`;
  root.append(el);

  const anim: Animation[] = [];
  const idi = (t: Element, k: Keyframe[], o: KeyframeAnimationOptions) => { anim.push(t.animate(k, { fill: 'both', ...o })); };
  const grad = el.querySelector('.cc-ulaz-grad')!;

  // Silueta izroni odozdo, pa se na kraju spusti
  idi(grad, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.2,.75,.3,1)' });
  anim.push(grad.animate([{ transform: 'none' }, { transform: 'translateY(105%)' }],
    { duration: 600, delay: ODLAZAK_MS, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }));

  // Prozori se pale jedan po jedan
  el.querySelectorAll('.cc-ulaz-prozori rect').forEach((p, i) => {
    idi(p, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 650 + ((i * 7) % 12) * 70, easing: 'ease-out' });
  });

  // Slova na bakarnim pločicama padnu odozgo, pa odlete gore
  el.querySelectorAll<HTMLElement>('.cc-ulaz-naslov i').forEach((s, i) => {
    idi(s, [
      { transform: 'translateY(-60px) rotate(-12deg)', opacity: 0 },
      { transform: 'translateY(5px) rotate(3deg)', opacity: 1, offset: 0.65 },
      { transform: 'none', opacity: 1 },
    ], { duration: 420, delay: 380 + i * 60, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    anim.push(s.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translateY(-80px) rotate(${i % 2 ? 14 : -14}deg) scale(.7)`, opacity: 0 },
    ], { duration: 420, delay: ODLAZAK_MS + 40 + i * 18, easing: 'ease-in', fill: 'forwards' }));
  });

  // Nebo nestaje i otkriva meni
  idi(el.querySelector('.cc-ulaz-nebo')!, [{ opacity: 1 }, { opacity: 0 }], { duration: 550, delay: ODLAZAK_MS + 150, easing: 'ease-in' });

  zvuk.otkljucaj();
  zvuk.uvod();

  let gotovo = false;
  const tajmer = window.setTimeout(() => stani(), KRAJ_MS);
  function stani() {
    if (gotovo) return;
    gotovo = true;
    clearTimeout(tajmer);
    anim.forEach((a) => a.cancel());
    el.remove();
  }
  // Dodir preskače uvod (i ne pritisne ništa ispod njega)
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (gotovo) return;
    el.style.pointerEvents = 'none';
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = stani;
  });
  return stani;
}
