/** Da li je na uređaju uključeno „smanji animacije“. */
export function mirno(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
