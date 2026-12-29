/** Tema launchera i igrica. Tamna je podrazumijevana. Ključ, pravilo i boje su i u index.html (prva slika). */
export type Theme = 'dark' | 'light';
/** Izbor u postavkama: `auto` prati temu telefona. */
export type ThemePref = Theme | 'auto';

const KEY = 'igrice.theme';
const META_COLOR: Record<Theme, string> = { dark: '#1c1822', light: '#fff6ec' };
const LIGHT_QUERY = '(prefers-color-scheme: light)';

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'auto' ? v : 'dark';
  } catch {
    return 'dark';
  }
}

function systemTheme(): Theme {
  try {
    return window.matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function resolveTheme(pref: ThemePref): Theme {
  return pref === 'auto' ? systemTheme() : pref;
}

/** Trenutno primijenjena tema (čita se s <html data-theme>). */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[theme]);
}

export function setThemePref(pref: ThemePref) {
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    // privatni prozor i sl. — tema važi samo do zatvaranja
  }
  applyTheme(resolveTheme(pref));
}

/** Primijeni sačuvanu temu i, za `auto`, prati promjene teme telefona. Zove se jednom pri startu. */
export function initTheme() {
  applyTheme(resolveTheme(getThemePref()));
  try {
    window.matchMedia(LIGHT_QUERY).addEventListener('change', () => {
      if (getThemePref() === 'auto') applyTheme(systemTheme());
    });
  } catch {
    // stari preglednik bez matchMedia događaja
  }
}
