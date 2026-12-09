/**
 * Zavjesa prije svake igre: „Igra N od M · ime · pravilo“, pa se povuče udesno (sloj fx iznad
 * igre). Dijele je dvoboj i grupna igra; pravilo dolazi iz MINI_GAME_INTRO ili od pozivaoca.
 */
import { iconSvg } from '../../../../lib/icons';
import { miniGameIntro, miniGameName } from '../../names';
import { esc, reducedMotion, wait } from './dom';

export async function playCurtain(fx: HTMLElement, stages: readonly string[], stage: number, ruleOverride?: string) {
  const type = stages[stage] ?? '';
  const { icon, rule: defaultRule } = miniGameIntro(type);
  const rule = ruleOverride ?? defaultRule;
  // Igre, ne runde: uzastopne runde iste igre (npr. dvije Slagalice) su jedna igra.
  const starts = stages.map((t, i) => i === 0 || t !== stages[i - 1]);
  const games = starts.filter(Boolean).length;
  const gameNo = starts.slice(0, stage + 1).filter(Boolean).length;
  const el = document.createElement('div');
  el.className = 'sb-curtain';
  el.innerHTML = `
    <div class="sb-curtain-icon" aria-hidden="true">${iconSvg(icon)}</div>
    <div class="sb-curtain-count">Igra ${gameNo} od ${games}</div>
    <div class="sb-curtain-name">${esc(miniGameName(type))}</div>
    ${rule ? `<div class="sb-curtain-rule">${esc(rule)}</div>` : ''}`;
  fx.replaceChildren(el);
  const still = reducedMotion();
  try {
    if (still) {
      await el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'forwards' }).finished;
      await wait(1800);
      await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).finished;
      return;
    }
    await el.animate([{ clipPath: 'circle(0% at 0% 50%)' }, { clipPath: 'circle(150% at 0% 50%)' }], {
      duration: 600,
      easing: 'ease-in',
      fill: 'forwards',
    }).finished;
    el.querySelector('.sb-curtain-name')?.animate(
      [
        { letterSpacing: '0.4em', opacity: 0 },
        { letterSpacing: '0', opacity: 1 },
      ],
      { duration: 450, easing: 'ease-out', fill: 'both' },
    );
    el.querySelector('.sb-curtain-rule')?.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 350, delay: 350, easing: 'ease-out', fill: 'both' },
    );
    await wait(1700);
    await el.animate([{ clipPath: 'circle(150% at 100% 50%)' }, { clipPath: 'circle(0% at 100% 50%)' }], {
      duration: 550,
      easing: 'ease-out',
      fill: 'forwards',
    }).finished;
  } catch {
    // animacija prekinuta (igra zatvorena) — samo ukloni
  } finally {
    el.remove();
  }
}
