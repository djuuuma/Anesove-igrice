import { describe, expect, it } from 'vitest';
import { POCETNI_TORNJEVI, trebaZaToranj } from '../logic/napredak';
import { VRSTE_TORNJEVA } from '../logic/types';
import { gdjeSeOtkljucava } from './tekst';

describe('gdje se otključava toranj', () => {
  const popis = VRSTE_TORNJEVA.map(trebaZaToranj).filter((id) => id !== null).map((id) => ({ id, naziv: `Mapa ${id}` }));

  it('početni tornjevi nemaju poruku, a ostali kažu na kojoj mapi', () => {
    for (const v of VRSTE_TORNJEVA) {
      const t = gdjeSeOtkljucava(v, popis);
      if (POCETNI_TORNJEVI.includes(v)) expect(t).toBeNull();
      else expect(t).toBe(`Otključava se pobjedom na mapi Mapa ${trebaZaToranj(v)}`);
    }
  });

  it('dok mapa nije u igri, poruka ne spominje njenu oznaku', () => {
    const bez = popis.filter((m) => m.id !== 'bezistan');
    expect(gdjeSeOtkljucava('harmonikas', bez)).toBe('Otključava se na novoj mapi koja uskoro stiže');
  });
});
