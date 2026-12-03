/**
 * Uvod „Lepeza asova“ pri ulasku u igru (~2,4 s): špil padne na sto, raširi se u lepezu,
 * okrenu se četiri asa, a onda karte odlete i otkriju izbor igre.
 * Dodir bilo gdje ga preskače. Bez animacije ako korisnik traži manje pokreta.
 */
import { createCard } from './cardView';
import type { SoliterSound } from './sounds';

const END_MS = 2400;
const FLIP_AT = 950;
const FLIP_STEP = 120;

/** Pokreće uvod nad `host`; vraća funkciju koja ga odmah gasi. */
export function playIntro(host: HTMLElement, sound: SoliterSound): () => void {
  const el = document.createElement('div');
  el.className = 'sol sol-intro';
  el.setAttribute('aria-hidden', 'true');
  const title = document.createElement('div');
  title.className = 'sol-intro-title';
  title.textContent = 'Soliter';
  el.append(title);
  host.append(el);

  const anims: Animation[] = [];
  const timers: number[] = [];
  // Asovi redom: srce, pik, karo, tref
  for (let i = 0; i < 4; i++) {
    const card = createCard(0, i);
    el.append(card);
    const a = (i - 1.5) * 17;
    const x = (i - 1.5) * 140;
    const fan = `translateY(0) rotate(${a}deg)`;
    anims.push(card.animate([
      { transform: `translateY(-75vh) rotate(${-25 + i * 6}deg)`, easing: 'cubic-bezier(.25,.9,.35,1.15)' },
      { transform: `translateY(${-i * 3}px) rotate(0)`, offset: 0.16 },
      { transform: `translateY(${-i * 3}px) rotate(0)`, offset: 0.22, easing: 'cubic-bezier(.3,1.5,.5,1)' },
      { transform: fan, offset: 0.38 },
      { transform: fan, opacity: 1, offset: 0.75, easing: 'cubic-bezier(.5,0,.8,.5)' },
      { transform: `translate(${x}px, -70vh) rotate(${a * 4}deg)`, opacity: 0.4 },
    ], { duration: END_MS - 50, delay: i * 40, fill: 'both' }));
    anims.push(card.querySelector('.sol-inner')!.animate(
      [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(-12deg)', offset: 0.75 }, { transform: 'none' }],
      { duration: 320, delay: FLIP_AT + i * FLIP_STEP, easing: 'ease-out', fill: 'both' },
    ));
    timers.push(window.setTimeout(() => sound.foundation(i * 3), FLIP_AT + i * FLIP_STEP));
  }

  anims.push(title.animate([
    { transform: 'translateX(-50%) scale(0)', opacity: 0 },
    { transform: 'translateX(-50%) scale(1.15)', opacity: 1, offset: 0.6 },
    { transform: 'translateX(-50%) scale(1)', opacity: 1 },
  ], { duration: 420, delay: 1350, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'both' }));
  anims.push(title.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 1850, fill: 'forwards' }));
  // Sto nestaje i otkriva izbor igre
  anims.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: END_MS - 420, fill: 'forwards' }));

  sound.unlock();
  sound.shuffle();
  timers.push(window.setTimeout(() => sound.run(), 1850));

  let done = false;
  timers.push(window.setTimeout(() => stop(), END_MS));
  function stop() {
    if (done) return;
    done = true;
    timers.forEach((t) => clearTimeout(t));
    anims.forEach((a) => a.cancel());
    el.remove();
  }
  // Dodir preskače uvod (i ne pritisne ništa ispod njega)
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (done) return;
    timers.forEach((t) => clearTimeout(t));
    el.style.pointerEvents = 'none';
    el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = stop;
  });
  return stop;
}
