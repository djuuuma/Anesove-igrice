import { describe, expect, it } from 'vitest';
import { meteZamjene, MOCI, moguce, type MocId } from './moci';
import type { Dogadjaj, Odgovor, Pitanje } from './pravila';
import { biraPrvu, cijela, KUCI, odigraj, stanje, vrste } from './probe';
import { odluci } from './racunar';
import { cilj, potezi, prazno, type Stanje } from './stanje';
import { STRANE, type Strana } from './table';

/**
 * Crvena (3) baca jednom, stane na kutiju na svom 12. koraku (polje 2) i iz nje izleti `moc`.
 * `figure` su ostale figure crvene i figure drugih strana.
 */
function otvori(moc: MocId, o: { crvena?: number[]; plava?: number[]; zuta?: number[]; zelena?: number[]; jos?: Partial<Stanje>; bira?: (p: Pitanje) => Odgovor } = {}): { st: Stanje; l: Dogadjaj[] } {
  for (let rng = 0; rng < 20_000; rng++) {
    const st = stanje([o.plava ?? KUCI, o.zuta ?? KUCI, o.zelena ?? KUCI, [9, ...(o.crvena ?? [-1, -1, -1])]], { kutija: 3, prvi: 0, kutije: [2], rng, ...structuredClone(o.jos ?? {}) });
    const l = odigraj(st, o.bira ?? biraPrvu);
    const k = l.findIndex((d) => d.vrsta === 'kutija'), d = l[k];
    if (d?.vrsta === 'kutija' && d.moc === moc && vrste(l).filter((v) => v === 'palo').length === 1) return { st, l: l.slice(k + 1) };
  }
  throw new Error(`${moc} nije izašla iz kutije`);
}

describe('kutije', () => {
  it('nova padne na prazno polje na početku kruga, dok ih nema dovoljno', () => {
    const st = stanje([[0, -1, -1, -1], KUCI, KUCI, [0, -1, -1, -1]], { kutija: 3 });
    expect(vrste(odigraj(st)).slice(0, 2)).toEqual(['red', 'pala']);
    expect(st.kutije).toHaveLength(1);
    expect(vrste(odigraj(st))).not.toContain('pala'); // na redu je plava, krug još traje
    for (const [kutija, prvi] of [[0, 3], [3, 3]] as const) {
      const pun = stanje([KUCI, KUCI, KUCI, [0, -1, -1, -1]], { kutija, prvi, kutije: kutija ? [1, 2, 3] : [] });
      expect(vrste(odigraj(pun))).not.toContain('pala');
    }
  });
  it('otvara je samo ko stane na nju, ne i ko prođe', () => {
    const st = stanje([KUCI, KUCI, KUCI, [9, -1, -1, -1]], { kutije: [0], kutija: 3, prvi: 0, rng: 3 }), l = odigraj(st);
    const stala = l.some((d) => d.vrsta === 'korak' && d.do === 10);
    expect(vrste(l).includes('kutija')).toBe(stala);
  });
  it('nemoguća moć se ne nudi', () => {
    const sama = stanje([KUCI, KUCI, KUCI, [12, 18, 2, 0]]);
    const m = moguce(sama, 3, 0);
    for (const id of ['burek', 'zamjena', 'stela', 'pauk', 'merhamet'] as const) expect(m).not.toContain(id);
    const puna = stanje([[5, -1, -1, -1], KUCI, KUCI, [12, -1, -1, -1]], { kafa: [false, false, false, true], feferon: [false, false, false, true], namjestena: [false, false, false, true] });
    const ostalo = moguce(puna, 3, 0);
    for (const id of ['kafa', 'feferon', 'kocka'] as const) expect(ostalo).not.toContain(id);
    expect(moguce(stanje([[5, -1, -1, -1], [3, -1, -1, -1], [2, -1, -1, -1], [12, -1, -1, -1]]), 3, 0)).toEqual(MOCI.map((x) => x.id));
  });
});

describe('moći', () => {
  it('Zamka: jedna po igraču, a ko stane na nju ide kući', () => {
    const { st, l } = otvori('zamka', { jos: { zamke: [{ polje: 33, strana: 3 }, { polje: 9, strana: 1 }] }, bira: (p) => (p.vrsta === 'gdje' ? 17 : null) });
    expect(l).toEqual([{ vrsta: 'postavljena', strana: 3, polje: 17 }]);
    expect(st.zamke).toEqual([{ polje: 9, strana: 1 }, { polje: 17, strana: 3 }]);

    const upada = stanje([KUCI, [6, -1, -1, -1], KUCI, KUCI], { naRedu: 1, prvi: 0, zamke: [{ polje: 17, strana: 3 }] });
    for (upada.rng = 0; ; upada.rng++) {
      const pokusaj = structuredClone(upada), d = odigraj(pokusaj);
      if (!d.some((x) => x.vrsta === 'palo' && x.broj === 1) || vrste(d).filter((v) => v === 'palo').length > 1) continue;
      expect(d.slice(-2)).toEqual([{ vrsta: 'zamka', strana: 1, figura: 0, ko: 3 }, { vrsta: 'vracena', strana: 1, figura: 0, od: 7, ko: 3 }]);
      expect(pokusaj.zamke).toEqual([]);
      expect(pokusaj.zivci[1]).toBe(1);
      break;
    }
  });
  it('svoja zamka vlasniku ne smeta', () => {
    for (let rng = 0; rng < 60; rng++) expect(vrste(odigraj(stanje([KUCI, KUCI, KUCI, [9, -1, -1, -1]], { rng, zamke: [1, 2, 3].map((polje) => ({ polje, strana: 3 as Strana })) })))).not.toContain('zamka');
  });
  it('Pegla: kući, i živac raste', () => {
    const { st, l } = otvori('pegla');
    expect(l).toEqual([{ vrsta: 'vracena', strana: 3, figura: 0, od: 12, ko: null }]);
    expect(st.zivci[3]).toBe(1);
  });
  it('Burek: šest naprijed, pa vrati koga zatekne ili otvori novu kutiju', () => {
    const { st, l } = otvori('burek', { zelena: [28, -1, -1, -1] }); // zelena na polju 8
    expect(l).toEqual([{ vrsta: 'korak', strana: 3, figura: 0, od: 12, do: 18 }, { vrsta: 'vracena', strana: 2, figura: 0, od: 28, ko: 3 }]);
    expect(st.figure[3]![0]).toBe(18);
    expect(vrste(otvori('burek', { jos: { kutije: [2, 8] } }).l).slice(0, 2)).toEqual(['korak', 'kutija']);
  });
  it('Zamjena: svako dobije tuđe polje, a može se i odustati', () => {
    const o = { plava: [9, -1, -1, -1] }; // polje 9, sedam ispred
    const { st, l } = otvori('zamjena', o);
    expect(l).toEqual([{ vrsta: 'zamjena', strana: 3, figura: 0, od: 12, s: [0, 0], sOd: 9 }]);
    expect([st.figure[3]![0], st.figure[0]![0]]).toEqual([19, 2]);
    expect(otvori('zamjena', { ...o, bira: (p) => (p.vrsta === 'koga' ? null : biraPrvu(p)) }).l).toEqual([]);
  });
  it('Zamjena ne ide dalje od 10 polja, ni preko starta', () => {
    const mete = (plava: number, jos: Partial<Stanje> = {}) => meteZamjene(stanje([[plava, -1, -1, -1], KUCI, KUCI, [12, -1, -1, -1]], jos), 3, 0).length;
    expect([mete(9), mete(12), mete(13)]).toEqual([1, 1, 0]); // plava je na istom polju dijela puta kao crvena 22, pa 23
    expect(mete(39)).toBe(0); // blizu je, ali bi joj crvena dala tek drugi korak
    expect(mete(9, { stit: [[2, 0, 0, 0], KUCI.map(() => 0), KUCI.map(() => 0), KUCI.map(() => 0)] })).toBe(0);
  });
  it('Propuh: pet nazad na prvo prazno polje, i nikoga ne vraća', () => {
    expect(otvori('propuh').l).toEqual([{ vrsta: 'prebacena', strana: 3, figura: 0, od: 12, do: 7, kako: 'propuh' }]);
    const { st, l } = otvori('propuh', { zuta: [27, -1, -1, -1] }); // žuta na polju 37, a to je crvenoj 7. korak
    expect(l).toEqual([{ vrsta: 'prebacena', strana: 3, figura: 0, od: 12, do: 6, kako: 'propuh' }]);
    expect(st.figure[1]![0]).toBe(27);
  });
  it('Hamajlija: tri kruga tu figuru niko ne može vratiti', () => {
    const { st } = otvori('hamajlija');
    expect(st.stit[3]).toEqual([3, 0, 0, 0]);
    const na = (stit: number) => cilj(stanje([[1, -1, -1, -1], KUCI, KUCI, [12, -1, -1, -1]], { stit: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [stit, 0, 0, 0]] }), 0, 0, 1);
    expect([na(3), na(1), na(0)]).toEqual([null, null, 2]);
    // svaki svoj potez odbije jedan krug, i kad se pije kafa
    st.naRedu = 3;
    st.kafa[3] = true;
    odigraj(st);
    expect(st.stit[3]![0]).toBe(2);
  });
  it('Štela: nova figura izlazi bez šestice i vraća onoga ko joj stoji na startu', () => {
    const { st, l } = otvori('stela', { zelena: [10, -1, -1, -1] });
    expect(l).toEqual([{ vrsta: 'korak', strana: 3, figura: 1, od: -1, do: 0 }, { vrsta: 'vracena', strana: 2, figura: 0, od: 10, ko: 3 }]);
    expect(st.figure[3]).toEqual([12, 0, -1, -1]);
  });
  it('Kafa: sljedeći potez se preskoči, jednom', () => {
    const { st } = otvori('kafa');
    expect(st.kafa[3]).toBe(true);
    st.naRedu = 3;
    expect(vrste(odigraj(st))).toEqual(['red', 'preskace']);
    st.naRedu = 3;
    expect(vrste(odigraj(st))).toContain('palo');
  });
  it('Feferon: sljedeći potez vrijedi duplo, pa se potroši', () => {
    const { st } = otvori('feferon');
    st.naRedu = 3;
    const broj = odigraj(st).find((d) => d.vrsta === 'palo')!.broj;
    expect(st.figure[3]![0]).toBeGreaterThanOrEqual(12 + broj * 2);
    expect(st.feferon[3]).toBe(false);
  });
  it('Feferon se potroši i kad nema kud: figura kojoj treba 1 inače bi stajala zauvijek', () => {
    const st = stanje([KUCI, KUCI, KUCI, [43, 42, 41, 39]], { feferon: [false, false, false, true] });
    expect([1, 2, 3, 4, 5, 6].flatMap((b) => potezi(st, 3, b))).toEqual([]);
    odigraj(st);
    expect(st.feferon[3]).toBe(false);
  });
  it('Teleport: na neko prazno polje', () => {
    const { l } = otvori('teleport', { zuta: [5, 6, 7, 8] }), d = l[0]!;
    if (d.vrsta !== 'prebacena') throw new Error(d.vrsta);
    expect(d.kako).toBe('teleport');
    expect(prazno(stanje([KUCI, [5, 6, 7, 8], KUCI, KUCI]), (30 + d.do) % 40)).toBe(true);
  });
  it('Pauk: izabranu tuđu figuru odveze osam polja nazad', () => {
    const { st, l } = otvori('pauk', { plava: [20, 31, -1, -1], bira: (p) => (p.vrsta === 'koga' ? 1 : biraPrvu(p)) });
    expect(l).toEqual([{ vrsta: 'prebacena', strana: 0, figura: 1, od: 31, do: 23, kako: 'pauk' }]);
    expect(st.zivci[0]).toBe(0);
  });
  it('Merhamet: najdalja figura zadnjeg ide šest naprijed', () => {
    const { l } = otvori('merhamet', { plava: [20, 9, -1, -1], zuta: [3, 1, -1, -1], zelena: [30, -1, -1, -1] });
    expect(l).toEqual([{ vrsta: 'korak', strana: 1, figura: 0, od: 3, do: 9 }]);
  });
  it('Namještena kocka: sljedeći broj se bira', () => {
    const { st } = otvori('kocka');
    st.naRedu = 3;
    st.kutije = [];
    const l = odigraj(st, (p) => (p.vrsta === 'namjesti' ? 4 : biraPrvu(p)));
    expect(l.slice(0, 3)).toEqual([{ vrsta: 'red', strana: 3 }, { vrsta: 'palo', strana: 3, broj: 4, kako: 'izbor' }, { vrsta: 'korak', strana: 3, figura: 0, od: 12, do: 16 }]);
    expect(st.namjestena[3]).toBe(false);
  });
});

describe('računari s kutijama', () => {
  it('ne staje u zamku ako ne mora, a kutiju voli', () => {
    const p: Pitanje = { vrsta: 'biraj', strana: 2, broj: 2, figure: [0, 1], udarac: false };
    const st = stanje([KUCI, KUCI, [10, 15, -1, -1], KUCI], { zamke: [{ polje: 37, strana: 0 }] });
    expect(odluci(st, p)).toBe(0);
    expect(odluci({ ...st, zamke: [], kutije: [32] }, p)).toBe(0);
    expect(odluci({ ...st, zamke: [] }, p)).toBe(1);
  });
  it('zamku stavi pred tuđu figuru, pauka pošalje na onu kojoj najviše šteti, a od loše zamjene odustane', () => {
    const st = stanje([[20, 31, -1, -1], KUCI, KUCI, [12, -1, -1, -1]]);
    expect(odluci(st, { vrsta: 'gdje', strana: 3, polja: [5, 19, 30] })).toBe(30); // tu plava tek nailazi
    expect(odluci(st, { vrsta: 'koga', strana: 3, figura: 0, moc: 'pauk', mete: [[0, 0], [0, 1]] })).toBe(0);
    expect(odluci(stanje([[2, -1, -1, -1], KUCI, KUCI, [15, -1, -1, -1]]), { vrsta: 'koga', strana: 3, figura: 0, moc: 'zamjena', mete: [[0, 0]] })).toBeNull(); // dala bi bolje za gore
    expect(odluci(stanje([KUCI, KUCI, KUCI, KUCI]), { vrsta: 'namjesti', strana: 3 })).toBe(6);
  });
  it('1.200 partija s kutijama i Ludnicom se završi pošteno', () => {
    const l = Array.from({ length: 1200 }, (_, i) => cijela({ kutija: i % 2 ? 6 : 3, seed: i * 6151 + 7, zapis: i < 20 })), dio = (f: (x: (typeof l)[number]) => boolean) => l.filter(f).length / l.length;
    expect(dio((x) => x.pobjednik === x.prvi)).toBeGreaterThan(0.21);
    expect(dio((x) => x.pobjednik === x.prvi)).toBeLessThan(0.31);
    for (const s of STRANE) expect(Math.abs(dio((x) => x.pobjednik === s) - 0.25)).toBeLessThan(0.07);
    expect(l.reduce((a, x) => a + x.kutija, 0) / l.length).toBeGreaterThan(8);
  });
});
