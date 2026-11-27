import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_EMAIL_DOMAIN } from './username';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

function makeClient(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  try {
    return createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
  } catch (e) {
    // Npr. neispravan URL u .env.local — radi kao gost umjesto da se aplikacija sruši.
    console.error('Supabase nije moguće pokrenuti:', e);
    return null;
  }
}

/** Supabase klijent, ili null ako env varijable nisu podešene (gost režim). */
export const supabase: SupabaseClient | null = makeClient();

export const isSupabaseConfigured = supabase !== null;

export const authEmailDomain =
  import.meta.env.VITE_AUTH_EMAIL_DOMAIN?.trim() || DEFAULT_EMAIL_DOMAIN;
