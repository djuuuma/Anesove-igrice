import { describe, expect, it, vi } from 'vitest';
import type { GameContext } from '../games/types';
import { lijeno } from './lijeno';

/** Dovoljno od elementa za `lijeno`: sadržaj kao tekst. */
const napravi = () => {
  const el = {
    html: '',
    set innerHTML(v: string) { this.html = v; },
    set textContent(v: string) { this.html = v; },
    querySelector: () => null,
  };
  return { el, container: el as unknown as HTMLElement };
};
const ctx = {} as GameContext;

describe('lijeno', () => {
  it('pokaže „Učitavam…“, pa pokrene igru u praznom elementu i na kraju je ugasi', async () => {
    const { el, container } = napravi();
    const ugasi = vi.fn();
    const pokreni = vi.fn(() => {
      expect(el.html).toBe('');
      el.html = 'igra';
      return ugasi;
    });
    const kraj = lijeno(async () => ({ pokreni }))(container, ctx);
    expect(el.html.replace(/<[^>]+>/g, '')).toBe('Učitavam…'); // po ovom tekstu launcher čeka igru
    await vi.waitFor(() => expect(pokreni).toHaveBeenCalledWith(container, ctx));
    expect(ugasi).not.toHaveBeenCalled();
    kraj();
    expect(ugasi).toHaveBeenCalledOnce();
    expect(el.html).toBe('');
  });

  it('ne pokrene igru iz koje se izašlo prije nego što se učitala', async () => {
    const { container } = napravi();
    const pokreni = vi.fn(() => () => {});
    let stiglo = (_: { pokreni: typeof pokreni }) => {};
    const kod = new Promise<{ pokreni: typeof pokreni }>((r) => { stiglo = r; });
    const kraj = lijeno(() => kod)(container, ctx);
    kraj();
    stiglo({ pokreni });
    await kod;
    await Promise.resolve();
    expect(pokreni).not.toHaveBeenCalled();
  });

  it('bez interneta kaže da se igra nije učitala', async () => {
    const { el, container } = napravi();
    const greska = vi.spyOn(console, 'error').mockImplementation(() => {});
    lijeno(() => Promise.reject(new Error('mreža')))(container, ctx);
    await vi.waitFor(() => expect(el.html).toContain('Igra se nije učitala'));
    expect(el.html).toContain('Pokušaj ponovo');
    greska.mockRestore();
  });
});
