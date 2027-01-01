import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rangLista } from './rang';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../../../lib/supabase', () => ({ supabase: { rpc } }));
beforeEach(() => rpc.mockReset());

describe('rang-lista pobjeda uživo', () => {
  it('redovi iz baze', async () => {
    rpc.mockResolvedValue({ data: [{ rank: '1', user_id: 'a', username: 'ana', pobjede: '12', achieved_at: '2027-01-01' }], error: null });
    expect(await rangLista.load(20)).toEqual([{ rank: 1, userId: 'a', username: 'ana', value: 12, achievedAt: '2027-01-01' }]);
    expect(rpc).toHaveBeenCalledWith('get_nlj_leaderboard', { p_limit: 20 });
  });
  it('moje pobjede; bez ijedne nema broja na kartici', async () => {
    rpc.mockResolvedValueOnce({ data: 3, error: null }).mockResolvedValueOnce({ data: 0, error: null });
    expect([await rangLista.loadMine(), await rangLista.loadMine()]).toEqual([3, null]);
  });
  it('greška ide launcheru', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } });
    await expect(rangLista.load(20)).rejects.toMatchObject({ code: 'PGRST202' });
  });
  it('oblici riječi', () => expect([1, 2, 4, 5, 11, 12, 21, 22, 112].map((n) => rangLista.format(n))).toEqual(['1 pobjeda', '2 pobjede', '4 pobjede', '5 pobjeda', '11 pobjeda', '12 pobjeda', '21 pobjeda', '22 pobjede', '112 pobjeda']));
});
