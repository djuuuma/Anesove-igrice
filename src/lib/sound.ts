/** Postavka zvuka za sve igrice. Uključen je po defaultu. */
const KEY = 'igrice.sound';

export function getSoundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // privatni prozor i sl.
  }
}
