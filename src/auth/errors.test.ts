import { describe, expect, it } from 'vitest';
import { authErrorMessage } from './errors';

describe('authErrorMessage', () => {
  it('zauzeto ime', () => {
    expect(authErrorMessage({ code: 'user_already_exists', message: 'User already registered' })).toMatch(/zauzeto/);
    expect(authErrorMessage({ message: 'User already registered' })).toMatch(/zauzeto/);
    expect(authErrorMessage({ message: 'Database error saving new user', status: 500 })).toMatch(/zauzeto/);
  });

  it('pogrešna lozinka', () => {
    expect(authErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe(
      'Pogrešno korisničko ime ili lozinka.',
    );
  });

  it('potvrda emaila uključena', () => {
    expect(authErrorMessage({ code: 'email_not_confirmed' })).toMatch(/Confirm email/);
  });

  it('mreža i rate limit', () => {
    expect(authErrorMessage({ message: 'Failed to fetch' })).toMatch(/internet/);
    expect(authErrorMessage({ status: 429, message: 'x' })).toMatch(/Previše/);
  });

  it('nepoznata greška', () => {
    expect(authErrorMessage({ message: 'something odd' })).toBe('Nešto nije u redu. Probaj ponovo.');
    expect(authErrorMessage(null)).toBe('Nešto nije u redu. Probaj ponovo.');
  });
});
