import { describe, expect, it } from 'vitest';
import { razvij, visina } from '../logic/pjesma';
import { PJESME } from '../pjesme';
import { hodTrake, rasporediNatpise, spojiSlogove } from './natpisi';

const ravno = (x: number) => Array.from({ length: 200 }, (_, i) => ({ x, y: i * 3 }));

describe('natpisi uz traku', () => {
  it('stoje na strani na kojoj ima mjesta', () => {
    expect(rasporediNatpise([{ y: 100, sirina: 60 }], ravno(60), 26, 360)).toEqual([{ x: 86, y: 100, lijevo: false }]);
    expect(rasporediNatpise([{ y: 100, sirina: 60 }], ravno(300), 26, 360)).toEqual([{ x: 274, y: 100, lijevo: true }]);
    expect(rasporediNatpise([], ravno(60), 26, 360)).toEqual([]);
  });

  it('dva zbijena sloga idu na različite strane', () => {
    const m = rasporediNatpise([{ y: 100, sirina: 60 }, { y: 118, sirina: 60 }, { y: 200, sirina: 60 }], ravno(180), 26, 360);
    expect(m[0]!.lijevo).not.toBe(m[1]!.lijevo);
  });

  it('zbijeni slogovi iste riječi se pišu zajedno, a različite riječi ne', () => {
    const s = [{ t: 0, d: 0.5, tekst: 'Sre-' }, { t: 0.5, d: 0.2, tekst: 'tan' }, { t: 0.7, d: 1, tekst: 'ro-' }, { t: 1.7, d: 1, tekst: 'đen-' }];
    expect(spojiSlogove(s, 40)).toEqual([{ t: 0, d: 0.7, tekst: 'Sretan' }, s[2], s[3]]);
    expect(spojiSlogove(s, 140)).toEqual(s);
  });

  it.each([[360, 520], [390, 724], [430, 812]])('u svim pjesmama na %i px: na ekranu, ne pod trakom i bez preklapanja', (w, h) => {
    for (const p of PJESME) {
      const iz = razvij(p), brzina = h * hodTrake(iz), ton = Math.min(25, (w - 116) / (iz.najvise - iz.najnize + 0.6));
      const X = (v: number) => w / 2 + (v - (iz.najnize + iz.najvise) / 2) * ton, r = Math.min(34, w * 0.09) / 2 + 9;
      const traka = iz.fraze.flatMap((f) => Array.from({ length: Math.ceil((f.do - f.od) / 0.03) }, (_, i) => ({ x: X(visina(f, f.od + i * 0.03)), y: (f.od + i * 0.03) * brzina })));
      const slova = iz.fraze.flatMap((f) => spojiSlogove(f.slogovi, brzina).map((s) => ({ y: (s.t + 0.05) * brzina, sirina: s.tekst.length * 17, duzina: s.d * brzina, tekst: s.tekst })));
      const m = rasporediNatpise(slova, traka, r, w).map((q, i) => ({ ...slova[i]!, y: q.y, a: q.lijevo ? q.x - slova[i]!.sirina : q.x, b: q.lijevo ? q.x : q.x + slova[i]!.sirina }));
      m.forEach((q, i) => {
        const gdje = `${p.id}: ${i + 1}. slog „${q.tekst}“`;
        expect(q.a, gdje).toBeGreaterThan(-4);
        expect(q.b, gdje).toBeLessThan(w + 4);
        expect(traka.some((t) => Math.abs(t.y - q.y) < 10 && t.x > q.a - r + 9 && t.x < q.b + r - 9), gdje).toBe(false);
        const n = m[i + 1];
        if (n && n.y - q.y < 20) expect(Math.min(q.b, n.b) - Math.max(q.a, n.a), gdje).toBeLessThan(0);
      });
    }
  });
});
