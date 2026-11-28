import raw from '../../../../scripts/data/kviz.json?raw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KvizStageData } from '../logic/kviz';
import { KvizSim, type KvizQuestionRaw } from './kvizSim';

const all = JSON.parse(raw) as KvizQuestionRaw[];
const data = (s: KvizSim) => s.snapshot().duel.stageData as KvizStageData;

describe('lažni server kviza (prati 0015_kviz.sql)', () => {
  beforeEach(() => vi.useFakeTimers({ now: Date.parse('2026-11-28T18:00:00Z') }));
  afterEach(() => vi.useRealTimers());

  it('intro bez pitanja → ask nakon vrtnje → show → … → reveal', async () => {
    const sim = new KvizSim(all, 'p1', null);
    expect(data(sim).step).toBe('intro');
    expect(data(sim).pitanje).toBeNull();
    vi.advanceTimersByTime(5000);
    const p = sim.sync();
    await vi.advanceTimersByTimeAsync(100);
    const d = (await p).duel.stageData as KvizStageData;
    expect(d.step).toBe('ask');
    expect(d.q).toBe(0);
    expect(d.odgovori).toHaveLength(4);
  });

  it('oba odgovore → odmah show; brži tačan +6', async () => {
    const sim = new KvizSim(all, 'p1', null);
    vi.advanceTimersByTime(5000);
    void sim.sync();
    await vi.advanceTimersByTimeAsync(100);
    const correct = (sim as unknown as { qs: { c: number }[] }).qs[0].c;
    vi.advanceTimersByTime(1000);
    sim.answer('p2', correct);
    expect(data(sim).answered.p2).toBe(true);
    const r = sim.kvizAnswer('x', 0, 0, correct);
    await vi.advanceTimersByTimeAsync(200);
    const d = (await r).duel;
    const sd = d.stageData as KvizStageData;
    expect(sd.step).toBe('show');
    expect(sd.last?.p2.pts).toBe(6);
    expect(sd.last?.p1.pts).toBe(0);
    expect(d.p2Score).toBe(6);
  });

  it('niko nije tu → jedan sync sustigne do reveal', async () => {
    const sim = new KvizSim(all, 'p1', null);
    sim.offline(400);
    const p = sim.sync();
    await vi.advanceTimersByTimeAsync(100);
    const d = (await p).duel;
    expect(d.phase).toBe('reveal');
    expect(d.stageResult?.type === 'kviz' && d.stageResult.pitanja.length).toBe(10);
    expect(d.p1Score).toBe(0);
  });

  it('bot odgovara sam i poruka stiže kroz onMessage', async () => {
    const sim = new KvizSim(all, 'p1', { tacnost: 1, min: 1000, max: 1000 });
    const msgs: string[] = [];
    sim.onMessage = (s) => msgs.push((s.duel.stageData as KvizStageData).step);
    vi.advanceTimersByTime(5000);
    void sim.sync();
    await vi.advanceTimersByTimeAsync(100);
    await vi.advanceTimersByTimeAsync(1100);
    expect(msgs).toEqual(['ask']);
    expect(data(sim).answered.p2).toBe(true);
    sim.stop();
  });
});
