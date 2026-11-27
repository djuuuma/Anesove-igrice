/** Pravila za korisničko ime: 3–20 znakova, slova a–z, brojevi i donja crta. */
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 72;

/**
 * Domena za interne adrese. `.local` nije javna domena, pa na nju niko ne prima
 * poštu (a Supabase je ionako ne šalje jer je „Confirm email“ isključen).
 * Supabase odbija rezervisane test domene (example.com, .test, .invalid…), zato
 * ne koristimo njih. Može se promijeniti preko VITE_AUTH_EMAIL_DOMAIN.
 */
export const DEFAULT_EMAIL_DOMAIN = 'anesove-igrice.local';

export function normalizeUsername(raw: string): string {
  return raw.trim();
}

/** Vraća poruku o grešci (bosanski) ili null ako je ime ispravno. */
export function validateUsername(raw: string): string | null {
  const u = normalizeUsername(raw);
  if (u.length === 0) return 'Upiši korisničko ime.';
  if (u.length < USERNAME_MIN) return `Korisničko ime mora imati bar ${USERNAME_MIN} znaka.`;
  if (u.length > USERNAME_MAX) return `Korisničko ime može imati najviše ${USERNAME_MAX} znakova.`;
  if (!USERNAME_PATTERN.test(u)) {
    return 'Korisničko ime smije imati samo slova bez kvačica (a–z), brojeve i donju crtu (_).';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length === 0) return 'Upiši lozinku.';
  if (password.length < PASSWORD_MIN) return `Lozinka mora imati bar ${PASSWORD_MIN} znakova.`;
  if (password.length > PASSWORD_MAX) return `Lozinka može imati najviše ${PASSWORD_MAX} znaka.`;
  return null;
}

/** Korisničko ime → interna email adresa (uvijek malim slovima). */
export function usernameToEmail(raw: string, domain: string = DEFAULT_EMAIL_DOMAIN): string {
  const error = validateUsername(raw);
  if (error) throw new Error(error);
  const d = domain.trim().toLowerCase().replace(/^@/, '');
  if (!/^[a-z0-9.-]+\.[a-z0-9-]+$/.test(d)) throw new Error(`Neispravna domena: ${domain}`);
  return `${normalizeUsername(raw).toLowerCase()}@${d}`;
}
