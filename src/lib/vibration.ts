/** Postavka vibracije za sve igrice. Uključena je po defaultu. */
const KEY = 'igrice.vibration';

export function getVibrationOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setVibrationOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // privatni prozor i sl.
  }
}

/** Da li uređaj uopšte može vibrirati (iPhone ne može iz preglednika). */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}
