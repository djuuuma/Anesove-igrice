import { describe, expect, it } from 'vitest';
import { initialState } from '../logic/game';
import { parseLevel } from '../logic/level';
import type { RawLevel } from '../logic/types';
import { dragFrame } from './drag';

const make = (p: Partial<RawLevel> & Pick<RawLevel, 'map' | 'blocks' | 'doors'>) => parseLevel({ id: 'test', timeSec: 60, targetMoves: 5, ...p });

describe('prevlačenje', () => {
  const l = make({
    map: ['A....', '..#..', '.....'],
    blocks: { A: { color: 'crvena' } },
    doors: [{ at: [0, 4], side: 'right', len: 1, colors: ['crvena'] }, { at: [2, 0], side: 'down', len: 1, colors: ['plava'] }],
  });
  const s = initialState(l);

  it('blok ide korak po korak i staje pred zidom, čak i kad prst skoči preko njega', () => {
    expect(dragFrame(l, s, 0, [0, 2], [3.4, 2]).cur).toEqual([0, 2]); // ispod je rupa
    expect(dragFrame(l, s, 0, [0, 0], [0, 3]).cur).toEqual([0, 3]);
  });

  it('nema automatskog obilaska: blok ide samo dok se približava prstu', () => {
    // prst je ispod rupe; blok ne zaobilazi rupu da bi stigao do njega
    expect(dragFrame(l, s, 0, [0, 2], [2, 2]).cur).toEqual([0, 2]);
    // ali skreće kad je to put prema prstu
    expect(dragFrame(l, s, 0, [0, 0], [2, 1]).cur).toEqual([2, 1]);
  });

  it('izlazak tek kad je blok povučen preko ivice vrata', () => {
    const near = dragFrame(l, s, 0, [0, 0], [0, 4.2]);
    expect(near.cur).toEqual([0, 4]);
    expect(near.canExit).toEqual([0]);
    expect(near.exit).toBeNull();
    const through = dragFrame(l, s, 0, [0, 0], [0, 4.4]);
    expect(through.exit).toBe(0);
    expect(through.view[1]).toBeGreaterThan(4);
  });

  it('pomjeranje bez izlaska pokazuje blok malo prema prstu', () => {
    const f = dragFrame(l, s, 0, [0, 0], [0.3, 0]); // prema dolje nema izlaza
    expect(f.cur).toEqual([0, 0]);
    expect(f.view[0]).toBeCloseTo(0.135);
    expect(dragFrame(l, s, 0, [0, 0], [-0.6, 0]).view[0]).toBeCloseTo(-0.06); // iznad je ivica
  });

  it('blok na šini se ne pomjera van svoje ose', () => {
    const rail = make({ map: ['A..', '...'], blocks: { A: { color: 'crvena', axis: 'h' } }, doors: [{ at: [0, 2], side: 'right', len: 1, colors: ['crvena'] }] });
    expect(dragFrame(rail, initialState(rail), 0, [0, 0], [1, 0]).cur).toEqual([0, 0]);
    expect(dragFrame(rail, initialState(rail), 0, [0, 0], [1, 2]).cur).toEqual([0, 2]);
  });
});
