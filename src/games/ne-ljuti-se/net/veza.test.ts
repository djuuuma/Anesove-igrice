import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Upis } from '../logic/uzivo';
import { poruka, procitajSobu, type Api, type Paket, type SobaUzivo } from './api';
import { Veza } from './veza';

const red = { id: 's', kod: 'ABCD', status: 'igra', vlasnik: 'a', verzija: 1, tabla: 'klasicna', cilj: 2, kutija: 3, seed: 5, mjesta: [null, { id: 'b', ime: 'beba' }, { racunar: true }, { id: 'a', ime: 'ana' }] };
const soba: SobaUzivo = procitajSobu(red);
const upis = (n: number, sta: Upis['sta'] = 'baci'): Upis => ({ n, strana: 3, sta, rng: n });
const paket = (...upisi: Upis[]): Paket => ({ soba, upisi });
const nemaNeta = () => Promise.reject(new Error('Failed to fetch'));

/** Baza u memoriji: `log` je ono što je stvarno upisano. */
function server(...log: Upis[]) {
  let na!: Parameters<Api['slusaj']>[1];
  const od = (n: number) => Promise.resolve(paket(...log.filter((u) => u.n >= n)));
  const api = {
    slusaj: vi.fn((_: string, x: typeof na) => { na = x; return vi.fn(); }),
    stanje: vi.fn((_: string, n: number) => od(n + 1)),
    potez: vi.fn((_: string, n: number, sta: Upis['sta']) => { if (n === log.length + 1) log.push(upis(n, sta)); return od(n); }),
    istek: vi.fn((_: string, n: number) => od(n)),
  };
  return { api, log, javi: () => na, veza: () => new Veza(api as unknown as Api, paket(...log)) };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  vi.stubGlobal('window', globalThis);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('veza sa sobom', () => {
  it('upis se dočeka kad ga baza javi', async () => {
    const s = server(upis(1)), v = s.veza(), drugi = v.upis(2);
    expect(await v.upis(1)).toEqual(upis(1));
    s.javi().upis({ ...upis(2, 0), partija: 's' });
    expect(await drugi).toEqual(upis(2, 0));
    v.ugasi();
  });
  it('kad se javljanje preskoči, rupa se dohvati', async () => {
    const s = server(), v = s.veza();
    s.log.push(upis(1), upis(2), upis(3));
    s.javi().upis(upis(3));
    expect(await v.upis(3)).toEqual(upis(3));
    expect(v.upisi.map((u) => u.n)).toEqual([1, 2, 3]);
    s.javi().upis(upis(2)); // zakasnio
    expect(v.upisi).toHaveLength(3);
    v.ugasi();
  });
  it('bez javljanja sama provjerava', async () => {
    const s = server(), v = s.veza(), ceka = v.upis(1);
    s.log.push(upis(1));
    await vi.advanceTimersByTimeAsync(3000);
    expect(await ceka).toEqual(upis(1));
    v.ugasi();
    const koliko = s.api.stanje.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(s.api.stanje).toHaveBeenCalledTimes(koliko);
  });
  it('potez se šalje dok ne prođe, a upiše se jednom', async () => {
    const s = server(), v = s.veza(), ima: boolean[] = [];
    v.naVezu = (x) => ima.push(x);
    s.api.stanje.mockImplementation(nemaNeta);
    // prvi put poruka ne stigne do baze, drugi put stigne, ali se odgovor izgubi
    const pravi = s.api.potez.getMockImplementation()!;
    s.api.potez.mockImplementationOnce(nemaNeta).mockImplementationOnce((...a) => { void pravi(...a); return nemaNeta(); });
    void v.posalji(1, 4);
    await vi.advanceTimersByTimeAsync(1600);
    expect(ima.at(-1)).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(v.upisi).toEqual([upis(1, 4)]);
    expect(s.log).toHaveLength(1);
    expect(ima.at(-1)).toBe(true);
    v.ugasi();
  });
  it('kad je neko bio brži, uzme se njegov upis', async () => {
    const s = server(), v = s.veza();
    s.log.push(upis(1, 'povratak'));
    await v.posalji(1, 'baci');
    expect(v.upisi).toEqual([upis(1, 'povratak')]);
    v.ugasi();
  });
  it('ko čeka na ugašenoj vezi dobije null', async () => {
    const v = server().veza(), ceka = v.upis(1);
    v.ugasi();
    expect(await ceka).toBeNull();
  });
  it('promjena sobe se javi samo kad se nešto promijenilo', async () => {
    const s = server(), v = s.veza(), na = vi.fn();
    v.naSobu = na;
    await v.provjeri();
    expect(na).not.toHaveBeenCalled();
    s.javi().soba({ ...red, status: 'prekinuta' });
    expect(v.soba.status).toBe('prekinuta');
    expect(na).toHaveBeenCalledTimes(1);
    v.ugasi();
  });
});

describe('odgovor baze', () => {
  it('soba s drugom verzijom pravila ili nepoznatom tablom se ne otvara', () => {
    expect(() => procitajSobu({ ...red, verzija: 99 })).toThrow('nlj_verzija');
    for (const lose of [{ tabla: 'mjesec' }, { mjesta: [] }, { mjesta: [null, null, null, null] }, { kutija: 4 }, { cilj: 3 }, { status: 'x' }]) expect(() => procitajSobu({ ...red, ...lose })).toThrow('los_odgovor');
  });
  it('ime ne može donijeti HTML', () => expect(procitajSobu({ ...red, mjesta: [null, { id: 'b', ime: '<img src=x>' }, null, { id: 'a', ime: 'ana' }] }).mjesta[1]).toEqual({ id: 'b', ime: 'imgsrcx' }));
  it('greške su na našem jeziku', () => {
    expect(poruka({ message: 'nlj_puna', code: 'P0001' })).toBe('Soba je puna.');
    expect(poruka(new Error('timeout'))).toContain('Nema veze');
  });
});
