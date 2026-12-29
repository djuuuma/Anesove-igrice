import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** index.html oboji prvu sliku prije koda, pa ponavlja ključ i boje iz theme.ts i styles.css. */
describe('prva slika u index.html', () => {
  const html = readFileSync('index.html', 'utf8');
  const tema = readFileSync('src/lib/theme.ts', 'utf8');
  const stil = readFileSync('src/launcher/styles.css', 'utf8');
  const nadji = (tekst: string, re: RegExp) => re.exec(tekst)?.[1] ?? 'nema';

  it('ima isti ključ i boje kao launcher', () => {
    expect(html).toContain(`getItem('${nadji(tema, /KEY = '([^']+)'/)}')`);
    const tamna = stil.slice(stil.indexOf(":root[data-theme='dark'] {"));
    for (const [boja, ink, bg] of [['dark', nadji(tamna, /--ink: (#\w+)/), nadji(tamna, /--bg: (#\w+)/)], ['light', nadji(stil, /--ink: (#\w+)/), nadji(stil, /--bg: (#\w+)/)]]) {
      expect(html).toContain(`background: ${bg}; color: ${ink};`);
      expect(nadji(tema, new RegExp(`${boja}: '(#\\w+)'`))).toBe(bg);
    }
  });
});
