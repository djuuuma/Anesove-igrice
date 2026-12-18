// Logika Edge Functiona admin-lozinka, bez Deno-a i Supabase klijenta, da se može testirati
// (src/lib/adminLozinka.test.ts). Spajanje sa Supabase-om je u index.ts.
//
// Zahtjev: POST, zaglavlje `Authorization: Bearer <pristupni token prijavljenog igrača>`
// (supabase.functions.invoke ga šalje sam), tijelo `{ "userId": "<uuid>", "password": "…" }`.
// Odgovor: 200 `{ "ok": true }` ili `{ "error": "<kod>" }` sa statusom 400/401/403/404/405/500.

/** Isto kao PASSWORD_MIN / PASSWORD_MAX u src/lib/username.ts (provjerava test). */
export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 72;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Aplikacija zove funkciju iz preglednika s druge adrese (Vercel), pa treba CORS. */
export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export type AdminErrorCode =
  | 'method_not_allowed'
  | 'not_signed_in'
  | 'not_admin'
  | 'bad_request'
  | 'weak_password'
  | 'target_admin'
  | 'unknown_user'
  | 'server_error';

export interface AdminDeps {
  /** ID korisnika iz pristupnog tokena (provjerava Supabase Auth); null = neispravan ili istekao. */
  userIdFromToken(token: string): Promise<string | null>;
  /** Da li je korisnik u tabeli admini (migracija 0043). */
  isAdmin(userId: string): Promise<boolean>;
  /** Postavi novu lozinku preko admin API-ja (service_role). */
  setPassword(userId: string, password: string): Promise<'ok' | 'unknown_user' | 'weak_password'>;
}

/** Provjeri tijelo zahtjeva: ispravan ID igrača i lozinka od 6 do 72 znaka (kao pri registraciji). */
export function parseRequest(
  body: unknown,
): { userId: string; password: string } | 'bad_request' | 'weak_password' {
  if (typeof body !== 'object' || body === null) return 'bad_request';
  const { userId, password } = body as Record<string, unknown>;
  if (typeof userId !== 'string' || !UUID.test(userId) || typeof password !== 'string') return 'bad_request';
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return 'weak_password';
  return { userId, password };
}

function reply(status: number, body: { ok: true } | { error: AdminErrorCode }): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

/**
 * Obrada zahtjeva: CORS, provjera da je pozivalac prijavljen i admin, provjera tijela, pa nova
 * lozinka. Lozinka drugog admina se ovdje ne mijenja (admin svoju mijenja u Postavkama → Nalog).
 */
export function makeHandler(deps: AdminDeps): (req: Request) => Promise<Response> {
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
    if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
    try {
      const token = /^Bearer\s+(\S+)$/i.exec(req.headers.get('Authorization')?.trim() ?? '')?.[1];
      const caller = token ? await deps.userIdFromToken(token) : null;
      if (!caller) return reply(401, { error: 'not_signed_in' });
      if (!(await deps.isAdmin(caller))) return reply(403, { error: 'not_admin' });

      let body: unknown;
      try {
        body = await req.json();
      } catch {
        return reply(400, { error: 'bad_request' });
      }
      const parsed = parseRequest(body);
      if (typeof parsed === 'string') return reply(400, { error: parsed });
      if (await deps.isAdmin(parsed.userId)) return reply(403, { error: 'target_admin' });

      const result = await deps.setPassword(parsed.userId, parsed.password);
      if (result === 'unknown_user') return reply(404, { error: 'unknown_user' });
      if (result === 'weak_password') return reply(400, { error: 'weak_password' });
      return reply(200, { ok: true });
    } catch (e) {
      console.error('admin-lozinka:', e);
      return reply(500, { error: 'server_error' });
    }
  };
}
