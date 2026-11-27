import { describe, expect, it } from 'vitest';
import { withTimeout } from './async';

describe('withTimeout', () => {
  it('propušta brz rezultat', async () => {
    await expect(withTimeout(Promise.resolve(7), 50)).resolves.toBe(7);
  });
  it('odbacuje spor rezultat', async () => {
    await expect(withTimeout(new Promise(() => {}), 10)).rejects.toThrow('timeout');
  });
  it('prosljeđuje grešku', async () => {
    await expect(withTimeout(Promise.reject(new Error('x')), 50)).rejects.toThrow('x');
  });
});
