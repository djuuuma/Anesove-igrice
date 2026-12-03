/**
 * Uvod „Slaganje“ pri ulasku u igru (~2,5 s): pločice s imenom igre padnu razbacane i slože se
 * u red (samoglasnici u boji posebnih pločica), preko njih prođe zlatni talas, pa se zavjesa
 * skupi u krug i otkrije igru. Dodir bilo gdje ga preskače. Bez animacije ako korisnik traži
 * manje pokreta (to provjerava pozivalac).
 */
import { NAMES } from '../names';

const END_MS = 2500;
const LAND_AT = 250;
const LAND_STEP = 70;
const VOWELS = new Set([...'AEIOU']);

/** Kratki zvukovi uvoda (Web Audio), bez audio fajlova. */
function introSound(on: boolean) {
  let ac: AudioContext | null = null;
  if (on) {
    try {
      ac = new AudioContext();
    } catch {
      ac = null;
    }
  }
  const tone = (freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'triangle') => {
    if (!ac) return;
    const t = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur + 0.03);
  };
  return {
    play(count: number) {
      // „Klik“ svake pločice koja legne, pa zlatni akord
      for (let i = 0; i < count; i++) tone(380 + i * 30, (LAND_AT + 300 + i * LAND_STEP) / 1000, 0.07, 0.07);
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.3 + i * 0.07, 0.35, 0.06, 'sine'));
    },
    close() {
      void ac?.close().catch(() => {});
      ac = null;
    },
  };
}

/** Pokreće uvod nad `host` (`.sb-wrap`); vraća funkciju koja ga odmah gasi. */
export function playIntro(host: HTMLElement, soundOn: boolean): () => void {
  const letters = [...NAMES.game.toLocaleUpperCase('bs')];
  const el = document.createElement('div');
  el.className = 'sb sb-intro';
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--n', String(letters.length));
  el.innerHTML = `<div class="sb-intro-row">${letters
    .map((ch) => `<i class="${VOWELS.has(ch) ? 'sb-intro-v' : ''}">${ch}</i>`)
    .join('')}</div><div class="sb-intro-tag">${NAMES.tagline}</div>`;
  host.append(el);

  const anims: Animation[] = [];
  const mid = (letters.length - 1) / 2;
  el.querySelectorAll<HTMLElement>('.sb-intro-row i').forEach((tile, i) => {
    const x = (i - mid) * 22 + (i % 2 ? 30 : -30);
    const r = (i % 3 - 1) * 35 + (i % 2 ? 15 : -15);
    anims.push(tile.animate([
      { transform: `translate(${x}px, -65vh) rotate(${r}deg)`, opacity: 0 },
      { transform: `translate(${x / 3}px, 10px) rotate(${r / 6}deg)`, opacity: 1, offset: 0.7 },
      { transform: 'none', opacity: 1 },
    ], { duration: 480, delay: LAND_AT + i * LAND_STEP, easing: 'cubic-bezier(.3,.9,.4,1.25)', fill: 'both' }));
    // Zlatni talas preko složene riječi
    anims.push(tile.animate([
      { transform: 'none' },
      { transform: 'translateY(-14px) scale(1.12)', background: 'var(--sb-tile-3)', color: 'var(--sb-tile-3-ink)', boxShadow: '0 5px 0 var(--sb-tile-3-edge)', offset: 0.45 },
      { transform: 'none' },
    ], { duration: 420, delay: 1250 + i * 55, easing: 'ease-in-out' }));
  });
  const tag = el.querySelector('.sb-intro-tag')!;
  anims.push(tag.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
    { duration: 350, delay: 1450, easing: 'ease-out', fill: 'both' }));
  // Zavjesa se skupi u krug i otkrije igru
  anims.push(el.animate([{ clipPath: 'circle(150% at 50% 45%)' }, { clipPath: 'circle(0% at 50% 45%)' }],
    { duration: 520, delay: END_MS - 520, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'both' }));

  const sound = introSound(soundOn);
  sound.play(letters.length);

  let done = false;
  const timer = window.setTimeout(() => stop(), END_MS);
  function stop() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    anims.forEach((a) => a.cancel());
    sound.close();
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
