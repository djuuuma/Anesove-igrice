import { describe, expect, it } from 'vitest';
import html from '../../index.html?raw';
import tema from './theme.ts?raw';

/** index.html oboji prvu sliku prije koda, pa ponavlja ključ i boje iz theme.ts. */
describe('prva slika u index.html', () => {
  const nadji = (re: RegExp) => re.exec(tema)?.[1] ?? 'nema u theme.ts';

  it('ima isti ključ i boje kao launcher', () => {
    expect(html).toContain(`getItem('${nadji(/KEY = '([^']+)'/)}')`);
    expect(html).toContain(`html { background: ${nadji(/dark: '(#\w+)'/)};`);
    expect(html).toContain(`html[data-theme='light'] { background: ${nadji(/light: '(#\w+)'/)};`);
  });
});
