import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';

export interface Profile {
  id: string;
  username: string;
}

/**
 * - `unconfigured`: Supabase nije podešen → igra se kao gost, bez čuvanja.
 * - `loading`: čeka se sesija iz localStorage-a.
 */
export type AuthStatus = 'unconfigured' | 'loading' | 'signedOut' | 'signedIn';

export interface AuthState {
  status: AuthStatus;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  /** Vraća poruku o grešci (bosanski) ili null ako je uspjelo. */
  signUp(username: string, password: string): Promise<string | null>;
  signIn(username: string, password: string): Promise<string | null>;
  signOut(): Promise<void>;
  /** Provjeri staru lozinku pa postavi novu. Vraća poruku o grešci ili null. */
  changePassword(oldPassword: string, newPassword: string): Promise<string | null>;
}

export const AuthContext = createContext<AuthState | null>(null);
