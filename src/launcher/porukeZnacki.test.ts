import { describe, expect, it } from 'vitest';
import type { Provjera } from '../lib/dostignucaApi';
import { grupeZnacki } from '../lib/dostignuca';
import { porukeZaZnacke } from './porukeZnacki';

const grupe = grupeZnacki([
  {
    slug: 'slozi',
    name: 'Block Blast',
    accent: 'linear-gradient(135deg, #2549c4 0%, #16287a 100%)',
    achievements: [{ id: 'slozi.bodovi', name: 'Majstor eksplozija', icon: 'prasak', description: '', goal: '{n}' }],
  },
]);
const izazov = { dan: '2026-12-25', igra: 'slozi', tekst: 'Ostvari 10.000 bodova', xp: 10 };
const bronza = { id: 'slozi.bodovi', stepen: 1, at: '2026-12-25T10:00:00Z', stepena: 3, tajna: false };
const poruke = (r: Partial<Provjera>) =>
  porukeZaZnacke({ novo: [], izazov: [], bodovi: 0, ukljuceno: true, ...r }, grupe, false);

describe('poruke poslije partije', () => {
  it('ništa novo: bez poruka', () => {
    expect(poruke({ bodovi: 100 })).toEqual({ poruke: [], jako: false });
  });
  it('ispunjen izazov: poruka s XP, bez novog nivoa', () => {
    const r = poruke({ izazov: [izazov], bodovi: 35 }); // 25 → 35, nivo 2
    expect(r.poruke.map((p) => [p.text, p.sub, p.pts])).toEqual([
      ['Dnevni izazov ispunjen!', 'Ostvari 10.000 bodova', '+10 XP'],
    ]);
    expect(r.jako).toBe(false);
  });
  it('XP izazova sam podigne nivo', () => {
    const r = poruke({ izazov: [izazov], bodovi: 20 }); // 10 → 20 = nivo 2
    expect(r.poruke.map((p) => p.text)).toEqual(['Dnevni izazov ispunjen!', 'Novi nivo 2 · Novajlija']);
    expect(r.jako).toBe(true);
  });
  it('izazov i značka zajedno: izazov prvi, nivo se računa iz oba', () => {
    const r = poruke({ izazov: [izazov], novo: [bronza], bodovi: 20 }); // 0 → 20
    expect(r.poruke.map((p) => p.text)).toEqual([
      'Dnevni izazov ispunjen!',
      'Nova značka: Majstor eksplozija',
      'Novi nivo 2 · Novajlija',
    ]);
  });
});
