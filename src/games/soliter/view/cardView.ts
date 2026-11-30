import { SUIT_NAMES, isRed, rankLabel, rankOf, suitOf } from '../logic/cards';

/** Vlastiti oblici znakova (viewBox 0 0 100 100): srce, pik, karo, tref. */
const SHAPES = [
  '<path d="M50 88C22 67 7 51 7 33 7 19 18 9 31 9c9 0 15 5 19 13 4-8 10-13 19-13 13 0 24 10 24 24 0 18-15 34-43 55Z"/>',
  '<path d="M50 6c28 24 43 39 43 54 0 13-10 21-22 21-8 0-14-4-17-10 1 11 5 18 13 23H33c8-5 12-12 13-23-3 6-9 10-17 10C17 81 7 73 7 60 7 45 22 30 50 6Z"/>',
  '<path d="M50 5Q64 30 85 50 64 70 50 95 36 70 15 50 36 30 50 5Z"/>',
  '<circle cx="50" cy="28" r="19"/><circle cx="27" cy="57" r="19"/><circle cx="73" cy="57" r="19"/><circle cx="50" cy="50" r="12"/><path d="M45 58q0 24-14 36h38Q55 82 55 58Z"/>',
];
const CROWN =
  '<svg class="sol-crown" viewBox="0 0 100 60" aria-hidden="true"><path d="M12 48 6 12l24 16L50 4l20 24 24-16-6 36Z"/></svg>';

export const suitSvg = (suit: number) =>
  `<svg class="sol-suit" viewBox="0 0 100 100" aria-hidden="true">${SHAPES[suit]}</svg>`;

/** Element karte se pravi jednom; kasnije mu se mijenjaju samo položaj i strana. */
export function createCard(card: number): HTMLDivElement {
  const el = document.createElement('div');
  const suit = suitOf(card);
  const label = rankLabel(card);
  const middle =
    rankOf(card) >= 10 ? `<span class="sol-face">${CROWN}<b>${label}</b></span>` : suitSvg(suit);
  el.className = `sol-card ${isRed(card) ? 'sol-red' : 'sol-black'}`;
  el.dataset.card = `${label} ${SUIT_NAMES[suit]}`;
  el.innerHTML = `
    <div class="sol-inner">
      <div class="sol-front">
        <span class="sol-corner"><b>${label}</b>${suitSvg(suit)}</span>
        <span class="sol-middle">${middle}</span>
      </div>
      <div class="sol-back"></div>
    </div>`;
  return el;
}
