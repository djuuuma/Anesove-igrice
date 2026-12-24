import { describe, expect, it } from 'vitest';
import { porukeZaZnacke } from './porukeZnacki';
import { grupeZnacki } from '../lib/dostignuca';
import { znackaSvg, type ZnackaStanje } from './znacka';

const boje = ['#e6a0a0', '#802020'] as const;
const svg = (stanje: ZnackaStanje, pokret = true) => znackaSvg({ boje, ikonica: 'trofej', stanje, pokret });

describe('značka SVG', () => {
  it('zaključana: isprekidan rub, bez animacija', () => {
    const s = svg({ vrsta: 'stepen', stepen: 0 });
    expect(s).toMatch(/^<svg class="znacka"/);
    expect(s).toContain('stroke-dasharray');
    expect(s).not.toContain('<animate');
  });

  it('stepen se vidi po obliku: srebro ima krilca, zlato vijenac i iskre', () => {
    const b = svg({ vrsta: 'stepen', stepen: 1 });
    const sr = svg({ vrsta: 'stepen', stepen: 2 });
    const z = svg({ vrsta: 'stepen', stepen: 3 });
    expect(b).not.toContain('M10 15C1 12');
    expect(sr).toContain('M10 15C1 12');
    expect(z).toContain('M0 0Q3.4-2.8 8 0'); // list vijenca
    expect(z).toContain('#fff8d0'); // iskre
    expect(b).not.toContain('M0 0Q3.4-2.8 8 0');
  });

  it('bez pokreta nema animacija', () => {
    expect(svg({ vrsta: 'stepen', stepen: 3 })).toContain('<animate');
    expect(svg({ vrsta: 'stepen', stepen: 3 }, false)).not.toContain('<animate');
    expect(svg({ vrsta: 'tajna', otkljucan: true }, false)).not.toContain('<animate');
  });

  it('podvig i tajna su okrugli, ID-evi gradijenata se ne ponavljaju', () => {
    const p = svg({ vrsta: 'podvig', otkljucan: true });
    expect(p).toContain('<circle cx="32" cy="32" r="28"');
    const id1 = /id="(zn\d+)m"/.exec(svg({ vrsta: 'stepen', stepen: 2 }))?.[1];
    const id2 = /id="(zn\d+)m"/.exec(svg({ vrsta: 'stepen', stepen: 2 }))?.[1];
    expect(id1).toBeDefined();
    expect(id1).not.toBe(id2);
  });
});

describe('poruke o značkama u igri', () => {
  const grupe = grupeZnacki([]);

  it('nema novih → nema poruka', () => {
    expect(porukeZaZnacke({ novo: [], izazov: [], bodovi: 100, ukljuceno: true }, grupe, false).poruke).toEqual([]);
  });

  it('jedna značka + novi nivo s okvirom', () => {
    // 130 → 140 bodova: nivo 4 → 5 (Stalni gost, bronzani okvir)
    const { poruke, jako } = porukeZaZnacke(
      { novo: [{ id: 'zajednicko.dani', stepen: 1, at: '', stepena: 3, tajna: false }], izazov: [], bodovi: 140, ukljuceno: true },
      grupe,
      false,
    );
    expect(poruke.map((p) => p.text)).toEqual(['Nova značka: Vjeran', 'Novi nivo 5 · Stalni gost']);
    expect(poruke[0]).toMatchObject({ kind: 'znacka', sub: 'Sve igre · bronza', pts: '+10' });
    expect(poruke[1].sub).toBe('Otključan bronzani okvir');
    expect(jako).toBe(true);
  });

  it('više znački odjednom', () => {
    const { poruke, jako } = porukeZaZnacke(
      {
        novo: [
          { id: 'zajednicko.partije', stepen: 1, at: '', stepena: 3, tajna: false },
          { id: 'tajno.docek', stepen: 1, at: '', stepena: 1, tajna: true },
        ],
        izazov: [],
        bodovi: 85, // 50 → 85: i dalje nivo 3
        ukljuceno: true,
      },
      grupe,
      false,
    );
    expect(poruke).toHaveLength(1);
    expect(poruke[0]).toMatchObject({ text: '2 nove značke', sub: 'Zaigran, Doček', pts: '+35' });
    expect(jako).toBe(false);
  });
});
