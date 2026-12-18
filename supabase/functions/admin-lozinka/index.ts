// Supabase Edge Function `admin-lozinka`: admin (tabela admini, migracija 0043) postavlja novu
// lozinku igraču koji je zaboravio svoju. Poziva je admin ekran u Postavkama.
//
// Za promjenu tuđe lozinke treba service_role ključ. Supabase ga sam daje svakoj funkciji kao
// tajnu SUPABASE_SERVICE_ROLE_KEY (uz SUPABASE_URL); ništa se ne podešava ručno, a ključ NIKAD
// ne ide u aplikaciju. Postavljanje: README → „Admin ekran (lozinke i skriveni nalozi)“.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { makeHandler } from './logic.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(
  makeHandler({
    async userIdFromToken(token) {
      const { data, error } = await admin.auth.getUser(token);
      return error || !data.user ? null : data.user.id;
    },
    async isAdmin(userId) {
      const { data, error } = await admin.from('admini').select('user_id').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      return data !== null;
    },
    async setPassword(userId, password) {
      const { error } = await admin.auth.admin.updateUserById(userId, { password });
      if (!error) return 'ok';
      if (error.status === 404 || /not.?found/i.test(error.message)) return 'unknown_user';
      if (error.code === 'weak_password' || error.status === 422) return 'weak_password';
      throw error;
    },
  }),
);
