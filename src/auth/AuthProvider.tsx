import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { zaboraviPocetnu } from '../lib/pocetna';
import { authEmailDomain, supabase } from '../lib/supabase';
import { normalizeUsername, usernameToEmail, validatePassword, validateUsername } from '../lib/username';
import { AuthContext, type AuthState, type Profile } from './context';
import { authErrorMessage } from './errors';

function profileFromSession(session: Session | null): Profile | null {
  if (!session) return null;
  const meta = session.user.user_metadata as { username?: unknown } | undefined;
  const username =
    typeof meta?.username === 'string' ? meta.username : (session.user.email ?? '').split('@')[0];
  return { id: session.user.id, username };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(supabase !== null);
  const [dbProfile, setDbProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!active) return;
      setSession(s);
      setLoading(false);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Profil: odmah iz metapodataka sesije, pa tačno ime iz tabele profiles.
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!supabase || !userId) return;
    let active = true;
    supabase
      .from('profiles')
      .select('id, username')
      .eq('id', userId)
      .maybeSingle()
      .then(
        ({ data }) => {
          if (active && data) setDbProfile(data as Profile);
        },
        () => {},
      );
    return () => {
      active = false;
    };
  }, [userId]);

  const profile =
    dbProfile && dbProfile.id === userId ? dbProfile : profileFromSession(session);

  const signUp = useCallback(async (rawUsername: string, password: string) => {
    if (!supabase) return 'Prijava nije podešena na ovom uređaju.';
    const invalid = validateUsername(rawUsername) ?? validatePassword(password);
    if (invalid) return invalid;
    const username = normalizeUsername(rawUsername);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: usernameToEmail(username, authEmailDomain),
        password,
        options: { data: { username } },
      });
      if (error) return authErrorMessage(error);
      if (!data.session) {
        // Potvrda emaila je uključena u Supabase-u — korisnik ne može dalje.
        return 'Nalog je napravljen, ali je u Supabase-u uključeno „Confirm email“. Isključi ga (vidi README) pa se prijavi.';
      }
      return null;
    } catch (e) {
      return authErrorMessage(e as Error);
    }
  }, []);

  const signIn = useCallback(async (rawUsername: string, password: string) => {
    if (!supabase) return 'Prijava nije podešena na ovom uređaju.';
    const invalid = validateUsername(rawUsername);
    if (invalid) return invalid;
    if (password.length === 0) return 'Upiši lozinku.';
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: usernameToEmail(rawUsername, authEmailDomain),
        password,
      });
      return error ? authErrorMessage(error) : null;
    } catch (e) {
      return authErrorMessage(e as Error);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    try {
      await supabase.auth.signOut();
    } catch {
      // Ako nema mreže, bar lokalno odjavi.
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    }
    if (userId) zaboraviPocetnu(userId);
    setSession(null);
  }, [userId]);

  const username = profile?.username ?? null;
  const changePassword = useCallback(
    async (oldPassword: string, newPassword: string) => {
      if (!supabase || !username) return 'Nisi prijavljen.';
      if (oldPassword.length === 0) return 'Upiši trenutnu lozinku.';
      const invalid = validatePassword(newPassword);
      if (invalid) return invalid;
      if (newPassword === oldPassword) return 'Nova lozinka je ista kao stara.';
      try {
        // Prvo provjeri staru lozinku, da tuđi otključan telefon ne može promijeniti lozinku.
        const check = await supabase.auth.signInWithPassword({
          email: usernameToEmail(username, authEmailDomain),
          password: oldPassword,
        });
        if (check.error) {
          return /invalid login credentials/i.test(check.error.message) ||
            check.error.code === 'invalid_credentials'
            ? 'Trenutna lozinka nije tačna.'
            : authErrorMessage(check.error);
        }
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        return error ? authErrorMessage(error) : null;
      } catch (e) {
        return authErrorMessage(e as Error);
      }
    },
    [username],
  );

  const value = useMemo<AuthState>(
    () => ({
      status: !supabase ? 'unconfigured' : loading ? 'loading' : session ? 'signedIn' : 'signedOut',
      session,
      user: session?.user ?? null,
      profile,
      signUp,
      signIn,
      signOut,
      changePassword,
    }),
    [loading, session, profile, signUp, signIn, signOut, changePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
