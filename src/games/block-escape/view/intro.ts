/**
 * Uvod „Polijetanje“ pri ulasku u igru (~2,4 s): balon izroni iz oblaka, ime igre se složi od
 * blokova u bojama vrata, pa balon odleti gore, a oblaci se razmaknu i otkriju mapu.
 * Dodir bilo gdje ga preskače. Bez animacije ako korisnik traži manje pokreta.
 */
import { BALLOON, CLOUD } from './mapArt';
import type { BeSound } from './sounds';

const COLORS = ['#e23d55', '#f39a2b', '#f8cf39', '#7fb355', '#2bb3b8', '#4b7df0', '#9a5fd6'];
const WORDS = ['BLOCK', 'ESCAPE'];
const LEAVE_MS = 1750;
const END_MS = 2450;

const cloud = (cls: string) => `<svg class="be-intro-cloud ${cls}" viewBox="0 0 110 60" aria-hidden="true"><path d="${CLOUD}"/></svg>`;

/** Pokreće uvod nad `root`; vraća funkciju koja ga odmah gasi. */
export function playIntro(root: HTMLElement, sound: BeSound): () => void {
  let n = 0;
  const words = WORDS.map((w) =>
    `<div>${[...w].map((ch) => `<i style="background:${COLORS[n++ % COLORS.length]}">${ch}</i>`).join('')}</div>`).join('');
  const el = document.createElement('div');
  el.className = 'be-intro';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="be-intro-sky"></div>
    ${cloud('be-intro-c1')}${cloud('be-intro-c2')}${cloud('be-intro-c3')}${cloud('be-intro-c4')}
    <div class="be-intro-balloon">${BALLOON}</div>
    <div class="be-intro-title">${words}</div>`;
  root.append(el);

  const q = <T extends Element>(s: string) => el.querySelector<T>(s)!;
  const anims: Animation[] = [];
  const go = (target: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    anims.push(target.animate(frames, { fill: 'both', ...opts }));
  };

  // Balon: izroni odozdo s laganim njihanjem, pa odleti gore
  go(q('.be-intro-balloon'), [
    { transform: 'translate(-50%, 70vh) rotate(-8deg)' },
    { transform: 'translate(-50%, -4%) rotate(5deg)', offset: 0.7 },
    { transform: 'translate(-50%, 0) rotate(0)' },
  ], { duration: 1150, easing: 'cubic-bezier(.2,.7,.3,1)' });
  go(q('.be-intro-balloon svg'), [
    { transform: 'none' }, { transform: 'rotate(-3deg)' }, { transform: 'none' },
  ], { duration: 900, delay: 1100, easing: 'ease-in-out' });
  anims.push(q('.be-intro-balloon').animate([
    { transform: 'translate(-50%, 0)' },
    { transform: 'translate(-50%, -75vh) scale(.7)' },
  ], { duration: 700, delay: LEAVE_MS, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }));

  // Blokovi-slova: iskaču jedan po jedan, pa se razlete gore
  el.querySelectorAll<HTMLElement>('.be-intro-title i').forEach((b, i) => {
    go(b, [
      { transform: 'translateY(40px) scale(0) rotate(-25deg)', opacity: 0 },
      { transform: 'translateY(-6px) scale(1.15) rotate(6deg)', opacity: 1, offset: 0.6 },
      { transform: 'none', opacity: 1 },
    ], { duration: 380, delay: 520 + i * 55, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    anims.push(b.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${(i % 2 ? 1 : -1) * (20 + i * 4)}px, -90px) rotate(${i % 2 ? 30 : -30}deg) scale(.6)`, opacity: 0 },
    ], { duration: 450, delay: LEAVE_MS + 80 + i * 22, easing: 'ease-in', fill: 'forwards' }));
  });

  // Oblaci: lagano plove, pa se razmaknu
  el.querySelectorAll<SVGElement>('.be-intro-cloud').forEach((c, i) => {
    const dir = i % 2 ? 1 : -1;
    go(c, [
      { transform: 'none' },
      { transform: `translateX(${-dir * 14}px)`, offset: 0.7 },
      { transform: `translateX(${dir * 130}vw)` },
    ], { duration: LEAVE_MS + 650, easing: 'cubic-bezier(.6,0,.4,1)' });
  });

  // Nebo nestaje i otkriva mapu
  go(q('.be-intro-sky'), [{ opacity: 1 }, { opacity: 0 }], { duration: 550, delay: LEAVE_MS + 150, easing: 'ease-in' });

  sound.unlock();
  sound.intro();

  let done = false;
  const timer = window.setTimeout(() => stop(), END_MS);
  function stop() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    anims.forEach((a) => a.cancel());
    el.remove();
  }
  // Dodir preskače uvod (i ne pritisne ništa ispod njega)
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (done) return;
    el.style.pointerEvents = 'none';
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = stop;
  });
  return stop;
}
