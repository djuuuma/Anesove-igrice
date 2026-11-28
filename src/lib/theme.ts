/** Tema launchera i igrica. Tamna je podrazumijevana. */
export type Theme = 'dark' | 'light';

const KEY = 'igrice.theme';
const META_COLOR: Record<Theme, string> = { dark: '#1c1822', light: '#fff6ec' };

export function getTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

/** Trenutno primijenjena tema (čita se s <html data-theme>). */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[theme]);
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // privatni prozor i sl. — tema važi samo do zatvaranja
  }
  applyTheme(theme);
}
