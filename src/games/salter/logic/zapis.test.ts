import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Signal } from '../ugovor';
import { napraviJezgro } from './jezgro';
import { ocistiZapis } from './ocisti';
import { imaZapis, kljucZapisa } from './zapis';

let polica: Record<string, string>;
beforeEach(() => {
  polica = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => polica[k] ?? null, setItem: (k: string, v: string) => { polica[k] = v; } });
});
afterEach(() => { vi.unstubAllGlobals(); });

const sat = { v: 1_800_000_000_000 };
const otvori = (igrac: string | null = null) => napraviJezgro({ igrac, sada: () => sat.v });

/** Odigrana partija s kupovinom, sačuvana u `polica`. */
function odigraj() {
  const j = otvori();
  for (let i = 0; i < 5; i++) j.izvrsi({ tip: 'uputa' });
  for (let i = 0; i < 300; i++) { j.izvrsi({ tip: 'pecat' }); j.korak(100); }
  expect(j.izvrsi({ tip: 'zaposli', salter: 'pisarnica', koliko: 'najvise' })).toBe(true);
  j.pauza();
  return j;
}

describe('zapis', () => {
  it('„Nastavi“ tek kad je Karijera počela; svaki igrač ima svoj zapis', () => {
    const j = otvori('ana');
    j.korak(5_000);
    j.pauza();
    expect(imaZapis('ana')).toBe(false);
    j.nastavi();
    j.izvrsi({ tip: 'pecat' });
    j.pauza();
    expect(imaZapis('ana')).toBe(true);
    expect(imaZapis(null)).toBe(false);
    expect(Object.keys(polica)).toEqual(['igrice.salter.v1.ana']);
  });

  it('ponovno otvaranje vrati isto stanje, i dalje teče isto', () => {
    const a = odigraj();
    const b = otvori();
    expect(b.stanje).toEqual(a.stanje);
    a.nastavi();
    for (const j of [a, b]) for (let i = 0; i < 1500; i++) { j.korak(100); j.izvrsi({ tip: 'pecat' }); }
    const { zamah: _a, ...sa } = a.stanje;
    const { zamah: _b, ...sb } = b.stanje;
    expect(sb.papir).toEqual(sa.papir);
    expect(sb.stranka.id).toBe(sa.stranka.id);
    expect(sb.dogadjaj).toEqual(sa.dogadjaj);
  });

  it('povratak se obračuna jednom i stigne prvom slušaocu; sat unazad ne donosi ništa', () => {
    const prije = odigraj().stanje;
    sat.v += 3_600_000;
    const j = otvori();
    const signali: Signal[] = [];
    j.slusaj((s) => signali.push(s));
    j.korak(16);
    expect(signali).toEqual([{ tip: 'povratak', sati: 1, zarada: j.stanje.zaradjeno - prije.zaradjeno, hrpa: 30 }]);
    expect(j.stanje.zaradjeno).toBeGreaterThan(prije.zaradjeno);
    const zaradjeno = otvori().stanje.zaradjeno;
    expect(zaradjeno).toBe(j.stanje.zaradjeno);
    sat.v -= 7_200_000;
    expect(otvori().stanje.zaradjeno).toBe(zaradjeno);
  });

  it('pokvaren zapis nikad ne baca grešku, a ono što je ispravno ostaje', () => {
    for (const los of ['{', 'null', '[]', '7', '{"pocela":true}', '{"pocela":true,"stanje":[],"tajno":7,"vrijeme":"juče"}']) {
      polica[kljucZapisa(null)] = los;
      const j = otvori();
      j.korak(1_000);
      expect(j.stanje.mjesto).toBe('vares');
      expect(Number.isFinite(j.izracun.prihod + j.stanje.km)).toBe(true);
    }
    odigraj();
    const z = JSON.parse(polica[kljucZapisa(null)]);
    const n = z.stanje.salteri.pisarnica.zaposleni;
    Object.assign(z.stanje, { km: 'puno', tinta: 9, nabavka: ['jastucic', 'jastucic', 'avion'], dogadjaj: { id: 'potop' }, pojacanja: [{ izvor: 'kafa' }, null], papir: null });
    z.stanje.salteri.katastar = { zaposleni: -4, sef: 'marsovci' };
    z.stanje.karijera = { pecati: { vares: ['zeleni', 'zlatni'], mars: ['plavi'] }, stele: 0, koraci: { ruka: 4 }, poznanici: ['vares', 'vares', 5] };
    const { stanje } = ocistiZapis(z)!;
    expect(stanje).toMatchObject({ km: 0, tinta: 1, nabavka: ['jastucic'], dogadjaj: null, pojacanja: [] });
    expect(stanje.salteri.pisarnica.zaposleni).toBe(n);
    expect(stanje.salteri.katastar).toEqual({ zaposleni: 0, sef: null });
    expect(stanje.karijera).toMatchObject({
      pecati: { vares: ['zeleni'] }, stele: 4, koraci: { rodbina: 0, ruka: 0, kafa: 0, papirologija: 0 }, poznanici: ['vares'],
    });
  });

  it('igra radi i kad memorija uređaja nije dostupna', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('blokirano'); }, setItem() { throw new Error('puno'); } });
    expect(imaZapis(null)).toBe(false);
    const j = otvori();
    expect(j.izvrsi({ tip: 'pecat' })).toBe(true);
    j.pauza();
    j.nastavi();
    expect(j.stanje.pecata).toBe(1);
  });
});
