import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FOTELJA_X, KOALICIONO_PRAVILO, PARTNER_X } from '../data/koalicija';
import { CLANOVI, MJESTA, type FazaVrha, type Signal, type StanjePregovora, type StanjeSjednice } from '../ugovor';
import { tempo } from './ekonomija';
import { napraviJezgro } from './jezgro';
import { kljucZapisa } from './zapis';

let polica: Record<string, string>;
beforeEach(() => {
  polica = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => polica[k] ?? null, setItem: (k: string, v: string) => { polica[k] = v; } });
});
afterEach(() => { vi.unstubAllGlobals(); });

const sat = { v: 1_800_000_000_000 };
const otvori = () => napraviJezgro({ igrac: null, sada: () => sat.v });
type Jezgro = ReturnType<typeof otvori>;

/** Sarajevo sa svih šest Zelenih pečata; `vise` dopunjava stanje, `karijera` karijeru. */
function naVrhu(vise: Record<string, unknown> = {}, karijera: Record<string, unknown> = {}) {
  polica[kljucZapisa(null)] = JSON.stringify({
    pocela: true, vrijeme: sat.v, tajno: { sjeme: 7, doDogadjaja: 60_000, doTriVerzije: 60_000 },
    stanje: {
      mjesto: 'sarajevo', km: 5e12, zaradjeno: 5e12, uputa: 5, uspjeh: ['zeleni'], salteri: { pisarnica: { zaposleni: 20 } },
      karijera: { pecati: Object.fromEntries(MJESTA.map((m) => [m, ['zeleni']])), koraci: { ruka: 2 }, poznanici: MJESTA, ...karijera }, ...vise,
    },
  });
  return otvori();
}
const sjednica = (j: Jezgro) => j.stanje.vrh as StanjeSjednice;
const svaZelena = (s: StanjeSjednice) => CLANOVI.every((c) => s.clanovi[c].uZelenom);
function odsjedi(j: Jezgro) {
  for (let i = 0; i < 9_000 && !sjednica(j).saglasni; i++) {
    if (svaZelena(sjednica(j)) && !sjednica(j).zastoj) j.izvrsi({ tip: 'pecat' });
    j.korak(100);
  }
}

describe('vrh mandata', () => {
  it('sjednica, izborna noć i pregovori vode u drugi mandat, a osvježavanje stranice ništa ne gubi i ne mijenja', () => {
    let j = naVrhu();
    const signali: Signal[] = [];
    j.slusaj((s) => signali.push(s));
    expect(j.izracun.vrh).toBe('sjednica');
    j.izvrsi({ tip: 'vrh' });
    odsjedi(j);
    expect(signali.filter((s) => s.tip === 'sjednica' && s.sta === 'valjan')).toHaveLength(3 * sjednica(j).treba);
    expect(signali.filter((s) => s.tip === 'sjednica' && (s.sta === 'krug' || s.sta === 'saglasni'))).toHaveLength(3);

    j = otvori();
    expect(sjednica(j).saglasni).toBe(true);
    j.izvrsi({ tip: 'napusti' });
    expect(j.izracun.vrh).toBe('izbori');
    j.izvrsi({ tip: 'vrh' });
    for (let i = 0; i < 50; i++) { j.izvrsi({ tip: 'pecat' }); j.korak(100); }
    j.pauza();
    const noc = j.stanje.vrh;
    j = otvori();
    expect(j.stanje.vrh).toEqual(noc);

    j.izvrsi({ tip: 'dalje' });
    const { ponuda } = j.stanje.vrh as StanjePregovora;
    expect(new Set(ponuda.map((x) => x.resor)).size).toBe(6);
    j = otvori();
    expect((j.stanje.vrh as StanjePregovora).ponuda).toEqual(ponuda);
    j.izvrsi({ tip: 'napusti' });
    j.izvrsi({ tip: 'vrh' });
    j.izvrsi({ tip: 'dalje' });
    expect((j.stanje.vrh as StanjePregovora).ponuda).toEqual(ponuda);

    const stele = j.stanje.karijera.stele;
    expect(j.izvrsi({ tip: 'koalicija', lideri: [ponuda[4].lider, ponuda[1].lider] })).toBe(true);
    for (const x of [j, otvori()]) {
      expect(x.stanje).toMatchObject({ mandat: 2, mjesto: 'vares', km: 0, vrh: null });
      expect(x.stanje.karijera).toMatchObject({ pecati: {}, saglasnost: false, koalicija: [ponuda[1], ponuda[4]], stele, koraci: { ruka: 2 }, poznanici: [...MJESTA] });
      expect(x.stanje.karijera.prosli).toEqual([Object.fromEntries(MJESTA.map((m) => [m, ['zeleni']]))]);
    }
    // Fotelja i partneri nose šaltere; pečat koji živi od njihovog prihoda od toga ne raste.
    const pun = { ...j.stanje, salteri: { ...j.stanje.salteri, kabinet: { zaposleni: 50, sef: null } } };
    const prvi = tempo({ ...pun, mandat: 1, karijera: { ...pun.karijera, koalicija: [] } });
    expect(tempo(pun).redovno / prvi.redovno).toBeCloseTo(FOTELJA_X * PARTNER_X ** 2);
    expect(tempo(pun).goliPecat / prvi.goliPecat).toBeCloseTo(1);
  });

  it('niko od članova nije teži: isto su u zelenom, a sve tri igle se poklope bez kafe', () => {
    const j = naVrhu({ vrh: { faza: 'sjednica' } });
    const zeleno = { bosnjacki: 0, srpski: 0, hrvatski: 0 };
    let sve = 0;
    const n = 12_000;
    for (let i = 0; i < n; i++) {
      j.korak(100);
      const s = sjednica(j);
      for (const c of CLANOVI) if (s.clanovi[c].uZelenom) zeleno[c]++;
      if (svaZelena(s)) sve++;
    }
    const udio = CLANOVI.map((c) => zeleno[c] / n);
    expect(Math.max(...udio) - Math.min(...udio)).toBeLessThan(0.02);
    expect(sve / n).toBeGreaterThan(0.1);
  });

  it('dok traje vrh, nema obračuna odsutnosti', () => {
    const { km } = naVrhu({ vrh: { faza: 'izbori' } }).stanje;
    sat.v += 5 * 3_600_000;
    const j = otvori();
    const signali: Signal[] = [];
    j.slusaj((s) => signali.push(s));
    j.korak(100);
    j.izvrsi({ tip: 'napusti' });
    expect(j.stanje.km).toBe(km);
    expect(signali.some((s) => s.tip === 'povratak')).toBe(false);
  });

  it('zapis iz prvog i drugog vala nema polja trećeg, a ništa se ne gubi', () => {
    const j = naVrhu();
    for (let i = 0; i < 30; i++) { j.izvrsi({ tip: 'pecat' }); j.korak(100); }
    j.pauza();
    const z = JSON.parse(polica[kljucZapisa(null)]);
    for (const k of ['prosli', 'saglasnost', 'koalicija', 'kraj']) delete z.stanje.karijera[k];
    delete z.stanje.vrh;
    delete z.tajno.pregovori;
    polica[kljucZapisa(null)] = JSON.stringify(z);
    expect(otvori().stanje).toEqual(j.stanje);
  });

  it('u drugom mandatu mjesto ima i svoje i koaliciono pravilo, i oba rade', () => {
    for (const mjesto of MJESTA) {
      const j = naVrhu({ mjesto, mandat: 2, zaradjeno: 0, km: 0, uspjeh: [] }, { pecati: Object.fromEntries(MJESTA.slice(0, MJESTA.indexOf(mjesto)).map((m) => [m, ['zeleni']])) });
      const drugo = KOALICIONO_PRAVILO[mjesto];
      const prije = structuredClone(j.stanje.pravilo);
      for (let i = 0; i < 3_000; i++) { if (i % 3 === 0) j.izvrsi({ tip: 'pecat' }); j.korak(100); }
      for (const m of mjesto === 'vares' ? [drugo] : [mjesto, drugo]) {
        expect(prije).toHaveProperty([m]);
        expect(j.stanje.pravilo[m as typeof drugo]).not.toEqual(prije[m as typeof drugo]);
      }
      expect(Number.isFinite(j.izracun.prihod)).toBe(true);
      j.pauza();
      expect(otvori().stanje.pravilo).toEqual(j.stanje.pravilo);
    }
  });

  it('nepoznata ili nemoguća faza se ne otvara', () => {
    for (const [faza, mandat] of [['ustavni-sud', 1], ['izbori', 2], ['koalicija', 2]] as [FazaVrha, number][]) expect(naVrhu({ mandat, vrh: { faza } }).stanje.vrh).toBeNull();
  });
});
