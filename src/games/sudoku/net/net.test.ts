import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { uskladiNapredak } from './napredak';
import { rangLista } from './rang';

const { rpc, getSession } = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn() }));
vi.mock('../../../lib/supabase', () => ({ supabase: { rpc, auth: { getSession } } }));
const sb = { rpc, auth: { getSession } } as unknown as SupabaseClient;

const nemaFunkcije = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } };

beforeEach(() => {
  rpc.mockReset();
  getSession.mockReset().mockResolvedValue({ data: { session: { user: { id: 'ana' } } } });
});

describe('napredak na nalogu', () => {
  it('pošalje redove i vrati spojeni napredak iz baze', async () => {
    rpc.mockResolvedValue({ data: [{ nivo: 1, zvjezdice: 3, ms: 5000 }, { nivo: 2, zvjezdice: 1, ms: 800 }], error: null });
    expect(await uskladiNapredak(sb, 'ana', { 1: { zvjezdice: 3, ms: 9000 } })).toEqual({ 1: { zvjezdice: 3, ms: 5000 }, 2: { zvjezdice: 1, ms: 800 } });
    expect(rpc).toHaveBeenCalledWith('sudoku_sync', { p_rezultati: [{ nivo: 1, zvjezdice: 3, ms: 9000 }] });
  });

  it('greška baze je greška (npr. migracija još nije primijenjena)', async () => {
    rpc.mockResolvedValue(nemaFunkcije);
    await expect(uskladiNapredak(sb, 'ana', {})).rejects.toMatchObject({ code: 'PGRST202' });
  });

  it('ne šalje napredak na nalog drugog igrača', async () => {
    await expect(uskladiNapredak(sb, 'emir', {})).rejects.toThrow('drugi igrač');
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('rang-lista', () => {
  it('redovi iz baze, i kad brojevi stignu kao tekst', async () => {
    rpc.mockResolvedValue({ data: [{ rank: '1', user_id: 'a', username: 'Ana', zvjezdice: '42', ms: '900000', achieved_at: '2026-12-29' }], error: null });
    expect(await rangLista.load(50)).toEqual([{ rank: 1, userId: 'a', username: 'Ana', value: 42, achievedAt: '2026-12-29' }]);
    expect(rpc).toHaveBeenCalledWith('get_sudoku_leaderboard', { p_limit: 50 });
    expect(rangLista.format(42)).toBe('42 zvjezdice');
  });

  it('moje zvjezdice; 0 = još ništa', async () => {
    rpc.mockResolvedValueOnce({ data: 7, error: null }).mockResolvedValueOnce({ data: 0, error: null }).mockResolvedValueOnce({ data: null, error: null });
    expect([await rangLista.loadMine(), await rangLista.loadMine(), await rangLista.loadMine()]).toEqual([7, null, null]);
  });

  it('greška baze ide launcheru', async () => {
    rpc.mockResolvedValue(nemaFunkcije);
    await expect(rangLista.load(50)).rejects.toMatchObject({ code: 'PGRST202' });
    await expect(rangLista.loadMine()).rejects.toMatchObject({ code: 'PGRST202' });
  });
});
