import { describe, expect, it, vi } from 'vitest';
import {
  CORS_HEADERS,
  makeHandler,
  parseRequest,
  PASSWORD_MAX as FN_MAX,
  PASSWORD_MIN as FN_MIN,
  type AdminDeps,
} from '../../supabase/functions/admin-lozinka/logic';
import { adminPasswordMessage, filterPlayers, functionErrorCode, type AdminPlayer } from './admin';
import { PASSWORD_MAX, PASSWORD_MIN } from './username';

// Bez mreže: admin.ts uvozi Supabase klijent.
vi.mock('./supabase', () => ({ supabase: null }));

const ADMIN = '00000000-0000-0000-0000-0000000000a0';
const DRUGI_ADMIN = '00000000-0000-0000-0000-0000000000a1';
const IGRAC = '00000000-0000-0000-0000-00000000000b';

/** Lažni Supabase: token „t-<id>“ pripada korisniku <id>. */
function deps(over: Partial<AdminDeps> = {}) {
  const set = vi.fn<AdminDeps['setPassword']>(async (id) => (id === IGRAC ? 'ok' : 'unknown_user'));
  const d: AdminDeps = {
    userIdFromToken: async (t) => (t.startsWith('t-') ? t.slice(2) : null),
    isAdmin: async (id) => id === ADMIN || id === DRUGI_ADMIN,
    setPassword: set,
    ...over,
  };
  return { d, set };
}

const post = (body: unknown, token: string | null = `t-${ADMIN}`, method = 'POST') =>
  new Request('https://x.supabase.co/functions/v1/admin-lozinka', {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });

const run = async (req: Request, over: Partial<AdminDeps> = {}) => {
  const { d, set } = deps(over);
  const res = await makeHandler(d)(req);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text === 'ok' ? '"ok"' : text) : null, res, set };
};

describe('Edge Function admin-lozinka (logic.ts)', () => {
  it('ista pravila za lozinku kao pri registraciji', () => {
    expect([FN_MIN, FN_MAX]).toEqual([PASSWORD_MIN, PASSWORD_MAX]);
    expect(parseRequest({ userId: IGRAC, password: '123456' })).toEqual({ userId: IGRAC, password: '123456' });
    expect(parseRequest({ userId: IGRAC, password: '12345' })).toBe('weak_password');
    expect(parseRequest({ userId: IGRAC, password: 'x'.repeat(73) })).toBe('weak_password');
    expect(parseRequest({ userId: 'nije-uuid', password: '123456' })).toBe('bad_request');
    expect(parseRequest({ userId: IGRAC, password: 123456 })).toBe('bad_request');
    expect(parseRequest(null)).toBe('bad_request');
  });

  it('CORS: odgovara na OPTIONS i šalje zaglavlja uz svaki odgovor', async () => {
    const r = await run(post(null, null, 'OPTIONS'));
    expect(r.status).toBe(200);
    expect(r.res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(r.res.headers.get('Access-Control-Allow-Headers')).toContain('authorization');
    const bad = await run(post({}, null));
    expect(bad.res.headers.get('Access-Control-Allow-Methods')).toBe(CORS_HEADERS['Access-Control-Allow-Methods']);
    expect((await run(post(null, null, 'GET'))).status).toBe(405);
  });

  it('admin postavlja lozinku igraču', async () => {
    const r = await run(post({ userId: IGRAC, password: 'nova123' }));
    expect(r).toMatchObject({ status: 200, body: { ok: true } });
    expect(r.set).toHaveBeenCalledWith(IGRAC, 'nova123');
  });

  it('bez prijave, s lošim tokenom ili kao obični igrač: odbijeno, lozinka se ne mijenja', async () => {
    for (const [req, status, error] of [
      [post({ userId: IGRAC, password: 'nova123' }, null), 401, 'not_signed_in'],
      [post({ userId: IGRAC, password: 'nova123' }, 'los-token'), 401, 'not_signed_in'],
      [post({ userId: IGRAC, password: 'nova123' }, `t-${IGRAC}`), 403, 'not_admin'],
    ] as const) {
      const r = await run(req);
      expect(r).toMatchObject({ status, body: { error } });
      expect(r.set).not.toHaveBeenCalled();
    }
  });

  it('loš zahtjev, kratka lozinka, admin kao cilj, nepoznat igrač', async () => {
    expect(await run(post('nije json'))).toMatchObject({ status: 400, body: { error: 'bad_request' } });
    expect(await run(post({ userId: IGRAC, password: '123' }))).toMatchObject({ status: 400, body: { error: 'weak_password' } });
    const target = await run(post({ userId: DRUGI_ADMIN, password: 'nova123' }));
    expect(target).toMatchObject({ status: 403, body: { error: 'target_admin' } });
    expect(target.set).not.toHaveBeenCalled();
    const unknown = '00000000-0000-0000-0000-000000000099';
    expect(await run(post({ userId: unknown, password: 'nova123' }))).toMatchObject({ status: 404, body: { error: 'unknown_user' } });
    expect(
      await run(post({ userId: IGRAC, password: 'nova123' }), { setPassword: async () => 'weak_password' }),
    ).toMatchObject({ status: 400, body: { error: 'weak_password' } });
  });

  it('greška na serveru: 500 bez detalja', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await run(post({ userId: IGRAC, password: 'nova123' }), {
      isAdmin: async () => {
        throw new Error('baza ne radi');
      },
    });
    err.mockRestore();
    expect(r).toMatchObject({ status: 500, body: { error: 'server_error' } });
  });
});

describe('admin ekran (admin.ts)', () => {
  it('traži igrača po dijelu imena', () => {
    const players: AdminPlayer[] = ['Anes', 'ana', 'bobo'].map((username, i) => ({
      userId: String(i),
      username,
      hidden: false,
      admin: false,
    }));
    expect(filterPlayers(players, 'AN').map((p) => p.username)).toEqual(['Anes', 'ana']);
    expect(filterPlayers(players, '  ')).toHaveLength(3);
    expect(filterPlayers(players, 'xyz')).toEqual([]);
  });

  it('kod greške iz odgovora funkcije', async () => {
    const http = (status: number, body: string) => ({ name: 'FunctionsHttpError', context: new Response(body, { status }) });
    expect(await functionErrorCode(http(403, '{"error":"not_admin"}'))).toBe('not_admin');
    expect(await functionErrorCode(http(404, '{"error":"unknown_user"}'))).toBe('unknown_user');
    expect(await functionErrorCode(http(404, '{"code":"NOT_FOUND","message":"Requested function was not found"}'))).toBe(
      'not_deployed',
    );
    expect(await functionErrorCode(http(500, 'nije json'))).toBeNull();
    expect(await functionErrorCode({ name: 'FunctionsFetchError' })).toBe('network');
    expect(await functionErrorCode({ name: 'FunctionsRelayError' })).toBeNull();
  });

  it('poruke na bosanskom', () => {
    expect(adminPasswordMessage('not_admin')).toMatch(/Samo admin/);
    expect(adminPasswordMessage('weak_password')).toMatch(/6 do 72/);
    expect(adminPasswordMessage('not_deployed')).toMatch(/nije postavljena/);
    expect(adminPasswordMessage(null)).toBe('Lozinka nije promijenjena. Probaj ponovo.');
  });
});
