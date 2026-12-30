import { afterEach, describe, expect, it, vi } from 'vitest';
import { doKrajaTalasa, novaIgra, postaviToranj, pustiTalas, sacuvaj, slobodnoMjesto, ucitaj } from './logic/igra';
import { ucitajSveMape } from './maps';
import { hasSavedRun, imaPartiju, kljucPartije, procitajPartiju, uSlojeve } from './savedRun';

const [prva, druga] = await ucitajSveMape();
const zapis = (mapa = prva, p: { povratak?: boolean; poraz?: boolean } = {}) =>
  JSON.stringify({ snimak: sacuvaj(novaIgra(mapa, 'srednje')), povratak: false, poraz: false, ...p });
const skladiste = (zapisi: Record<string, string>) => [Object.keys(zapisi), (k: string) => zapisi[k] ?? null] as const;

afterEach(() => { vi.unstubAllGlobals(); });

describe('„Nastavi“ (hasSavedRun)', () => {
  it('sačuvana partija na bilo kojoj mapi; gost ima svoj ključ', () => {
    expect(kljucPartije(null, prva.id)).toBe(`cuvari-carsije.partija.${prva.id}.gost`);
    expect(imaPartiju(...skladiste({}), 'ana')).toBe(false);
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', druga.id)]: zapis(druga) }), 'ana')).toBe(true);
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: zapis(prva) }), 'bobo')).toBe(false);
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: zapis(prva) }), null)).toBe(false);
    expect(imaPartiju(...skladiste({ [kljucPartije(null, prva.id)]: zapis(prva) }), null)).toBe(true);
  });

  it('i partija izgubljena u talasu se nastavlja (jednom), pa se računa', () => {
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: zapis(prva, { poraz: true }) }), 'ana')).toBe(true);
  });

  it('pokvaren zapis, zapis druge mape pod ovim ključem i drugi zapisi igre se ne računaju', () => {
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: '{' }), 'ana')).toBe(false);
    expect(imaPartiju(...skladiste({ [kljucPartije('ana', prva.id)]: zapis(druga) }), 'ana')).toBe(false);
    expect(imaPartiju(...skladiste({ 'cuvari-carsije.napredak.ana': '{}', 'cuvari-carsije.grafika': 'niska' }), 'ana')).toBe(false);
    const los = JSON.parse(zapis(prva));
    los.snimak.tornjevi = [{ vrsta: 'tenk' }];
    expect(procitajPartiju(JSON.stringify(los), prva.id)).toBeNull();
    expect(procitajPartiju(zapis(prva), prva.id)?.snimak.mapa).toBe(prva.id);
  });

  it('nikad ne baca grešku, ni bez localStoragea ni kad on baca', () => {
    expect(hasSavedRun('ana')).toBe(false); // Node nema localStorage
    vi.stubGlobal('localStorage', { get length(): number { throw new Error('blokirano'); } });
    expect(hasSavedRun('ana')).toBe(false);
    const zapisi: Record<string, string> = { 'cuvari-carsije.napredak.ana': '{}', [kljucPartije('ana', prva.id)]: zapis(prva) };
    const kljucevi = Object.keys(zapisi);
    vi.stubGlobal('localStorage', { length: kljucevi.length, key: (i: number) => kljucevi[i] ?? null, getItem: (k: string) => zapisi[k] ?? null });
    expect(hasSavedRun('ana')).toBe(true);
    expect(hasSavedRun(null)).toBe(false);
  });
});

describe('partija započeta prije slojevitih protivnika', () => {
  /** Zapis kakav je pravila verzija 1.8.0: srednje, prije 19. talasa, s novčićem na mapi. */
  const stari = (p: { povratak: boolean; poraz: boolean }) => {
    const st = novaIgra(prva, 'srednje');
    st.talas = 18; st.zivoti = 61; st.novac = 5000;
    const [px, pz] = prva.putevi[0].tacke[Math.floor(prva.putevi[0].tacke.length / 2)];
    const okolo = Array.from({ length: 400 }, (_, i) => [px + Math.sin(i) * i * 0.1, pz + Math.cos(i) * i * 0.1]);
    for (const [x, z] of okolo) if (st.tornjevi.length < 6 && slobodnoMjesto(st, x, z)) postaviToranj(st, 'cevabdzija', x, z);
    for (const t of st.tornjevi) t.grane = [3, 1];
    const { slojevi: _, ...snimak } = sacuvaj(st)!;
    return JSON.stringify({ snimak: { ...snimak, sitnis: [{ x: 1, z: 2, iznos: 40 }] }, ...p });
  };

  it.each([{ povratak: true, poraz: false }, { povratak: false, poraz: true }, { povratak: false, poraz: false }])('otvori se, igraču se kaže i dobije nov povratak (%o)', (p) => {
    const zapisana = procitajPartiju(stari(p), prva.id)!, nova = uSlojeve(zapisana);
    expect(nova).toMatchObject({ stara: true, povratak: false, poraz: false, snimak: { talas: 18, zivoti: 61, slojevi: true } });
    // poruka i povratak idu samo jednom
    expect(uSlojeve({ snimak: nova.snimak, povratak: true, poraz: false })).toMatchObject({ stara: false, povratak: true });
  });

  it('nastavlja se po novim pravilima i odigra talas do kraja', () => {
    const st = ucitaj(prva, uSlojeve(procitajPartiju(stari({ povratak: true, poraz: false }), prva.id)!).snimak);
    pustiTalas(st);
    const ev = doKrajaTalasa(st);
    expect(ev.some((e) => e.t === 'pao' && e.sloj)).toBe(true);
    expect(st.faza).not.toBe('talas');
    expect(st.talas).toBe(19);
  });

  it('partija započeta sada ne mijenja povratak ni poraz', () => {
    const p = procitajPartiju(zapis(prva, { poraz: true }), prva.id)!;
    expect(uSlojeve(p)).toEqual({ ...p, stara: false });
  });
});
