import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fetchPersonalBests } from '../lib/scores';
import { povuciRekorde, rekordiZaIgru } from './rekordi';

vi.mock('../lib/scores', () => ({ fetchPersonalBests: vi.fn() }));
const poziv = vi.mocked(fetchPersonalBests);

beforeEach(() => {
  vi.useFakeTimers();
  poziv.mockReset().mockImplementation(async (uid) => ({ [uid]: poziv.mock.calls.length }));
});
afterEach(() => vi.useRealTimers());

it('povučeni rekordi se iskoriste jednom', async () => {
  povuciRekorde('u1');
  expect(await rekordiZaIgru('u1')).toEqual({ u1: 1 });
  expect(poziv).toHaveBeenCalledTimes(1);
  expect(await rekordiZaIgru('u1')).toEqual({ u1: 2 });
});

it('ne koriste se za drugog igrača ni kad zastare', async () => {
  povuciRekorde('u1');
  expect(await rekordiZaIgru('u2')).toEqual({ u2: 2 });
  povuciRekorde('u1');
  vi.advanceTimersByTime(11_000);
  expect(await rekordiZaIgru('u1')).toEqual({ u1: 4 });
});

it('greška stiže onome ko čeka rekorde', async () => {
  poziv.mockRejectedValueOnce(new Error('nema veze'));
  povuciRekorde('u1');
  await expect(rekordiZaIgru('u1')).rejects.toThrow('nema veze');
});
