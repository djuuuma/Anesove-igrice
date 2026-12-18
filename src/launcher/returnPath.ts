/** Dio adrese iz react-routera (`useLocation()`). */
interface Where {
  pathname: string;
  search?: string;
  hash?: string;
}

/**
 * Adresa na koju se igrač vraća poslije prijave: putanja s upitom i hešom, da se npr.
 * `/sestoboj?kod=ABCD` ne izgubi kad se prvo mora prijaviti.
 */
export function returnPath(where: Where): string {
  return `${where.pathname}${where.search ?? ''}${where.hash ?? ''}`;
}

/**
 * Adresa iz `state.from` ekrana /prijava. Prihvata samo adresu unutar aplikacije (počinje
 * jednom kosom crtom, nije sama prijava); sve ostalo vodi na početni ekran.
 */
export function safeReturnPath(state: unknown): string {
  const from = (state as { from?: unknown } | null | undefined)?.from;
  if (typeof from !== 'string' || !from.startsWith('/')) return '/';
  // „//x“ i „/\x“ preglednik čita kao drugu adresu (drugi server).
  if (from[1] === '/' || from[1] === '\\') return '/';
  if (/^\/prijava(?:[/?#]|$)/.test(from)) return '/';
  return from;
}
