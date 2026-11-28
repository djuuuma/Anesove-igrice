/** Greška iz Supabase Auth-a (ili fetch-a) → poruka na bosanskom. */
export function authErrorMessage(
  error: { message?: string; code?: string; status?: number } | null | undefined,
): string {
  const code = error?.code ?? '';
  const msg = error?.message ?? '';

  if (code === 'user_already_exists' || /already registered|already exists/i.test(msg)) {
    return 'To korisničko ime je već zauzeto. Izaberi neko drugo.';
  }
  // Trigger u bazi odbije duplikat ili neispravno ime → GoTrue vrati ovu poruku.
  if (code === 'unexpected_failure' || /database error saving new user/i.test(msg)) {
    return 'To korisničko ime je već zauzeto. Izaberi neko drugo.';
  }
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) {
    return 'Pogrešno korisničko ime ili lozinka.';
  }
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(msg)) {
    return 'Nalog nije potvrđen. Odrasla osoba treba isključiti „Confirm email“ u Supabase postavkama.';
  }
  if (code === 'email_address_invalid' || /email address .* is invalid/i.test(msg)) {
    return 'Server ne prihvata internu adresu za prijavu. Treba podesiti VITE_AUTH_EMAIL_DOMAIN (vidi README).';
  }
  if (code === 'same_password' || /should be different from the old/i.test(msg)) {
    return 'Nova lozinka je ista kao stara.';
  }
  if (code === 'weak_password' || /password should be/i.test(msg)) {
    return 'Lozinka je preslaba. Probaj dužu lozinku.';
  }
  if (code === 'signup_disabled' || /signups not allowed/i.test(msg)) {
    return 'Registracija je trenutno isključena.';
  }
  if (error?.status === 429 || /rate limit/i.test(code + msg)) {
    return 'Previše pokušaja. Sačekaj malo pa probaj ponovo.';
  }
  if (/failed to fetch|network|timeout|load failed/i.test(msg)) {
    return 'Nema veze sa serverom. Provjeri internet.';
  }
  return 'Nešto nije u redu. Probaj ponovo.';
}
