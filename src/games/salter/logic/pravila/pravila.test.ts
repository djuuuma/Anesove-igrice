import { describe, expect, it, vi } from 'vitest';
import type { MjestoId, SalterId, Signal, SignalPravila, Stanje } from '../../ugovor';
import { OPCINE } from '../../data/opcine';
import { napraviJezgro } from '../jezgro';
import { novoStanje, praznaKarijera } from '../stanje';
import { kljucZapisa } from '../zapis';

const MIRNO = { sjeme: 3, doDogadjaja: 500_000, doTriVerzije: 500_000 };

/** Jezgro otvoreno iz zapisa: zadato mjesto, bez događaja, s ovim promjenama. */
function iz(d: Partial<Stanje>, zaposleni: Partial<Record<SalterId, number>> = {}, poznanici: MjestoId[] = []) {
  const st = { ...novoStanje({ sjeme: 3 }, d.mjesto ?? 'vares', { ...praznaKarijera(), poznanici }), uputa: 5, ...d };
  const salteri = { ...st.salteri };
  for (const [id, n] of Object.entries(zaposleni)) salteri[id as SalterId] = { zaposleni: n, sef: null };
  const zapis = JSON.stringify({ pocela: true, vrijeme: 0, stanje: { ...st, salteri }, tajno: MIRNO });
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === kljucZapisa(null) ? zapis : null), setItem() {} });
  const j = napraviJezgro({ igrac: null, sada: () => 0 });
  vi.unstubAllGlobals();
  const signali: Signal[] = [];
  j.slusaj((s) => signali.push(s));
  const pravila = () => signali.filter((s): s is SignalPravila => s.tip === 'pravilo');
  return { j, signali, pravila, pecati: (n: number) => { for (let i = 0; i < n; i++) { j.izvrsi({ tip: 'pecat' }); j.korak(100); } } };
}

describe('Vareš', () => {
  it('„Sanacija budžeta“: dugme se puni 3 minute, pa 30 s sve košta 30 % manje', () => {
    const { j, signali } = iz({ km: 1e9 });
    for (const salter of ['maticni', 'prijemna', 'komunalni', 'katastar', 'urbanizam', 'nabavke', 'kabinet'] as const) {
      expect(j.izvrsi({ tip: 'zaposli', salter, koliko: 'x1' })).toBe(true);
    }
    expect(signali.at(-1)).toEqual({ tip: 'celnik', faza: 'dolazak' });
    expect(j.izvrsi({ tip: 'celnik' })).toBe(false);
    j.korak(180_000);
    expect(j.stanje.celnik).toBe(1);
    const prije = j.izracun;
    expect(j.izvrsi({ tip: 'celnik' })).toBe(true);
    expect(j.izracun.salteri.kabinet.x1.cijena / prije.salteri.kabinet.x1.cijena).toBeCloseTo(0.7);
    expect(j.izracun.nabavka[0].cijena).toBe(56);
    expect(j.stanje.celnik).toBe(0);
    j.korak(30_000);
    expect(j.izracun.nabavka[0].cijena).toBe(80);
  });

  it('premještaj: traži ispunjen cilj, ostavlja štele, a Sabina ide s igračem', () => {
    const { j, signali } = iz({ km: 5, zaradjeno: 5 });
    expect(j.izvrsi({ tip: 'premjestaj', mjesto: 'visoko' })).toBe(false);

    const { j: g } = iz({ km: 5e5, zaradjeno: OPCINE.vares.cilj - 0.01, nabavka: ['drugi-printer'], pecata: 900 });
    g.korak(100);
    expect(g.stanje.uspjeh).toEqual(['zeleni', 'plavi']);
    expect(g.izvrsi({ tip: 'stela', grana: 'papirologija' })).toBe(true);
    expect(g.izracun.slobodnihStela).toBe(4);
    expect(g.izvrsi({ tip: 'premjestaj', mjesto: 'neum' })).toBe(false);
    expect(g.izvrsi({ tip: 'premjestaj', mjesto: 'visoko' })).toBe(true);
    expect(g.stanje).toMatchObject({ mjesto: 'visoko', km: 0, zaradjeno: 0, pecata: 0, nabavka: [], uspjeh: [], uputa: 5 });
    expect(g.stanje.salteri.pisarnica.zaposleni).toBe(3 + 5);
    expect(g.izracun.cilj).toBe(OPCINE.visoko.cilj);
    expect(signali.map((s) => s.tip)).toEqual(['odbijeno']);
  });
});

describe('pravila ostalih mjesta', () => {
  it('Visoko: poslije 150 pečata tri različite kartice, jedna se uzme i djeluje', () => {
    const { j, pravila, pecati } = iz({ mjesto: 'visoko', km: 1e6 }, { katastar: 1 });
    pecati(149);
    expect(j.stanje.pravilo.visoko!.ponuda).toBeNull();
    pecati(1);
    const ponuda = j.stanje.pravilo.visoko!.ponuda!;
    expect(new Set(ponuda).size).toBe(3);
    expect(j.izvrsi({ tip: 'pravilo', mjesto: 'visoko', izbor: 3 })).toBe(false);
    expect(j.izvrsi({ tip: 'pravilo', mjesto: 'visoko', izbor: 1 })).toBe(true);
    expect(j.stanje.pravilo.visoko).toMatchObject({ pecata: 0, ponuda: null, uzeti: [ponuda[1]] });
    expect(pravila().map((s) => s.sta)).toEqual(['ponuda', 'uzeto']);

    // Turisti: troje najskupljih besplatno, četvrti se plaća; dvije kugle: Katastar ×4.
    const { j: t } = iz({ mjesto: 'visoko', km: 5e5, pravilo: { visoko: { pecata: 0, treba: 150, ponuda: null, uzeti: ['kugla', 'kugla'], besplatnih: 3 } } }, { katastar: 1, prijemna: 1, komunalni: 1, maticni: 1 });
    expect(t.izracun.salteri.katastar).toMatchObject({ uticaj: 4, poZaposlenom: 430 * 4, x1: { cijena: 0 } });
    expect(t.izracun.salteri.urbanizam.x1.cijena).toBe(3e6); // nov šalter se uvijek plaća
    expect(t.izvrsi({ tip: 'zaposli', salter: 'katastar', koliko: 'x1' })).toBe(true);
    expect(t.izvrsi({ tip: 'zaposli', salter: 'katastar', koliko: 'najvise' })).toBe(true);
    expect(t.stanje.salteri.katastar.zaposleni).toBe(5);
    expect(t.stanje.km).toBeCloseTo(5e5 - Math.ceil(250_000 * 1.13 ** 4));
  });

  it('Neum: ljeti sezonski šalteri ×4, zimi ×0,5, ali su novi zaposleni jeftiniji', () => {
    const { j, pravila } = iz({ mjesto: 'neum' }, { maticni: 1, prijemna: 1 });
    expect(j.izracun.salteri).toMatchObject({ prijemna: { uticaj: 4, prihod: 60 }, maticni: { uticaj: 1 } });
    expect(j.izracun.salteri.komunalni.x1.cijena).toBe(21_000);
    j.korak(60_000);
    expect(pravila()).toEqual([{ tip: 'pravilo', mjesto: 'neum', sta: 'sezona', sezona: 'zima' }]);
    expect(j.izracun.salteri).toMatchObject({ prijemna: { uticaj: 0.5, prihod: 7.5 }, komunalni: { x1: { cijena: 14_700 } } });
    j.korak(60_000);
    expect(j.stanje.pravilo.neum!.sezona).toBe('ljeto');
  });

  it('Trebinje: ladica uzima četvrtinu, odležava do ×4, zastari, i ništa se ne izgubi', () => {
    const { j, pravila } = iz({ mjesto: 'trebinje' }, { pisarnica: 10 }); // 10 KM/s
    j.korak(60_100);
    expect(j.stanje.pravilo.trebinje!.ladice.map((l) => l.puni)).toEqual([false, true, false]);
    expect(j.stanje.km + j.izracun.pravila.trebinje!.reduce((a, b) => a + b)).toBeCloseTo(601);
    expect(j.stanje.pravilo.trebinje!.ladice[0].km).toBeCloseTo(150);
    j.korak(150_000);
    // Sve tri su zatvorene: prihod sada ide pravo igraču.
    const { km } = j.stanje;
    j.korak(1_000);
    expect(j.stanje.km - km).toBeCloseTo(10);
    expect(j.izvrsi({ tip: 'pravilo', mjesto: 'trebinje', izbor: 0 })).toBe(true);
    expect(pravila().at(-1)).toMatchObject({ sta: 'otvorena', ladica: 0, mnozilac: 4 });
    expect(j.stanje.km - km).toBeCloseTo(10 + 4 * 150);
    j.korak(200_000);
    expect(j.stanje.pravilo.trebinje!.ladice[1]).toMatchObject({ zastarjela: true, mnozilac: 1 });
    expect(j.izracun.pravila.trebinje![1]).toBeCloseTo(150);
    expect(pravila().filter((s) => s.mjesto === 'trebinje' && s.ladica === 1).map((s) => s.sta)).toEqual(['zatvorena', 'dozrela', 'dozrela', 'zastarjela']);
  });

  it('Banja Luka: pečat u taktu diže množilac, i sa zakašnjenjem od 100 ms; lupanje i držanje ne', () => {
    /** Udara na svakih `razmak` ms s pomakom od otkucaja; kadrovi po 16 ms, kao na telefonu. */
    const udaraj = (razmak: number, pomak: number) => {
      const { j, pravila } = iz({ mjesto: 'banja-luka' }, { pisarnica: 10 });
      let sljedeci = 800 + pomak;
      for (let t = 0; t < 12_000; t += 16) {
        j.korak(16);
        if (t + 16 >= sljedeci) { j.izvrsi({ tip: 'pecat' }); sljedeci += razmak; }
      }
      return { j, sta: pravila().map((s) => s.sta) };
    };
    for (const pomak of [-60, 0, 100, 170]) {
      const { j, sta } = udaraj(800, pomak);
      expect(j.stanje.pravilo['banja-luka']).toMatchObject({ stepen: 4, mnozilac: 3 });
      expect(sta).not.toContain('promasaj');
      expect(j.izracun.prihod).toBeCloseTo(30);
    }
    expect(udaraj(800, 400).j.stanje.pravilo['banja-luka']!.stepen).toBe(0);
    expect(udaraj(100, 0).j.stanje.pravilo['banja-luka']!.stepen).toBeLessThanOrEqual(1);

    const { j, sta } = udaraj(800, 0);
    // Uz pun niz pečat u taktu vrijedi ×5, a mimo takta ×1.
    const vrijedi = (cekaj: number) => {
      j.korak(cekaj);
      const { pecat } = j.izracun;
      const { km } = j.stanje;
      j.izvrsi({ tip: 'pecat' });
      return (j.stanje.km - km) / pecat;
    };
    expect(vrijedi(800)).toBeCloseTo(5);
    expect(vrijedi(400)).toBeCloseTo(1);
    j.izvrsi({ tip: 'drzi', ukljuceno: true });
    j.korak(8_000);
    expect(j.stanje.pravilo['banja-luka']).toMatchObject({ stepen: 0, mnozilac: 1.5 });
    expect(sta).not.toContain('promasaj');
  });

  it('Sarajevo: osam pečata po nivou, pa odluka; s Federacije u općinu ×20, a neki se zagube', () => {
    const { j, pravila, pecati } = iz({ mjesto: 'sarajevo' }, { komunalni: 10 });
    const redovno = j.izracun.prihod;
    const ishodi = { vracen: 0, zagubljen: 0 };
    for (let i = 0; i < 40; i++) {
      j.korak(40_000);
      expect(j.stanje.papir.predmet).toMatchObject({ nivo: 'opcina' });
      expect(j.izvrsi({ tip: 'pravilo', mjesto: 'sarajevo', izbor: 0 })).toBe(false);
      while (j.stanje.pravilo.sarajevo!.predmet) {
        pecati(8);
        expect(j.stanje.papir.predmet).toBeUndefined();
        expect(j.izvrsi({ tip: 'pravilo', mjesto: 'sarajevo', izbor: 1 })).toBe(true);
      }
      const kraj = pravila().at(-1)!;
      if (kraj.sta !== 'vracen' && kraj.sta !== 'zagubljen') throw new Error(kraj.sta);
      ishodi[kraj.sta]++;
      if (kraj.sta === 'vracen') expect(kraj).toMatchObject({ nivo: 'federacija', nagradaKm: expect.closeTo(20 * 3 * redovno) });
    }
    // Četiri prosljeđivanja: vrati se oko pola predmeta.
    expect(ishodi.vracen).toBeGreaterThan(12);
    expect(ishodi.zagubljen).toBeGreaterThan(8);
  });

  it('poznanici iz završenih mjesta pomažu u svakom sljedećem', () => {
    const svi: MjestoId[] = ['vares', 'visoko', 'neum', 'trebinje', 'banja-luka', 'sarajevo'];
    const { j } = iz({ zamah: 1 }, {}, svi);
    expect(Object.keys(j.stanje.pravilo)).toEqual(['visoko', 'trebinje']);
    expect(j.stanje.pravilo.trebinje!.ladice).toHaveLength(1);
    expect(j.izracun.salteri.maticni.x1.cijena).toBe(135);
    expect(j.izracun.pecat).toBeCloseTo((1 + 0.03 * 1.5) * 1.8);
    expect(j.stanje.pravilo.visoko).toMatchObject({ treba: 0, uzeti: [] });
    expect(j.izvrsi({ tip: 'pravilo', mjesto: 'visoko', izbor: 0 })).toBe(true);
    expect(j.izvrsi({ tip: 'pravilo', mjesto: 'visoko', izbor: 0 })).toBe(false);
    expect(j.izvrsi({ tip: 'odozgo', id: 'e-uprava' })).toBe(true);
    expect(j.izvrsi({ tip: 'odozgo', id: 'fondovi' })).toBe(false);
    expect(j.stanje).toMatchObject({ nabavka: ['e-uprava'], odozgo: false });
  });
});
